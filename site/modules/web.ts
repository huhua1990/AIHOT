// What the site's modules add to the web pages (site/modules/index.ts).
import type { WebModule } from "@aihot/web/modules";
import { leaderboardWebModule } from "@aihot/leaderboard/web";
import { resetMonitorWebModule } from "@aihot/reset-monitor/web";

export const WEB_MODULES: readonly WebModule[] = [
  leaderboardWebModule,
  resetMonitorWebModule,
];
