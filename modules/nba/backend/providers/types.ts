import type { NbaGameStatus, NbaQuarterScores, NbaRecentForm } from "../../contracts.ts";

export interface RawGame {
  gameId: string;
  season: string;
  seasonType: string;
  gameDateBj: string;
  tipoffAt: string;
  status: NbaGameStatus;
  period: number | null;
  clock: string | null;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number | null;
  awayScore: number | null;
  quarterScores: NbaQuarterScores;
  marqueeScore: number;
  gameScore: number | null;
  venue: string | null;
}

export interface RawPlayerBox {
  gameId: string;
  playerId: string;
  playerName: string;
  teamId: string;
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
  plusMinus: number | null;
  gameScore: number | null;
}

export interface RawStanding {
  teamId: string;
  wins: number;
  losses: number;
  winPct: number;
  gamesBack: string | null;
  confRank: number | null;
  streak: string | null;
  last10: string | null;
  homeRecord: string | null;
  awayRecord: string | null;
  logoUrl: string | null;
  colorHex: string | null;
}

export interface RawPlayerStat {
  playerId: string;
  slug: string | null;
  nameZh: string;
  nameEn: string;
  teamId: string | null;
  position: string | null;
  jersey: string | null;
  headshotUrl: string | null;
  injuryStatus: string | null;
  injuryNote: string | null;
  season: string;
  gp: number;
  mpg: number | null;
  ppg: number | null;
  rpg: number | null;
  apg: number | null;
  spg: number | null;
  bpg: number | null;
  fgPct: number | null;
  tpPct: number | null;
  ftPct: number | null;
  recentForm: NbaRecentForm | null;
  aiScoutSummary: string | null;
}

export interface NbaDataProvider {
  fetchScoreboard(dateYyyymmdd?: string): Promise<RawGame[]>;
  fetchGameSummary(gameId: string): Promise<RawPlayerBox[]>;
  fetchStandings(): Promise<RawStanding[]>;
  fetchLeaders(): Promise<RawPlayerStat[]>;
}
