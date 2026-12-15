import { sql as defaultSql, type Db } from "@aihot/backend/db";
import type {
  NbaBuzzResponse,
  NbaDebateView,
  NbaGameBriefView,
  NbaGameDetailResponse,
  NbaGameStatus,
  NbaGameView,
  NbaGamesResponse,
  NbaPlayerBoxView,
  NbaPlayerDetailResponse,
  NbaPlayerGameLogEntry,
  NbaPlayerView,
  NbaPlayersResponse,
  NbaPowerRankingRow,
  NbaQuarterScores,
  NbaRecentForm,
  NbaStandingsResponse,
  NbaTeamView,
  NbaTopicPartData,
  NbaVoteResponse,
} from "../contracts.ts";
import { toBeijingDate } from "./providers/espn.ts";
import { currentNbaSeasonLabel } from "./teams-meta.ts";

interface TeamRow {
  team_id: string;
  abbr: string;
  slug: string;
  name_zh: string;
  name_en: string;
  conference: string;
  division: string;
  logo_url: string | null;
  color_hex: string | null;
  wins: number;
  losses: number;
  win_pct: number;
  games_back: string | null;
  conf_rank: number | null;
  streak: string | null;
  last_10: string | null;
  home_record: string | null;
  away_record: string | null;
}

function mapTeam(r: TeamRow): NbaTeamView {
  return {
    teamId: r.team_id,
    abbr: r.abbr,
    slug: r.slug,
    nameZh: r.name_zh,
    nameEn: r.name_en,
    conference: r.conference === "East" ? "East" : "West",
    division: r.division,
    logoUrl: r.logo_url,
    colorHex: r.color_hex,
    wins: Number(r.wins),
    losses: Number(r.losses),
    winPct: Number(r.win_pct),
    gamesBack: r.games_back,
    confRank: r.conf_rank !== null ? Number(r.conf_rank) : null,
    streak: r.streak,
    last10: r.last_10,
    homeRecord: r.home_record,
    awayRecord: r.away_record,
  };
}

interface GameRow {
  game_id: string;
  season: string;
  season_type: string;
  game_date_bj: string;
  tipoff_at: Date | string;
  status: string;
  period: number | null;
  clock: string | null;
  home_score: number | null;
  away_score: number | null;
  quarter_scores: NbaQuarterScores | null;
  marquee_score: number;
  game_score: number | null;
  venue: string | null;
  h_team_id: string;
  h_abbr: string;
  h_slug: string;
  h_name_zh: string;
  h_name_en: string;
  h_conference: string;
  h_division: string;
  h_logo_url: string | null;
  h_color_hex: string | null;
  h_wins: number;
  h_losses: number;
  h_win_pct: number;
  h_games_back: string | null;
  h_conf_rank: number | null;
  h_streak: string | null;
  h_last_10: string | null;
  h_home_record: string | null;
  h_away_record: string | null;
  a_team_id: string;
  a_abbr: string;
  a_slug: string;
  a_name_zh: string;
  a_name_en: string;
  a_conference: string;
  a_division: string;
  a_logo_url: string | null;
  a_color_hex: string | null;
  a_wins: number;
  a_losses: number;
  a_win_pct: number;
  a_games_back: string | null;
  a_conf_rank: number | null;
  a_streak: string | null;
  a_last_10: string | null;
  a_home_record: string | null;
  a_away_record: string | null;
}

interface BriefRow {
  game_id: string;
  kind: string;
  headline: string;
  tldr: string;
  watch_points: unknown;
  turning_point: string | null;
  red_black_list: unknown;
  fan_takeaway: string | null;
  model: string;
  generated_at: Date | string;
}

function isoString(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
}

function mapBrief(r: BriefRow): NbaGameBriefView {
  const rb = (r.red_black_list && typeof r.red_black_list === "object" ? r.red_black_list : {}) as NbaGameBriefView["redBlackList"];
  return {
    gameId: r.game_id,
    kind: r.kind === "postgame" ? "postgame" : "pregame",
    headline: r.headline,
    tldr: r.tldr,
    watchPoints: Array.isArray(r.watch_points) ? r.watch_points.map(String) : [],
    turningPoint: r.turning_point,
    redBlackList: {
      red: Array.isArray(rb.red) ? rb.red : [],
      black: Array.isArray(rb.black) ? rb.black : [],
    },
    fanTakeaway: r.fan_takeaway,
    model: r.model,
    generatedAt: isoString(r.generated_at),
  };
}

