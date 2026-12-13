import { sql, type Db } from "@aihot/backend/db";
import { guardedFetch } from "@aihot/backend/lib/http-fetch";
import { SITE } from "@aihot/site";
import { RESET_PRODUCTS, RESET_PRODUCT_MAP, type ResetProductKey, type UpstreamResetPayload } from "../contracts.ts";
import { upstreamResetPayloadSchema } from "./schema.ts";

export const DEFAULT_UPSTREAM_URL = "https://aihot.news";

export function resetMonitorUpstreamUrl(): string {
  return (process.env.RESET_MONITOR_UPSTREAM_URL || DEFAULT_UPSTREAM_URL).replace(/\/+$/, "");
}

export interface SnapshotRow {
  product_key: ResetProductKey;
  schema_version: number;
  etag: string | null;
  payload: UpstreamResetPayload;
  upstream_checked_at: Date | null;
  last_attempt_at: Date;
  last_success_at: Date | null;
  consecutive_failures: number;
  last_error: string | null;
  updated_at: Date;
}

export interface SyncProductResult {
  productKey: ResetProductKey;
  status: "updated" | "not_modified" | "error";
  httpStatus?: number;
  error?: string;
}

const initialSyncFailures = new Map<ResetProductKey, { count: number; lastError: string; lastAttemptAt: Date }>();
const onSyncListeners = new Set<(productKey: ResetProductKey) => void>();

export function onProductSynced(fn: (productKey: ResetProductKey) => void): () => void {
  onSyncListeners.add(fn);
  return () => {
    onSyncListeners.delete(fn);
  };
}

export function getInitialSyncErrors(): ReadonlyMap<ResetProductKey, { count: number; lastError: string; lastAttemptAt: Date }> {
  return initialSyncFailures;
}

function parseTimestamp(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

function formatError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.slice(0, 500);
}

async function recordFailure(productKey: ResetProductKey, message: string, db: Db): Promise<void> {
  const rows = await db<{ product_key: string }[]>`
    UPDATE reset_monitor_snapshots
    SET last_attempt_at = now(),
        consecutive_failures = consecutive_failures + 1,
        last_error = ${message},
        updated_at = now()
    WHERE product_key = ${productKey}
    RETURNING product_key
  `;
  if (rows.length === 0) {
    const prev = initialSyncFailures.get(productKey);
    initialSyncFailures.set(productKey, {
      count: (prev?.count ?? 0) + 1,
      lastError: message,
      lastAttemptAt: new Date(),
    });
  }
}

export async function syncProduct(productKey: ResetProductKey, db: Db = sql): Promise<SyncProductResult> {
  const meta = RESET_PRODUCT_MAP[productKey];
  const existing = await db<{ etag: string | null }[]>`
    SELECT etag FROM reset_monitor_snapshots WHERE product_key = ${productKey}
  `;
  const prevEtag = existing[0]?.etag ?? null;
  const url = `${resetMonitorUpstreamUrl()}/api/v1/${meta.apiSlug}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "gzip",
    "User-Agent": `${SITE.mcpPrefix}-reset-monitor/1.0`,
  };
  if (prevEtag) headers["If-None-Match"] = prevEtag;

  try {
    const res = await guardedFetch(url, {
      method: "GET",
      headers,
      timeoutMs: 15_000,
      maxBytes: 4 * 1024 * 1024,
    });

    if (res.status === 304) {
      await db`
        UPDATE reset_monitor_snapshots
        SET last_attempt_at = now(),
            last_success_at = now(),
            consecutive_failures = 0,
            last_error = NULL,
            updated_at = now()
        WHERE product_key = ${productKey}
      `;
      initialSyncFailures.delete(productKey);
      for (const listener of onSyncListeners) listener(productKey);
      return { productKey, status: "not_modified", httpStatus: 304 };
    }

    if (res.status !== 200) {
      const msg = `HTTP ${res.status} from ${url}`;
      await recordFailure(productKey, msg, db);
      for (const listener of onSyncListeners) listener(productKey);
      return { productKey, status: "error", httpStatus: res.status, error: msg };
    }

    const parsedJson = JSON.parse(res.text()) as unknown;
    const payload = upstreamResetPayloadSchema.parse(parsedJson) as UpstreamResetPayload;
    const etag = res.headers.get("etag");
    const checkedAt = parseTimestamp(payload.checkedAt);

    await db`
      INSERT INTO reset_monitor_snapshots (
        product_key,
        schema_version,
        etag,
        payload,
        upstream_checked_at,
        last_attempt_at,
        last_success_at,
        consecutive_failures,
        last_error,
        updated_at
      )
      VALUES (
        ${productKey},
        ${payload.schemaVersion},
        ${etag},
        ${sql.json(payload as never)},
        ${checkedAt},
        now(),
        now(),
        0,
        NULL,
        now()
      )
      ON CONFLICT (product_key) DO UPDATE SET
        schema_version = EXCLUDED.schema_version,
        etag = EXCLUDED.etag,
        payload = EXCLUDED.payload,
        upstream_checked_at = EXCLUDED.upstream_checked_at,
        last_attempt_at = now(),
        last_success_at = now(),
        consecutive_failures = 0,
        last_error = NULL,
        updated_at = now()
    `;

    initialSyncFailures.delete(productKey);
    for (const listener of onSyncListeners) listener(productKey);
    return { productKey, status: "updated", httpStatus: 200 };
  } catch (error) {
    const msg = formatError(error);
    await recordFailure(productKey, msg, db);
    for (const listener of onSyncListeners) listener(productKey);
    return { productKey, status: "error", error: msg };
  }
}

export async function syncAllProducts(db: Db = sql): Promise<SyncProductResult[]> {
  const results: SyncProductResult[] = [];
  for (const product of RESET_PRODUCTS) {
    results.push(await syncProduct(product.key, db));
  }
  return results;
}
