import { collectionEnabled } from "@aihot/backend/config";
import { sql, type Db } from "@aihot/backend/db";
import type { Finding } from "@aihot/backend/lib/alerts";
import { siteUrl } from "@aihot/backend/publication/links";
import { beijingIso } from "@aihot/contracts/time";
import {
  LEADERBOARD_BOARDS,
  LEADERBOARD_BOARD_MAP,
  type LeaderboardEntry,
  type LeaderboardKey,
  type LeaderboardPageResponse,
  type LeaderboardSnapshotPayload,
} from "../contracts.ts";
import { renderLeaderboardMarkdown } from "./markdown.ts";
import { getInitialBoardErrors, onBoardSynced, type LeaderboardSnapshotRow } from "./sync.ts";

interface CachedEntry {
  row: LeaderboardSnapshotRow | null;
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000;
const cache = new Map<LeaderboardKey, CachedEntry>();

onBoardSynced((key) => {
  cache.delete(key);
});

export function clearLeaderboardCache(): void {
  cache.clear();
}

export async function loadBoardSnapshot(boardKey: LeaderboardKey, db: Db = sql): Promise<LeaderboardSnapshotRow | null> {
  const now = Date.now();
  if (db === sql) {
    const cached = cache.get(boardKey);
    if (cached && cached.expiresAt > now) return cached.row;
  }

  const rows = await db<LeaderboardSnapshotRow[]>`
    SELECT board_key, etag, payload, upstream_updated_at, last_attempt_at, last_success_at, consecutive_failures, last_error, updated_at
    FROM leaderboard_snapshots
    WHERE board_key = ${boardKey}
  `;
  const row = rows[0] ?? null;
  if (db === sql) cache.set(boardKey, { row, expiresAt: now + CACHE_TTL_MS });
  return row;
}

function enrichEntries(
  entries: readonly LeaderboardEntry[],
  extras: {
    pricesByModel: ReadonlyMap<string, LeaderboardEntry>;
    openByModel: ReadonlyMap<string, LeaderboardEntry>;
    domesticSet: ReadonlySet<string>;
    valueByModel: ReadonlyMap<string, LeaderboardEntry>;
  },
): LeaderboardEntry[] {
  return entries.map((entry) => {
    const price = extras.pricesByModel.get(entry.model);
    const open = extras.openByModel.get(entry.model);
    const val = extras.valueByModel.get(entry.model);

    const inputPrice = entry.inputPrice ?? price?.inputPrice ?? val?.inputPrice ?? null;
    const outputPrice = entry.outputPrice ?? price?.outputPrice ?? val?.outputPrice ?? null;
    const cachedPrice = entry.cachedPrice ?? price?.cachedPrice ?? val?.cachedPrice ?? null;
    const blendedPrice = entry.blendedPrice ?? price?.blendedPrice ?? val?.blendedPrice ?? null;

    return {
      ...entry,
      contextWindow: entry.contextWindow ?? price?.contextWindow ?? open?.contextWindow ?? null,
      inputPrice,
      outputPrice,
      cachedPrice,
      blendedPrice,
      inputCny: entry.inputCny ?? price?.inputCny ?? val?.inputCny ?? null,
      outputCny: entry.outputCny ?? price?.outputCny ?? val?.outputCny ?? null,
      cachedCny: entry.cachedCny ?? price?.cachedCny ?? val?.cachedCny ?? null,
      blendedCny: entry.blendedCny ?? price?.blendedCny ?? val?.blendedCny ?? null,
      frontier: entry.frontier || Boolean(val?.frontier),
      isDomestic: entry.isDomestic || extras.domesticSet.has(entry.model),
      isOpenWeights: entry.isOpenWeights || Boolean(open),
      weightsUrl: entry.weightsUrl ?? open?.weightsUrl ?? null,
    };
  });
}

export async function loadLeaderboardPage(boardKey: LeaderboardKey, db: Db = sql): Promise<LeaderboardPageResponse> {
  const board = LEADERBOARD_BOARD_MAP[boardKey];
  const [row, pricesRow, openRow, domesticRow, valueRow] = await Promise.all([
    loadBoardSnapshot(boardKey, db),
    boardKey === "prices" ? Promise.resolve(null) : loadBoardSnapshot("prices", db),
    boardKey === "open-weights" ? Promise.resolve(null) : loadBoardSnapshot("open-weights", db),
    boardKey === "domestic" ? Promise.resolve(null) : loadBoardSnapshot("domestic", db),
    boardKey === "value" ? Promise.resolve(null) : loadBoardSnapshot("value", db),
  ]);

  if (!row) {
    const initErr = getInitialBoardErrors().get(boardKey);
    return {
      empty: true,
      board,
      payload: null,
      priceEntries: [],
      valueEntries: [],
      exchangeRate: null,
      lastAttemptAt: initErr ? beijingIso(initErr.lastAttemptAt) : null,
      lastSuccessAt: null,
      consecutiveFailures: initErr?.count ?? 0,
    };
  }

  const effectivePrices = boardKey === "prices" ? row.payload : pricesRow?.payload;
  const effectiveOpen = boardKey === "open-weights" ? row.payload : openRow?.payload;
  const effectiveDomestic = boardKey === "domestic" ? row.payload : domesticRow?.payload;
  const effectiveValue = boardKey === "value" ? row.payload : valueRow?.payload;

  const extras = {
    pricesByModel: new Map((effectivePrices?.entries ?? []).map((e) => [e.model, e])),
    openByModel: new Map((effectiveOpen?.entries ?? []).map((e) => [e.model, e])),
    domesticSet: new Set((effectiveDomestic?.entries ?? []).map((e) => e.model)),
    valueByModel: new Map((effectiveValue?.entries ?? []).map((e) => [e.model, e])),
  };

  const payload: LeaderboardSnapshotPayload = {
    ...row.payload,
    entries: enrichEntries(row.payload.entries, extras),
  };

  // For category boards, keep only models present on the current board in value/price overlays when matched;
  // fallback to full price/value list on overall board.
  const boardModels = new Set(payload.entries.map((e) => e.model));
  const boardRankMap = new Map(payload.entries.map((e) => [e.model, e.rank]));
  const boardScoreMap = new Map(payload.entries.map((e) => [e.model, e.score]));

  const enrichOverlay = (list: readonly LeaderboardEntry[]): LeaderboardEntry[] => {
    const base = boardKey === "overall" ? list : list.filter((e) => boardModels.has(e.model));
    return enrichEntries(base, extras).map((e) => ({
      ...e,
      rank: boardKey === "overall" ? e.rank : (boardRankMap.get(e.model) ?? e.rank),
      score: boardKey === "overall" ? e.score : (boardScoreMap.get(e.model) ?? e.score),
    }));
  };

  const priceEntries = effectivePrices ? enrichOverlay(effectivePrices.entries) : [];
  const valueEntries = effectiveValue ? enrichOverlay(effectiveValue.entries) : [];

  return {
    empty: false,
    board,
    payload,
    priceEntries,
    valueEntries,
    exchangeRate: effectivePrices?.exchangeRate ?? effectiveValue?.exchangeRate ?? row.payload.exchangeRate,
    lastAttemptAt: beijingIso(row.last_attempt_at),
    lastSuccessAt: row.last_success_at ? beijingIso(row.last_success_at) : null,
    consecutiveFailures: row.consecutive_failures,
  };
}

export async function loadLeaderboardMarkdown(boardKey: LeaderboardKey, db: Db = sql): Promise<string> {
  const row = await loadBoardSnapshot(boardKey, db);
  const meta = LEADERBOARD_BOARD_MAP[boardKey];
  const pageUrl = siteUrl(boardKey === "overall" ? "/leaderboard" : `/leaderboard?board=${boardKey}`);
  if (!row) {
    return `# ${meta.name}（模型榜）\n\n暂未完成首次数据同步，请稍后再试。\n网页地址：${pageUrl}\n`;
  }
  return renderLeaderboardMarkdown(meta, row.payload, pageUrl);
}

export async function loadLeaderboardMcpResult(
  boardKey: LeaderboardKey,
  db: Db = sql,
): Promise<{ text: string; structured: Record<string, unknown> }> {
  const page = await loadLeaderboardPage(boardKey, db);
  const text = await loadLeaderboardMarkdown(boardKey, db);
  return {
    text,
    structured: {
      board: page.board.key,
      empty: page.empty,
      title: page.payload?.title ?? page.board.name,
      updatedLabel: page.payload?.updatedLabel ?? null,
      evalScale: page.payload?.evalScale ?? null,
      count: page.payload?.entries.length ?? 0,
      topModels: (page.payload?.entries ?? []).slice(0, 20),
      pageUrl: siteUrl(boardKey === "overall" ? "/leaderboard" : `/leaderboard?board=${boardKey}`),
    },
  };
}

export async function loadLeaderboardSitemapEntries(db: Db = sql) {
  const rows = await db<{ board_key: LeaderboardKey; updated_at: Date; etag: string | null }[]>`
    SELECT board_key, updated_at, etag FROM leaderboard_snapshots WHERE board_key = 'overall'
  `;
  const row = rows[0];
  return [
    {
      loc: "/leaderboard",
      lastmod: row?.updated_at ?? null,
      revision: row?.etag ?? row?.updated_at.toISOString(),
      changefreq: "daily",
      priority: 0.8,
      english: true,
    },
    ...( ["coding", "reasoning", "professional", "knowledge"] as const ).map((cat) => ({
      loc: `/leaderboard/category/${cat}`,
      lastmod: row?.updated_at ?? null,
      revision: row?.etag ?? row?.updated_at.toISOString(),
      changefreq: "daily",
      priority: 0.7,
      english: true,
    })),
  ];
}

const STALE_ALERT_MS = 4 * 60 * 60 * 1000;

export async function loadLeaderboardAlerts(now: number, db: Db = sql): Promise<Finding[]> {
  if (!collectionEnabled()) return [];
  const findings: Finding[] = [];
  const rows = await db<{
    board_key: LeaderboardKey;
    consecutive_failures: number;
    last_error: string | null;
    last_success_at: Date | null;
    last_attempt_at: Date;
  }[]>`
    SELECT board_key, consecutive_failures, last_error, last_success_at, last_attempt_at
    FROM leaderboard_snapshots
  `;
  const byKey = new Map(rows.map((r) => [r.board_key, r]));
  const initErrors = getInitialBoardErrors();

  for (const board of LEADERBOARD_BOARDS) {
    const row = byKey.get(board.key);
    const init = initErrors.get(board.key);
    if (!row && init && init.count >= 3) {
      findings.push({
        key: `leaderboard.${board.key}.sync-failed`,
        level: "today",
        title: `模型榜（${board.name}）首次同步连续失败 ${init.count} 次`,
        impact: "/leaderboard 页面该榜单暂无数据",
        heals: "上游恢复后下次定时同步会自动补齐",
        detail: init.lastError,
        since: init.lastAttemptAt,
      });
      continue;
    }
    if (!row) continue;

    if (row.consecutive_failures >= 3) {
      findings.push({
        key: `leaderboard.${board.key}.sync-failed`,
        level: "today",
        title: `模型榜（${board.name}）同步连续失败 ${row.consecutive_failures} 次`,
        impact: "/leaderboard 当前展示上次成功快照",
        heals: "上游恢复后下次同步会自动恢复",
        detail: row.last_error ?? undefined,
        since: row.last_attempt_at,
      });
    } else if (row.last_success_at && now - row.last_success_at.getTime() > STALE_ALERT_MS) {
      findings.push({
        key: `leaderboard.${board.key}.stale`,
        level: "later",
        title: `模型榜（${board.name}）超过 4 小时未成功更新`,
        impact: "榜单名次可能略微滞后",
        since: row.last_success_at,
      });
    }
  }
  return findings;
}

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export async function pruneLeaderboardSnapshots(now: Date, db: Db = sql): Promise<{ deleted: number }> {
  const activeKeys = LEADERBOARD_BOARDS.map((b) => b.key);
  const cutoff = new Date(now.getTime() - RETENTION_MS);
  const rows = await db<{ board_key: string }[]>`
    DELETE FROM leaderboard_snapshots
    WHERE NOT (board_key = ANY(${activeKeys}))
       OR updated_at < ${cutoff}
    RETURNING board_key
  `;
  return { deleted: rows.length };
}
