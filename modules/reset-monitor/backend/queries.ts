import { sql, type Db } from "@aihot/backend/db";
import { collectionEnabled } from "@aihot/backend/config";
import type { Finding } from "@aihot/backend/lib/alerts";
import { siteUrl } from "@aihot/backend/publication/links";
import { RESET_PRODUCTS, RESET_PRODUCT_MAP, type ResetDayResponse, type ResetPageResponse, type ResetProductKey, type UpstreamResetPayload } from "../contracts.ts";
import { renderResetMarkdown } from "./markdown.ts";
import { getInitialSyncErrors, onProductSynced, type SnapshotRow } from "./sync.ts";
import { buildDayView, buildEventView, buildPageView, buildRecentPayload, emptyDayView, emptyPageView, isValidCalendarDate } from "./view-model.ts";

interface CachedEntry {
  row: SnapshotRow | null;
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000;
const snapshotCache = new Map<ResetProductKey, CachedEntry>();

onProductSynced((productKey) => {
  snapshotCache.delete(productKey);
});

export function clearSnapshotCache(): void {
  snapshotCache.clear();
}

export async function loadSnapshot(productKey: ResetProductKey, db: Db = sql): Promise<SnapshotRow | null> {
  const now = Date.now();
  if (db === sql) {
    const cached = snapshotCache.get(productKey);
    if (cached && cached.expiresAt > now) return cached.row;
  }

  const rows = await db<SnapshotRow[]>`
    SELECT product_key, schema_version, etag, payload, upstream_checked_at, last_attempt_at, last_success_at, consecutive_failures, last_error, updated_at
    FROM reset_monitor_snapshots
    WHERE product_key = ${productKey}
  `;
  const row = rows[0] ?? null;
  if (db === sql) {
    snapshotCache.set(productKey, { row, expiresAt: now + CACHE_TTL_MS });
  }
  return row;
}

export async function loadResetPage(productKey: ResetProductKey, db: Db = sql, nowMs = Date.now()): Promise<ResetPageResponse> {
  const product = RESET_PRODUCT_MAP[productKey];
  const snapshot = await loadSnapshot(productKey, db);
  if (!snapshot) {
    const initErr = getInitialSyncErrors().get(productKey);
    return emptyPageView(product, nowMs, initErr?.count ?? 0);
  }
  return buildPageView(product, snapshot, nowMs);
}

export async function loadResetDay(productKey: ResetProductKey, date: string, db: Db = sql): Promise<ResetDayResponse> {
  if (!isValidCalendarDate(date)) {
    throw new Error(`Invalid date: ${date}`);
  }
  const product = RESET_PRODUCT_MAP[productKey];
  const snapshot = await loadSnapshot(productKey, db);
  if (!snapshot) return emptyDayView(product, date);
  return buildDayView(product, snapshot, date);
}

export async function loadResetV1(
  productKey: ResetProductKey,
  recentOnly: boolean,
  db: Db = sql,
): Promise<UpstreamResetPayload | null> {
  const snapshot = await loadSnapshot(productKey, db);
  if (!snapshot) return null;
  return recentOnly ? buildRecentPayload(snapshot.payload) : snapshot.payload;
}

export async function loadResetMarkdown(productKey: ResetProductKey, db: Db = sql, nowMs = Date.now()): Promise<string> {
  const product = RESET_PRODUCT_MAP[productKey];
  const snapshot = await loadSnapshot(productKey, db);
  const page = snapshot
    ? buildPageView(product, snapshot, nowMs)
    : emptyPageView(product, nowMs, getInitialSyncErrors().get(productKey)?.count ?? 0);
  const recent = snapshot
    ? buildRecentPayload(snapshot.payload).events.map((e) => buildEventView(product, e))
    : [];
  return renderResetMarkdown(page, recent, siteUrl(`/${product.pagePath}`));
}

export async function loadResetMcpResult(
  productKey: ResetProductKey,
  db: Db = sql,
  nowMs = Date.now(),
): Promise<{ text: string; structured: Record<string, unknown> }> {
  const product = RESET_PRODUCT_MAP[productKey];
  const snapshot = await loadSnapshot(productKey, db);
  const page = snapshot
    ? buildPageView(product, snapshot, nowMs)
    : emptyPageView(product, nowMs, getInitialSyncErrors().get(productKey)?.count ?? 0);
  const recentEvents = snapshot
    ? buildRecentPayload(snapshot.payload).events.map((e) => buildEventView(product, e))
    : [];
  const text = renderResetMarkdown(page, recentEvents, siteUrl(`/${product.pagePath}`));
  return {
    text,
    structured: {
      product: product.key,
      empty: page.empty,
      today: page.today,
      checkedAt: page.checkedAt,
      pendingCount: page.pendingEvents.length,
      pendingEvents: page.pendingEvents.map((e) => ({
        id: e.id,
        date: e.date,
        type: e.type,
        title: e.titleZh,
        schedule: e.scheduleLabelZh,
        scope: e.scopeZh,
        url: e.url,
      })),
      latestEvent: page.latestEvent
        ? {
            id: page.latestEvent.id,
            date: page.latestEvent.date,
            type: page.latestEvent.type,
            confirmed: page.latestEvent.confirmed,
            title: page.latestEvent.titleZh,
            scope: page.latestEvent.scopeZh,
            url: page.latestEvent.url,
          }
        : null,
      stats90d: page.stats90d,
      monitor: page.monitor,
      pageUrl: siteUrl(`/${product.pagePath}`),
    },
  };
}

export async function loadResetSitemapEntries(db: Db = sql) {
  const rows = await db<{ product_key: ResetProductKey; upstream_checked_at: Date | null; updated_at: Date; etag: string | null }[]>`
    SELECT product_key, upstream_checked_at, updated_at, etag
    FROM reset_monitor_snapshots
  `;
  const byKey = new Map(rows.map((r) => [r.product_key, r]));
  return RESET_PRODUCTS.map((product) => {
    const row = byKey.get(product.key);
    return {
      loc: `/${product.pagePath}`,
      lastmod: row?.upstream_checked_at ?? row?.updated_at ?? null,
      revision: row?.etag ?? row?.updated_at.toISOString(),
      changefreq: "hourly",
      priority: 0.7,
      english: true,
    };
  });
}

const STALE_ALERT_MS = 60 * 60 * 1000;

export async function loadResetAlerts(now: number, db: Db = sql): Promise<Finding[]> {
  if (!collectionEnabled()) return [];
  const findings: Finding[] = [];
  const rows = await db<{
    product_key: ResetProductKey;
    consecutive_failures: number;
    last_error: string | null;
    last_success_at: Date | null;
    last_attempt_at: Date;
  }[]>`
    SELECT product_key, consecutive_failures, last_error, last_success_at, last_attempt_at
    FROM reset_monitor_snapshots
  `;
  const byKey = new Map(rows.map((r) => [r.product_key, r]));
  const initErrors = getInitialSyncErrors();

  for (const product of RESET_PRODUCTS) {
    const row = byKey.get(product.key);
    const init = initErrors.get(product.key);
    if (!row && init && init.count >= 3) {
      findings.push({
        key: `reset-monitor.${product.key}.sync-failed`,
        level: "today",
        title: `${product.name} 重置监控首次同步连续失败 ${init.count} 次`,
        impact: `${product.pagePath} 页面暂无重置监控数据`,
        heals: "上游恢复后下次每 10 分钟定时同步会自动补齐",
        detail: init.lastError,
        since: init.lastAttemptAt,
      });
      continue;
    }
    if (!row) continue;

    if (row.consecutive_failures >= 3) {
      findings.push({
        key: `reset-monitor.${product.key}.sync-failed`,
        level: "today",
        title: `${product.name} 重置监控同步连续失败 ${row.consecutive_failures} 次`,
        impact: `${product.pagePath} 页面目前展示的是上次成功快照，数据可能延迟`,
        heals: "上游恢复后下次同步会自动恢复",
        detail: row.last_error ?? undefined,
        since: row.last_attempt_at,
      });
    } else if (row.last_success_at && now - row.last_success_at.getTime() > STALE_ALERT_MS) {
      findings.push({
        key: `reset-monitor.${product.key}.stale`,
        level: "later",
        title: `${product.name} 重置监控超过 1 小时未成功更新`,
        impact: `${product.pagePath} 的数据时效可能落后`,
        since: row.last_success_at,
      });
    }
  }
  return findings;
}

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export async function pruneResetMonitorSnapshots(now: Date, db: Db = sql): Promise<{ deleted: number }> {
  const activeKeys = RESET_PRODUCTS.map((p) => p.key);
  const cutoff = new Date(now.getTime() - RETENTION_MS);
  const rows = await db<{ product_key: string }[]>`
    DELETE FROM reset_monitor_snapshots
    WHERE NOT (product_key = ANY(${activeKeys}))
       OR updated_at < ${cutoff}
    RETURNING product_key
  `;
  return { deleted: rows.length };
}
