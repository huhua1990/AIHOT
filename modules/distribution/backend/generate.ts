import { addDays, beijingDate, monthDay } from "@aihot/contracts/time";
import { modelCallsEnabled } from "@aihot/backend/config";
import { sql as defaultSql, type Db } from "@aihot/backend/db";
import { enqueueOn, MIN_QUEUE_DELETE_AFTER_SECONDS } from "@aihot/backend/jobs/queue";
import { defineQueue } from "@aihot/backend/modules";
import { sendAlert } from "@aihot/backend/notify/feishu";
import { v1Daily } from "@aihot/backend/publication/reports";
import { loadHot, loadStoryDetail, resolveStory } from "@aihot/backend/publication/stories";
import type {
  DistributionCandidatesResponse,
  DistributionDraftView,
  DistributionKind,
} from "../contracts.ts";
import { MAX_DAILY_BREAKING, MAX_DAILY_POSTGAME } from "./config.ts";
import { getDistributionNbaSource } from "./nba-source.ts";
import { polishDraftCopy } from "./polish.ts";
import {
  countDraftsForDay,
  existingSourceKeys,
  getDraftById,
  updateDraft,
  upsertDraft,
} from "./store.ts";
import {
  buildBreakingStoryDraft,
  buildDailyReportDraft,
  buildPostgameRedBlackDraft,
  buildWeeklyPowerRankingsDraft,
  defaultPolishFor,
  type BreakingStoryTemplateInput,
  type BuiltDraftContent,
} from "./templates.ts";

export interface GenerationSummary {
  created: number;
  skipped: number;
  reason?: string;
}

async function notifyNewDrafts(kindLabel: string, drafts: DistributionDraftView[]): Promise<void> {
  if (!drafts.length) return;
  try {
    await sendAlert(
      `场边分发工作台新增 ${drafts.length} 条${kindLabel}草稿`,
      drafts.map((d) => `• [${d.format === "article" ? "图文" : "微头条"}] ${d.selectedTitle}`),
    );
  } catch (error) {
    console.warn("[distribution] notifyNewDrafts failed:", String(error));
  }
}

