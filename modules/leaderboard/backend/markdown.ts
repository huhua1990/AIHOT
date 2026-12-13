import type { LeaderboardBoardMeta, LeaderboardSnapshotPayload } from "../contracts.ts";

function formatCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function formatModelCell(model: string, modelUrl: string | null): string {
  const safe = formatCell(model);
  return modelUrl ? `[${safe}](${modelUrl})` : safe;
}

function formatScore(score: number | null): string {
  if (score === null || Number.isNaN(score)) return "—";
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

/**
 * Render an LLM-friendly Markdown view directly from the structured snapshot payload.
 */
export function renderLeaderboardMarkdown(
  board: LeaderboardBoardMeta,
  payload: LeaderboardSnapshotPayload,
  pageUrl: string,
): string {
  const lines: string[] = [`# ${payload.title || board.pageTitle}`];

  if (payload.summary) {
    lines.push("", payload.summary);
  }

  const metaLines: string[] = [];
  if (payload.updatedLabel) metaLines.push(`- 更新：${payload.updatedLabel}`);
  if (payload.evalScale) metaLines.push(`- 评测：${payload.evalScale}`);
  if (payload.exchangeRate) metaLines.push(`- 汇率：${payload.exchangeRate}`);
  metaLines.push(`- 网页：${pageUrl}`);
  lines.push("", ...metaLines);

  if (payload.entries.length > 0) {
    lines.push("");
    if (board.key === "prices") {
      lines.push(
        "| 模型 | 提供方 | 输入 / 1M | 输出 / 1M | 缓存 / 1M | 一般用量 / 1M | 发布 | 上下文 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
      );
      for (const e of payload.entries) {
        lines.push(
          `| ${formatModelCell(e.model, e.modelUrl)} | ${formatCell(e.provider)} | ${formatCell(e.inputPrice)} | ${formatCell(e.outputPrice)} | ${formatCell(e.cachedPrice)} | ${formatCell(e.blendedPrice ?? e.apiPrice)} | ${formatCell(e.releaseDate)} | ${formatCell(e.contextWindow)} |`,
        );
      }
    } else if (board.key === "value") {
      lines.push(
        "| 排名 | 模型 | 提供方 | 评分 | 一般用量 / 1M | 斩杀线 |",
        "| --- | --- | --- | --- | --- | --- |",
      );
      for (const e of payload.entries) {
        lines.push(
          `| ${e.rank ?? "—"} | ${formatModelCell(e.model, e.modelUrl)} | ${formatCell(e.provider)} | ${formatScore(e.score)} | ${formatCell(e.blendedPrice ?? e.apiPrice)} | ${e.frontier ? "前沿" : "—"} |`,
        );
      }
    } else {
      lines.push(
        "| 排名 | 模型 | 提供方 | 评分 | 发布 | 上下文 | API 价格 |",
        "| --- | --- | --- | --- | --- | --- | --- |",
      );
      for (const e of payload.entries) {
        lines.push(
          `| ${e.rank ?? "—"} | ${formatModelCell(e.model, e.modelUrl)} | ${formatCell(e.provider)} | ${formatScore(e.score)} | ${formatCell(e.releaseDate)} | ${formatCell(e.contextWindow)} | ${formatCell(e.apiPrice ?? e.blendedPrice)} |`,
        );
      }
    }
  }

  if (payload.unranked.length > 0) {
    lines.push(
      "",
      "## 暂不排名",
      "",
      "| 模型 | 提供方 | 评分 | 说明 |",
      "| --- | --- | --- | --- |",
    );
    for (const u of payload.unranked) {
      lines.push(
        `| ${formatModelCell(u.model, u.modelUrl)} | ${formatCell(u.provider)} | ${formatScore(u.score)} | ${formatCell(u.status)} |`,
      );
    }
  }

  if (payload.methodology) {
    lines.push("", "## 说明", "", payload.methodology);
  }

  return `${lines.join("\n")}\n`;
}
