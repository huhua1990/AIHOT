import { collectionEnabled, modelCallsEnabled } from "@aihot/backend/config";
import { defineServerModule } from "@aihot/backend/modules";
import type { NbaTopicPartData } from "./contracts.ts";
import { nbaAgentAbilities } from "./backend/agent-abilities.ts";
import {
  generateDailyFanDebate,
  generateDuePostgameBriefs,
  generateDuePregameBriefs,
  generateWeeklyPowerRankings,
} from "./backend/ai.ts";
import { loadTopicNbaIndex } from "./backend/queries.ts";
import { registerNbaRoutes } from "./backend/routes.ts";
import { pruneNbaData, syncScoreboard, syncStandingsAndPlayers } from "./backend/sync.ts";

export default defineServerModule({
  name: "nba",
  http: registerNbaRoutes,
  tables: {
    nba_teams: "core",
    nba_players: "core",
    nba_games: "core",
    nba_game_player_stats: "bounded",
    nba_game_ai_briefs: "core",
    nba_standings_snapshots: "bounded",
    nba_power_rankings: "bounded",
    nba_fan_debates: "bounded",
  },
  retention: pruneNbaData,
  models: {
    nba_editorial: {
      label: "NBA 赛况与热议（赛前看点、赛后复盘红黑榜、每周战力榜、每日球迷辩论与金句）",
      env: "NBA_EDITORIAL_MODEL",
      purposes: ["nba_pregame_brief", "nba_postgame_brief", "nba_power_rankings", "nba_fan_debate"],
    },
  },
  agent: {
    abilities: nbaAgentAbilities,
    requests: [
      "GET /api/v1/agent/nba/games — 今日与指定日期 NBA 赛程、比分与 AI 复盘",
      "GET /api/v1/agent/nba/standings — 东西部实时战绩榜与每周 AI 战力榜",
      "GET /api/v1/agent/nba/buzz — 今日球迷在吵什么与场边金句",
    ],
  },
  schedules: [
    {
      name: "nba.sync_scoreboard",
      cron: "*/2 * * * *",
      run: () => syncScoreboard(),
      when: collectionEnabled,
      quietHeartbeatMs: 3600_000,
      hasWork: (r) => Number((r as { games?: number })?.games ?? 0) > 0,
    },
    {
      name: "nba.sync_standings",
      cron: "15 * * * *",
      run: () => syncStandingsAndPlayers(),
      when: collectionEnabled,
      quietHeartbeatMs: 3600_000,
      hasWork: (r) => Number((r as { teams?: number })?.teams ?? 0) > 0,
    },
    {
      name: "nba.ai_pregame",
      cron: "20 */2 * * *",
      run: () => generateDuePregameBriefs(),
      when: modelCallsEnabled,
      quietHeartbeatMs: 3600_000,
      hasWork: (r) => Number((r as { generated?: number })?.generated ?? 0) > 0,
    },
    {
      name: "nba.ai_postgame",
      cron: "*/15 * * * *",
      run: () => generateDuePostgameBriefs(),
      when: modelCallsEnabled,
      quietHeartbeatMs: 3600_000,
      hasWork: (r) => Number((r as { generated?: number })?.generated ?? 0) > 0,
    },
    {
      name: "nba.ai_power_rankings",
      cron: "30 8 * * 1",
      missed: "once",
      run: () => generateWeeklyPowerRankings(),
      when: modelCallsEnabled,
    },
    {
      name: "nba.ai_fan_debate",
      cron: "15 7,14 * * *",
      missed: "once",
      run: () => generateDailyFanDebate(),
      when: modelCallsEnabled,
    },
  ],
  topics: {
    page: {
      index: () => loadTopicNbaIndex(),
      read: ({ topic, index }) => {
        const map = index instanceof Map ? (index as Map<string, NbaTopicPartData>) : null;
        const entry = map?.get(topic.slug);
        if (!entry) return null;
        return {
          recheck: [],
          part: () => entry,
        };
      },
    },
  },
  sitemap: {
    entries: async () => [
      { loc: "/games", changefreq: "hourly", priority: 0.8 },
      { loc: "/standings", changefreq: "daily", priority: 0.8 },
      { loc: "/players", changefreq: "daily", priority: 0.7 },
      { loc: "/buzz", changefreq: "daily", priority: 0.7 },
    ],
  },
  llms: () => ({
    pages: [
      "`/games`（NBA 赛程比分与 AI 赛前赛后速览）",
      "`/standings`（NBA 东西部战绩榜与 AI 战力榜）",
      "`/players`（NBA 球星榜、伤病状态与对比 PK）",
      "`/buzz`（每日球迷热议辩论与场边金句）",
    ],
    api: [
      "`GET /api/site/nba/games?date=YYYY-MM-DD`（NBA 当日赛程与简报）",
      "`GET /api/site/nba/standings`（东西部战绩与战力榜）",
      "`GET /api/site/nba/players?q=&team=&sort=ppg`（球星筛选与排行）",
      "`GET /api/site/nba/buzz`（球迷辩论与场边金句）",
    ],
  }),
});