async function buildDailyDraftContent(
  reportDate: string | "latest",
  opts: { usePolish: boolean; now?: Date },
): Promise<{ sourceKey: string; dateBj: string; content: BuiltDraftContent; model: string } | null> {
  const daily = await v1Daily(reportDate);
  if (!daily) return null;
  const report = daily.report;
  const gamesResp = await getDistributionNbaSource().getGamesPage(report.date, { now: opts.now });
  const finalGames = gamesResp.games.filter((g) => g.status === "final");
  const dateLabel = monthDay(report.date);
  const fallback = defaultPolishFor("daily_report", {
    dateLabel,
    leadTitle: report.lead?.title ?? report.sections[0]?.items[0]?.title,
  });

  const factsSummary = [
    `日期：${report.date}（${dateLabel}）`,
    report.lead ? `头版：${report.lead.title} — ${report.lead.leadParagraph}` : "",
    ...report.sections.slice(0, 4).map(
      (s) => `栏目「${s.label}」：${s.items.slice(0, 3).map((i) => i.title).join("；")}`,
    ),
    finalGames.length > 0
      ? `已结束赛果：${finalGames.slice(0, 5).map((g) => `${g.awayTeam.nameZh} ${g.awayScore}-${g.homeScore} ${g.homeTeam.nameZh}`).join("；")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const polish = opts.usePolish
    ? await polishDraftCopy({
        kind: "daily_report",
        subjectKey: `daily:${report.date}`,
        factsSummary,
        fallback,
      })
    : { ...fallback, model: "template" };

  return {
    sourceKey: report.date,
    dateBj: report.date,
    content: buildDailyReportDraft({ report, finalGames }, polish),
    model: polish.model,
  };
}

async function buildPostgameDraftContent(
  gameId: string,
  opts: { usePolish: boolean },
): Promise<{ sourceKey: string; dateBj: string; content: BuiltDraftContent; model: string } | null> {
  const detail = await getDistributionNbaSource().getGameDetail(gameId);
  const brief = detail?.game.briefs.postgame;
  if (!detail || !brief) return null;
  const { game } = detail;
  const matchup = `${game.awayTeam.nameZh} vs ${game.homeTeam.nameZh}`;
  const scoreline = `${game.awayTeam.nameZh} ${game.awayScore ?? 0}-${game.homeScore ?? 0} ${game.homeTeam.nameZh}`;

  const fallback = defaultPolishFor("postgame_redblack", {
    matchup,
    scoreline: `${game.awayScore ?? 0}-${game.homeScore ?? 0}`,
    headline: brief.headline,
  });

  const factsSummary = [
    `比赛：${scoreline}（${game.gameDateBj}）`,
    `赛后标题：${brief.headline}`,
    `赛后速览：${brief.tldr}`,
    brief.turningPoint ? `转折点：${brief.turningPoint}` : "",
    `红榜：${(brief.redBlackList.red ?? []).map((r) => `${r.player}(${r.stats})`).join("、")}`,
    `黑榜：${(brief.redBlackList.black ?? []).map((b) => `${b.player}(${b.stats})`).join("、")}`,
  ]
    .filter(Boolean)
    .join("\n");

  const polish = opts.usePolish
    ? await polishDraftCopy({
        kind: "postgame_redblack",
        subjectKey: `game:${game.gameId}`,
        factsSummary,
        fallback,
      })
    : { ...fallback, model: "template" };

  return {
    sourceKey: game.gameId,
    dateBj: game.gameDateBj,
    content: buildPostgameRedBlackDraft(detail, polish),
    model: polish.model,
  };
}

async function loadBreakingStoryInput(
  publicId: string,
  now: Date,
): Promise<BreakingStoryTemplateInput | null> {
  const hot = await loadHot();
  const entry = hot.entries.find((e) => e.story.publicId === publicId);
  if (entry) {
    return {
      publicId: entry.story.publicId,
      dateBj: beijingDate(now),
      title: entry.story.title,
      summary: entry.summary ?? entry.latest ?? entry.story.title,
      latest: entry.latest,
      sourceCount: entry.sourceCount,
      sourceNames: entry.sourceNames,
      heat: entry.heat,
      rank: entry.rank,
    };
  }
  const lookup = await resolveStory(publicId);
  if (lookup.kind === "not_found") return null;
  const detail = await loadStoryDetail(lookup.storyId, now);
  if (!detail) return null;
  const sourceNames = [...new Set(detail.timeline.map((r) => r.source.name))];
  return {
    publicId: detail.publicId,
    dateBj: beijingDate(now),
    title: detail.title,
    summary: detail.digest ?? detail.summary ?? detail.timeline[0]?.summary ?? detail.title,
    latest: detail.developments[0]?.title ?? detail.timeline[0]?.title ?? null,
    sourceCount: sourceNames.length || 1,
    sourceNames,
    heat: detail.whyHot.participants48h,
    rank: detail.whyHot.rank ?? 99,
  };
}

async function buildBreakingDraftContent(
  publicId: string,
  opts: { usePolish: boolean; now?: Date },
): Promise<{ sourceKey: string; dateBj: string; content: BuiltDraftContent; model: string } | null> {
  const now = opts.now ?? new Date();
  const story = await loadBreakingStoryInput(publicId, now);
  if (!story) return null;

  const fallback = defaultPolishFor("breaking_story", { storyTitle: story.title });
  const factsSummary = [
    `事件标题：${story.title}`,
    `事件摘要：${story.summary}`,
    story.latest ? `最新进展：${story.latest}` : "",
    `独立信源数：${story.sourceCount}（${story.sourceNames.slice(0, 4).join("、")}）`,
  ]
    .filter(Boolean)
    .join("\n");

  const polish = opts.usePolish
    ? await polishDraftCopy({
        kind: "breaking_story",
        subjectKey: `story:${story.publicId}`,
        factsSummary,
        fallback,
      })
    : { ...fallback, model: "template" };

  return {
    sourceKey: story.publicId,
    dateBj: story.dateBj,
    content: buildBreakingStoryDraft(story, polish),
    model: polish.model,
  };
}

async function buildPowerRankingsDraftContent(
  opts: { usePolish: boolean; now?: Date },
): Promise<{ sourceKey: string; dateBj: string; content: BuiltDraftContent; model: string } | null> {
  const standings = await getDistributionNbaSource().getStandingsPage();
  if (!standings.powerRankingsWeek || !standings.powerRankings.length) return null;
  const weekKey = standings.powerRankingsWeek;
  const topTeam = standings.powerRankings[0]?.team.nameZh ?? "";
  const fallback = defaultPolishFor("weekly_power_rankings", { weekKey, topTeam });

  const factsSummary = [
    `周期：${weekKey}`,
    ...standings.powerRankings.slice(0, 10).map(
      (r) => `#${r.rank} ${r.team.nameZh} (${r.team.wins}-${r.team.losses}, ${r.tier})：${r.blurbZh}`,
    ),
  ].join("\n");

  const polish = opts.usePolish
    ? await polishDraftCopy({
        kind: "weekly_power_rankings",
        subjectKey: `power:${weekKey}`,
        factsSummary,
        fallback,
      })
    : { ...fallback, model: "template" };

  return {
    sourceKey: weekKey,
    dateBj: beijingDate(opts.now ?? new Date()),
    content: buildWeeklyPowerRankingsDraft(standings, polish),
    model: polish.model,
  };
}

