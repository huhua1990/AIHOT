import type { DistributionNbaSource } from "../contracts.ts";

let currentSource: DistributionNbaSource = {
  async getGamesPage() {
    return { games: [] };
  },
  async getGameDetail() {
    return null;
  },
  async getStandingsPage() {
    return { powerRankingsWeek: null, powerRankings: [] };
  },
};

export function setDistributionNbaSource(source: DistributionNbaSource): void {
  currentSource = source;
}

export function getDistributionNbaSource(): DistributionNbaSource {
  return currentSource;
}
