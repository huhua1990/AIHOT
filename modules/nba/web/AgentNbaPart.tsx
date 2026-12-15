import { L } from "@aihot/web/lib/i18n";
import type { AgentPart } from "@aihot/web/modules";

const agentNbaPart: AgentPart = {
  tools: [
    {
      name: "courtside_get_nba_games",
      does: L("查今日或指定日期 NBA 赛程比分与 AI 赛前赛后简报", "Today's or a given date's NBA scores, schedule and AI briefs"),
      ask: L("今天有哪些 NBA 重点比赛，打成什么样了？", "What are today's key NBA games and scores?"),
    },
    {
      name: "courtside_get_nba_standings",
      does: L("查 NBA 东西部排名、胜差与本周 AI 战力榜", "NBA East/West standings and weekly AI power rankings"),
      ask: L("看看东西部最新排名和本周 AI 战力榜", "Show the latest NBA conference standings and AI power rankings."),
    },
    {
      name: "courtside_get_nba_buzz",
      does: L("查今天球迷在吵什么（正反方观点与场边金句）", "Daily NBA fan debate pro/con arguments and sideline quotes"),
      ask: L("今天 NBA 球迷圈都在吵什么？", "What are NBA fans debating today?"),
    },
  ],
  api: {
    group: L("NBA 数据接口", "NBA Data"),
    rows: [
      ["/api/site/nba/games", L("当日赛程比分与简报（支持 ?date=YYYY-MM-DD）", "Daily NBA games and AI briefs (?date=YYYY-MM-DD)"), L("每 2 分钟同步", "Synced every 2m")],
      ["/api/site/nba/standings", L("东西部战绩榜与每周 AI 战力榜", "Conference standings and AI power rankings"), L("每小时同步", "Hourly sync")],
      ["/api/site/nba/players", L("球星榜单与筛选（支持 ?q=&team=&sort=）", "Player leaderboard & filtering (?q=&team=&sort=)"), L("每小时同步", "Hourly sync")],
      ["/api/site/nba/buzz", L("每日球迷辩论话题、投票数与金句", "Daily fan debates, votes, and quotes"), L("每日更新", "Updated daily")],
    ],
  },
};

export default agentNbaPart;
