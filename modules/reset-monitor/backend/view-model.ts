import { addDays, beijingDate, beijingIso, beijingMidnight, beijingTime, monthDay, monthDayEn } from "@aihot/contracts/time";
import {
  RESET_DATE_RE,
  type CalendarBadgeView,
  type CalendarDayView,
  type ResetActivityView,
  type ResetDayResponse,
  type ResetEventView,
  type ResetMonitorStatusView,
  type ResetPageResponse,
  type ResetPostView,
  type ResetProductMeta,
  type ResetSemanticKind,
  type UpstreamResetActivity,
  type UpstreamResetEvent,
  type UpstreamResetPayload,
  type UpstreamResetPost,
} from "../contracts.ts";
import type { SnapshotRow } from "./sync.ts";

const STAGE_EN: Readonly<Record<string, string>> = {
  确认完成: "Confirmed",
  预告: "Announced",
  确认发卡: "Card Confirmed",
  发卡预告: "Card Announced",
  进展: "Update",
  补充说明: "Note",
};

const SCOPE_EN: Readonly<Record<string, string>> = {
  全员: "All users",
  未说明适用范围: "Scope not specified",
  "ChatGPT Plus": "ChatGPT Plus",
  "ChatGPT Pro": "ChatGPT Pro",
  "ChatGPT Business": "ChatGPT Business",
  Business: "Business",
  Plus: "Plus",
  Pro: "Pro",
  Team: "Team",
  Enterprise: "Enterprise",
};

const STALE_THRESHOLD_MS = 60 * 60 * 1000;

