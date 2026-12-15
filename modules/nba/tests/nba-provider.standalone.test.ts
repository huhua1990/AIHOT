import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EspnProvider,
  computeGameScore,
  computeMarqueeScore,
  computeRecentForm,
  parseEspnGameSummary,
  parseEspnLeaders,
  parseEspnScoreboard,
  parseEspnStandings,
  toBeijingDate,
} from "../backend/providers/espn.ts";
import { NBA_TEAMS } from "../backend/teams-meta.ts";

test("teams-meta covers all 30 NBA teams with unique slugs and ids", () => {
  assert.equal(NBA_TEAMS.length, 30);
  assert.equal(new Set(NBA_TEAMS.map((t) => t.teamId)).size, 30);
  assert.equal(new Set(NBA_TEAMS.map((t) => t.slug)).size, 30);
  assert.equal(NBA_TEAMS.filter((t) => t.conference === "East").length, 15);
  assert.equal(NBA_TEAMS.filter((t) => t.conference === "West").length, 15);
});

test("toBeijingDate converts UTC tipoff into Asia/Shanghai calendar date", () => {
  assert.equal(toBeijingDate("2026-04-02T02:30:00Z"), "2026-04-02");
  assert.equal(toBeijingDate("2026-04-01T18:00:00Z"), "2026-04-02");
  assert.equal(toBeijingDate("2026-04-01T15:59:59Z"), "2026-04-01");
});

test("marquee, game excitement, and recent form helpers compute expected bounds", () => {
  const marquee = computeMarqueeScore("13", "2", 3, 1);
  assert.ok(marquee >= 85 && marquee <= 100);
  assert.equal(computeGameScore(110, 108, "scheduled", 0), null);
  const thriller = computeGameScore(128, 127, "final", 5);
  assert.ok(thriller !== null && thriller >= 90);
  assert.equal(computeRecentForm([34, 36, 33], 25), "hot");
  assert.equal(computeRecentForm([14, 16, 15], 25), "cold");
  assert.equal(computeRecentForm([24, 26, 25], 25), "normal");
});

test("ESPN parsers handle scoreboard, summary, standings, and leaders without network", async () => {
  const scoreboardPayload = {
    events: [
      {
        id: "401700001",
        date: "2026-04-02T02:30:00Z",
        season: { year: 2026, type: 2 },
        competitions: [
          {
            venue: { fullName: "Crypto.com Arena" },
            status: { period: 4, displayClock: "0:00", type: { state: "post", description: "Final" } },
            competitors: [
              {
                homeAway: "home",
                score: "118",
                linescores: [{ value: 30 }, { value: 28 }, { value: 29 }, { value: 31 }],
                team: { id: "13", abbreviation: "LAL" },
              },
              {
                homeAway: "away",
                score: "115",
                linescores: [{ value: 27 }, { value: 31 }, { value: 26 }, { value: 31 }],
                team: { id: "9", abbreviation: "GS" },
              },
            ],
          },
        ],
      },
    ],
  };

  const games = parseEspnScoreboard(scoreboardPayload);
  assert.equal(games.length, 1);
  assert.equal(games[0]!.homeTeamId, "13");
  assert.equal(games[0]!.awayTeamId, "9");
  assert.equal(games[0]!.gameDateBj, "2026-04-02");
  assert.equal(games[0]!.status, "final");
  assert.equal(games[0]!.homeScore, 118);
  assert.equal(games[0]!.awayScore, 115);
  assert.deepEqual(games[0]!.quarterScores, { home: [30, 28, 29, 31], away: [27, 31, 26, 31] });

  const summaryPayload = {
    boxscore: {
      players: [
        {
          team: { id: "13", abbreviation: "LAL" },
          statistics: [
            {
              keys: ["MIN", "FG", "3PT", "FT", "REB", "AST", "STL", "BLK", "TO", "+/-", "PTS"],
              athletes: [
                {
                  starter: true,
                  athlete: { id: "1966", displayName: "LeBron James" },
                  stats: ["36", "12-20", "3-6", "5-6", "8", "10", "1", "1", "2", "+7", "32"],
                },
                {
                  didNotPlay: true,
                  athlete: { id: "9999", displayName: "Bench DNP" },
                  stats: [],
                },
              ],
            },
          ],
        },
      ],
    },
  };
  const box = parseEspnGameSummary("401700001", summaryPayload);
  assert.equal(box.length, 1);
  assert.equal(box[0]!.pts, 32);
  assert.equal(box[0]!.starter, true);
  assert.equal(box[0]!.plusMinus, 7);

  const standingsPayload = {
    children: [
      {
        standings: {
          entries: [
            {
              team: { id: "13", abbreviation: "LAL", color: "552583" },
              stats: [
                { name: "wins", value: 48 },
                { name: "losses", value: 27 },
                { name: "winPercent", value: 0.64 },
                { name: "playoffSeed", value: 3 },
                { name: "gamesBehind", displayValue: "4.5" },
                { name: "streak", displayValue: "W3" },
                { name: "Last Ten Games", displayValue: "7-3" },
              ],
            },
          ],
        },
      },
    ],
  };
  const standings = parseEspnStandings(standingsPayload);
  assert.equal(standings.length, 1);
  assert.equal(standings[0]!.teamId, "13");
  assert.equal(standings[0]!.wins, 48);
  assert.equal(standings[0]!.confRank, 3);
  assert.equal(standings[0]!.streak, "W3");

  const leadersPayload = {
    leaders: {
      categories: [
        {
          name: "pointsPerGame",
          leaders: [
            {
              value: 28.4,
              athlete: {
                id: "1966",
                displayName: "LeBron James",
                team: { id: "13", abbreviation: "LAL" },
                position: { abbreviation: "F" },
                jersey: "23",
              },
              statistics: [
                { name: "gamesPlayed", value: 64 },
                { name: "avgRebounds", value: 7.5 },
                { name: "avgAssists", value: 8.6 },
                { name: "fieldGoalPct", value: 53.2 },
              ],
            },
          ],
        },
      ],
    },
  };
  const leaders = parseEspnLeaders(leadersPayload);
  assert.equal(leaders.length, 1);
  assert.equal(leaders[0]!.slug, "lebron-james");
  assert.equal(leaders[0]!.nameZh, "勒布朗·詹姆斯");
  assert.equal(leaders[0]!.ppg, 28.4);
  assert.equal(leaders[0]!.fgPct, 0.532);

  const provider = new EspnProvider({
    getJson: async (url) => {
      if (url.includes("/scoreboard")) return scoreboardPayload;
      if (url.includes("/summary")) return summaryPayload;
      if (url.includes("/standings")) return standingsPayload;
      if (url.includes("/leaders")) return leadersPayload;
      throw new Error(`unexpected url ${url}`);
    },
  });
  assert.equal((await provider.fetchScoreboard("20260402")).length, 1);
  assert.equal((await provider.fetchGameSummary("401700001")).length, 1);
  assert.equal((await provider.fetchStandings()).length, 1);
  assert.equal((await provider.fetchLeaders()).length, 1);
});
