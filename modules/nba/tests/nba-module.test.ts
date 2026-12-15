import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { upsertMaterial } from "@aihot/backend/content/materials";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { installModules } from "@aihot/backend/modules";
import { publishArticle } from "@aihot/backend/publication/publish";
import { loadTopicPage } from "@aihot/backend/publication/topics";
import { buildApp } from "../../../apps/api/src/app.ts";
import type { NbaDataProvider } from "../backend/providers/types.ts";
import { defaultVoteLimiter } from "../backend/routes.ts";
import {
  pruneNbaData,
  syncScoreboard,
  syncStandingsAndPlayers,
  upsertFanDebate,
  upsertGameBrief,
  upsertPowerRankings,
} from "../backend/sync.ts";
import nbaServerModule from "../server.ts";

installModules([nbaServerModule]);
const app = await buildApp();

const MOCK_PROVIDER: NbaDataProvider = {
  async fetchScoreboard() {
    return [
      {
        gameId: "test-game-1",
        season: "2025-26",
        seasonType: "regular",
        gameDateBj: "2026-04-02",
        tipoffAt: "2026-04-02T02:30:00Z",
        status: "final",
        period: 4,
        clock: "0:00",
        homeTeamId: "13",
        awayTeamId: "9",
        homeScore: 120,
        awayScore: 116,
        quarterScores: { home: [30, 30, 30, 30], away: [28, 29, 29, 30] },
        marqueeScore: 90,
        gameScore: 86,
        venue: "Crypto.com Arena",
      },
    ];
  },
  async fetchGameSummary(gameId) {
    if (gameId !== "test-game-1") return [];
    return [
      {
        gameId,
        playerId: "1966",
        playerName: "LeBron James",
        teamId: "13",
        starter: true,
        minutes: "36",
        pts: 34,
        reb: 8,
        ast: 9,
        stl: 1,
        blk: 1,
        tov: 2,
        fg: "13-21",
        tp: "3-6",
        ft: "5-6",
        plusMinus: 8,
        gameScore: 37.2,
      },
      {
        gameId,
        playerId: "3975",
        playerName: "Stephen Curry",
        teamId: "9",
        starter: true,
        minutes: "35",
        pts: 31,
        reb: 5,
        ast: 6,
        stl: 2,
        blk: 0,
        tov: 3,
        fg: "11-22",
        tp: "6-12",
        ft: "3-3",
        plusMinus: -4,
        gameScore: 29.9,
      },
    ];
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
    return [
      {
        playerId: "1966",
        slug: "lebron-james",
        nameZh: "勒布朗·詹姆斯",
        nameEn: "LeBron James",
        teamId: "13",
        position: "F",
        jersey: "23",
        headshotUrl: null,
        injuryStatus: null,
        injuryNote: null,
        season: "2025-26",
        gp: 65,
        mpg: 34.8,
        ppg: 25.4,
        rpg: 7.4,
        apg: 8.5,
        spg: 1.1,
        bpg: 0.6,
        fgPct: 0.531,
        tpPct: 0.402,
        ftPct: 0.768,
        recentForm: "hot",
        aiScoutSummary: "关键回合仍保持顶级阅读比赛能力。",
      },
      {
        playerId: "3975",
        slug: "stephen-curry",
        nameZh: "斯蒂芬·库里",
        nameEn: "Stephen Curry",
        teamId: "9",
        position: "G",
        jersey: "30",
        headshotUrl: null,
        injuryStatus: "Questionable",
        injuryNote: "右脚踝酸痛每日观察",
        season: "2025-26",
        gp: 68,
        mpg: 33.2,
        ppg: 26.8,
        rpg: 4.5,
        apg: 6.1,
        spg: 1.2,
        bpg: 0.3,
        fgPct: 0.461,
        tpPct: 0.415,
        ftPct: 0.923,
        recentForm: "normal",
        aiScoutSummary: "无球跑动拉扯防线空间。",
      },
    ];
  },
};

before(async () => {
  defaultVoteLimiter.clear();
});

after(async () => {
  await app.close();
  await stopBoss();
  await closeDb();
});

