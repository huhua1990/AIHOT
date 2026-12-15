// The backend of the site's modules, installed by the api and the worker when they start (site/modules/index.ts).
import type { ServerModule } from "@aihot/backend/modules";
import { createDistributionServerModule } from "../../modules/distribution/server.ts";
import { getGameDetail, getGamesPage, getStandingsPage } from "../../modules/nba/backend/queries.ts";
import nbaServerModule from "../../modules/nba/server.ts";

const distributionServerModule = createDistributionServerModule({
  getGamesPage,
  getGameDetail,
  getStandingsPage,
});

export const SERVER_MODULES: readonly ServerModule[] = [nbaServerModule, distributionServerModule];