function mapGame(r: GameRow, briefs: Map<string, { pregame: NbaGameBriefView | null; postgame: NbaGameBriefView | null }>): NbaGameView {
  const homeTeam = mapTeam({
    team_id: r.h_team_id,
    abbr: r.h_abbr,
    slug: r.h_slug,
    name_zh: r.h_name_zh,
    name_en: r.h_name_en,
    conference: r.h_conference,
    division: r.h_division,
    logo_url: r.h_logo_url,
    color_hex: r.h_color_hex,
    wins: r.h_wins,
    losses: r.h_losses,
    win_pct: r.h_win_pct,
    games_back: r.h_games_back,
    conf_rank: r.h_conf_rank,
    streak: r.h_streak,
    last_10: r.h_last_10,
    home_record: r.h_home_record,
    away_record: r.h_away_record,
  });
  const awayTeam = mapTeam({
    team_id: r.a_team_id,
    abbr: r.a_abbr,
    slug: r.a_slug,
    name_zh: r.a_name_zh,
    name_en: r.a_name_en,
    conference: r.a_conference,
    division: r.a_division,
    logo_url: r.a_logo_url,
    color_hex: r.a_color_hex,
    wins: r.a_wins,
    losses: r.a_losses,
    win_pct: r.a_win_pct,
    games_back: r.a_games_back,
    conf_rank: r.a_conf_rank,
    streak: r.a_streak,
    last_10: r.a_last_10,
    home_record: r.a_home_record,
    away_record: r.a_away_record,
  });

  const status = (["scheduled", "live", "final", "postponed"].includes(r.status) ? r.status : "scheduled") as NbaGameStatus;
  return {
    gameId: r.game_id,
    season: r.season,
    seasonType: r.season_type,
    gameDateBj: r.game_date_bj,
    tipoffAt: isoString(r.tipoff_at),
    status,
    period: r.period !== null ? Number(r.period) : null,
    clock: r.clock,
    homeTeam,
    awayTeam,
    homeScore: r.home_score !== null ? Number(r.home_score) : null,
    awayScore: r.away_score !== null ? Number(r.away_score) : null,
    quarterScores: r.quarter_scores ?? {},
    marqueeScore: Number(r.marquee_score),
    gameScore: r.game_score !== null ? Number(r.game_score) : null,
    venue: r.venue,
    briefs: briefs.get(r.game_id) ?? { pregame: null, postgame: null },
  };
}

async function fetchBriefsForGames(gameIds: string[], db: Db): Promise<Map<string, { pregame: NbaGameBriefView | null; postgame: NbaGameBriefView | null }>> {
  const out = new Map<string, { pregame: NbaGameBriefView | null; postgame: NbaGameBriefView | null }>();
  if (!gameIds.length) return out;
  const rows = await db<BriefRow[]>`
    SELECT game_id, kind, headline, tldr, watch_points, turning_point, red_black_list, fan_takeaway, model, generated_at
    FROM nba_game_ai_briefs
    WHERE game_id = ANY(${gameIds})
  `;
  for (const row of rows) {
    const slot = out.get(row.game_id) ?? { pregame: null, postgame: null };
    const mapped = mapBrief(row);
    if (mapped.kind === "pregame") slot.pregame = mapped;
    else slot.postgame = mapped;
    out.set(row.game_id, slot);
  }
  return out;
}

