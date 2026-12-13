import { z } from "zod";
import { collectionEnabled } from "@aihot/backend/config";
import { defineServerModule } from "@aihot/backend/modules";
import { siteUrl } from "@aihot/backend/publication/links";
import { LEADERBOARD_BOARDS, parseBoardKey } from "./contracts.ts";
import {
  loadLeaderboardAlerts,
  loadLeaderboardMarkdown,
  loadLeaderboardMcpResult,
  loadLeaderboardSitemapEntries,
  pruneLeaderboardSnapshots,
} from "./backend/queries.ts";
import { registerLeaderboardRoutes } from "./backend/routes.ts";
import { syncAllBoards } from "./backend/sync.ts";

const BOARD_KEYS = LEADERBOARD_BOARDS.map((b) => b.key) as [string, ...string[]];

export const leaderboardServerModule = defineServerModule({
  name: "leaderboard",
  tables: {
    leaderboard_snapshots: "bounded",
  },
  retention: (now) => pruneLeaderboardSnapshots(now),
  http: (app) => {
    registerLeaderboardRoutes(app);
  },
  schedules: [
    {
      name: "leaderboard.sync",
      cron: "*/30 * * * *",
      missed: "skip",
      when: collectionEnabled,
      run: () => syncAllBoards(),
    },
  ],
  agent: {
    abilities: [
      {
        path: "/leaderboard",
        title: "模型榜",
        ask: "大模型综合排名、编程/科研/办公/开源权重/国产模型排名与官方 API 价格",
        answer: () => loadLeaderboardMarkdown("overall"),
        etagPrefix: "agent-leaderboard",
        cacheControl: "public, max-age=300, s-maxage=300, must-revalidate",
        mcp: {
          tool: "get_leaderboard",
          use: "查大模型实测排行榜与官方 API 价格",
          description: "Read third-party AI model benchmark leaderboard rankings, scores, release dates, and official API pricing (synced from aihot.news).",
          input: z.object({
            board: z.enum(BOARD_KEYS).optional().describe("Board slice: overall, coding, reasoning, professional, knowledge, open-weights, domestic, or value"),
          }),
          run: (args) => loadLeaderboardMcpResult(parseBoardKey(typeof args.board === "string" ? args.board : "overall")),
        },
      },
    ],
    pages: [
      {
        ask: "大模型排行榜完整榜单与筛选视图",
        where: `${siteUrl("/leaderboard.md")}（网页：${siteUrl("/leaderboard")}）`,
      },
    ],
  },
  llms: () => ({
    pages: [
      `- [模型榜](${siteUrl("/leaderboard")}): 同步自 aihot.news 公开榜单的大模型实测排名与 API 价格对比（Markdown 版：${siteUrl("/leaderboard.md")}）`,
    ],
  }),
  sitemap: {
    entries: () => loadLeaderboardSitemapEntries(),
  },
  alerts: (now) => loadLeaderboardAlerts(now),
});