export const polishQueue = defineQueue<{ draftId: string }>({
  name: "distribution.polish",
  options: {
    notify: true,
    policy: "short",
    retryLimit: 2,
    retryDelay: 30,
    expireInSeconds: 300,
    deleteAfterSeconds: MIN_QUEUE_DELETE_AFTER_SECONDS,
  },
  worker: { batchSize: 1, pollingIntervalSeconds: 5 },
  run: async (items) => {
    let polished = 0;
    for (const item of items) {
      const draft = await getDraftById(item.draftId);
      if (!draft || draft.status !== "draft" || (draft.model && draft.model !== "template")) {
        continue;
      }
      let rebuilt: { content: BuiltDraftContent; model: string } | null = null;
      if (draft.kind === "daily_report") {
        rebuilt = await buildDailyDraftContent(draft.sourceKey, { usePolish: true });
      } else if (draft.kind === "postgame_redblack") {
        rebuilt = await buildPostgameDraftContent(draft.sourceKey, { usePolish: true });
      } else if (draft.kind === "breaking_story") {
        rebuilt = await buildBreakingDraftContent(draft.sourceKey, { usePolish: true });
      } else if (draft.kind === "weekly_power_rankings") {
        rebuilt = await buildPowerRankingsDraftContent({ usePolish: true });
      }
      if (!rebuilt || rebuilt.model === "template") continue;

      await updateDraft(draft.id, {
        titleCandidates: rebuilt.content.titleCandidates,
        selectedTitle: rebuilt.content.selectedTitle,
        bodyText: rebuilt.content.bodyText,
        hook: rebuilt.content.hook,
        closingQuestion: rebuilt.content.closingQuestion,
        cards: rebuilt.content.cards,
        model: rebuilt.model,
      });
      polished++;
    }
    return { polished };
  },
});

export async function generateDailyReportDraft(opts: { now?: Date; db?: Db } = {}): Promise<GenerationSummary> {
  const built = await buildDailyDraftContent("latest", { usePolish: true, now: opts.now });
  if (!built) return { created: 0, skipped: 0, reason: "no_daily_report" };

  const { draft, created } = await upsertDraft(
    {
      platform: "toutiao",
      kind: "daily_report",
      sourceKey: built.sourceKey,
      dateBj: built.dateBj,
      ...built.content,
      model: built.model,
    },
    { db: opts.db },
  );
  if (created) await notifyNewDrafts("每日早报", [draft]);
  return { created: created ? 1 : 0, skipped: created ? 0 : 1 };
}

export async function generatePostgameDrafts(
  opts: { now?: Date; db?: Db; maxPerDay?: number } = {},
): Promise<GenerationSummary> {
  const now = opts.now ?? new Date();
  const db = opts.db ?? defaultSql;
  const todayBj = beijingDate(now);
  const yesterdayBj = addDays(todayBj, -1);
  const maxPerDay = opts.maxPerDay ?? MAX_DAILY_POSTGAME;
  const nba = getDistributionNbaSource();

  const [todayPage, yesterdayPage] = await Promise.all([
    nba.getGamesPage(todayBj, { now }),
    nba.getGamesPage(yesterdayBj, { now }),
  ]);

  const allGames = [...todayPage.games, ...yesterdayPage.games];
  const uniqueById = new Map(allGames.map((g) => [g.gameId, g]));
  const eligible = [...uniqueById.values()]
    .filter((g) => g.status === "final" && g.briefs.postgame !== null)
    .sort((a, b) => Math.max(b.marqueeScore, b.gameScore ?? 0) - Math.max(a.marqueeScore, a.gameScore ?? 0));

  if (!eligible.length) return { created: 0, skipped: 0, reason: "no_final_games" };

  const existing = await existingSourceKeys(
    "toutiao",
    "postgame_redblack",
    eligible.map((g) => g.gameId),
    db,
  );
  const dayCounts = new Map<string, number>();
  const getDayCount = async (dateBj: string) => {
    const cached = dayCounts.get(dateBj);
    if (cached !== undefined) return cached;
    const count = await countDraftsForDay("toutiao", "postgame_redblack", dateBj, db);
    dayCounts.set(dateBj, count);
    return count;
  };

  let created = 0;
  let skipped = 0;
  const createdDrafts: DistributionDraftView[] = [];

  for (const game of eligible) {
    if (existing.has(game.gameId)) {
      skipped++;
      continue;
    }
    const used = await getDayCount(game.gameDateBj);
    if (used >= maxPerDay) {
      skipped++;
      continue;
    }
    const built = await buildPostgameDraftContent(game.gameId, { usePolish: true });
    if (!built) {
      skipped++;
      continue;
    }
    const res = await upsertDraft(
      {
        platform: "toutiao",
        kind: "postgame_redblack",
        sourceKey: built.sourceKey,
        dateBj: built.dateBj,
        ...built.content,
        model: built.model,
      },
      { db },
    );
    if (res.created) {
      created++;
      createdDrafts.push(res.draft);
      dayCounts.set(game.gameDateBj, used + 1);
    } else {
      skipped++;
    }
  }

  if (createdDrafts.length) await notifyNewDrafts("赛后红黑榜", createdDrafts);
  return { created, skipped };
}

