import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { getBoss, stopBoss } from "@aihot/backend/jobs/queue";
import { installModules } from "@aihot/backend/modules";
import { buildApp } from "../../../apps/api/src/app.ts";
import {
  syncScoreboard,
  syncStandingsAndPlayers,
  upsertGameBrief,
  upsertPowerRankings,
} from "../../nba/backend/sync.ts";
import type { NbaDataProvider } from "../../nba/backend/providers/types.ts";
import { getGameDetail, getGamesPage, getStandingsPage } from "../../nba/backend/queries.ts";
import nbaServerModule from "../../nba/server.ts";
import { createDistributionServerModule } from "../server.ts";
import { generatePostgameDrafts, generateWeeklyPowerRankingsDraft } from "../backend/generate.ts";

process.env.MODEL_CALLS_ENABLED = "false";
process.env.DISTRIBUTION_ADMIN_TOKEN = "test-dist-admin-token-987654321";

const distributionServerModule = createDistributionServerModule({
  getGamesPage,
  getGameDetail,
  getStandingsPage,
});

installModules([nbaServerModule, distributionServerModule]);
const app = await buildApp();

const FIXED_DATE = "2026-04-02";

function makeProvider(): NbaDataProvider {
  return {
    async fetchScoreboard() {
      return [1, 2, 3, 4].map((n) => ({
        gameId: `dist-game-${n}`,
        season: "2025-26",
        seasonType: "regular",
        gameDateBj: FIXED_DATE,
        tipoffAt: "2026-04-02T02:30:00Z",
        status: "final" as const,
        period: 4,
        clock: "0:00",
        homeTeamId: "13",
        awayTeamId: "9",
        homeScore: 110 + n,
        awayScore: 105 + n,
        quarterScores: { home: [28, 28, 27, 27 + n], away: [25, 27, 26, 27 + n] },
        marqueeScore: 90 - n * 5,
        gameScore: 85 - n * 3,
        venue: "Crypto.com Arena",
      }));
    },
    async fetchGameSummary() {
      return [];
    },
    async fetchStandings() {
      return [
        {
          teamId: "13",
          wins: 48,
          losses: 27,
          winPct: 0.64,
          gamesBack: "3.0",
          confRank: 3,
          streak: "W4",
          last10: "8-2",
          homeRecord: "28-10",
          awayRecord: "20-17",
          logoUrl: null,
          colorHex: "#552583",
        },
        {
          teamId: "9",
          wins: 44,
          losses: 31,
          winPct: 0.587,
          gamesBack: "7.0",
          confRank: 6,
          streak: "L1",
          last10: "6-4",
          homeRecord: "24-14",
          awayRecord: "20-17",
          logoUrl: null,
          colorHex: "#1D428A",
        },
      ];
    },
    async fetchLeaders() {
      return [];
    },
  };
}

before(async () => {
  await getBoss();
  await sql`DELETE FROM distribution_drafts`;
  await sql`DELETE FROM nba_power_rankings WHERE week_key = '2026-W14'`;
  await sql`DELETE FROM nba_game_ai_briefs WHERE game_id LIKE 'dist-game-%'`;
  await sql`DELETE FROM nba_games WHERE game_id LIKE 'dist-game-%'`;

  const provider = makeProvider();
  await syncStandingsAndPlayers(provider);
  await syncScoreboard(provider, { dates: [FIXED_DATE] });
  for (const n of [1, 2, 3, 4]) {
    await upsertGameBrief({
      gameId: `dist-game-${n}`,
      kind: "postgame",
      headline: `焦点战${n}：湖人险胜勇士`,
      tldr: `第${n}场复盘摘要`,
      turningPoint: "末节关键防守",
      redBlackList: {
        red: [{ player: "勒布朗·詹姆斯", stats: "30分8板8助", reason: "末节接管" }],
        black: [{ player: "替补控卫", stats: "2分4失误", reason: "失误偏多" }],
      },
      fanTakeaway: "场边热议不断",
      model: "test",
    });
  }
  await upsertPowerRankings([
    {
      weekKey: "2026-W14",
      rank: 1,
      prevRank: 2,
      teamId: "13",
      tier: "第一梯队",
      blurbZh: "状态火热。",
      mvpRank: 2,
    },
    {
      weekKey: "2026-W14",
      rank: 2,
      prevRank: 1,
      teamId: "9",
      tier: "第二梯队",
      blurbZh: "外线手感回暖。",
      mvpRank: 5,
    },
  ]);
});

