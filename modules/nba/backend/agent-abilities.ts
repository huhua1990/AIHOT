import { z } from "zod";
import { beijingTime } from "@aihot/contracts/time";
import type { AgentAbility } from "@aihot/backend/modules";
import { getBuzzPage, getGamesPage, getStandingsPage } from "./queries.ts";

function formatGamesMarkdown(data: Awaited<ReturnType<typeof getGamesPage>>): string {
  const lines = [`# NBA 赛程与比分（${data.date} · 北京时间）`, ""];
  if (!data.games.length) {
    lines.push("当日暂无已同步的 NBA 比赛记录。");
    return lines.join("\n");
  }
  for (const g of data.games) {
    const score = g.awayScore !== null && g.homeScore !== null ? `${g.awayScore} : ${g.homeScore}` : `vs（${beijingTime(g.tipoffAt)} 开赛）`;
    const status = g.status === "final" ? "已结束" : g.status === "live" ? `进行中 Q${g.period ?? ""} ${g.clock ?? ""}`.trim() : "未开赛";
    lines.push(`- **${g.awayTeam.nameZh}** (${g.awayTeam.wins}-${g.awayTeam.losses}) ${score} **${g.homeTeam.nameZh}** (${g.homeTeam.wins}-${g.homeTeam.losses}) [${status}] — \`/games/${g.gameId}\``);
    const brief = g.briefs.postgame ?? g.briefs.pregame;
    if (brief) lines.push(`  - ${brief.kind === "postgame" ? "赛后复盘" : "赛前看点"}：${brief.headline}（${brief.tldr}）`);
  }
  return lines.join("\n");
}

function formatStandingsMarkdown(
  data: Awaited<ReturnType<typeof getStandingsPage>>,
  conference: "all" | "East" | "West" = "all",
): string {
  const lines = [`# NBA 东西部战绩榜${data.snapshotDate ? `（${data.snapshotDate}）` : ""}`, ""];
  const groups = conference === "East"
    ? [{ label: "东部联盟", rows: data.east }]
    : conference === "West"
      ? [{ label: "西部联盟", rows: data.west }]
      : [{ label: "东部联盟", rows: data.east }, { label: "西部联盟", rows: data.west }];

  for (const g of groups) {
    lines.push(`## ${g.label}`, "");
    for (const [idx, t] of g.rows.entries()) {
      lines.push(`${t.confRank ?? idx + 1}. **${t.nameZh}** (${t.abbr}) — ${t.wins}胜${t.losses}负（胜率 ${t.winPct.toFixed(3)}，近10场 ${t.last10 ?? "-"}，${t.streak ?? "-"}）`);
    }
    lines.push("");
  }

  if (data.powerRankings.length) {
    lines.push(`## AI 每周战力榜（${data.powerRankingsWeek}）`, "");
    for (const r of data.powerRankings) {
      lines.push(`${r.rank}. **${r.team.nameZh}** [${r.tier}] — ${r.blurbZh}${r.mvpRank ? `（MVP 候选 #${r.mvpRank}）` : ""}`);
    }
  }
  return lines.join("\n");
}

function formatBuzzMarkdown(data: Awaited<ReturnType<typeof getBuzzPage>>): string {
  const lines = ["# NBA 球迷热议与场边金句", ""];
  if (!data.debates.length) {
    lines.push("暂无进行中的球迷辩论话题。");
    return lines.join("\n");
  }
  for (const d of data.debates) {
    lines.push(`## ${d.topicTitle}（${d.debateDate}）`);
    lines.push(d.contextTldr);
    lines.push(`- 正方：${d.sideALabel}（${d.votesA} 票）— ${d.sideAArgs.join("；")}`);
    lines.push(`- 反方：${d.sideBLabel}（${d.votesB} 票）— ${d.sideBArgs.join("；")}`);
    if (d.quoteText) lines.push(`> “${d.quoteText}” —— ${d.quoteAuthor ?? "联盟人士"}`);
    lines.push("");
  }
  return lines.join("\n");
}

export const nbaAgentAbilities: AgentAbility[] = [
  {
    path: "/nba/games",
    title: "NBA 赛程与赛况速览",
    ask: "查看今日或指定日期 NBA 赛程、比分与 AI 赛前赛后简报",
    answer: async () => formatGamesMarkdown(await getGamesPage()),
    etagPrefix: "nba-games",
    cacheControl: "public, max-age=30, must-revalidate",
    mcp: {
      tool: "get_nba_games",
      use: "for today's or a given Beijing date's NBA scores, schedule and AI pregame/postgame briefs",
      description: "Read NBA games, scores and AI briefs in Chinese for today or a specified Beijing date (YYYY-MM-DD).",
      input: z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Beijing date YYYY-MM-DD (optional; defaults to today or latest game day)"),
      }),
      run: async (args) => {
        const data = await getGamesPage(typeof args.date === "string" ? args.date : undefined);
        return { text: formatGamesMarkdown(data), structured: data as unknown as Record<string, unknown> };
      },
    },
  },
  {
    path: "/nba/standings",
    title: "NBA 东西部战绩与 AI 战力榜",
    ask: "查看 NBA 东西部最新排名、胜差及每周 AI 战力榜",
    answer: async () => formatStandingsMarkdown(await getStandingsPage()),
    etagPrefix: "nba-standings",
    cacheControl: "public, max-age=300, must-revalidate",
    mcp: {
      tool: "get_nba_standings",
      use: "for NBA Eastern/Western conference standings and weekly AI power rankings",
      description: "Read NBA Eastern/Western Conference standings and latest weekly AI Power Rankings in Chinese.",
      input: z.object({
        conference: z.enum(["all", "East", "West"]).optional().describe("Optional conference filter: all, East, or West"),
      }),
      run: async (args) => {
        const conf = args.conference === "East" || args.conference === "West" ? args.conference : "all";
        const data = await getStandingsPage();
        return { text: formatStandingsMarkdown(data, conf), structured: data as unknown as Record<string, unknown> };
      },
    },
  },
  {
    path: "/nba/buzz",
    title: "NBA 球迷热议与场边金句",
    ask: "查看今天 NBA 球迷圈在吵什么、正反方观点及场边金句",
    answer: async () => formatBuzzMarkdown(await getBuzzPage()),
    etagPrefix: "nba-buzz",
    cacheControl: "public, max-age=60, must-revalidate",
    mcp: {
      tool: "get_nba_buzz",
      use: "for daily NBA fan debate topics, pro/con breakdowns and sideline quotes",
      description: "Read daily NBA fan debate breakdowns, vote counts and sideline quotes in Chinese.",
      input: z.object({}),
      run: async () => {
        const data = await getBuzzPage();
        return { text: formatBuzzMarkdown(data), structured: data as unknown as Record<string, unknown> };
      },
    },
  },
];