const GAME_SELECT = (db: Db) => db<GameRow[]>`
  SELECT
    g.game_id, g.season, g.season_type, g.game_date_bj::text AS game_date_bj, g.tipoff_at,
    g.status, g.period, g.clock, g.home_score, g.away_score, g.quarter_scores,
    g.marquee_score, g.game_score, g.venue,
    ht.team_id AS h_team_id, ht.abbr AS h_abbr, ht.slug AS h_slug, ht.name_zh AS h_name_zh, ht.name_en AS h_name_en,
    ht.conference AS h_conference, ht.division AS h_division, ht.logo_url AS h_logo_url, ht.color_hex AS h_color_hex,
    ht.wins AS h_wins, ht.losses AS h_losses, ht.win_pct::float AS h_win_pct, ht.games_back AS h_games_back,
    ht.conf_rank AS h_conf_rank, ht.streak AS h_streak, ht.last_10 AS h_last_10, ht.home_record AS h_home_record, ht.away_record AS h_away_record,
    at.team_id AS a_team_id, at.abbr AS a_abbr, at.slug AS a_slug, at.name_zh AS a_name_zh, at.name_en AS a_name_en,
    at.conference AS a_conference, at.division AS a_division, at.logo_url AS a_logo_url, at.color_hex AS a_color_hex,
    at.wins AS a_wins, at.losses AS a_losses, at.win_pct::float AS a_win_pct, at.games_back AS a_games_back,
    at.conf_rank AS a_conf_rank, at.streak AS a_streak, at.last_10 AS a_last_10, at.home_record AS a_home_record, at.away_record AS a_away_record
  FROM nba_games g
  JOIN nba_teams ht ON ht.team_id = g.home_team_id
  JOIN nba_teams at ON at.team_id = g.away_team_id
`;

export async function getGamesPage(date?: string, opts: { now?: Date; sql?: Db } = {}): Promise<NbaGamesResponse> {
  const db = opts.sql ?? defaultSql;
  const now = opts.now ?? new Date();
  const todayBj = toBeijingDate(now);

  const dateRows = await db<Array<{ d: string }>>`
    SELECT DISTINCT game_date_bj::text AS d
    FROM nba_games
    ORDER BY d DESC
    LIMIT 14
  `;
  const availableDates = dateRows.map((r) => r.d);

  let targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayBj;
  if (!date && availableDates.length && !availableDates.includes(todayBj)) {
    targetDate = availableDates[0]!;
  }

  const rows = await db<GameRow[]>`
    ${GAME_SELECT(db)}
    WHERE g.game_date_bj = ${targetDate}::date
    ORDER BY
      CASE g.status WHEN 'live' THEN 0 WHEN 'final' THEN 1 ELSE 2 END,
      g.marquee_score DESC,
      g.tipoff_at ASC
  `;

  const briefs = await fetchBriefsForGames(rows.map((r) => r.game_id), db);
  return {
    date: targetDate,
    todayBj,
    availableDates,
    games: rows.map((r) => mapGame(r, briefs)),
  };
}

export async function getGameDetail(gameId: string, db: Db = defaultSql): Promise<NbaGameDetailResponse | null> {
  const rows = await db<GameRow[]>`
    ${GAME_SELECT(db)}
    WHERE g.game_id = ${gameId}
  `;
  const row = rows[0];
  if (!row) return null;

  const briefs = await fetchBriefsForGames([row.game_id], db);
  const game = mapGame(row, briefs);

  const stats = await db<Array<{
    game_id: string;
    player_id: string;
    player_name: string;
    team_id: string;
    starter: boolean;
    minutes: string | null;
    pts: number;
    reb: number;
    ast: number;
    stl: number;
    blk: number;
    tov: number;
    fg: string | null;
    tp: string | null;
    ft: string | null;
    plus_minus: number | null;
    game_score: number | null;
  }>>`
    SELECT
      game_id, player_id, player_name, team_id, starter, minutes,
      pts, reb, ast, stl, blk, tov, fg, tp, ft, plus_minus, game_score::float AS game_score
    FROM nba_game_player_stats
    WHERE game_id = ${gameId}
    ORDER BY starter DESC, pts DESC, game_score DESC NULLS LAST
  `;

  const mapBox = (s: (typeof stats)[number]): NbaPlayerBoxView => ({
    gameId: s.game_id,
    playerId: s.player_id,
    playerName: s.player_name,
    teamId: s.team_id,
    starter: Boolean(s.starter),
    minutes: s.minutes,
    pts: Number(s.pts),
    reb: Number(s.reb),
    ast: Number(s.ast),
    stl: Number(s.stl),
    blk: Number(s.blk),
    tov: Number(s.tov),
    fg: s.fg,
    tp: s.tp,
    ft: s.ft,
    plusMinus: s.plus_minus !== null ? Number(s.plus_minus) : null,
    gameScore: s.game_score !== null ? Number(s.game_score) : null,
  });

  return {
    game,
    awayPlayers: stats.filter((s) => s.team_id === game.awayTeam.teamId).map(mapBox),
    homePlayers: stats.filter((s) => s.team_id === game.homeTeam.teamId).map(mapBox),
  };
}