export async function generateBreakingStoryDrafts(
  opts: { now?: Date; db?: Db; maxPerDay?: number } = {},
): Promise<GenerationSummary> {
  const now = opts.now ?? new Date();
  const db = opts.db ?? defaultSql;
  const todayBj = beijingDate(now);
  const maxPerDay = opts.maxPerDay ?? MAX_DAILY_BREAKING;

  const hot = await loadHot();
  const candidates = hot.entries.filter((e) => e.sourceCount >= 2 || e.rank <= 3).slice(0, 8);
  if (!candidates.length) return { created: 0, skipped: 0, reason: "no_hot_stories" };

  let usedToday = await countDraftsForDay("toutiao", "breaking_story", todayBj, db);
  if (usedToday >= maxPerDay) {
    return { created: 0, skipped: candidates.length, reason: "daily_cap_reached" };
  }

  const existing = await existingSourceKeys(
    "toutiao",
    "breaking_story",
    candidates.map((c) => c.story.publicId),
    db,
  );

  let created = 0;
  let skipped = 0;
  const createdDrafts: DistributionDraftView[] = [];

  for (const entry of candidates) {
    if (usedToday >= maxPerDay || existing.has(entry.story.publicId)) {
      skipped++;
      continue;
    }
    const built = await buildBreakingDraftContent(entry.story.publicId, { usePolish: true, now });
    if (!built) {
      skipped++;
      continue;
    }
    const res = await upsertDraft(
      {
        platform: "toutiao",
        kind: "breaking_story",
        sourceKey: built.sourceKey,
        dateBj: built.dateBj,
        ...built.content,
        model: built.model,
      },
      { db },
    );
    if (res.created) {
      created++;
      usedToday++;
      createdDrafts.push(res.draft);
    } else {
      skipped++;
    }
  }

  if (createdDrafts.length) await notifyNewDrafts("突发快讯", createdDrafts);
  return { created, skipped };
}

export async function generateWeeklyPowerRankingsDraft(
  opts: { now?: Date; db?: Db } = {},
): Promise<GenerationSummary> {
  const built = await buildPowerRankingsDraftContent({ usePolish: true, now: opts.now });
  if (!built) return { created: 0, skipped: 0, reason: "no_power_rankings" };

  const { draft, created } = await upsertDraft(
    {
      platform: "toutiao",
      kind: "weekly_power_rankings",
      sourceKey: built.sourceKey,
      dateBj: built.dateBj,
      ...built.content,
      model: built.model,
    },
    { db: opts.db },
  );
  if (created) await notifyNewDrafts("每周战力榜", [draft]);
  return { created: created ? 1 : 0, skipped: created ? 0 : 1 };
}

