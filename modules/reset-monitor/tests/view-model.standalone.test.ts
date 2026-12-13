import assert from "node:assert/strict";
import { test } from "node:test";
import { RESET_PRODUCT_MAP } from "../contracts.ts";
import { renderResetMarkdown } from "../backend/markdown.ts";
import type { SnapshotRow } from "../backend/sync.ts";
import { buildDayView, buildEventView, buildPageView, buildRecentPayload, emptyPageView, isValidCalendarDate } from "../backend/view-model.ts";
import { CODEX_SAMPLE } from "./fixtures/sample-payloads.ts";

const CODEX = RESET_PRODUCT_MAP.codex;
const NOW_MS = Date.parse("2026-12-13T17:35:00.000+08:00");

function makeSnapshot(): SnapshotRow {
  return {
    product_key: "codex",
    schema_version: 1,
    etag: 'W/"codex-v1"',
    payload: CODEX_SAMPLE,
    upstream_checked_at: new Date("2026-12-13T17:32:00.056+08:00"),
    last_attempt_at: new Date("2026-12-13T17:34:00.000+08:00"),
    last_success_at: new Date("2026-12-13T17:34:00.000+08:00"),
    consecutive_failures: 0,
    last_error: null,
    updated_at: new Date("2026-12-13T17:34:00.000+08:00"),
  };
}

test("buildPageView computes 90-day counts, median interval, pending vs latest, and calendar badges", () => {
  const page = buildPageView(CODEX, makeSnapshot(), NOW_MS);
  assert.equal(page.empty, false);
  assert.equal(page.today, "2026-12-13");
  assert.equal(page.pendingEvents.length, 1);
  assert.equal(page.pendingEvents[0]?.id, "reset-pending-1");
  assert.equal(page.latestEvent?.id, "reset-2131494304573215049-1-1");
  assert.equal(page.latestEvent?.primaryPost?.stageEn, "Confirmed");
  assert.equal(page.latestEvent?.relatedPosts.length, 1);
  // In 90-day window (2026-09-15..2026-12-13): 2026-12-12 + 2026-12-10 direct_resets = 2, 2026-11-25 reset_credit = 1.
  // reset-pending-1 has schedule 2026-12-14 (> today) and reset-old-1 is 2026-08-01 (< cutoff).
  assert.equal(page.stats90d.quotaResetCount, 2);
  assert.equal(page.stats90d.resetCardCount, 1);
  assert.equal(page.stats90d.typicalIntervalDays, 2);
  assert.equal(page.stats90d.lastQuotaResetDate, "2026-12-12");
  assert.equal(page.mostRecentDate, "2026-12-12");
  assert.equal(page.monitor.healthy, true);

  const nov25 = page.calendarDays.find((d) => d.date === "2026-11-25");
  assert.deepEqual(nov25?.badges, [{ kind: "estimated", labelZh: "推算发卡", labelEn: "Est. Card" }]);
});

test("buildDayView splits primary confirmation post and related announcement posts", () => {
  const day = buildDayView(CODEX, makeSnapshot(), "2026-12-12");
  assert.equal(day.events.length, 1);
  const ev = day.events[0]!;
  assert.equal(ev.primaryPost?.id, "2131602423676641488");
  assert.equal(ev.primaryPost?.context.length, 1);
  assert.equal(ev.relatedPosts.length, 1);
  assert.equal(ev.relatedPosts[0]?.id, "2131494304573215049");

  const emptyDay = buildDayView(CODEX, makeSnapshot(), "2026-12-13");
  assert.equal(emptyDay.events.length, 0);
  assert.equal(emptyDay.latestActivity?.id, "2131799997092106336");
});

test("buildRecentPayload filters events to last 7 days with Asia/Shanghai historyFrom", () => {
  const recent = buildRecentPayload(CODEX_SAMPLE);
  assert.equal(recent.historyFrom, "2026-12-06T00:00:00.000+08:00");
  assert.equal(recent.count, 3);
  assert.deepEqual(recent.events.map((e) => e.id), [
    "reset-pending-1",
    "reset-2131494304573215049-1-1",
    "reset-dec-10",
  ]);
});

test("isValidCalendarDate validates leap years and rejects invalid dates", () => {
  assert.equal(isValidCalendarDate("2026-12-13"), true);
  assert.equal(isValidCalendarDate("2024-02-29"), true);
  assert.equal(isValidCalendarDate("2026-02-29"), false);
  assert.equal(isValidCalendarDate("2026-02-30"), false);
  assert.equal(isValidCalendarDate("2026-13-01"), false);
});

test("renderResetMarkdown renders both empty state and populated state with source attribution", () => {
  const emptyMd = renderResetMarkdown(emptyPageView(CODEX, NOW_MS), [], "https://example.org/codex-reset");
  assert.match(emptyMd, /暂未完成首次数据同步/);

  const page = buildPageView(CODEX, makeSnapshot(), NOW_MS);
  const recentEvents = buildRecentPayload(CODEX_SAMPLE).events.map((e) => buildEventView(CODEX, e));
  const md = renderResetMarkdown(page, recentEvents, "https://example.org/codex-reset");
  assert.match(md, /近 90 天额度重置 2 次、发重置卡 1 次/);
  assert.match(md, /正在等待生效的预告/);
  assert.match(md, /aihot\.news 公开 API/);
});