export async function getStandingsPage(db: Db = defaultSql): Promise<NbaStandingsResponse> {
  const teamRows = await db<TeamRow[]>`
    SELECT
      team_id, abbr, slug, name_zh, name_en, conference, division, logo_url, color_hex,
      wins, losses, win_pct::float AS win_pct, games_back, conf_rank, streak, last_10, home_record, away_record
    FROM nba_teams
    ORDER BY conf_rank ASC NULLS LAST, win_pct DESC, wins DESC, name_zh ASC
  `;
  const teams = teamRows.map(mapTeam);
  const teamMap = new Map(teams.map((t) => [t.teamId, t]));

  const [snapRow] = await db<Array<{ d: string }>>`
    SELECT snapshot_date::text AS d
    FROM nba_standings_snapshots
    ORDER BY snapshot_date DESC
    LIMIT 1
  `;

  const [weekRow] = await db<Array<{ week_key: string }>>`
    SELECT week_key
    FROM nba_power_rankings
    ORDER BY generated_at DESC
    LIMIT 1
  `;

  let powerRankings: NbaPowerRankingRow[] = [];
  if (weekRow) {
    const prRows = await db<Array<{
      week_key: string;
      rank: number;
      prev_rank: number | null;
      team_id: string;
      tier: string;
      blurb_zh: string;
      mvp_rank: number | null;
      generated_at: Date | string;
    }>>`
      SELECT week_key, rank, prev_rank, team_id, tier, blurb_zh, mvp_rank, generated_at
      FROM nba_power_rankings
      WHERE week_key = ${weekRow.week_key}
      ORDER BY rank ASC
    `;
    powerRankings = prRows.flatMap((r) => {
      const team = teamMap.get(r.team_id);
      if (!team) return [];
      return [{
        weekKey: r.week_key,
        rank: Number(r.rank),
        prevRank: r.prev_rank !== null ? Number(r.prev_rank) : null,
        team,
        tier: r.tier,
        blurbZh: r.blurb_zh,
        mvpRank: r.mvp_rank !== null ? Number(r.mvp_rank) : null,
        generatedAt: isoString(r.generated_at),
      }];
    });
  }

  return {
    snapshotDate: snapRow?.d ?? null,
    east: teams.filter((t) => t.conference === "East"),
    west: teams.filter((t) => t.conference === "West"),
    powerRankingsWeek: weekRow?.week_key ?? null,
    powerRankings,
  };
}

interface PlayerRow {
  player_id: string;
  slug: string | null;
  name_zh: string;
  name_en: string;
  team_id: string | null;
  position: string | null;
  jersey: string | null;
  headshot_url: string | null;
  injury_status: string | null;
  injury_note: string | null;
  season: string;
  gp: number;
  mpg: number | null;
  ppg: number | null;
  rpg: number | null;
  apg: number | null;
  spg: number | null;
  bpg: number | null;
  fg_pct: number | null;
  tp_pct: number | null;
  ft_pct: number | null;
  recent_form: string | null;
  ai_scout_summary: string | null;
  t_team_id: string | null;
  t_abbr: string | null;
  t_slug: string | null;
  t_name_zh: string | null;
  t_name_en: string | null;
  t_conference: string | null;
  t_division: string | null;
  t_logo_url: string | null;
  t_color_hex: string | null;
  t_wins: number | null;
  t_losses: number | null;
  t_win_pct: number | null;
  t_games_back: string | null;
  t_conf_rank: number | null;
  t_streak: string | null;
  t_last_10: string | null;
  t_home_record: string | null;
  t_away_record: string | null;
}