export function isValidCalendarDate(date: string): boolean {
  if (!RESET_DATE_RE.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function safeBeijingDate(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (RESET_DATE_RE.test(raw)) return raw;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? beijingDate(ms) : fallback;
}

export function eventDateBj(event: UpstreamResetEvent): string {
  if (event.occurredOn && RESET_DATE_RE.test(event.occurredOn)) return event.occurredOn;
  return safeBeijingDate(
    event.confirmedAt ?? event.estimate?.from ?? event.schedule?.from ?? event.createdAt,
    safeBeijingDate(event.createdAt, "1970-01-01"),
  );
}

function normalizeEventType(type: string): "direct_reset" | "reset_credit" {
  return type === "reset_credit" ? "reset_credit" : "direct_reset";
}

function isConfirmedEvent(event: UpstreamResetEvent): boolean {
  return event.status === "confirmed" || event.presentation?.status === "confirmed";
}

function isEstimatedEvent(event: UpstreamResetEvent): boolean {
  if (isConfirmedEvent(event)) return false;
  return event.presentation?.status === "likely_completed" || !!event.estimate;
}

function isPendingAnnouncement(event: UpstreamResetEvent): boolean {
  return !isConfirmedEvent(event) && !isEstimatedEvent(event);
}

function semanticKindOf(event: UpstreamResetEvent): ResetSemanticKind {
  if (isEstimatedEvent(event)) return "estimated";
  return normalizeEventType(event.type) === "reset_credit" ? "reset_card" : "quota_reset";
}

function mapScopeEn(scopeZh: string | null): string | null {
  if (!scopeZh) return null;
  return SCOPE_EN[scopeZh] ?? scopeZh;
}

function formatWindowEn(from: string | undefined, through: string | undefined): string | null {
  if (!from) return null;
  const fromDate = safeBeijingDate(from, "");
  const fromTime = Number.isFinite(Date.parse(from)) ? beijingTime(from) : "";
  if (!fromDate || !fromTime) return null;
  if (through && Number.isFinite(Date.parse(through))) {
    const throughDate = safeBeijingDate(through, fromDate);
    const throughTime = beijingTime(through);
    if (throughDate === fromDate) return `Est. ${monthDayEn(fromDate)} ${fromTime}–${throughTime} (GMT+8)`;
    return `Est. ${monthDayEn(fromDate)} ${fromTime} – ${monthDayEn(throughDate)} ${throughTime} (GMT+8)`;
  }
  return `Est. ${monthDayEn(fromDate)} ${fromTime} (GMT+8)`;
}

function mapPost(post: UpstreamResetPost): ResetPostView {
  return {
    id: post.id,
    author: post.author,
    publishedAt: post.publishedAt,
    stage: post.stage,
    stageEn: STAGE_EN[post.stage] ?? post.stage,
    textZh: post.fullText?.trim() || post.text,
    textEn: post.fullOriginalText?.trim() || post.originalText,
    fullTextZh: post.fullText?.trim() || null,
    fullTextEn: post.fullOriginalText?.trim() || null,
    context: (post.context ?? []).map((ctx) => ({
      id: ctx.id,
      author: ctx.author,
      relation: ctx.relation,
      textZh: ctx.text,
      textEn: ctx.originalText,
      url: ctx.url,
    })),
    url: post.url,
  };
}

function pickPrimaryAndRelated(posts: readonly UpstreamResetPost[]): {
  primaryPost: ResetPostView | null;
  relatedPosts: ResetPostView[];
} {
  if (posts.length === 0) return { primaryPost: null, relatedPosts: [] };
  const mapped = posts.map(mapPost);
  const confirmIdx = mapped.findIndex((p) => p.stage === "确认完成" || p.stage === "确认发卡");
  const primaryIdx = confirmIdx >= 0 ? confirmIdx : 0;
  const primaryPost = mapped[primaryIdx] ?? null;
  const relatedPosts = mapped.filter((_, idx) => idx !== primaryIdx);
  return { primaryPost, relatedPosts };
}

function eventLabels(product: ResetProductMeta, event: UpstreamResetEvent, kind: ResetSemanticKind, confirmed: boolean) {
  const type = normalizeEventType(event.type);
  const labelZh = type === "reset_credit" ? "发重置卡" : "额度重置";
  const labelEn = type === "reset_credit" ? "Reset Card" : "Quota Reset";

  let badgeTextZh = labelZh;
  let badgeTextEn = labelEn;
  if (kind === "estimated") {
    badgeTextZh = type === "reset_credit" ? "推算发卡" : "推算重置";
    badgeTextEn = type === "reset_credit" ? "Est. Card" : "Est. Reset";
  }

  let titleEn: string;
  if (confirmed) {
    titleEn = type === "reset_credit" ? `${product.nameEn} Reset Card Drop Confirmed` : `${product.nameEn} Quota Reset Confirmed`;
  } else if (kind === "estimated") {
    titleEn = type === "reset_credit"
      ? `${product.nameEn} Reset Card Window Passed (Unverified)`
      : `${product.nameEn} Reset Window Passed (Unverified)`;
  } else {
    titleEn = type === "reset_credit" ? `Upcoming ${product.nameEn} Reset Card Drop` : `Upcoming ${product.nameEn} Quota Reset`;
  }

  return { labelZh, labelEn, badgeTextZh, badgeTextEn, titleEn };
}

export function buildEventView(product: ResetProductMeta, event: UpstreamResetEvent): ResetEventView {
  const date = eventDateBj(event);
  const type = normalizeEventType(event.type);
  const confirmed = isConfirmedEvent(event);
  const pending = isPendingAnnouncement(event);
  const semanticKind = semanticKindOf(event);
  const labels = eventLabels(product, event, semanticKind, confirmed);

  const scopeRaw = (event.presentation?.scopeLabel || event.scope || "").trim();
  const scopeZh = scopeRaw || null;
  const scopeEn = mapScopeEn(scopeZh);

  const windowObj = event.schedule ?? event.estimate ?? null;
  const scheduleLabelZh = windowObj?.label || null;
  const scheduleLabelEn = formatWindowEn(windowObj?.from, windowObj?.through);

  const reasonZh = event.estimate?.reason || null;
  const reasonEn = reasonZh
    ? "No exact time was stated in the post; inferred from historical confirmation windows."
    : null;

  const { primaryPost, relatedPosts } = pickPrimaryAndRelated(event.posts);

  return {
    id: event.id,
    date,
    type,
    semanticKind,
    confirmed,
    pending,
    labelZh: labels.labelZh,
    labelEn: labels.labelEn,
    badgeTextZh: labels.badgeTextZh,
    badgeTextEn: labels.badgeTextEn,
    titleZh: event.title,
    titleEn: labels.titleEn,
    scopeZh,
    scopeEn,
    scheduleLabelZh,
    scheduleLabelEn,
    reasonZh,
    reasonEn,
    confirmedAt: event.confirmedAt,
    createdAt: event.createdAt,
    primaryPost,
    relatedPosts,
    url: event.url,
  };
}

function mapActivity(activity: UpstreamResetActivity | undefined): ResetActivityView | null {
  if (!activity) return null;
  return {
    id: activity.id,
    author: activity.author,
    publishedAt: activity.publishedAt,
    textZh: activity.text,
    textEn: activity.originalText,
    url: activity.url,
  };
}

function sortEventsNewestFirst(events: readonly ResetEventView[]): ResetEventView[] {
  return [...events].sort((a, b) => {
    const ka = a.confirmedAt ?? a.createdAt;
    const kb = b.confirmedAt ?? b.createdAt;
    return kb.localeCompare(ka);
  });
}

function medianIntervalDays(dates: readonly string[]): number | null {
  const unique = [...new Set(dates)].sort();
  if (unique.length < 2) return null;
  const diffs: number[] = [];
  for (let i = 1; i < unique.length; i++) {
    const prev = Date.parse(`${unique[i - 1]!}T00:00:00Z`);
    const curr = Date.parse(`${unique[i]!}T00:00:00Z`);
    const days = Math.round((curr - prev) / 86_400_000);
    if (days >= 0) diffs.push(days);
  }
  if (diffs.length === 0) return null;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)]!;
}