export async function listDistributionCandidates(
  opts: { now?: Date; db?: Db } = {},
): Promise<DistributionCandidatesResponse> {
  const now = opts.now ?? new Date();
  const db = opts.db ?? defaultSql;
  const todayBj = beijingDate(now);
  const yesterdayBj = addDays(todayBj, -1);
  const nba = getDistributionNbaSource();

  const [daily, standings, todayGames, yesterdayGames, hot] = await Promise.all([
    v1Daily("latest"),
    nba.getStandingsPage(),
    nba.getGamesPage(todayBj, { now }),
    nba.getGamesPage(yesterdayBj, { now }),
    loadHot(),
  ]);

  const games = [...todayGames.games, ...yesterdayGames.games]
    .filter((g) => g.status === "final" && g.briefs.postgame !== null)
    .slice(0, 12);
  const stories = hot.entries.slice(0, 12);

  const [dailyKeys, powerKeys, gameKeys, storyKeys] = await Promise.all([
    daily ? existingSourceKeys("toutiao", "daily_report", [daily.report.date], db) : Promise.resolve(new Set<string>()),
    standings.powerRankingsWeek
      ? existingSourceKeys("toutiao", "weekly_power_rankings", [standings.powerRankingsWeek], db)
      : Promise.resolve(new Set<string>()),
    existingSourceKeys("toutiao", "postgame_redblack", games.map((g) => g.gameId), db),
    existingSourceKeys("toutiao", "breaking_story", stories.map((s) => s.story.publicId), db),
  ]);

  return {
    dailyReport: daily
      ? {
          date: daily.report.date,
          title: daily.report.lead?.title ?? `${monthDay(daily.report.date)} NBA 早报`,
          hasDraft: dailyKeys.has(daily.report.date),
        }
      : null,
    powerRankings: standings.powerRankingsWeek && standings.powerRankings.length
      ? {
          weekKey: standings.powerRankingsWeek,
          teamCount: standings.powerRankings.length,
          hasDraft: powerKeys.has(standings.powerRankingsWeek),
        }
      : null,
    games: games.map((g) => ({
      gameId: g.gameId,
      dateBj: g.gameDateBj,
      matchup: `${g.awayTeam.nameZh} vs ${g.homeTeam.nameZh}`,
      scoreline: `${g.awayScore ?? 0}-${g.homeScore ?? 0}`,
      headline: g.briefs.postgame!.headline,
      marqueeScore: g.marqueeScore,
      gameScore: g.gameScore,
      hasDraft: gameKeys.has(g.gameId),
    })),
    stories: stories.map((s) => ({
      publicId: s.story.publicId,
      title: s.story.title,
      summary: s.summary,
      sourceCount: s.sourceCount,
      heat: s.heat,
      rank: s.rank,
      hasDraft: storyKeys.has(s.story.publicId),
    })),
  };
}

/**
 * Manual generation triggered from the Admin Workbench HTTP API.
 * Strictly zero LLM calls inside the API process: creates the deterministic template draft immediately,
 * and if `modelCallsEnabled()` is true, enqueues async worker polishing onto `polishQueue`.
 */
export async function generateDraftManually(
  input: { kind: DistributionKind; targetId?: string; force?: boolean },
  opts: { now?: Date; db?: Db; enqueuePolish?: boolean } = {},
): Promise<{ draft: DistributionDraftView; created: boolean; queuedPolish: boolean } | null> {
  const now = opts.now ?? new Date();
  const db = opts.db ?? defaultSql;

  let built: { sourceKey: string; dateBj: string; content: BuiltDraftContent; model: string } | null = null;
  if (input.kind === "daily_report") {
    built = await buildDailyDraftContent(input.targetId || "latest", { usePolish: false, now });
  } else if (input.kind === "postgame_redblack") {
    if (!input.targetId) return null;
    built = await buildPostgameDraftContent(input.targetId, { usePolish: false });
  } else if (input.kind === "breaking_story") {
    if (!input.targetId) return null;
    built = await buildBreakingDraftContent(input.targetId, { usePolish: false, now });
  } else if (input.kind === "weekly_power_rankings") {
    built = await buildPowerRankingsDraftContent({ usePolish: false, now });
  }

  if (!built) return null;

  const { draft, created } = await upsertDraft(
    {
      platform: "toutiao",
      kind: input.kind,
      sourceKey: built.sourceKey,
      dateBj: built.dateBj,
      ...built.content,
      model: built.model,
    },
    { force: Boolean(input.force), db },
  );

  let queuedPolish = false;
  if (opts.enqueuePolish !== false && modelCallsEnabled() && (created || input.force) && draft.model === "template") {
    try {
      await enqueueOn(polishQueue, { draftId: draft.id }, { singletonKey: `polish:${draft.id}` });
      queuedPolish = true;
    } catch {
      // Queue unavailable (e.g. standalone API test without pg-boss); template draft is already saved.
    }
  }

  return { draft, created, queuedPolish };
}