function mapPlayer(r: PlayerRow): NbaPlayerView {
  const team = r.t_team_id
    ? mapTeam({
        team_id: r.t_team_id,
        abbr: r.t_abbr ?? "",
        slug: r.t_slug ?? "",
        name_zh: r.t_name_zh ?? "",
        name_en: r.t_name_en ?? "",
        conference: r.t_conference ?? "West",
        division: r.t_division ?? "",
        logo_url: r.t_logo_url,
        color_hex: r.t_color_hex,
        wins: r.t_wins ?? 0,
        losses: r.t_losses ?? 0,
        win_pct: r.t_win_pct ?? 0,
        games_back: r.t_games_back,
        conf_rank: r.t_conf_rank,
        streak: r.t_streak,
        last_10: r.t_last_10,
        home_record: r.t_home_record,
        away_record: r.t_away_record,
      })
    : null;

  const rf = r.recent_form === "hot" || r.recent_form === "cold" || r.recent_form === "normal" ? (r.recent_form as NbaRecentForm) : null;
  return {
    playerId: r.player_id,
    slug: r.slug,
    nameZh: r.name_zh,
    nameEn: r.name_en,
    team,
    position: r.position,
    jersey: r.jersey,
    headshotUrl: r.headshot_url,
    injuryStatus: r.injury_status,
    injuryNote: r.injury_note,
    season: r.season || currentNbaSeasonLabel(),
    gp: Number(r.gp),
    mpg: r.mpg !== null ? Number(r.mpg) : null,
    ppg: r.ppg !== null ? Number(r.ppg) : null,
    rpg: r.rpg !== null ? Number(r.rpg) : null,
    apg: r.apg !== null ? Number(r.apg) : null,
    spg: r.spg !== null ? Number(r.spg) : null,
    bpg: r.bpg !== null ? Number(r.bpg) : null,
    fgPct: r.fg_pct !== null ? Number(r.fg_pct) : null,
    tpPct: r.tp_pct !== null ? Number(r.tp_pct) : null,
    ftPct: r.ft_pct !== null ? Number(r.ft_pct) : null,
    recentForm: rf,
    aiScoutSummary: r.ai_scout_summary,
  };
}

const PLAYER_SELECT = (db: Db) => db<PlayerRow[]>`
  SELECT
    p.player_id, p.slug, p.name_zh, p.name_en, p.team_id, p.position, p.jersey, p.headshot_url,
    p.injury_status, p.injury_note, p.season, p.gp,
    p.mpg::float AS mpg, p.ppg::float AS ppg, p.rpg::float AS rpg, p.apg::float AS apg,
    p.spg::float AS spg, p.bpg::float AS bpg,
    p.fg_pct::float AS fg_pct, p.tp_pct::float AS tp_pct, p.ft_pct::float AS ft_pct,
    p.recent_form, p.ai_scout_summary,
    t.team_id AS t_team_id, t.abbr AS t_abbr, t.slug AS t_slug, t.name_zh AS t_name_zh, t.name_en AS t_name_en,
    t.conference AS t_conference, t.division AS t_division, t.logo_url AS t_logo_url, t.color_hex AS t_color_hex,
    t.wins AS t_wins, t.losses AS t_losses, t.win_pct::float AS t_win_pct, t.games_back AS t_games_back,
    t.conf_rank AS t_conf_rank, t.streak AS t_streak, t.last_10 AS t_last_10, t.home_record AS t_home_record, t.away_record AS t_away_record
  FROM nba_players p
  LEFT JOIN nba_teams t ON t.team_id = p.team_id
`;

const SORT_COLS = new Set(["ppg", "rpg", "apg", "spg", "bpg"]);

export async function getPlayersPage(
  opts: { q?: string; team?: string; sort?: string; limit?: number } = {},
  db: Db = defaultSql,
): Promise<NbaPlayersResponse> {
  const sort = SORT_COLS.has(opts.sort ?? "") ? (opts.sort as NbaPlayersResponse["sort"]) : "ppg";
  const query = (opts.q ?? "").trim().slice(0, 80);
  const team = (opts.team ?? "").trim().toLowerCase().slice(0, 40);
  const limit = Math.max(1, Math.min(100, opts.limit ?? 60));

  const like = query ? `%${query}%` : null;
  const orderCol = sort === "rpg" ? db`p.rpg DESC NULLS LAST`
    : sort === "apg" ? db`p.apg DESC NULLS LAST`
    : sort === "spg" ? db`p.spg DESC NULLS LAST`
    : sort === "bpg" ? db`p.bpg DESC NULLS LAST`
    : db`p.ppg DESC NULLS LAST`;

  const rows = await db<PlayerRow[]>`
    ${PLAYER_SELECT(db)}
    WHERE (${like}::text IS NULL OR p.name_zh ILIKE ${like} OR p.name_en ILIKE ${like})
      AND (${team || null}::text IS NULL OR t.slug = ${team || null} OR LOWER(t.abbr) = ${team || null})
    ORDER BY ${orderCol}, p.gp DESC, p.name_en ASC
    LIMIT ${limit}
  `;

  const teamFilterRows = await db<Array<{ abbr: string; slug: string; name_zh: string }>>`
    SELECT abbr, slug, name_zh FROM nba_teams ORDER BY name_zh ASC
  `;

  return {
    sort,
    query,
    team,
    players: rows.map(mapPlayer),
    teams: teamFilterRows.map((t) => ({ abbr: t.abbr, slug: t.slug, nameZh: t.name_zh })),
  };
}

