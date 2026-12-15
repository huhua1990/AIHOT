import { beijingDate } from "@aihot/contracts/time";
import { guardedFetch, requireOk } from "@aihot/backend/lib/http-fetch";
import type { NbaGameStatus, NbaRecentForm } from "../../contracts.ts";
import {
  currentNbaSeasonLabel,
  findTeamById,
  resolveTeamMeta,
  starPlayerMetaForName,
} from "../teams-meta.ts";
import type { NbaDataProvider, RawGame, RawPlayerBox, RawPlayerStat, RawStanding } from "./types.ts";

const ESPN_BASE = "https://site.api.espn.com/apis";

/** Format an ISO instant or Date into YYYY-MM-DD in Beijing time (UTC+8). */
export function toBeijingDate(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return Number.isNaN(date.getTime()) ? beijingDate(new Date()) : beijingDate(date);
}

/** Format YYYY-MM-DD in Beijing time into compact YYYYMMDD for ESPN scoreboard query. */
export function toCompactYmd(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

/** Deterministic pregame marquee score (0..100) prioritizing popular teams and top conference matchups. */
export function computeMarqueeScore(
  homeTeamId: string,
  awayTeamId: string,
  homeRank: number | null = null,
  awayRank: number | null = null,
): number {
  let score = 45;
  const home = findTeamById(homeTeamId);
  const away = findTeamById(awayTeamId);
  if (home?.popular) score += 16;
  if (away?.popular) score += 16;
  if (homeRank !== null && homeRank <= 6) score += 10;
  if (awayRank !== null && awayRank <= 6) score += 10;
  if (homeRank !== null && awayRank !== null && homeRank <= 4 && awayRank <= 4) score += 8;
  return Math.max(0, Math.min(100, score));
}

/** Deterministic excitement score (0..100) for finished or live games based on closeness, total scoring, and OT. */
export function computeGameScore(
  homeScore: number | null,
  awayScore: number | null,
  status: NbaGameStatus,
  period: number | null,
): number | null {
  if (homeScore === null || awayScore === null || (status !== "final" && status !== "live")) return null;
  const diff = Math.abs(homeScore - awayScore);
  const total = homeScore + awayScore;
  let score = 60;
  if (diff <= 3) score += 26;
  else if (diff <= 7) score += 18;
  else if (diff <= 12) score += 8;
  else if (diff >= 25) score -= 18;
  if (total >= 245) score += 8;
  if ((period ?? 0) > 4) score += 12;
  return Math.max(0, Math.min(100, score));
}

/** Thermometer helper comparing recent game average points against season PPG. */
export function computeRecentForm(recentPts: readonly number[], seasonPpg: number | null): NbaRecentForm {
  if (!recentPts.length || seasonPpg === null || seasonPpg <= 0) return "normal";
  const avg = recentPts.reduce((acc, v) => acc + v, 0) / recentPts.length;
  const delta = avg - seasonPpg;
  if (delta >= 4 || avg >= seasonPpg * 1.15) return "hot";
  if (delta <= -4 || avg <= seasonPpg * 0.85) return "cold";
  return "normal";
}

function mapStatus(state: string | undefined, description: string | undefined): NbaGameStatus {
  const s = (state ?? "").toLowerCase();
  const desc = (description ?? "").toLowerCase();
  if (desc.includes("postponed")) return "postponed";
  if (s === "in") return "live";
  if (s === "post") return "final";
  return "scheduled";
}

function toInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function toFloat(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizePct(val: unknown): number | null {
  const n = toFloat(val);
  if (n === null) return null;
  return n > 1 ? Number((n / 100).toFixed(3)) : Number(n.toFixed(3));
}

function mapSeasonType(raw: unknown): string {
  const t = Number(raw);
  if (t === 1) return "preseason";
  if (t === 3) return "playoffs";
  if (t === 5) return "playin";
  return "regular";
}

export function parseEspnScoreboard(payload: unknown): RawGame[] {
  const root = (payload ?? {}) as { events?: Array<Record<string, any>> };
  const events = Array.isArray(root.events) ? root.events : [];
  const games: RawGame[] = [];

  for (const ev of events) {
    const comp = Array.isArray(ev.competitions) ? ev.competitions[0] : null;
    if (!comp) continue;
    const competitors: Array<Record<string, any>> = Array.isArray(comp.competitors) ? comp.competitors : [];
    const home = competitors.find((c) => c.homeAway === "home");
    const away = competitors.find((c) => c.homeAway === "away");
    if (!home || !away) continue;

    const homeMeta = resolveTeamMeta({ id: String(home.team?.id ?? ""), abbr: home.team?.abbreviation });
    const awayMeta = resolveTeamMeta({ id: String(away.team?.id ?? ""), abbr: away.team?.abbreviation });
    if (!homeMeta || !awayMeta) continue;

    const statusObj = (comp.status ?? ev.status ?? {}) as Record<string, any>;
    const statusType = (statusObj.type ?? {}) as Record<string, any>;
    const status = mapStatus(statusType.state, statusType.description);
    const period = toInt(statusObj.period);
    const clock = status === "live" && typeof statusObj.displayClock === "string" ? statusObj.displayClock : null;

    const tipoffAt = typeof ev.date === "string" && ev.date ? ev.date : new Date().toISOString();
    const homeScore = status === "scheduled" ? null : toInt(home.score);
    const awayScore = status === "scheduled" ? null : toInt(away.score);

    const homeQs = Array.isArray(home.linescores) ? home.linescores.map((q: any) => toInt(q?.value) ?? 0) : [];
    const awayQs = Array.isArray(away.linescores) ? away.linescores.map((q: any) => toInt(q?.value) ?? 0) : [];

    const seasonYear = toInt(ev.season?.year);
    const season = seasonYear ? `${seasonYear - 1}-${String(seasonYear % 100).padStart(2, "0")}` : currentNbaSeasonLabel(new Date(tipoffAt));

    games.push({
      gameId: String(ev.id),
      season,
      seasonType: mapSeasonType(ev.season?.type),
      gameDateBj: toBeijingDate(tipoffAt),
      tipoffAt,
      status,
      period,
      clock,
      homeTeamId: homeMeta.teamId,
      awayTeamId: awayMeta.teamId,
      homeScore,
      awayScore,
      quarterScores: homeQs.length || awayQs.length ? { home: homeQs, away: awayQs } : {},
      marqueeScore: computeMarqueeScore(homeMeta.teamId, awayMeta.teamId),
      gameScore: computeGameScore(homeScore, awayScore, status, period),
      venue: typeof comp.venue?.fullName === "string" ? comp.venue.fullName : null,
    });
  }

  return games;
}

export function parseEspnGameSummary(gameId: string, payload: unknown): RawPlayerBox[] {
  const root = (payload ?? {}) as { boxscore?: { players?: Array<Record<string, any>> } };
  const teamBlocks = Array.isArray(root.boxscore?.players) ? root.boxscore.players : [];
  const rows: RawPlayerBox[] = [];

  for (const block of teamBlocks) {
    const teamMeta = resolveTeamMeta({ id: String(block.team?.id ?? ""), abbr: block.team?.abbreviation });
    if (!teamMeta) continue;
    const statGroup = Array.isArray(block.statistics) ? block.statistics[0] : null;
    if (!statGroup) continue;
    const keys: string[] = Array.isArray(statGroup.keys) ? statGroup.keys : Array.isArray(statGroup.names) ? statGroup.names : [];
    const athletes: Array<Record<string, any>> = Array.isArray(statGroup.athletes) ? statGroup.athletes : [];

    const idx = (names: string[]) => keys.findIndex((k) => names.includes(k));
    const iMin = idx(["MIN", "minutes"]);
    const iPts = idx(["PTS", "points"]);
    const iReb = idx(["REB", "rebounds"]);
    const iAst = idx(["AST", "assists"]);
    const iStl = idx(["STL", "steals"]);
    const iBlk = idx(["BLK", "blocks"]);
    const iTov = idx(["TO", "TOV", "turnovers"]);
    const iFg = idx(["FG", "fieldGoalsMade-fieldGoalsAttempted"]);
    const iTp = idx(["3PT", "threePointFieldGoalsMade-threePointFieldGoalsAttempted"]);
    const iFt = idx(["FT", "freeThrowsMade-freeThrowsAttempted"]);
    const iPm = idx(["+/-", "plusMinus"]);

    for (const entry of athletes) {
      if (entry.didNotPlay) continue;
      const athlete = (entry.athlete ?? {}) as Record<string, any>;
      const playerId = String(athlete.id ?? "");
      const playerName = String(athlete.displayName ?? athlete.shortName ?? "").trim();
      if (!playerId || !playerName) continue;
      const stats: string[] = Array.isArray(entry.stats) ? entry.stats.map(String) : [];
      const at = (i: number) => (i >= 0 && i < stats.length ? stats[i]! : "");

      const pts = toInt(at(iPts)) ?? 0;
      const reb = toInt(at(iReb)) ?? 0;
      const ast = toInt(at(iAst)) ?? 0;
      const stl = toInt(at(iStl)) ?? 0;
      const blk = toInt(at(iBlk)) ?? 0;
      const tov = toInt(at(iTov)) ?? 0;
      const pm = toInt(at(iPm));
      const gs = Number((pts + 0.4 * ast + 0.3 * reb + stl + blk - tov).toFixed(1));

      rows.push({
        gameId,
        playerId,
        playerName,
        teamId: teamMeta.teamId,
        starter: Boolean(entry.starter),
        minutes: at(iMin) || null,
        pts,
        reb,
        ast,
        stl,
        blk,
        tov,
        fg: at(iFg) || null,
        tp: at(iTp) || null,
        ft: at(iFt) || null,
        plusMinus: pm,
        gameScore: gs,
      });
    }
  }

  return rows;
}

export function parseEspnStandings(payload: unknown): RawStanding[] {
  const root = (payload ?? {}) as { children?: Array<Record<string, any>> };
  const conferences = Array.isArray(root.children) ? root.children : [];
  const rows: RawStanding[] = [];

  for (const conf of conferences) {
    const entries: Array<Record<string, any>> = Array.isArray(conf.standings?.entries) ? conf.standings.entries : [];
    const sorted = [...entries];
    for (let i = 0; i < sorted.length; i++) {
      const entry = sorted[i]!;
      const team = (entry.team ?? {}) as Record<string, any>;
      const teamMeta = resolveTeamMeta({ id: String(team.id ?? ""), abbr: team.abbreviation });
      if (!teamMeta) continue;
      const stats: Array<Record<string, any>> = Array.isArray(entry.stats) ? entry.stats : [];
      const statByName = (name: string) => stats.find((s) => s.name === name || s.type === name || s.abbreviation === name);

      const wins = toInt(statByName("wins")?.value) ?? 0;
      const losses = toInt(statByName("losses")?.value) ?? 0;
      const pctRaw = toFloat(statByName("winPercent")?.value);
      const winPct = pctRaw !== null ? Number(pctRaw.toFixed(3)) : wins + losses > 0 ? Number((wins / (wins + losses)).toFixed(3)) : 0;
      const seed = toInt(statByName("playoffSeed")?.value) ?? i + 1;
      const gbVal = statByName("gamesBehind")?.displayValue ?? null;
      const streakVal = statByName("streak")?.displayValue ?? null;
      const l10Val = statByName("Last Ten Games")?.displayValue ?? statByName("last10")?.displayValue ?? null;
      const homeVal = statByName("Home")?.displayValue ?? statByName("home")?.displayValue ?? null;
      const roadVal = statByName("Road")?.displayValue ?? statByName("away")?.displayValue ?? null;
      const logoHref = Array.isArray(team.logos) && team.logos[0]?.href ? String(team.logos[0].href) : null;
      const colorHex = typeof team.color === "string" && team.color ? `#${team.color.replace(/^#/, "")}` : null;

      rows.push({
        teamId: teamMeta.teamId,
        wins,
        losses,
        winPct,
        gamesBack: gbVal ? String(gbVal) : null,
        confRank: seed,
        streak: streakVal ? String(streakVal) : null,
        last10: l10Val ? String(l10Val) : null,
        homeRecord: homeVal ? String(homeVal) : null,
        awayRecord: roadVal ? String(roadVal) : null,
        logoUrl: logoHref,
        colorHex,
      });
    }
  }

  return rows;
}

export function parseEspnLeaders(payload: unknown): RawPlayerStat[] {
  const root = (payload ?? {}) as { leaders?: { categories?: Array<Record<string, any>> } | Array<Record<string, any>> };
  const categories = Array.isArray(root.leaders)
    ? root.leaders
    : Array.isArray(root.leaders?.categories)
      ? root.leaders.categories
      : [];

  const byPlayer = new Map<string, RawPlayerStat>();
  const season = currentNbaSeasonLabel();

  for (const cat of categories) {
    const catName = String(cat.name ?? cat.abbreviation ?? "").toLowerCase();
    const leaders: Array<Record<string, any>> = Array.isArray(cat.leaders) ? cat.leaders : [];
    for (const item of leaders) {
      const athlete = (item.athlete ?? {}) as Record<string, any>;
      const playerId = String(athlete.id ?? "");
      const nameEn = String(athlete.displayName ?? "").trim();
      if (!playerId || !nameEn) continue;
      const teamMeta = resolveTeamMeta({ id: String(athlete.team?.id ?? ""), abbr: athlete.team?.abbreviation });
      const starMeta = starPlayerMetaForName(nameEn);

      const existing = byPlayer.get(playerId) ?? {
        playerId,
        slug: starMeta?.slug ?? null,
        nameZh: starMeta?.nameZh ?? nameEn,
        nameEn,
        teamId: teamMeta?.teamId ?? null,
        position: typeof athlete.position?.abbreviation === "string" ? athlete.position.abbreviation : null,
        jersey: athlete.jersey ? String(athlete.jersey) : null,
        headshotUrl: typeof athlete.headshot?.href === "string" ? athlete.headshot.href : null,
        injuryStatus: typeof athlete.injuries?.[0]?.status === "string" ? athlete.injuries[0].status : null,
        injuryNote: typeof athlete.injuries?.[0]?.shortComment === "string" ? athlete.injuries[0].shortComment : null,
        season,
        gp: 0,
        mpg: null,
        ppg: null,
        rpg: null,
        apg: null,
        spg: null,
        bpg: null,
        fgPct: null,
        tpPct: null,
        ftPct: null,
        recentForm: "normal",
        aiScoutSummary: null,
      };

      const val = toFloat(item.value);
      if (catName.includes("pointspergame") || catName === "pts") existing.ppg = val !== null ? Number(val.toFixed(1)) : existing.ppg;
      else if (catName.includes("reboundspergame") || catName === "reb") existing.rpg = val !== null ? Number(val.toFixed(1)) : existing.rpg;
      else if (catName.includes("assistspergame") || catName === "ast") existing.apg = val !== null ? Number(val.toFixed(1)) : existing.apg;
      else if (catName.includes("stealspergame") || catName === "stl") existing.spg = val !== null ? Number(val.toFixed(1)) : existing.spg;
      else if (catName.includes("blockspergame") || catName === "blk") existing.bpg = val !== null ? Number(val.toFixed(1)) : existing.bpg;
      else if (catName.includes("fieldgoalpct")) existing.fgPct = normalizePct(val) ?? existing.fgPct;
      else if (catName.includes("threepointfieldgoalpct") || catName.includes("3pt")) existing.tpPct = normalizePct(val) ?? existing.tpPct;

      const statsList: Array<Record<string, any>> = Array.isArray(item.statistics) ? item.statistics : [];
      for (const st of statsList) {
        const key = String(st.name ?? st.abbreviation ?? "").toLowerCase();
        const sv = toFloat(st.value);
        if (key === "gamesplayed" || key === "gp") existing.gp = Math.trunc(sv ?? existing.gp);
        else if (key === "avgminutes" || key === "mpg" || key === "min") existing.mpg = sv !== null ? Number(sv.toFixed(1)) : existing.mpg;
        else if (key === "avgpoints" || key === "ppg") existing.ppg = sv !== null ? Number(sv.toFixed(1)) : existing.ppg;
        else if (key === "avgrebounds" || key === "rpg") existing.rpg = sv !== null ? Number(sv.toFixed(1)) : existing.rpg;
        else if (key === "avgassists" || key === "apg") existing.apg = sv !== null ? Number(sv.toFixed(1)) : existing.apg;
        else if (key === "avgsteals" || key === "spg") existing.spg = sv !== null ? Number(sv.toFixed(1)) : existing.spg;
        else if (key === "avgblocks" || key === "bpg") existing.bpg = sv !== null ? Number(sv.toFixed(1)) : existing.bpg;
        else if (key === "fieldgoalpct" || key === "fg%") existing.fgPct = normalizePct(sv) ?? existing.fgPct;
        else if (key === "threepointfieldgoalpct" || key === "3p%") existing.tpPct = normalizePct(sv) ?? existing.tpPct;
        else if (key === "freethrowpct" || key === "ft%") existing.ftPct = normalizePct(sv) ?? existing.ftPct;
      }

      byPlayer.set(playerId, existing);
    }
  }

  return [...byPlayer.values()];
}

async function defaultGetJson(url: string): Promise<unknown> {
  const res = requireOk(
    await guardedFetch(url, {
      timeoutMs: 12_000,
      headers: {
        "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        accept: "application/json, text/plain, */*",
      },
    }),
    `espn:${url}`,
  );
  return JSON.parse(res.text());
}

export class EspnProvider implements NbaDataProvider {
  private readonly getJson: (url: string) => Promise<unknown>;

  constructor(opts?: { getJson?: (url: string) => Promise<unknown> }) {
    this.getJson = opts?.getJson ?? defaultGetJson;
  }

  async fetchScoreboard(dateYyyymmdd?: string): Promise<RawGame[]> {
    const qs = dateYyyymmdd ? `?dates=${encodeURIComponent(dateYyyymmdd)}` : "";
    const json = await this.getJson(`${ESPN_BASE}/site/v2/sports/basketball/nba/scoreboard${qs}`);
    return parseEspnScoreboard(json);
  }

  async fetchGameSummary(gameId: string): Promise<RawPlayerBox[]> {
    const json = await this.getJson(`${ESPN_BASE}/site/v2/sports/basketball/nba/summary?event=${encodeURIComponent(gameId)}`);
    return parseEspnGameSummary(gameId, json);
  }

  async fetchStandings(): Promise<RawStanding[]> {
    const json = await this.getJson(`${ESPN_BASE}/v2/sports/basketball/nba/standings`);
    return parseEspnStandings(json);
  }

  async fetchLeaders(): Promise<RawPlayerStat[]> {
    const json = await this.getJson(`${ESPN_BASE}/site/v3/sports/basketball/nba/leaders`);
    return parseEspnLeaders(json);
  }
}
