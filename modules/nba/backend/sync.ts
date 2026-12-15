import { sql as defaultSql, type Db } from "@aihot/backend/db";
import type { NbaGameBriefRedBlackItem } from "../contracts.ts";
import { EspnProvider, computeRecentForm, toBeijingDate, toCompactYmd } from "./providers/espn.ts";
import type { NbaDataProvider } from "./providers/types.ts";
import { NBA_TEAMS, currentNbaSeasonLabel, starPlayerMetaForName } from "./teams-meta.ts";

export interface SyncScoreboardResult {
  games: number;
  boxRows: number;
}

export interface SyncStandingsResult {
  teams: number;
  players: number;
}

/** Seed or refresh canonical 30 NBA team rows idempotently so team FKs always hold. */
export async function ensureTeamsSeeded(db: Db = defaultSql): Promise<void> {
  for (const t of NBA_TEAMS) {
    await db`
      INSERT INTO nba_teams (team_id, abbr, slug, name_zh, name_en, conference, division, logo_url, color_hex)
      VALUES (${t.teamId}, ${t.abbr}, ${t.slug}, ${t.nameZh}, ${t.nameEn}, ${t.conference}, ${t.division}, ${t.logoUrl}, ${t.colorHex})
      ON CONFLICT (team_id) DO UPDATE SET
        abbr = EXCLUDED.abbr,
        slug = EXCLUDED.slug,
        name_zh = EXCLUDED.name_zh,
        name_en = EXCLUDED.name_en,
        conference = EXCLUDED.conference,
        division = EXCLUDED.division,
        logo_url = COALESCE(nba_teams.logo_url, EXCLUDED.logo_url),
        color_hex = COALESCE(nba_teams.color_hex, EXCLUDED.color_hex)
    `;
  }
}

/** Sync yesterday and today (Beijing time) games and box scores for live/final games. */
export async function syncScoreboard(
  provider: NbaDataProvider = new EspnProvider(),
  opts: { now?: Date; sql?: Db; dates?: string[] } = {},
): Promise<SyncScoreboardResult> {
  const db = opts.sql ?? defaultSql;
  const now = opts.now ?? new Date();
  await ensureTeamsSeeded(db);

  const todayBj = toBeijingDate(now);
  const yesterdayBj = toBeijingDate(new Date(now.getTime() - 86_400_000));
  const dates = opts.dates ?? [yesterdayBj, todayBj];

  let totalGames = 0;
  let totalBoxRows = 0;
  const touchedPlayers = new Set<string>();

  for (const dateStr of dates) {
    const games = await provider.fetchScoreboard(toCompactYmd(dateStr));
    for (const g of games) {
      totalGames++;
      await db`
        INSERT INTO nba_games (
          game_id, season, season_type, game_date_bj, tipoff_at, status, period, clock,
          home_team_id, away_team_id, home_score, away_score, quarter_scores, marquee_score, game_score, venue, updated_at
        )
        VALUES (
          ${g.gameId}, ${g.season}, ${g.seasonType}, ${g.gameDateBj}::date, ${g.tipoffAt}::timestamptz,
          ${g.status}, ${g.period}, ${g.clock}, ${g.homeTeamId}, ${g.awayTeamId},
          ${g.homeScore}, ${g.awayScore}, ${db.json(g.quarterScores as never)}, ${g.marqueeScore}, ${g.gameScore}, ${g.venue}, now()
        )
        ON CONFLICT (game_id) DO UPDATE SET
          season = EXCLUDED.season,
          season_type = EXCLUDED.season_type,
          game_date_bj = EXCLUDED.game_date_bj,
          tipoff_at = EXCLUDED.tipoff_at,
          status = EXCLUDED.status,
          period = EXCLUDED.period,
          clock = EXCLUDED.clock,
          home_score = EXCLUDED.home_score,
          away_score = EXCLUDED.away_score,
          quarter_scores = EXCLUDED.quarter_scores,
          marquee_score = EXCLUDED.marquee_score,
          game_score = EXCLUDED.game_score,
          venue = COALESCE(EXCLUDED.venue, nba_games.venue),
          updated_at = now()
      `;

      if (g.status === "final" || g.status === "live") {
        const boxes = await provider.fetchGameSummary(g.gameId);
        for (const box of boxes) {
          totalBoxRows++;
          touchedPlayers.add(box.playerId);
          const star = starPlayerMetaForName(box.playerName);
          await db`
            INSERT INTO nba_players (player_id, slug, name_zh, name_en, team_id, season, updated_at)
            VALUES (${box.playerId}, ${star?.slug ?? null}, ${star?.nameZh ?? box.playerName}, ${box.playerName}, ${box.teamId}, ${g.season}, now())
            ON CONFLICT (player_id) DO UPDATE SET
              team_id = COALESCE(EXCLUDED.team_id, nba_players.team_id),
              updated_at = now()
          `;
          await db`
            INSERT INTO nba_game_player_stats (
              game_id, player_id, player_name, team_id, starter, minutes, pts, reb, ast, stl, blk, tov,
              fg, tp, ft, plus_minus, game_score
            )
            VALUES (
              ${box.gameId}, ${box.playerId}, ${box.playerName}, ${box.teamId}, ${box.starter}, ${box.minutes},
              ${box.pts}, ${box.reb}, ${box.ast}, ${box.stl}, ${box.blk}, ${box.tov},
              ${box.fg}, ${box.tp}, ${box.ft}, ${box.plusMinus}, ${box.gameScore}
            )
            ON CONFLICT (game_id, player_id) DO UPDATE SET
              player_name = EXCLUDED.player_name,
              team_id = EXCLUDED.team_id,
              starter = EXCLUDED.starter,
              minutes = EXCLUDED.minutes,
              pts = EXCLUDED.pts,
              reb = EXCLUDED.reb,
              ast = EXCLUDED.ast,
              stl = EXCLUDED.stl,
              blk = EXCLUDED.blk,
              tov = EXCLUDED.tov,
              fg = EXCLUDED.fg,
              tp = EXCLUDED.tp,
              ft = EXCLUDED.ft,
              plus_minus = EXCLUDED.plus_minus,
              game_score = EXCLUDED.game_score
          `;
        }
      }
    }
  }

  for (const playerId of touchedPlayers) {
    const [playerRow] = await db<Array<{ ppg: number | null }>>`
      SELECT ppg::float AS ppg FROM nba_players WHERE player_id = ${playerId}
    `;
    if (!playerRow || playerRow.ppg === null) continue;
    const recent = await db<Array<{ pts: number }>>`
      SELECT gps.pts
      FROM nba_game_player_stats gps
      JOIN nba_games g ON g.game_id = gps.game_id
      WHERE gps.player_id = ${playerId} AND g.status = 'final'
      ORDER BY g.game_date_bj DESC, g.tipoff_at DESC
      LIMIT 5
    `;
    if (recent.length > 0) {
      const form = computeRecentForm(recent.map((r) => r.pts), playerRow.ppg);
      await db`UPDATE nba_players SET recent_form = ${form}, updated_at = now() WHERE player_id = ${playerId}`;
    }
  }

  return { games: totalGames, boxRows: totalBoxRows };
}

