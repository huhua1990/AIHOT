import { defineServerModule } from "@aihot/backend/modules";
import type { DistributionNbaSource } from "./contracts.ts";
import { distributionAdmin } from "./backend/auth.ts";
import { distributionEnabled } from "./backend/config.ts";
import {
  generateBreakingStoryDrafts,
  generateDailyReportDraft,
  generatePostgameDrafts,
  generateWeeklyPowerRankingsDraft,
  polishQueue,
} from "./backend/generate.ts";
import { setDistributionNbaSource } from "./backend/nba-source.ts";
import { registerDistributionRoutes } from "./backend/routes.ts";
import { pruneDistributionDrafts } from "./backend/store.ts";

export function createDistributionServerModule(nbaSource?: DistributionNbaSource) {
  if (nbaSource) {
    setDistributionNbaSource(nbaSource);
  }
  return defineServerModule({
    name: "distribution",
    admin: distributionAdmin,
    http: registerDistributionRoutes,
    tables: {
      distribution_drafts: "bounded",
    },
    retention: pruneDistributionDrafts,
    models: {
      distribution_copy: {
        label: "内容分发（头条备选标题、开篇钩子与评论区互动提问）",
        env: "DISTRIBUTION_COPY_MODEL",
        purposes: ["distribution_copy"],
      },
    },
    queues: [polishQueue],
    schedules: [
      {
        name: "distribution.daily_report",
        cron: "20 8 * * *",
        missed: "once",
        run: () => generateDailyReportDraft(),
        when: distributionEnabled,
      },
      {
        name: "distribution.postgame",
        cron: "*/20 * * * *",
        run: () => generatePostgameDrafts(),
        when: distributionEnabled,
        quietHeartbeatMs: 3600_000,
        hasWork: (r) => Number((r as { created?: number })?.created ?? 0) > 0,
      },
      {
        name: "distribution.breaking",
        cron: "10 */2 * * *",
        run: () => generateBreakingStoryDrafts(),
        when: distributionEnabled,
        quietHeartbeatMs: 3600_000,
        hasWork: (r) => Number((r as { created?: number })?.created ?? 0) > 0,
      },
      {
        name: "distribution.power_rankings",
        cron: "45 8 * * 1",
        missed: "once",
        run: () => generateWeeklyPowerRankingsDraft(),
        when: distributionEnabled,
      },
    ],
  });
}

export default createDistributionServerModule();
