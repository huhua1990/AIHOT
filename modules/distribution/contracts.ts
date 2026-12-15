// Shared JSON contracts between modules/distribution/backend and modules/distribution/web.

export type DistributionPlatform = "toutiao";
export type DistributionFormat = "article" | "weitoutiao";
export type DistributionKind =
  | "daily_report"
  | "postgame_redblack"
  | "breaking_story"
  | "weekly_power_rankings";
export type DistributionStatus = "draft" | "published" | "archived";

export interface DistributionTeamInfo {
  abbr: string;
  nameZh: string;
  colorHex: string | null;
  wins: number;
  losses: number;
}

export interface DistributionGameBrief {
  headline: string;
  tldr: string;
  turningPoint: string | null;
  redBlackList: {
    red?: Array<{ player: string; stats: string; reason: string }>;
    black?: Array<{ player: string; stats: string; reason: string }>;
  };
  fanTakeaway: string | null;
}

export interface DistributionGameItem {
  gameId: string;
  gameDateBj: string;
  status: string;
  homeTeam: DistributionTeamInfo;
  awayTeam: DistributionTeamInfo;
  homeScore: number | null;
  awayScore: number | null;
  quarterScores: { home?: number[]; away?: number[] };
  marqueeScore: number;
  gameScore: number | null;
  briefs: {
    postgame: DistributionGameBrief | null;
  };
}

export interface DistributionGameDetail {
  game: DistributionGameItem;
}

export interface DistributionPowerRankingRow {
  rank: number;
  prevRank: number | null;
  team: DistributionTeamInfo;
  tier: string;
  blurbZh: string;
  mvpRank: number | null;
}

export interface DistributionStandingsData {
  powerRankingsWeek: string | null;
  powerRankings: DistributionPowerRankingRow[];
}

export interface DistributionNbaSource {
  getGamesPage: (date?: string, opts?: { now?: Date }) => Promise<{ games: DistributionGameItem[] }>;
  getGameDetail: (gameId: string) => Promise<DistributionGameDetail | null>;
  getStandingsPage: () => Promise<DistributionStandingsData>;
}

export interface PostgameScorecardCardData {
  dateBj: string;
  headline: string;
  awayTeam: { abbr: string; nameZh: string; colorHex: string | null; score: number };
  homeTeam: { abbr: string; nameZh: string; colorHex: string | null; score: number };
  quarterScores: { away: number[]; home: number[] };
  redList: Array<{ player: string; stats: string; reason: string }>;
  blackList: Array<{ player: string; stats: string; reason: string }>;
}

export interface DailyBriefCoverCardData {
  dateBj: string;
  headline: string;
  lead: string | null;
  bullets: string[];
  gameCount: number;
}

export interface BreakingFlashCardData {
  dateBj: string;
  kicker: string;
  headline: string;
  summary: string;
  sourceCount: number;
  sourceNames: string[];
}

export interface PowerRankingsCardData {
  weekKey: string;
  headline: string;
  rows: Array<{
    rank: number;
    prevRank: number | null;
    teamName: string;
    abbr: string;
    colorHex: string | null;
    record: string;
    tier: string;
  }>;
}

export type DistributionCardSpec =
  | {
      key: string;
      label: string;
      width: 1080;
      height: 1350;
      template: "postgame_scorecard";
      data: PostgameScorecardCardData;
    }
  | {
      key: string;
      label: string;
      width: 1200;
      height: 900;
      template: "daily_brief_cover";
      data: DailyBriefCoverCardData;
    }
  | {
      key: string;
      label: string;
      width: 1080;
      height: 1080;
      template: "breaking_flash_card";
      data: BreakingFlashCardData;
    }
  | {
      key: string;
      label: string;
      width: 1080;
      height: 1440;
      template: "power_rankings_card";
      data: PowerRankingsCardData;
    };

export interface DistributionDraftView {
  id: string;
  platform: DistributionPlatform;
  format: DistributionFormat;
  kind: DistributionKind;
  sourceKey: string;
  dateBj: string;
  status: DistributionStatus;
  titleCandidates: string[];
  selectedTitle: string;
  bodyText: string;
  bodyHtml: string;
  hook: string | null;
  closingQuestion: string | null;
  cards: DistributionCardSpec[];
  metadata: Record<string, unknown>;
  model: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DistributionListResponse {
  drafts: DistributionDraftView[];
  counts: {
    byStatus: Record<DistributionStatus, number>;
    byKind: Record<DistributionKind, number>;
  };
}

export interface DistributionCandidateGame {
  gameId: string;
  dateBj: string;
  matchup: string;
  scoreline: string;
  headline: string;
  marqueeScore: number;
  gameScore: number | null;
  hasDraft: boolean;
}

export interface DistributionCandidateStory {
  publicId: string;
  title: string;
  summary: string | null;
  sourceCount: number;
  heat: number;
  rank: number;
  hasDraft: boolean;
}

export interface DistributionCandidatesResponse {
  dailyReport: {
    date: string;
    title: string;
    hasDraft: boolean;
  } | null;
  powerRankings: {
    weekKey: string;
    teamCount: number;
    hasDraft: boolean;
  } | null;
  games: DistributionCandidateGame[];
  stories: DistributionCandidateStory[];
}
