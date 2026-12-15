import assert from "node:assert/strict";
import { test } from "node:test";
import { createDistributionSessionCookie, verifyDistributionCookie } from "../backend/auth.ts";
import { renderDistributionCardBuffer } from "../backend/cards.ts";
import {
  buildBreakingStoryDraft,
  buildDailyReportDraft,
  buildPostgameRedBlackDraft,
  buildWeeklyPowerRankingsDraft,
  defaultPolishFor,
} from "../backend/templates.ts";
import type { DistributionGameDetail, DistributionStandingsData, DistributionTeamInfo } from "../contracts.ts";

function sampleTeam(overrides: Partial<DistributionTeamInfo> & Pick<DistributionTeamInfo, "abbr" | "nameZh">): DistributionTeamInfo {
  return {
    colorHex: "#552583",
    wins: 45,
    losses: 25,
    ...overrides,
  };
}

test("distribution templates preserve exact stats/facts and omit external URLs", () => {
  const away = sampleTeam({ abbr: "GSW", nameZh: "勇士", colorHex: "#1D428A", wins: 42, losses: 28 });
  const home = sampleTeam({ abbr: "LAL", nameZh: "湖人", colorHex: "#552583", wins: 46, losses: 24 });

  const detail: DistributionGameDetail = {
    game: {
      gameId: "g-1",
      gameDateBj: "2026-12-14",
      status: "final",
      homeTeam: home,
      awayTeam: away,
      homeScore: 118,
      awayScore: 115,
      quarterScores: { away: [28, 30, 29, 28], home: [31, 27, 30, 30] },
      marqueeScore: 95,
      gameScore: 88,
      briefs: {
        postgame: {
          headline: "湖人末节逆转险胜勇士",
          tldr: "末节最后两分钟连续防成并打成关键反击，湖人主场惊险过关。",
          turningPoint: "第四节还剩 1 分 40 秒的抢断反击 2+1。",
          redBlackList: {
            red: [{ player: "勒布朗·詹姆斯", stats: "32分8板9助", reason: "末节独得12分收割比赛" }],
            black: [{ player: "德雷蒙德·格林", stats: "4分5犯规", reason: "关键时刻失误送出球权" }],
          },
          fanTakeaway: "湖勇大战永远不缺戏剧性。",
        },
      },
    },
  };

  const postgameDraft = buildPostgameRedBlackDraft(detail, {
    ...defaultPolishFor("postgame_redblack", {
      matchup: "勇士 vs 湖人",
      scoreline: "115-118",
      headline: "湖人末节逆转险胜勇士",
    }),
    model: "template",
  });

  assert.equal(postgameDraft.format, "weitoutiao");
  assert.match(postgameDraft.bodyText, /勇士 115-118 湖人/);
  assert.match(postgameDraft.bodyText, /32分8板9助/);
  assert.match(postgameDraft.bodyText, /勒布朗·詹姆斯/);
  assert.match(postgameDraft.bodyText, /德雷蒙德·格林/);
  assert.doesNotMatch(postgameDraft.bodyText, /https?:\/\//);
  assert.equal(postgameDraft.cards[0]?.template, "postgame_scorecard");

  const dailyDraft = buildDailyReportDraft(
    {
      report: {
        date: "2026-12-14",
        generatedAt: "2026-12-14T00:00:00Z",
        windowStart: "2026-12-13T00:00:00Z",
        windowEnd: "2026-12-14T00:00:00Z",
        links: { aihot: "https://example.com/daily/2026-12-14" },
        attribution: { name: "场边", url: "https://example.com" },
        lead: { title: "西部卡位战白热化", leadParagraph: "多场强强对话改变前六席位。" },
        sections: [
          {
            label: "交易与伤病",
            items: [
              {
                id: "item-1",
                title: "某全明星后卫接近复出",
                summary: "队记确认已参加完整对抗训练。",
                source: { name: "ESPN" },
                links: { aihot: null, original: "https://espn.com/1" },
                attribution: { name: "ESPN", url: "https://espn.com" },
              },
            ],
          },
        ],
        flashes: [],
        highlights: [],
      },
      finalGames: [detail.game],
    },
    { ...defaultPolishFor("daily_report", { dateLabel: "12月14日", leadTitle: "西部卡位战白热化" }), model: "template" },
  );
  assert.equal(dailyDraft.format, "article");
  assert.match(dailyDraft.bodyHtml, /<h3>【今日头版：西部卡位战白热化】<\/h3>/);
  assert.doesNotMatch(dailyDraft.bodyText, /https?:\/\//);

  const breakingDraft = buildBreakingStoryDraft(
    {
      publicId: "story-1",
      dateBj: "2026-12-14",
      title: "重磅三方交易流言升温",
      summary: "多队正在评估首轮签报价方案。",
      latest: "双方管理层已进行初步接触。",
      sourceCount: 4,
      sourceNames: ["ESPN", "The Athletic", "Shams"],
      heat: 88,
      rank: 1,
    },
    { ...defaultPolishFor("breaking_story", { storyTitle: "重磅三方交易流言升温" }), model: "template" },
  );
  assert.equal(breakingDraft.format, "weitoutiao");
  assert.match(breakingDraft.bodyText, /已有 4 家独立信源报道/);

  const standings: DistributionStandingsData = {
    powerRankingsWeek: "2026-W50",
    powerRankings: [
      {
        rank: 1,
        prevRank: 2,
        team: home,
        tier: "第一梯队",
        blurbZh: "攻防效率同步提升，关键球稳健。",
        mvpRank: 2,
      },
    ],
  };
  const powerDraft = buildWeeklyPowerRankingsDraft(standings, {
    ...defaultPolishFor("weekly_power_rankings", { weekKey: "2026-W50", topTeam: "湖人" }),
    model: "template",
  });
  assert.equal(powerDraft.format, "article");
  assert.match(powerDraft.bodyText, /#1（↑1）湖人｜46胜24负｜第一梯队/);
});

test("all 4 distribution visual cards render valid PNG buffers via satori/sharp", async () => {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const specs = [
    {
      key: "postgame-scorecard",
      label: "赛后红黑榜战报卡",
      width: 1080 as const,
      height: 1350 as const,
      template: "postgame_scorecard" as const,
      data: {
        dateBj: "2026-12-14",
        headline: "湖人末节逆转险胜勇士",
        awayTeam: { abbr: "GSW", nameZh: "勇士", colorHex: "#1D428A", score: 115 },
        homeTeam: { abbr: "LAL", nameZh: "湖人", colorHex: "#552583", score: 118 },
        quarterScores: { away: [28, 30, 29, 28], home: [31, 27, 30, 30] },
        redList: [{ player: "勒布朗·詹姆斯", stats: "32分8板9助", reason: "末节独得12分收割比赛" }],
        blackList: [{ player: "德雷蒙德·格林", stats: "4分5犯规", reason: "关键时刻失误" }],
      },
    },
    {
      key: "daily-cover",
      label: "早报封面卡",
      width: 1200 as const,
      height: 900 as const,
      template: "daily_brief_cover" as const,
      data: {
        dateBj: "2026-12-14",
        headline: "12月14日NBA早报：西部卡位战白热化",
        lead: "多场强强对话改变前六席位",
        bullets: ["湖人末节逆转勇士", "全明星后卫接近复出", "绿军连胜继续领跑东部"],
        gameCount: 6,
      },
    },
    {
      key: "breaking-flash",
      label: "突发快讯大字报",
      width: 1080 as const,
      height: 1080 as const,
      template: "breaking_flash_card" as const,
      data: {
        dateBj: "2026-12-14",
        kicker: "NBA 突发热点",
        headline: "重磅三方交易流言升温",
        summary: "多队正在评估首轮签报价方案，预计本周推进更实质性谈判。",
        sourceCount: 4,
        sourceNames: ["ESPN", "The Athletic"],
      },
    },
    {
      key: "power-rankings",
      label: "周战力榜排名卡",
      width: 1080 as const,
      height: 1440 as const,
      template: "power_rankings_card" as const,
      data: {
        weekKey: "2026-W50",
        headline: "2026-W50 NBA 战力榜出炉",
        rows: [
          { rank: 1, prevRank: 2, teamName: "湖人", abbr: "LAL", colorHex: "#552583", record: "46-24", tier: "第一梯队" },
          { rank: 2, prevRank: 1, teamName: "雷霆", abbr: "OKC", colorHex: "#007AC1", record: "50-20", tier: "第一梯队" },
          { rank: 3, prevRank: null, teamName: "骑士", abbr: "CLE", colorHex: "#860038", record: "48-22", tier: "黑马" },
        ],
      },
    },
  ];

  for (const spec of specs) {
    const buf = await renderDistributionCardBuffer(spec);
    assert.ok(buf.length > 5_000, `${spec.template} PNG should be non-trivial size (got ${buf.length})`);
    assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `${spec.template} output must start with PNG magic bytes`);
  }
});

test("HMAC distribution admin cookie verifies valid tokens and rejects tampered or expired ones", () => {
  const secret = "super-secret-distribution-token-123456";
  const now = 1_700_000_000_000;
  const setCookie = createDistributionSessionCookie(secret, false, now);
  const cookieHeader = setCookie.split(";")[0]!;

  assert.ok(verifyDistributionCookie(cookieHeader, secret, now + 60_000));
  assert.equal(verifyDistributionCookie(cookieHeader, "wrong-secret", now + 60_000), null);
  assert.equal(verifyDistributionCookie(cookieHeader, secret, now + 31 * 86_400 * 1000), null);
  assert.equal(verifyDistributionCookie(`${cookieHeader}x`, secret, now + 60_000), null);
});