/** Sync East/West standings snapshots and season player leaders. */
export async function syncStandingsAndPlayers(
  provider: NbaDataProvider = new EspnProvider(),
  opts: { now?: Date; sql?: Db } = {},
): Promise<SyncStandingsResult> {
  const db = opts.sql ?? defaultSql;
  const now = opts.now ?? new Date();
  await ensureTeamsSeeded(db);

  const snapshotDate = toBeijingDate(now);
  const standings = await provider.fetchStandings();

  for (const row of standings) {
    const updated = await db<Array<{ conference: string }>>`
      UPDATE nba_teams SET
        wins = ${row.wins},
        losses = ${row.losses},
        win_pct = ${row.winPct},
        games_back = ${row.gamesBack},
        conf_rank = ${row.confRank},
        streak = ${row.streak},
        last_10 = ${row.last10},
        home_record = ${row.homeRecord},
        away_record = ${row.awayRecord},
        logo_url = COALESCE(${row.logoUrl}, logo_url),
        color_hex = COALESCE(${row.colorHex}, color_hex),
        updated_at = now()
      WHERE team_id = ${row.teamId}
      RETURNING conference
    `;
    const conference = updated[0]?.conference;
    if (conference && row.confRank !== null) {
      await db`
        INSERT INTO nba_standings_snapshots (snapshot_date, team_id, conference, conf_rank, wins, losses, win_pct)
        VALUES (${snapshotDate}::date, ${row.teamId}, ${conference}, ${row.confRank}, ${row.wins}, ${row.losses}, ${row.winPct})
        ON CONFLICT (snapshot_date, team_id) DO UPDATE SET
          conference = EXCLUDED.conference,
          conf_rank = EXCLUDED.conf_rank,
          wins = EXCLUDED.wins,
          losses = EXCLUDED.losses,
          win_pct = EXCLUDED.win_pct
      `;
    }
  }

  const leaders = await provider.fetchLeaders();
  const season = currentNbaSeasonLabel(now);
  for (const p of leaders) {
    await db`
      INSERT INTO nba_players (
        player_id, slug, name_zh, name_en, team_id, position, jersey, headshot_url,
        injury_status, injury_note, season, gp, mpg, ppg, rpg, apg, spg, bpg, fg_pct, tp_pct, ft_pct,
        recent_form, ai_scout_summary, updated_at
      )
      VALUES (
        ${p.playerId}, ${p.slug}, ${p.nameZh}, ${p.nameEn}, ${p.teamId}, ${p.position}, ${p.jersey}, ${p.headshotUrl},
        ${p.injuryStatus}, ${p.injuryNote}, ${p.season || season}, ${p.gp}, ${p.mpg}, ${p.ppg}, ${p.rpg}, ${p.apg},
        ${p.spg}, ${p.bpg}, ${p.fgPct}, ${p.tpPct}, ${p.ftPct}, ${p.recentForm}, ${p.aiScoutSummary}, now()
      )
      ON CONFLICT (player_id) DO UPDATE SET
        slug = COALESCE(EXCLUDED.slug, nba_players.slug),
        name_zh = COALESCE(NULLIF(EXCLUDED.name_zh, EXCLUDED.name_en), nba_players.name_zh, EXCLUDED.name_zh),
        name_en = EXCLUDED.name_en,
        team_id = COALESCE(EXCLUDED.team_id, nba_players.team_id),
        position = COALESCE(EXCLUDED.position, nba_players.position),
        jersey = COALESCE(EXCLUDED.jersey, nba_players.jersey),
        headshot_url = COALESCE(EXCLUDED.headshot_url, nba_players.headshot_url),
        injury_status = EXCLUDED.injury_status,
        injury_note = EXCLUDED.injury_note,
        season = EXCLUDED.season,
        gp = CASE WHEN EXCLUDED.gp > 0 THEN EXCLUDED.gp ELSE nba_players.gp END,
        mpg = COALESCE(EXCLUDED.mpg, nba_players.mpg),
        ppg = COALESCE(EXCLUDED.ppg, nba_players.ppg),
        rpg = COALESCE(EXCLUDED.rpg, nba_players.rpg),
        apg = COALESCE(EXCLUDED.apg, nba_players.apg),
        spg = COALESCE(EXCLUDED.spg, nba_players.spg),
        bpg = COALESCE(EXCLUDED.bpg, nba_players.bpg),
        fg_pct = COALESCE(EXCLUDED.fg_pct, nba_players.fg_pct),
        tp_pct = COALESCE(EXCLUDED.tp_pct, nba_players.tp_pct),
        ft_pct = COALESCE(EXCLUDED.ft_pct, nba_players.ft_pct),
        recent_form = COALESCE(EXCLUDED.recent_form, nba_players.recent_form),
        ai_scout_summary = COALESCE(EXCLUDED.ai_scout_summary, nba_players.ai_scout_summary),
        updated_at = now()
    `;
  }

  return { teams: standings.length, players: leaders.length };
}