function buildMonitorStatus(snapshot: SnapshotRow, nowMs: number): ResetMonitorStatusView {
  const m = snapshot.payload.monitor;
  const localAttemptIso = beijingIso(snapshot.last_attempt_at);
  const localSuccessIso = snapshot.last_success_at ? beijingIso(snapshot.last_success_at) : null;
  const stale = !snapshot.last_success_at || (nowMs - snapshot.last_success_at.getTime() > STALE_THRESHOLD_MS);
  const healthy = m.status === "healthy" && snapshot.consecutive_failures === 0 && !stale;
  return {
    healthy,
    stale,
    lastAttemptAt: m.lastAttemptAt ?? localAttemptIso,
    lastCollectedAt: m.lastCollectedAt ?? localSuccessIso,
    lastVerifiedAt: m.lastVerifiedAt ?? localSuccessIso,
    localLastAttemptAt: localAttemptIso,
    localLastSuccessAt: localSuccessIso,
    consecutiveFailures: snapshot.consecutive_failures,
  };
}

export function buildCalendarDays(events: readonly ResetEventView[]): CalendarDayView[] {
  const byDate = new Map<string, CalendarBadgeView[]>();
  const rank = (k: ResetSemanticKind) => (k === "quota_reset" ? 0 : k === "reset_card" ? 1 : 2);
  for (const event of events) {
    const list = byDate.get(event.date) ?? [];
    const exists = list.some((b) => b.kind === event.semanticKind && b.labelZh === event.badgeTextZh);
    if (!exists) {
      list.push({
        kind: event.semanticKind,
        labelZh: event.badgeTextZh,
        labelEn: event.badgeTextEn,
      });
    }
    byDate.set(event.date, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, badges]) => ({
      date,
      badges: [...badges].sort((a, b) => rank(a.kind) - rank(b.kind)),
    }));
}