after(async () => {
  await app.close();
  await stopBoss();
  await closeDb();
});

test("postgame generation enforces daily quota cap (3/day) and idempotency", async () => {
  const fixedNow = new Date("2026-04-02T09:00:00+08:00");
  const firstRun = await generatePostgameDrafts({ now: fixedNow });
  assert.equal(firstRun.created, 3);
  assert.equal(firstRun.skipped, 1);

  // Re-running is idempotent: zero new drafts created
  const secondRun = await generatePostgameDrafts({ now: fixedNow });
  assert.equal(secondRun.created, 0);
  assert.equal(secondRun.skipped, 4);

  const powerRun = await generateWeeklyPowerRankingsDraft({ now: fixedNow });
  assert.equal(powerRun.created, 1);
});

test("admin API protects routes with 401 and supports draft lifecycle, manual generation, and PNG cards", async () => {
  const unauth = await app.inject({ method: "GET", url: "/api/admin/distribution/drafts" });
  assert.equal(unauth.statusCode, 401);

  const loginRes = await app.inject({
    method: "POST",
    url: "/api/admin/distribution/session",
    payload: { token: process.env.DISTRIBUTION_ADMIN_TOKEN },
  });
  assert.equal(loginRes.statusCode, 200);
  const setCookie = loginRes.headers["set-cookie"];
  const cookieHeader = Array.isArray(setCookie) ? setCookie[0]!.split(";")[0]! : String(setCookie).split(";")[0]!;

  const listRes = await app.inject({
    method: "GET",
    url: "/api/admin/distribution/drafts",
    headers: { cookie: cookieHeader },
  });
  assert.equal(listRes.statusCode, 200);
  assert.equal(listRes.headers["cache-control"], "private, no-store");
  const listJson = listRes.json() as {
    drafts: Array<{ id: string; sourceKey: string; kind: string; status: string; cards: Array<{ key: string }> }>;
    counts: { byStatus: Record<string, number> };
  };
  assert.equal(listJson.counts.byStatus.draft, 4);

  // Manually generate the 4th game that exceeded the automatic cap
  const genRes = await app.inject({
    method: "POST",
    url: "/api/admin/distribution/generate",
    headers: { Authorization: `Bearer ${process.env.DISTRIBUTION_ADMIN_TOKEN}` },
    payload: { kind: "postgame_redblack", targetId: "dist-game-4" },
  });
  assert.equal(genRes.statusCode, 200);
  const genJson = genRes.json() as { draft: { id: string; cards: Array<{ key: string }> }; created: boolean };
  assert.equal(genJson.created, true);

  const patchRes = await app.inject({
    method: "PATCH",
    url: `/api/admin/distribution/drafts/${genJson.draft.id}`,
    headers: { cookie: cookieHeader },
    payload: { selectedTitle: "手动编辑后的标题", status: "published" },
  });
  assert.equal(patchRes.statusCode, 200);
  const patchJson = patchRes.json() as { draft: { selectedTitle: string; status: string; publishedAt: string | null } };
  assert.equal(patchJson.draft.selectedTitle, "手动编辑后的标题");
  assert.equal(patchJson.draft.status, "published");
  assert.ok(patchJson.draft.publishedAt);

  const cardKey = genJson.draft.cards[0]!.key;
  const pngRes = await app.inject({
    method: "GET",
    url: `/api/admin/distribution/drafts/${genJson.draft.id}/cards/${cardKey}.png?download=1`,
    headers: { cookie: cookieHeader },
  });
  assert.equal(pngRes.statusCode, 200);
  assert.equal(pngRes.headers["content-type"], "image/png");
  assert.match(String(pngRes.headers["content-disposition"]), /attachment; filename="/);
  assert.equal(pngRes.rawPayload.subarray(0, 4).toString("hex"), "89504e47");

  const runsUnauth = await app.inject({ method: "GET", url: "/api/admin/distribution/runs" });
  assert.equal(runsUnauth.statusCode, 401);

  const runsRes = await app.inject({
    method: "GET",
    url: "/api/admin/distribution/runs",
    headers: { cookie: cookieHeader },
  });
  assert.equal(runsRes.statusCode, 200);
  assert.equal(runsRes.headers["cache-control"], "private, no-store");
  const runsJson = runsRes.json() as { processes: unknown[]; jobs: unknown[]; timeline: unknown[] };
  assert.ok(Array.isArray(runsJson.processes));
  assert.ok(Array.isArray(runsJson.jobs));
  assert.ok(Array.isArray(runsJson.timeline));
});
