import { sql, type Db } from "@aihot/backend/db";
import { guardedFetch } from "@aihot/backend/lib/http-fetch";
import { SITE } from "@aihot/site";
import { LEADERBOARD_BOARDS, LEADERBOARD_BOARD_MAP, type LeaderboardKey, type LeaderboardSnapshotPayload } from "../contracts.ts";
import { parseLeaderboardMarkdown } from "./parser.ts";

export const DEFAULT_LEADERBOARD_UPSTREAM_URL = "https://aihot.news";

export function leaderboardUpstreamUrl(): string {
  return (process.env.LEADERBOARD_UPSTREAM_URL || DEFAULT_LEADERBOARD_UPSTREAM_URL).replace(/\/+$/, "");
}

export interface LeaderboardSnapshotRow {
  board_key: LeaderboardKey;
  etag: string | null;
  payload: LeaderboardSnapshotPayload;
  raw_markdown: string;
  upstream_updated_at: string | null;
  last_attempt_at: Date;
  last_success_at: Date | null;
  consecutive_failures: number;
  last_error: string | null;
  updated_at: Date;
}

export interface SyncBoardResult {
  boardKey: LeaderboardKey;
  status: "updated" | "not_modified" | "error";
  httpStatus?: number;
  count?: number;
  error?: string;
}

const initialErrors = new Map<LeaderboardKey, { count: number; lastError: string; lastAttemptAt: Date }>();
const listeners = new Set<(boardKey: LeaderboardKey) => void>();

export function onBoardSynced(fn: (boardKey: LeaderboardKey) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getInitialBoardErrors(): ReadonlyMap<LeaderboardKey, { count: number; lastError: string; lastAttemptAt: Date }> {
  return initialErrors;
}

async function recordFailure(boardKey: LeaderboardKey, message: string, db: Db): Promise<void> {
  const rows = await db<{ board_key: string }[]>`
    UPDATE leaderboard_snapshots
    SET last_attempt_at = now(),
        consecutive_failures = consecutive_failures + 1,
        last_error = ${message},
        updated_at = now()
    WHERE board_key = ${boardKey}
    RETURNING board_key
  `;
  if (rows.length === 0) {
    const prev = initialErrors.get(boardKey);
    initialErrors.set(boardKey, {
      count: (prev?.count ?? 0) + 1,
      lastError: message,
      lastAttemptAt: new Date(),
    });
  }
}

export async function syncBoard(boardKey: LeaderboardKey, db: Db = sql): Promise<SyncBoardResult> {
  const meta = LEADERBOARD_BOARD_MAP[boardKey];
  const existing = await db<{ etag: string | null }[]>`
    SELECT etag FROM leaderboard_snapshots WHERE board_key = ${boardKey}
  `;
  const prevEtag = existing[0]?.etag ?? null;
  const url = `${leaderboardUpstreamUrl()}${meta.upstreamMdPath}`;
  const headers: Record<string, string> = {
    Accept: "text/markdown, text/plain;q=0.9",
    "Accept-Encoding": "gzip",
    "User-Agent": `${SITE.mcpPrefix}-leaderboard/1.0`,
  };
  if (prevEtag) headers["If-None-Match"] = prevEtag;

  try {
    const res = await guardedFetch(url, {
      method: "GET",
      headers,
      timeoutMs: 15_000,
      maxBytes: 2 * 1024 * 1024,
    });

    if (res.status === 304) {
      await db`
        UPDATE leaderboard_snapshots
        SET last_attempt_at = now(),
            last_success_at = now(),
            consecutive_failures = 0,
            last_error = NULL,
            updated_at = now()
        WHERE board_key = ${boardKey}
      `;
      initialErrors.delete(boardKey);
      for (const fn of listeners) fn(boardKey);
      return { boardKey, status: "not_modified", httpStatus: 304 };
    }

    if (res.status !== 200) {
      const msg = `HTTP ${res.status} from ${url}`;
      await recordFailure(boardKey, msg, db);
      for (const fn of listeners) fn(boardKey);
      return { boardKey, status: "error", httpStatus: res.status, error: msg };
    }

    const md = res.text();
    const payload = parseLeaderboardMarkdown(boardKey, md);
    if (payload.entries.length === 0) {
      throw new Error(`Parsed 0 leaderboard entries from ${url}`);
    }
    const etag = res.headers.get("etag");

    await db`
      INSERT INTO leaderboard_snapshots (
        board_key,
        etag,
        payload,
        raw_markdown,
        upstream_updated_at,
        last_attempt_at,
        last_success_at,
        consecutive_failures,
        last_error,
        updated_at
      )
      VALUES (
        ${boardKey},
        ${etag},
        ${sql.json(payload as never)},
        ${md},
        ${payload.updatedLabel},
        now(),
        now(),
        0,
        NULL,
        now()
      )
      ON CONFLICT (board_key) DO UPDATE SET
        etag = EXCLUDED.etag,
        payload = EXCLUDED.payload,
        raw_markdown = EXCLUDED.raw_markdown,
        upstream_updated_at = EXCLUDED.upstream_updated_at,
        last_attempt_at = now(),
        last_success_at = now(),
        consecutive_failures = 0,
        last_error = NULL,
        updated_at = now()
    `;

    initialErrors.delete(boardKey);
    for (const fn of listeners) fn(boardKey);
    return { boardKey, status: "updated", httpStatus: 200, count: payload.entries.length };
  } catch (error) {
    const msg = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    await recordFailure(boardKey, msg, db);
    for (const fn of listeners) fn(boardKey);
    return { boardKey, status: "error", error: msg };
  }
}

export async function syncAllBoards(db: Db = sql): Promise<SyncBoardResult[]> {
  const results: SyncBoardResult[] = [];
  for (const board of LEADERBOARD_BOARDS) {
    results.push(await syncBoard(board.key, db));
  }
  return results;
}