export function buildPageView(
  product: ResetProductMeta,
  snapshot: SnapshotRow,
  nowMs: number,
): ResetPageResponse {
  const payload = snapshot.payload;
  const today = RESET_DATE_RE.test(payload.today) ? payload.today : beijingDate(nowMs);
  const eventViews = sortEventsNewestFirst(payload.events.map((e) => buildEventView(product, e)));

  const pendingEvents = eventViews.filter((e) => e.pending);
  const latestEvent = eventViews.find((e) => !e.pending) ?? eventViews[0] ?? null;

  const cutoff = addDays(today, -89);
  const recent90d = eventViews.filter((e) => e.date >= cutoff && e.date <= today);
  const quotaReset90d = recent90d.filter((e) => e.type === "direct_reset");
  const resetCard90d = recent90d.filter((e) => e.type === "reset_credit");

  const intervalDates = quotaReset90d.length >= 2
    ? quotaReset90d.map((e) => e.date)
    : recent90d.map((e) => e.date);
  const lastQuotaReset = eventViews.find((e) => e.type === "direct_reset" && !e.pending && e.date <= today);

  const calendarDays = buildCalendarDays(eventViews);
  const mostRecentDate = calendarDays.filter((d) => d.date <= today).at(-1)?.date ?? calendarDays.at(-1)?.date ?? null;

  return {
    empty: false,
    product,
    today,
    checkedAt: payload.checkedAt,
    pendingEvents,
    latestEvent,
    stats90d: {
      quotaResetCount: quotaReset90d.length,
      resetCardCount: resetCard90d.length,
      typicalIntervalDays: medianIntervalDays(intervalDates),
      lastQuotaResetDate: lastQuotaReset?.date ?? null,
    },
    calendarDays,
    mostRecentDate,
    latestActivity: mapActivity(payload.activities[0]),
    monitor: buildMonitorStatus(snapshot, nowMs),
    outage: payload.outage ?? null,
  };
}

export function buildDayView(
  product: ResetProductMeta,
  snapshot: SnapshotRow,
  date: string,
): ResetDayResponse {
  const events = sortEventsNewestFirst(
    snapshot.payload.events.map((e) => buildEventView(product, e)).filter((e) => e.date === date),
  );
  return {
    empty: false,
    productKey: product.key,
    date,
    events,
    latestActivity: events.length === 0 ? mapActivity(snapshot.payload.activities[0]) : null,
  };
}

export function emptyPageView(product: ResetProductMeta, nowMs: number, consecutiveFailures = 0): ResetPageResponse {
  return {
    empty: true,
    product,
    today: beijingDate(nowMs),
    checkedAt: null,
    pendingEvents: [],
    latestEvent: null,
    stats90d: {
      quotaResetCount: 0,
      resetCardCount: 0,
      typicalIntervalDays: null,
      lastQuotaResetDate: null,
    },
    calendarDays: [],
    mostRecentDate: null,
    latestActivity: null,
    monitor: {
      healthy: false,
      stale: true,
      lastAttemptAt: null,
      lastCollectedAt: null,
      lastVerifiedAt: null,
      localLastAttemptAt: null,
      localLastSuccessAt: null,
      consecutiveFailures,
    },
    outage: null,
  };
}

export function emptyDayView(product: ResetProductMeta, date: string): ResetDayResponse {
  return {
    empty: true,
    productKey: product.key,
    date,
    events: [],
    latestActivity: null,
  };
}

export function buildRecentPayload(payload: UpstreamResetPayload): UpstreamResetPayload {
  const cutoffDate = addDays(payload.today, -7);
  const recentEvents = payload.events.filter((e) => eventDateBj(e) >= cutoffDate);
  const recentActivities = payload.activities.filter((a) => safeBeijingDate(a.publishedAt, "1970-01-01") >= cutoffDate);
  return {
    ...payload,
    historyFrom: beijingIso(beijingMidnight(cutoffDate)),
    count: recentEvents.length,
    events: recentEvents,
    activities: recentActivities,
  };
}

export function formatShortMonthDay(date: string | null, locale: "zh" | "en"): string {
  if (!date) return locale === "en" ? "None" : "暂无";
  return locale === "en" ? monthDayEn(date) : monthDay(date);
}
