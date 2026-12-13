import type { LeaderboardEntry, LeaderboardKey, LeaderboardSnapshotPayload, LeaderboardUnrankedEntry } from "../contracts.ts";

function parseMdLink(cell: string): { label: string; url: string | null } {
  const trimmed = cell.trim();
  const m = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(trimmed);
  if (m) return { label: m[1]!.trim(), url: m[2]!.trim() };
  return { label: trimmed, url: null };
}

function parseTableRow(line: string): string[] {
  const stripped = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return stripped.split("|").map((c) => c.trim());
}

function isSeparatorRow(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function cleanCell(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  return s === "" || s === "—" || s === "-" ? null : s;
}

function parseNumber(raw: string | undefined): number | null {
  const s = cleanCell(raw);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseCnyAmount(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s === "—" || s === "-") return null;
  if (s.includes("免费")) return 0;
  const m = /¥\s*([0-9]+(?:\.[0-9]+)?)/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function splitApiPricePair(apiPrice: string | null): { inputPrice: string | null; outputPrice: string | null } {
  if (!apiPrice) return { inputPrice: null, outputPrice: null };
  // E.g. "¥53.44 / ¥267.22（$8 / $40）" or "¥13 / ¥68"
  const main = apiPrice.split("（")[0]!.trim();
  const parts = main.split("/").map((p) => p.trim());
  if (parts.length !== 2) return { inputPrice: null, outputPrice: null };
  return { inputPrice: parts[0] || null, outputPrice: parts[1] || null };
}

export function parseLeaderboardMarkdown(boardKey: LeaderboardKey, markdown: string): LeaderboardSnapshotPayload {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let title = "";
  let updatedLabel: string | null = null;
  let evalScale: string | null = null;
  let exchangeRate: string | null = null;
  const introParagraphs: string[] = [];
  let inIntro = false;

  interface ParsedTable {
    heading: string;
    headers: string[];
    rows: string[][];
  }

  const tables: ParsedTable[] = [];
  let currentHeading = "";
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!.trim();
    if (!title && line.startsWith("# ")) {
      title = line.slice(2).trim();
      inIntro = true;
      i += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      currentHeading = line.slice(3).trim();
      inIntro = false;
      i += 1;
      continue;
    }

    if (inIntro) {
      if (line.startsWith("- 更新：")) {
        updatedLabel = line.slice("- 更新：".length).trim();
        i += 1;
        continue;
      }
      if (line.startsWith("- 评测：")) {
        evalScale = line.slice("- 评测：".length).trim();
        i += 1;
        continue;
      }
      if (line.startsWith("- 汇率：")) {
        exchangeRate = line.slice("- 汇率：".length).trim();
        i += 1;
        continue;
      }
      if (line.startsWith("- 网页版：")) {
        i += 1;
        continue;
      }
      if (line && !line.startsWith("- ")) {
        introParagraphs.push(line);
      }
      i += 1;
      continue;
    }

    if (line.startsWith("|") && i + 1 < lines.length && isSeparatorRow(lines[i + 1]!)) {
      const headers = parseTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        rows.push(parseTableRow(lines[i]!));
        i += 1;
      }
      tables.push({ heading: currentHeading, headers, rows });
      continue;
    }

    i += 1;
  }

  const primaryTable = tables.find((t) =>
    t.headers.some((h) => h.includes("名次") || h.includes("模型")),
  );
  const unrankedTable = tables.find((t) =>
    t !== primaryTable && (t.heading.includes("暂未") || t.heading.includes("暂不") || t.headers.includes("原因") || t.headers.includes("状态")),
  );

  const entries: LeaderboardEntry[] = [];
  if (primaryTable) {
    const colIndex = (pred: (h: string) => boolean) => primaryTable.headers.findIndex(pred);
    const rankIdx = colIndex((h) => h.includes("名次"));
    const modelIdx = colIndex((h) => h === "模型");
    const providerIdx = colIndex((h) => h === "厂商");
    const scoreIdx = colIndex((h) => h.includes("评分"));
    const dateIdx = colIndex((h) => h.includes("上线日期"));
    const contextIdx = colIndex((h) => h.includes("上下文"));
    const apiPriceIdx = colIndex((h) => h.startsWith("官方 API 价格"));
    const weightsIdx = colIndex((h) => h.includes("开源权重"));
    const frontierIdx = colIndex((h) => h === "斩杀线");
    const blendedIdx = colIndex((h) => h.includes("一般用量折算"));
    const inputIdx = colIndex((h) => h === "输入");
    const outputIdx = colIndex((h) => h === "输出");
    const cachedIdx = colIndex((h) => h === "缓存命中");

    for (const row of primaryTable.rows) {
      if (modelIdx < 0) continue;
      const modelParsed = parseMdLink(row[modelIdx] ?? "");
      if (!modelParsed.label) continue;
      const weightsRaw = weightsIdx >= 0 ? cleanCell(row[weightsIdx]) : null;
      const weightsParsed = weightsRaw ? parseMdLink(weightsRaw) : null;
      const apiPrice = apiPriceIdx >= 0 ? cleanCell(row[apiPriceIdx]) : null;
      const pair = splitApiPricePair(apiPrice);
      const inputPrice = (inputIdx >= 0 ? cleanCell(row[inputIdx]) : null) ?? pair.inputPrice;
      const outputPrice = (outputIdx >= 0 ? cleanCell(row[outputIdx]) : null) ?? pair.outputPrice;
      const cachedPrice = cachedIdx >= 0 ? cleanCell(row[cachedIdx]) : null;
      const blendedPrice = blendedIdx >= 0 ? cleanCell(row[blendedIdx]) : null;

      entries.push({
        rank: rankIdx >= 0 ? parseNumber(row[rankIdx]) : null,
        model: modelParsed.label,
        modelUrl: modelParsed.url,
        provider: (providerIdx >= 0 ? cleanCell(row[providerIdx]) : null) ?? "Unknown",
        score: scoreIdx >= 0 ? parseNumber(row[scoreIdx]) : null,
        releaseDate: dateIdx >= 0 ? cleanCell(row[dateIdx]) : null,
        contextWindow: contextIdx >= 0 ? cleanCell(row[contextIdx]) : null,
        apiPrice,
        inputPrice,
        outputPrice,
        cachedPrice,
        blendedPrice,
        inputCny: parseCnyAmount(inputPrice),
        outputCny: parseCnyAmount(outputPrice),
        cachedCny: parseCnyAmount(cachedPrice),
        blendedCny: parseCnyAmount(blendedPrice),
        frontier: frontierIdx >= 0 && (row[frontierIdx] ?? "").includes("斩杀线"),
        isDomestic: boardKey === "domestic",
        isOpenWeights: Boolean(weightsParsed?.url) || boardKey === "open-weights",
        weightsUrl: weightsParsed?.url ?? null,
      });
    }
  }

  const unranked: LeaderboardUnrankedEntry[] = [];
  if (unrankedTable) {
    const colIndex = (pred: (h: string) => boolean) => unrankedTable.headers.findIndex(pred);
    const modelIdx = colIndex((h) => h === "模型");
    const providerIdx = colIndex((h) => h === "厂商");
    const scoreIdx = colIndex((h) => h.includes("评分"));
    const statusIdx = colIndex((h) => h === "原因" || h === "状态");

    for (const row of unrankedTable.rows) {
      if (modelIdx < 0) continue;
      const modelParsed = parseMdLink(row[modelIdx] ?? "");
      if (!modelParsed.label) continue;
      unranked.push({
        model: modelParsed.label,
        modelUrl: modelParsed.url,
        provider: (providerIdx >= 0 ? cleanCell(row[providerIdx]) : null) ?? "Unknown",
        score: scoreIdx >= 0 ? parseNumber(row[scoreIdx]) : null,
        status: (statusIdx >= 0 ? cleanCell(row[statusIdx]) : null) ?? "评测数量还不够",
      });
    }
  }

  return {
    boardKey,
    title: title || "大模型排行榜",
    summary: introParagraphs[0] ?? "",
    updatedLabel,
    evalScale,
    exchangeRate,
    methodology: introParagraphs.length > 1 ? introParagraphs.slice(1).join("\n\n") : null,
    entries,
    unranked,
  };
}
