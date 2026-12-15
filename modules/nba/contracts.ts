// Shared JSON contracts between modules/nba/backend and modules/nba/web.

export interface NbaTeamView {
  teamId: string;
  abbr: string;
  slug: string;
  nameZh: string;
  nameEn: string;
  conference: "East" | "West";
  division: string;
  logoUrl: string | null;
  colorHex: string | null;
  wins: number;
  losses: number;
  winPct: number;
  gamesBack: string | null;
  confRank: number | null;
  streak: string | null;
  last10: string | null;
  homeRecord: string | null;
  awayRecord: string | null;
}

export type NbaGameStatus = "scheduled" | "live" | "final" | "postponed";

export interface NbaQuarterScores {
  home?: number[];
  away?: number[];
}

export interface NbaGameBriefRedBlackItem {
  player: string;
  stats: string;
  reason: string;
}

export interface NbaGameBriefView {
  gameId: string;
  kind: "pregame" | "postgame";
  headline: string;
  tldr: string;
  watchPoints: string[];
  turningPoint: string | null;
  redBlackList: {
    red?: NbaGameBriefRedBlackItem[];
    black?: NbaGameBriefRedBlackItem[];
  };
  fanTakeaway: string | null;
  model: string;
  generatedAt: string;
}

export interface NbaGameView {
  gameId: string;
  season: string;
  seasonType: string;
  gameDateBj: string;
  tipoffAt: string;
  status: NbaGameStatus;
  period: number | null;
  clock: string | null;
  homeTeam: NbaTeamView;
  awayTeam: NbaTeamView;
  homeScore: number | null;
  awayScore: number | null;
  quarterScores: NbaQuarterScores;
  marqueeScore: number;
  gameScore: number | null;
  venue: string | null;
  briefs: {
    pregame: NbaGameBriefView | null;
    postgame: NbaGameBriefView | null;
  };
}

export interface NbaGamesResponse {
  date: string;
  todayBj: string;
  availableDates: string[];
  games: NbaGameView[];
}

export interface NbaPlayerBoxView {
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

export interface NbaGameDetailResponse {
  game: NbaGameView;
  awayPlayers: NbaPlayerBoxView[];
  homePlayers: NbaPlayerBoxView[];
}

export interface NbaPowerRankingRow {
  weekKey: string;
  rank: number;
  prevRank: number | null;
  team: NbaTeamView;
  tier: string;
  blurbZh: string;
  mvpRank: number | null;
  generatedAt: string;
}

export interface NbaStandingsResponse {
  snapshotDate: string | null;
  east: NbaTeamView[];
  west: NbaTeamView[];
  powerRankingsWeek: string | null;
  powerRankings: NbaPowerRankingRow[];
}

export type NbaRecentForm = "hot" | "normal" | "cold";

export interface NbaPlayerView {
  playerId: string;
  slug: string | null;
  nameZh: string;
  nameEn: string;
  team: NbaTeamView | null;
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

export interface NbaPlayersResponse {
  sort: "ppg" | "rpg" | "apg" | "spg" | "bpg";
  query: string;
  team: string;
  players: NbaPlayerView[];
  teams: Array<{ abbr: string; slug: string; nameZh: string }>;
}

export interface NbaPlayerGameLogEntry {
  gameId: string;
  gameDateBj: string;
  opponentAbbr: string;
  opponentNameZh: string;
  homeOrAway: "H" | "A";
  result: string;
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

export interface NbaPlayerDetailResponse {
  player: NbaPlayerView;
  recentGames: NbaPlayerGameLogEntry[];
  compare: NbaPlayerView | null;
  candidates: Array<{ playerId: string; slug: string | null; nameZh: string; nameEn: string; teamAbbr: string | null; ppg: number | null }>;
}

export interface NbaDebateView {
  debateId: string;
  debateDate: string;
  topicTitle: string;
  contextTldr: string;
  sideALabel: string;
  sideAArgs: string[];
  sideBLabel: string;
  sideBArgs: string[];
  votesA: number;
  votesB: number;
  relatedStoryId: string | null;
  quoteText: string | null;
  quoteAuthor: string | null;
  quoteContext: string | null;
  generatedAt: string;
}

export interface NbaBuzzResponse {
  debates: NbaDebateView[];
}

export interface NbaVoteResponse {
  debateId: string;
  votesA: number;
  votesB: number;
}

export type NbaTopicPartData =
  | {
      kind: "team";
      team: NbaTeamView;
      recentGame: {
        gameId: string;
        gameDateBj: string;
        status: NbaGameStatus;
        tipoffAt: string;
        opponentAbbr: string;
        opponentNameZh: string;
        scoreLine: string | null;
        isHome: boolean;
      } | null;
      injuredPlayers: Array<{ playerId: string; nameZh: string; nameEn: string; injuryStatus: string | null; injuryNote: string | null }>;
    }
  | {
      kind: "player";
      player: NbaPlayerView;
      recentGames: Array<{
        gameId: string;
        gameDateBj: string;
        opponentAbbr: string;
        pts: number;
        reb: number;
        ast: number;
      }>;
    };