export interface UpsertGameBriefInput {
  gameId: string;
  kind: "pregame" | "postgame";
  headline: string;
  tldr: string;
  watchPoints?: string[];
  turningPoint?: string | null;
  redBlackList?: { red?: NbaGameBriefRedBlackItem[]; black?: NbaGameBriefRedBlackItem[] };
  fanTakeaway?: string | null;
  model: string;
}

export async function upsertGameBrief(input: UpsertGameBriefInput, db: Db = defaultSql): Promise<void> {
  await db`
    INSERT INTO nba_game_ai_briefs (
      game_id, kind, headline, tldr, watch_points, turning_point, red_black_list, fan_takeaway, model, generated_at
    )
    VALUES (
      ${input.gameId}, ${input.kind}, ${input.headline}, ${input.tldr},
      ${db.json((input.watchPoints ?? []) as never)},
      ${input.turningPoint ?? null},
      ${db.json((input.redBlackList ?? {}) as never)},
      ${input.fanTakeaway ?? null},
      ${input.model},
      now()
    )
    ON CONFLICT (game_id, kind) DO UPDATE SET
      headline = EXCLUDED.headline,
      tldr = EXCLUDED.tldr,
      watch_points = EXCLUDED.watch_points,
      turning_point = EXCLUDED.turning_point,
      red_black_list = EXCLUDED.red_black_list,
      fan_takeaway = EXCLUDED.fan_takeaway,
      model = EXCLUDED.model,
      generated_at = now()
  `;
}

