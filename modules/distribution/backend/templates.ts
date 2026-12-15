import { monthDay } from "@aihot/contracts/time";
import type { V1DailyReport } from "@aihot/backend/publication/reports";
import type {
  BreakingFlashCardData,
  DailyBriefCoverCardData,
  DistributionCardSpec,
  DistributionFormat,
  DistributionGameDetail,
  DistributionGameItem,
  DistributionKind,
  DistributionStandingsData,
  PostgameScorecardCardData,
  PowerRankingsCardData,
} from "../contracts.ts";

export interface PolishResult {
  titles: string[];
  hook: string;
  closingQuestion: string;
  model: string;
}

export interface BuiltDraftContent {
  format: DistributionFormat;
  titleCandidates: string[];
  selectedTitle: string;
  bodyText: string;
  bodyHtml: string;
  hook: string;
  closingQuestion: string;
  cards: DistributionCardSpec[];
  metadata: Record<string, unknown>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Converts formatted draft plain text into clean HTML paragraphs, headings, and lists for Toutiao rich-text editing. */
export function renderBodyHtmlFromText(bodyText: string): string {
  const lines = bodyText.split(/\r?\n/);
  const html: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (/^【.+】$/.test(line) || /^📊\s/.test(line) || /^#\d+（/.test(line)) {
      closeList();
      html.push(`<h3>${escapeHtml(line)}</h3>`);
      continue;
    }
    if (line.startsWith("• ")) {
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${escapeHtml(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    html.push(`<p>${escapeHtml(line)}</p>`);
  }

  closeList();
  return html.join("\n");
}

function clipText(value: string, max: number): string {
  const chars = [...value.replace(/\s+/g, " ").trim()];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
}

export interface DailyReportTemplateInput {
  report: V1DailyReport;
  finalGames: DistributionGameItem[];
}

export interface BreakingStoryTemplateInput {
  publicId: string;
  dateBj: string;
  title: string;
  summary: string;
  latest: string | null;
  sourceCount: number;
  sourceNames: string[];
  heat: number;
  rank: number;
}

export function defaultPolishFor(
  kind: DistributionKind,
  facts: {
    dateLabel?: string;
    leadTitle?: string;
    matchup?: string;
    scoreline?: string;
    headline?: string;
    storyTitle?: string;
    weekKey?: string;
    topTeam?: string;
  },
): Omit<PolishResult, "model"> {
  if (kind === "daily_report") {
    const day = facts.dateLabel ?? "今日";
    const lead = clipText(facts.leadTitle ?? "多条重磅动态出炉", 24);
    return {
      titles: [
        `${day}NBA早报：${lead}`,
        `NBA早报｜${lead}，一文速览今日核心赛果与动态`,
        `3分钟看懂${day}NBA：${lead}`,
      ],
      hook: `早上好！${day} NBA 赛场内外消息不少，今天这份早报帮你把核心战果、伤病与交易动态一次理清。`,
      closingQuestion: "今天这波 NBA 动态里，你最关心哪支球队或哪笔操作？评论区聊聊！",
    };
  }
  if (kind === "postgame_redblack") {
    const matchup = facts.matchup ?? "焦点战";
    const score = facts.scoreline ?? "";
    const headline = clipText(facts.headline ?? `${matchup}红黑榜出炉`, 26);
    return {
      titles: [
        headline,
        `${matchup}（${score}）赛后红黑榜：谁扛起球队，谁拉胯了？`,
        `复盘${matchup}：${clipText(facts.headline ?? "胜负手在这几分钟", 20)}`,
      ],
      hook: `${matchup}刚刚打完（${score}），比赛转折点非常明显，赛后红黑榜直接给各位球迷端上来！`,
      closingQuestion: "这场球你觉得谁最该上红榜，谁最让你失望？欢迎在评论区打分！",
    };
  }
  if (kind === "breaking_story") {
    const title = clipText(facts.storyTitle ?? "NBA 突发重磅消息", 26);
    return {
      titles: [
        `突发｜${title}`,
        `NBA热点速递：${title}`,
        `多方信源跟进！${title}`,
      ],
      hook: "NBA 刚刚传出一条引发广泛讨论的重磅动态，多家媒体与记者已经连续跟进。",
      closingQuestion: "对于这件事的后续走向，你怎么看？评论区说说你的判断！",
    };
  }
  const week = facts.weekKey ?? "本周";
  const top = facts.topTeam ?? "榜首";
  return {
    titles: [
      `${week}NBA战力榜出炉：${top}领跑，多队排名大洗牌`,
      `最新NBA实力榜：${top}稳居前列，哪些黑马冲上来了？`,
      `${week}NBA战力榜全解析：争冠梯队格局正在变化`,
    ],
    hook: `${week} NBA 最新战力榜出炉！结合近期战绩、状态走势与强强对话表现，各支球队的真实含金量一目了然。`,
    closingQuestion: "这份最新战力榜你认可吗？哪支球队被低估或高估了？评论区见！",
  };
}

export function buildDailyReportDraft(
  input: DailyReportTemplateInput,
  polish: PolishResult,
): BuiltDraftContent {
  const { report, finalGames } = input;
  const dateLabel = monthDay(report.date);
  const bullets: string[] = [];

  const textLines: string[] = [polish.hook, ""];

  if (report.lead) {
    bullets.push(clipText(report.lead.title, 34));
    textLines.push(`【今日头版：${report.lead.title}】`);
    if (report.lead.leadParagraph) {
      textLines.push(report.lead.leadParagraph);
    }
    textLines.push("");
  }

  for (const section of report.sections) {
    if (!section.items.length) continue;
    textLines.push(`【${section.label}】`);
    for (const item of section.items.slice(0, 6)) {
      if (bullets.length < 4) bullets.push(clipText(item.title, 34));
      textLines.push(`• ${item.title}：${item.summary}`);
    }
    textLines.push("");
  }

  if (report.flashes.length > 0) {
    textLines.push("【场边快讯】");
    for (const flash of report.flashes.slice(0, 6)) {
      if (bullets.length < 4) bullets.push(clipText(flash.title, 34));
      textLines.push(`• ${flash.title}`);
    }
    textLines.push("");
  }

  if (finalGames.length > 0) {
    textLines.push("【已结束焦点赛果】");
    for (const game of finalGames.slice(0, 6)) {
      const scoreText = `${game.awayTeam.nameZh} ${game.awayScore ?? 0}-${game.homeScore ?? 0} ${game.homeTeam.nameZh}`;
      const briefHeadline = game.briefs.postgame?.headline ? `（${game.briefs.postgame.headline}）` : "";
      textLines.push(`• ${scoreText}${briefHeadline}`);
    }
    textLines.push("");
  }

  textLines.push(polish.closingQuestion);

  const bodyText = textLines.join("\n").trim();
  const coverData: DailyBriefCoverCardData = {
    dateBj: report.date,
    headline: polish.titles[0] ?? `${dateLabel} NBA 早报`,
    lead: report.lead?.title ?? null,
    bullets: bullets.slice(0, 4),
    gameCount: finalGames.length,
  };

  return {
    format: "article",
    titleCandidates: polish.titles,
    selectedTitle: polish.titles[0] ?? `${dateLabel} NBA 早报`,
    bodyText,
    bodyHtml: renderBodyHtmlFromText(bodyText),
    hook: polish.hook,
    closingQuestion: polish.closingQuestion,
    cards: [
      {
        key: "daily-cover",
        label: "早报封面卡",
        width: 1200,
        height: 900,
        template: "daily_brief_cover",
        data: coverData,
      },
    ],
    metadata: {
      reportDate: report.date,
      sectionCount: report.sections.length,
      finalGameCount: finalGames.length,
    },
  };
}

export function buildPostgameRedBlackDraft(
  detail: DistributionGameDetail,
  polish: PolishResult,
): BuiltDraftContent {
  const { game } = detail;
  const brief = game.briefs.postgame;
  if (!brief) {
    throw new Error(`Game ${game.gameId} has no postgame brief`);
  }
  const awayScore = game.awayScore ?? 0;
  const homeScore = game.homeScore ?? 0;
  const scoreline = `${game.awayTeam.nameZh} ${awayScore}-${homeScore} ${game.homeTeam.nameZh}`;

  const qAway = game.quarterScores.away ?? [];
  const qHome = game.quarterScores.home ?? [];
  const quarterLine =
    qAway.length > 0 && qHome.length > 0
      ? `单节比分（${game.awayTeam.abbr}在先）：${qAway.map((a, i) => `${a}-${qHome[i] ?? 0}`).join(" / ")}`
      : null;

  const redList = (brief.redBlackList.red ?? []).slice(0, 3);
  const blackList = (brief.redBlackList.black ?? []).slice(0, 3);

  const lines: string[] = [
    polish.hook,
    "",
    `🏀 ${scoreline}`,
    ...(quarterLine ? [quarterLine] : []),
    `📌 赛后速览：${brief.tldr}`,
    ...(brief.turningPoint ? [`⚡ 比赛转折点：${brief.turningPoint}`] : []),
    "",
  ];

  if (redList.length > 0) {
    lines.push("【🔴 本场红榜】");
    for (const item of redList) {
      lines.push(`• ${item.player}（${item.stats}）— ${item.reason}`);
    }
    lines.push("");
  }

  if (blackList.length > 0) {
    lines.push("【⚫ 本场黑榜】");
    for (const item of blackList) {
      lines.push(`• ${item.player}（${item.stats}）— ${item.reason}`);
    }
    lines.push("");
  }

  if (brief.fanTakeaway) {
    lines.push(`💬 场边锐评：${brief.fanTakeaway}`);
    lines.push("");
  }

  lines.push(polish.closingQuestion);
  lines.push("#NBA #NBA红黑榜 #NBA战报");

  const bodyText = lines.join("\n").trim();
  const scorecardData: PostgameScorecardCardData = {
    dateBj: game.gameDateBj,
    headline: brief.headline,
    awayTeam: {
      abbr: game.awayTeam.abbr,
      nameZh: game.awayTeam.nameZh,
      colorHex: game.awayTeam.colorHex,
      score: awayScore,
    },
    homeTeam: {
      abbr: game.homeTeam.abbr,
      nameZh: game.homeTeam.nameZh,
      colorHex: game.homeTeam.colorHex,
      score: homeScore,
    },
    quarterScores: { away: qAway, home: qHome },
    redList,
    blackList,
  };

  return {
    format: "weitoutiao",
    titleCandidates: polish.titles,
    selectedTitle: polish.titles[0] ?? brief.headline,
    bodyText,
    bodyHtml: renderBodyHtmlFromText(bodyText),
    hook: polish.hook,
    closingQuestion: polish.closingQuestion,
    cards: [
      {
        key: "postgame-scorecard",
        label: "赛后红黑榜战报卡",
        width: 1080,
        height: 1350,
        template: "postgame_scorecard",
        data: scorecardData,
      },
    ],
    metadata: {
      gameId: game.gameId,
      scoreline,
      marqueeScore: game.marqueeScore,
      gameScore: game.gameScore,
    },
  };
}

export function buildBreakingStoryDraft(
  story: BreakingStoryTemplateInput,
  polish: PolishResult,
): BuiltDraftContent {
  const sourcePreview = story.sourceNames.slice(0, 4).join("、");
  const lines: string[] = [
    polish.hook,
    "",
    `🔥 ${story.title}`,
    story.summary,
    ...(story.latest ? [`📌 最新进展：${story.latest}`] : []),
    `📡 已有 ${story.sourceCount} 家独立信源报道${sourcePreview ? `（包括 ${sourcePreview} 等）` : ""}`,
    "",
    polish.closingQuestion,
    "#NBA #NBA热点 #篮球资讯",
  ];

  const bodyText = lines.join("\n").trim();
  const cardData: BreakingFlashCardData = {
    dateBj: story.dateBj,
    kicker: "NBA 突发热点",
    headline: story.title,
    summary: story.summary,
    sourceCount: story.sourceCount,
    sourceNames: story.sourceNames.slice(0, 5),
  };

  return {
    format: "weitoutiao",
    titleCandidates: polish.titles,
    selectedTitle: polish.titles[0] ?? story.title,
    bodyText,
    bodyHtml: renderBodyHtmlFromText(bodyText),
    hook: polish.hook,
    closingQuestion: polish.closingQuestion,
    cards: [
      {
        key: "breaking-flash",
        label: "突发快讯大字报",
        width: 1080,
        height: 1080,
        template: "breaking_flash_card",
        data: cardData,
      },
    ],
    metadata: {
      storyPublicId: story.publicId,
      heat: story.heat,
      rank: story.rank,
      sourceCount: story.sourceCount,
    },
  };
}

function rankDeltaLabel(rank: number, prevRank: number | null): string {
  if (prevRank === null) return "NEW";
  const diff = prevRank - rank;
  if (diff > 0) return `↑${diff}`;
  if (diff < 0) return `↓${Math.abs(diff)}`;
  return "—";
}

export function buildWeeklyPowerRankingsDraft(
  standings: DistributionStandingsData,
  polish: PolishResult,
): BuiltDraftContent {
  const weekKey = standings.powerRankingsWeek ?? "本周";
  const rows = standings.powerRankings;
  if (!rows.length) {
    throw new Error("No power rankings rows available");
  }

  const lines: string[] = [
    polish.hook,
    "",
    `📊 ${weekKey} NBA 战力榜完整点评`,
    "",
  ];

  for (const row of rows) {
    const delta = rankDeltaLabel(row.rank, row.prevRank);
    const record = `${row.team.wins}胜${row.team.losses}负`;
    const mvpNote = row.mvpRank ? ` · MVP榜第${row.mvpRank}` : "";
    const heading = `#${row.rank}（${delta}）${row.team.nameZh}｜${record}｜${row.tier}${mvpNote}`;
    lines.push(heading);
    lines.push(row.blurbZh);
    lines.push("");
  }

  lines.push(polish.closingQuestion);

  const bodyText = lines.join("\n").trim();
  const cardData: PowerRankingsCardData = {
    weekKey,
    headline: polish.titles[0] ?? `${weekKey} NBA 周战力榜`,
    rows: rows.slice(0, 10).map((r) => ({
      rank: r.rank,
      prevRank: r.prevRank,
      teamName: r.team.nameZh,
      abbr: r.team.abbr,
      colorHex: r.team.colorHex,
      record: `${r.team.wins}-${r.team.losses}`,
      tier: r.tier,
    })),
  };

  return {
    format: "article",
    titleCandidates: polish.titles,
    selectedTitle: polish.titles[0] ?? `${weekKey} NBA 战力榜`,
    bodyText,
    bodyHtml: renderBodyHtmlFromText(bodyText),
    hook: polish.hook,
    closingQuestion: polish.closingQuestion,
    cards: [
      {
        key: "power-rankings",
        label: "周战力榜排名卡",
        width: 1080,
        height: 1440,
        template: "power_rankings_card",
        data: cardData,
      },
    ],
    metadata: {
      weekKey,
      teamCount: rows.length,
    },
  };
}