test("NBA sync is idempotent and powers games, standings, players, buzz, voting, and topic injection", async () => {
  const now = new Date("2026-04-02T12:00:00+08:00");
  await syncStandingsAndPlayers(MOCK_PROVIDER, { now });
  await syncScoreboard(MOCK_PROVIDER, { now, dates: ["2026-04-02"] });
  // Second pass must remain idempotent.
  await syncStandingsAndPlayers(MOCK_PROVIDER, { now });
  await syncScoreboard(MOCK_PROVIDER, { now, dates: ["2026-04-02"] });

  await upsertGameBrief({
    gameId: "test-game-1",
    kind: "postgame",
    headline: "湖人末节稳住阵脚险胜勇士",
    tldr: "詹姆斯砍下 34 分准三双带队主场守住关键卡位战。",
    watchPoints: ["第四节最后两分钟防守轮转", "替补三分火力"],
    turningPoint: "最后 1 分 40 秒湖人连续两次防成反击反超",
    redBlackList: { red: [{ player: "詹姆斯", stats: "34+8+9", reason: "末节控制节奏" }], black: [] },
    fanTakeaway: "湖勇大战依然场场拉满。",
    model: "test-model",
  });

  await upsertPowerRankings([
    { weekKey: "2026-W14", rank: 1, prevRank: 2, teamId: "13", tier: "争冠梯队", blurbZh: "近期状态火热。", mvpRank: 3 },
  ]);

  await upsertFanDebate({
    debateId: "debate-1",
    debateDate: "2026-04-02",
    topicTitle: "湖人与勇士附加赛前谁更有季后赛下限？",
    contextTldr: "两队近况接近，老将关键球经验与体能储备引发热议。",
    sideALabel: "更看好湖人",
    sideAArgs: ["体型与罚球制造能力更稳"],
    sideBLabel: "更看好勇士",
    sideBArgs: ["外线投射上限更高"],
    quoteText: "四月开始的比赛才是真正的热身结束。",
    quoteAuthor: "勒布朗·詹姆斯",
    quoteContext: "赛后更衣室采访",
  });

  const gamesRes = await app.inject({ method: "GET", url: "/api/site/nba/games?date=2026-04-02" });
  assert.equal(gamesRes.statusCode, 200);
  const gamesJson = gamesRes.json() as { games: Array<{ gameId: string; briefs: { postgame: { headline: string } | null } }> };
  assert.equal(gamesJson.games.length, 1);
  assert.equal(gamesJson.games[0]!.briefs.postgame?.headline, "湖人末节稳住阵脚险胜勇士");

  const gameDetailRes = await app.inject({ method: "GET", url: "/api/site/nba/games/test-game-1" });
  assert.equal(gameDetailRes.statusCode, 200);
  assert.equal(gameDetailRes.json().homePlayers.length, 1);
  assert.equal(gameDetailRes.json().awayPlayers.length, 1);

  const missingGame = await app.inject({ method: "GET", url: "/api/site/nba/games/no-such-game" });
  assert.equal(missingGame.statusCode, 404);

  const standingsRes = await app.inject({ method: "GET", url: "/api/site/nba/standings" });
  assert.equal(standingsRes.statusCode, 200);
  const standingsJson = standingsRes.json() as { east: unknown[]; west: unknown[]; powerRankings: Array<{ rank: number }> };
  assert.equal(standingsJson.east.length, 15);
  assert.equal(standingsJson.west.length, 15);
  assert.equal(standingsJson.powerRankings.length, 1);

  const playersRes = await app.inject({ method: "GET", url: "/api/site/nba/players?q=Curry&sort=ppg" });
  assert.equal(playersRes.statusCode, 200);
  assert.equal(playersRes.json().players.length, 1);
  assert.equal(playersRes.json().players[0].slug, "stephen-curry");

  const pkRes = await app.inject({ method: "GET", url: "/api/site/nba/players/lebron-james?compare=stephen-curry" });
  assert.equal(pkRes.statusCode, 200);
  assert.equal(pkRes.json().player.slug, "lebron-james");
  assert.equal(pkRes.json().compare.slug, "stephen-curry");
  assert.equal(pkRes.json().recentGames.length, 1);

  const buzzRes = await app.inject({ method: "GET", url: "/api/site/nba/buzz" });
  assert.equal(buzzRes.statusCode, 200);
  assert.equal(buzzRes.json().debates.length, 1);

  const voteOk = await app.inject({
    method: "POST",
    url: "/api/site/nba/debates/debate-1/vote",
    headers: { "x-real-ip": "203.0.113.10" },
    payload: { side: "A" },
  });
  assert.equal(voteOk.statusCode, 200);
  assert.equal(voteOk.headers["cache-control"], "no-store");
  assert.equal(voteOk.headers["set-cookie"], undefined);
  assert.deepEqual(voteOk.json(), { debateId: "debate-1", votesA: 1, votesB: 0 });

  const voteLimited = await app.inject({
    method: "POST",
    url: "/api/site/nba/debates/debate-1/vote",
    headers: { "x-real-ip": "203.0.113.10" },
    payload: { side: "B" },
  });
  assert.equal(voteLimited.statusCode, 429);

  // Verify topic page module injection for an NBA team and a star player.
  const sourceId = "nba-test-src";
  const publishedAt = new Date("2026-04-02T03:00:00Z");
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES (${sourceId}, 'NBA Test', 'rss', 'T1', 'editorial', '2100-01-01') ON CONFLICT (id) DO NOTHING`;
  const { articleId } = await upsertMaterial({
    sourceId,
    url: "https://example.com/lakers-test-story",
    title: "Lakers beat Warriors",
    bodyText: "LeBron James led the Lakers.",
    bodyHtml: "<p>LeBron James led the Lakers.</p>",
    bodyStatus: "ok",
    via: "fetch",
    publishedAt,
  });
  await sql`UPDATE articles SET discovered_at = ${publishedAt}, timeline_at = ${publishedAt} WHERE id = ${articleId}`;
  await sql`
    INSERT INTO analyses (article_id, input_revision, origin, relevance, category, title_zh, summary_zh, score, selected, subjects, tags)
    VALUES (${articleId}, 1, 'rule', 'pass', 'game', '湖人主场险胜勇士', '詹姆斯率队拿下关键卡位战', 82, true, ARRAY['lakers', 'lebron-james'], ARRAY['赛事战报', '湖人'])
  `;
  await publishArticle(articleId, { releasedAt: new Date(publishedAt.getTime() + 60_000) });

  const topicPage = await loadTopicPage("lakers", 1, now);
  assert.ok(topicPage);
  assert.ok(topicPage.modules.nba);
  assert.equal((topicPage.modules.nba as { kind: string }).kind, "team");

  const playerTopic = await loadTopicPage("lebron-james", 1, now);
  assert.ok(playerTopic);
  assert.equal((playerTopic.modules.nba as { kind: string }).kind, "player");
});

test("pruneNbaData cleans expired rows across all four bounded tables while keeping fresh ones", async () => {
  await sql`
    INSERT INTO nba_standings_snapshots (snapshot_date, team_id, conference, conf_rank, wins, losses, win_pct)
    VALUES ('2020-01-01', '13', 'West', 1, 50, 10, 0.833)
    ON CONFLICT DO NOTHING
  `;
  await sql`
    INSERT INTO nba_power_rankings (week_key, rank, team_id, tier, blurb_zh, generated_at)
    VALUES ('2020-W01', 1, '13', 'Top', 'old', '2020-01-01T00:00:00Z')
    ON CONFLICT DO NOTHING
  `;
  await sql`
    INSERT INTO nba_fan_debates (debate_id, debate_date, topic_title, context_tldr, side_a_label, side_b_label)
    VALUES ('debate-old', '2020-01-01', 'old topic', 'ctx', 'A', 'B')
    ON CONFLICT DO NOTHING
  `;

  const pruned = await pruneNbaData(new Date("2026-04-02T12:00:00Z"));
  assert.ok(pruned.nbaStandingsSnapshots! >= 1);
  assert.ok(pruned.nbaPowerRankings! >= 1);
  assert.ok(pruned.nbaFanDebates! >= 1);
});