export interface UpsertPowerRankingInput {
  weekKey: string;
  rank: number;
  prevRank?: number | null;
  teamId: string;
  tier: string;
  blurbZh: string;
  mvpRank?: number | null;
}

export async function upsertPowerRankings(rows: readonly UpsertPowerRankingInput[], db: Db = defaultSql): Promise<void> {
  for (const r of rows) {
    await db`
      INSERT INTO nba_power_rankings (week_key, rank, prev_rank, team_id, tier, blurb_zh, mvp_rank, generated_at)
      VALUES (${r.weekKey}, ${r.rank}, ${r.prevRank ?? null}, ${r.teamId}, ${r.tier}, ${r.blurbZh}, ${r.mvpRank ?? null}, now())
      ON CONFLICT (week_key, team_id) DO UPDATE SET
        rank = EXCLUDED.rank,
        prev_rank = EXCLUDED.prev_rank,
        tier = EXCLUDED.tier,
        blurb_zh = EXCLUDED.blurb_zh,
        mvp_rank = EXCLUDED.mvp_rank,
        generated_at = now()
    `;
  }
}

export interface UpsertFanDebateInput {
  debateId: string;
  debateDate: string;
  topicTitle: string;
  contextTldr: string;
  sideALabel: string;
  sideAArgs: string[];
  sideBLabel: string;
  sideBArgs: string[];
  relatedStoryId?: string | null;
  quoteText?: string | null;
  quoteAuthor?: string | null;
  quoteContext?: string | null;
}

export async function upsertFanDebate(input: UpsertFanDebateInput, db: Db = defaultSql): Promise<void> {
  await db`
    INSERT INTO nba_fan_debates (
      debate_id, debate_date, topic_title, context_tldr,
      side_a_label, side_a_args, side_b_label, side_b_args,
      related_story_id, quote_text, quote_author, quote_context, generated_at
    )
    VALUES (
      ${input.debateId}, ${input.debateDate}::date, ${input.topicTitle}, ${input.contextTldr},
      ${input.sideALabel}, ${db.json(input.sideAArgs as never)},
      ${input.sideBLabel}, ${db.json(input.sideBArgs as never)},
      ${input.relatedStoryId ?? null}, ${input.quoteText ?? null}, ${input.quoteAuthor ?? null}, ${input.quoteContext ?? null},
      now()
    )
    ON CONFLICT (debate_id) DO UPDATE SET
      debate_date = EXCLUDED.debate_date,
      topic_title = EXCLUDED.topic_title,
      context_tldr = EXCLUDED.context_tldr,
      side_a_label = EXCLUDED.side_a_label,
      side_a_args = EXCLUDED.side_a_args,
      side_b_label = EXCLUDED.side_b_label,
      side_b_args = EXCLUDED.side_b_args,
      related_story_id = EXCLUDED.related_story_id,
      quote_text = EXCLUDED.quote_text,
      quote_author = EXCLUDED.quote_author,
      quote_context = EXCLUDED.quote_context,
      generated_at = now()
  `;
}

/** Retention hook for all four bounded NBA tables. */
export async function pruneNbaData(now: Date, db: Db = defaultSql): Promise<Record<string, number>> {
  const cutoffStats = new Date(now.getTime() - 400 * 86_400_000).toISOString();
  const cutoffDate400 = toBeijingDate(new Date(now.getTime() - 400 * 86_400_000));
  const cutoffDate180 = toBeijingDate(new Date(now.getTime() - 180 * 86_400_000));

  const deletedBox = await db`DELETE FROM nba_game_player_stats WHERE created_at < ${cutoffStats}::timestamptz RETURNING game_id`;
  const deletedStandings = await db`DELETE FROM nba_standings_snapshots WHERE snapshot_date < ${cutoffDate400}::date RETURNING snapshot_date`;
  const deletedPower = await db`DELETE FROM nba_power_rankings WHERE generated_at < ${cutoffStats}::timestamptz RETURNING week_key`;
  const deletedDebates = await db`DELETE FROM nba_fan_debates WHERE debate_date < ${cutoffDate180}::date RETURNING debate_id`;

  return {
    nbaGamePlayerStats: deletedBox.length,
    nbaStandingsSnapshots: deletedStandings.length,
    nbaPowerRankings: deletedPower.length,
    nbaFanDebates: deletedDebates.length,
  };
}