export async function getPlayerDetail(
  idOrSlug: string,
  compareIdOrSlug?: string,
  db: Db = defaultSql,
): Promise<NbaPlayerDetailResponse | null> {
  const rows = await db<PlayerRow[]>`
    ${PLAYER_SELECT(db)}
    WHERE p.player_id = ${idOrSlug} OR p.slug = ${idOrSlug}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const player = mapPlayer(row);

  let compare: NbaPlayerView | null = null;
  if (compareIdOrSlug && compareIdOrSlug !== player.playerId && compareIdOrSlug !== player.slug) {
    const cmpRows = await db<PlayerRow[]>`
      ${PLAYER_SELECT(db)}
      WHERE p.player_id = ${compareIdOrSlug} OR p.slug = ${compareIdOrSlug}
      LIMIT 1
    `;
    if (cmpRows[0]) compare = mapPlayer(cmpRows[0]);
  }

  const logRows = await db<Array<{
    game_id: string;
    game_date_bj: string;
    team_id: string;
    home_team_id: string;
    away_team_id: string;
    home_score: number | null;
    away_score: number | null;
    h_abbr: string;
    h_name_zh: string;
    a_abbr: string;
    a_name_zh: string;
    minutes: string | null;
    pts: number;
    reb: number;
    ast: number;
    stl: number;
    blk: number;
    tov: number;
    fg: string | null;
    tp: string | null;
    ft: string | null;
    plus_minus: number | null;
    game_score: number | null;
  }>>`
    SELECT
      g.game_id, g.game_date_bj::text AS game_date_bj,
      gps.team_id, g.home_team_id, g.away_team_id, g.home_score, g.away_score,
      ht.abbr AS h_abbr, ht.name_zh AS h_name_zh,
      at.abbr AS a_abbr, at.name_zh AS a_name_zh,
      gps.minutes, gps.pts, gps.reb, gps.ast, gps.stl, gps.blk, gps.tov,
      gps.fg, gps.tp, gps.ft, gps.plus_minus, gps.game_score::float AS game_score
    FROM nba_game_player_stats gps
    JOIN nba_games g ON g.game_id = gps.game_id
    JOIN nba_teams ht ON ht.team_id = g.home_team_id
    JOIN nba_teams at ON at.team_id = g.away_team_id
    WHERE gps.player_id = ${player.playerId}
    ORDER BY g.game_date_bj DESC, g.tipoff_at DESC
    LIMIT 10
  `;

  const recentGames: NbaPlayerGameLogEntry[] = logRows.map((l) => {
    const isHome = l.team_id === l.home_team_id;
    const teamScore = isHome ? l.home_score : l.away_score;
    const oppScore = isHome ? l.away_score : l.home_score;
    const result = teamScore !== null && oppScore !== null
      ? `${teamScore > oppScore ? "W" : "L"} ${teamScore}-${oppScore}`
      : "-";
    return {
      gameId: l.game_id,
      gameDateBj: l.game_date_bj,
      opponentAbbr: isHome ? l.a_abbr : l.h_abbr,
      opponentNameZh: isHome ? l.a_name_zh : l.h_name_zh,
      homeOrAway: isHome ? "H" : "A",
      result,
      minutes: l.minutes,
      pts: Number(l.pts),
      reb: Number(l.reb),
      ast: Number(l.ast),
      stl: Number(l.stl),
      blk: Number(l.blk),
      tov: Number(l.tov),
      fg: l.fg,
      tp: l.tp,
      ft: l.ft,
      plusMinus: l.plus_minus !== null ? Number(l.plus_minus) : null,
      gameScore: l.game_score !== null ? Number(l.game_score) : null,
    };
  });

  const candidates = await db<Array<{
    player_id: string;
    slug: string | null;
    name_zh: string;
    name_en: string;
    abbr: string | null;
    ppg: number | null;
  }>>`
    SELECT p.player_id, p.slug, p.name_zh, p.name_en, t.abbr, p.ppg::float AS ppg
    FROM nba_players p
    LEFT JOIN nba_teams t ON t.team_id = p.team_id
    WHERE p.player_id <> ${player.playerId} AND p.ppg IS NOT NULL
    ORDER BY p.ppg DESC NULLS LAST
    LIMIT 24
  `;

  return {
    player,
    recentGames,
    compare,
    candidates: candidates.map((c) => ({
      playerId: c.player_id,
      slug: c.slug,
      nameZh: c.name_zh,
      nameEn: c.name_en,
      teamAbbr: c.abbr,
      ppg: c.ppg !== null ? Number(c.ppg) : null,
    })),
  };
}

export async function getBuzzPage(limit = 20, db: Db = defaultSql): Promise<NbaBuzzResponse> {
  const rows = await db<Array<{
    debate_id: string;
    debate_date: string;
    topic_title: string;
    context_tldr: string;
    side_a_label: string;
    side_a_args: unknown;
    side_b_label: string;
    side_b_args: unknown;
    votes_a: number;
    votes_b: number;
    related_story_id: string | null;
    quote_text: string | null;
    quote_author: string | null;
    quote_context: string | null;
    generated_at: Date | string;
  }>>`
    SELECT
      debate_id, debate_date::text AS debate_date, topic_title, context_tldr,
      side_a_label, side_a_args, side_b_label, side_b_args, votes_a, votes_b,
      related_story_id, quote_text, quote_author, quote_context, generated_at
    FROM nba_fan_debates
    ORDER BY debate_date DESC, generated_at DESC
    LIMIT ${limit}
  `;

  const debates: NbaDebateView[] = rows.map((r) => ({
    debateId: r.debate_id,
    debateDate: r.debate_date,
    topicTitle: r.topic_title,
    contextTldr: r.context_tldr,
    sideALabel: r.side_a_label,
    sideAArgs: Array.isArray(r.side_a_args) ? r.side_a_args.map(String) : [],
    sideBLabel: r.side_b_label,
    sideBArgs: Array.isArray(r.side_b_args) ? r.side_b_args.map(String) : [],
    votesA: Number(r.votes_a),
    votesB: Number(r.votes_b),
    relatedStoryId: r.related_story_id,
    quoteText: r.quote_text,
    quoteAuthor: r.quote_author,
    quoteContext: r.quote_context,
    generatedAt: isoString(r.generated_at),
  }));

  return { debates };
}

export async function voteOnDebate(debateId: string, side: "A" | "B", db: Db = defaultSql): Promise<NbaVoteResponse | null> {
  const rows = side === "A"
    ? await db<Array<{ debate_id: string; votes_a: number; votes_b: number }>>`
        UPDATE nba_fan_debates SET votes_a = votes_a + 1
        WHERE debate_id = ${debateId}
        RETURNING debate_id, votes_a, votes_b
      `
    : await db<Array<{ debate_id: string; votes_a: number; votes_b: number }>>`
        UPDATE nba_fan_debates SET votes_b = votes_b + 1
        WHERE debate_id = ${debateId}
        RETURNING debate_id, votes_a, votes_b
      `;
  const row = rows[0];
  if (!row) return null;
  return { debateId: row.debate_id, votesA: Number(row.votes_a), votesB: Number(row.votes_b) };
}

/** Preloaded index of NBA teams and star players keyed by topic slug for fast topic-page injection. */
export async function loadTopicNbaIndex(db: Db = defaultSql): Promise<Map<string, NbaTopicPartData>> {
  const map = new Map<string, NbaTopicPartData>();

  const teamRows = await db<TeamRow[]>`
    SELECT
      team_id, abbr, slug, name_zh, name_en, conference, division, logo_url, color_hex,
      wins, losses, win_pct::float AS win_pct, games_back, conf_rank, streak, last_10, home_record, away_record
    FROM nba_teams
  `;
  const teamById = new Map<string, NbaTeamView>();
  for (const r of teamRows) {
    const t = mapTeam(r);
    teamById.set(t.teamId, t);
  }

  const recentTeamGames = await db<Array<{
    game_id: string;
    game_date_bj: string;
    status: string;
    tipoff_at: Date | string;
    home_team_id: string;
    away_team_id: string;
    home_score: number | null;
    away_score: number | null;
  }>>`
    SELECT
      game_id, game_date_bj::text AS game_date_bj, status, tipoff_at,
      home_team_id, away_team_id, home_score, away_score
    FROM nba_games
    ORDER BY game_date_bj DESC, tipoff_at DESC
    LIMIT 120
  `;

  const injuredRows = await db<Array<{
    player_id: string;
    team_id: string | null;
    name_zh: string;
    name_en: string;
    injury_status: string | null;
    injury_note: string | null;
  }>>`
    SELECT player_id, team_id, name_zh, name_en, injury_status, injury_note
    FROM nba_players
    WHERE injury_status IS NOT NULL AND injury_status <> ''
  `;

  for (const team of teamById.values()) {
    const g = recentTeamGames.find((x) => x.home_team_id === team.teamId || x.away_team_id === team.teamId);
    let recentGame: Extract<NbaTopicPartData, { kind: "team" }>["recentGame"] = null;
    if (g) {
      const isHome = g.home_team_id === team.teamId;
      const opp = teamById.get(isHome ? g.away_team_id : g.home_team_id);
      const scoreLine = g.home_score !== null && g.away_score !== null ? `${g.away_score}-${g.home_score}` : null;
      recentGame = {
        gameId: g.game_id,
        gameDateBj: g.game_date_bj,
        status: (["scheduled", "live", "final", "postponed"].includes(g.status) ? g.status : "scheduled") as NbaGameStatus,
        tipoffAt: isoString(g.tipoff_at),
        opponentAbbr: opp?.abbr ?? "",
        opponentNameZh: opp?.nameZh ?? "",
        scoreLine,
        isHome,
      };
    }

    const injuredPlayers = injuredRows
      .filter((p) => p.team_id === team.teamId)
      .slice(0, 4)
      .map((p) => ({
        playerId: p.player_id,
        nameZh: p.name_zh,
        nameEn: p.name_en,
        injuryStatus: p.injury_status,
        injuryNote: p.injury_note,
      }));

    if (team.wins > 0 || team.losses > 0 || recentGame !== null || injuredPlayers.length > 0) {
      map.set(team.slug, { kind: "team", team, recentGame, injuredPlayers });
    }
  }

  const starRows = await db<PlayerRow[]>`
    ${PLAYER_SELECT(db)}
    WHERE p.slug IS NOT NULL
  `;
  const starStats = starRows.length
    ? await db<Array<{
        player_id: string;
        game_id: string;
        game_date_bj: string;
        team_id: string;
        home_team_id: string;
        h_abbr: string;
        a_abbr: string;
        pts: number;
        reb: number;
        ast: number;
      }>>`
        SELECT
          gps.player_id, gps.game_id, g.game_date_bj::text AS game_date_bj,
          gps.team_id, g.home_team_id, ht.abbr AS h_abbr, at.abbr AS a_abbr,
          gps.pts, gps.reb, gps.ast
        FROM nba_game_player_stats gps
        JOIN nba_games g ON g.game_id = gps.game_id
        JOIN nba_teams ht ON ht.team_id = g.home_team_id
        JOIN nba_teams at ON at.team_id = g.away_team_id
        WHERE gps.player_id = ANY(${starRows.map((s) => s.player_id)})
        ORDER BY g.game_date_bj DESC, g.tipoff_at DESC
        LIMIT 100
      `
    : [];

  for (const row of starRows) {
    const player = mapPlayer(row);
    if (!player.slug) continue;
    const recentGames = starStats
      .filter((s) => s.player_id === player.playerId)
      .slice(0, 3)
      .map((s) => ({
        gameId: s.game_id,
        gameDateBj: s.game_date_bj,
        opponentAbbr: s.team_id === s.home_team_id ? s.a_abbr : s.h_abbr,
        pts: Number(s.pts),
        reb: Number(s.reb),
        ast: Number(s.ast),
      }));
    map.set(player.slug, { kind: "player", player, recentGames });
  }

  return map;
}
