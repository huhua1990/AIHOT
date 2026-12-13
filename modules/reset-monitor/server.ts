import { z } from "zod";
import { collectionEnabled } from "@aihot/backend/config";
import { defineServerModule, type AgentAbility } from "@aihot/backend/modules";
import { siteUrl } from "@aihot/backend/publication/links";
import { RESET_PRODUCTS } from "./contracts.ts";
import {
  loadResetAlerts,
  loadResetMarkdown,
  loadResetMcpResult,
  loadResetSitemapEntries,
  pruneResetMonitorSnapshots,
} from "./backend/queries.ts";
import { registerResetMonitorRoutes } from "./backend/routes.ts";
import { syncAllProducts } from "./backend/sync.ts";

const EMPTY_INPUT = z.object({});

const abilities: AgentAbility[] = RESET_PRODUCTS.map((product) => ({
  path: `/${product.apiSlug}`,
  title: `${product.name} 额度重置`,
  ask: `${product.name} 今天或最近有没有额度重置、发重置卡，什么时候生效`,
  answer: () => loadResetMarkdown(product.key),
  etagPrefix: `agent-${product.apiSlug}`,
  cacheControl: "public, max-age=60, s-maxage=60, must-revalidate",
  mcp: {
    tool: product.mcpTool,
    use: `查 ${product.name} 额度重置监控、待生效预告和近期重置记录`,
    description: `Read ${product.name} quota reset and reset-card monitor status, upcoming announcements, 90-day statistics, and recent records (synced from aihot.news).`,
    input: EMPTY_INPUT,
    run: () => loadResetMcpResult(product.key),
  },
}));

export const resetMonitorServerModule = defineServerModule({
  name: "reset-monitor",
  tables: {
    reset_monitor_snapshots: "bounded",
  },
  retention: (now) => pruneResetMonitorSnapshots(now),
  http: (app) => {
    registerResetMonitorRoutes(app);
  },
  schedules: [
    {
      name: "reset-monitor.sync",
      cron: "*/10 * * * *",
      missed: "skip",
      when: collectionEnabled,
      run: () => syncAllProducts(),
    },
  ],
  agent: {
    abilities,
    pages: RESET_PRODUCTS.map((p) => ({
      ask: `${p.name} 额度重置完整日历与中英文原帖`,
      where: `${siteUrl(`/${p.pagePath}.md`)}（网页：${siteUrl(`/${p.pagePath}`)}）`,
    })),
  },
  llms: () => ({
    api: RESET_PRODUCTS.map(
      (p) => `- \`GET ${siteUrl(`/api/v1/${p.apiSlug}`)}\`（最近 7 天 \`/recent\`）: ${p.name} 额度重置与重置卡监控（同步自 aihot.news 公开 API）`,
    ),
    pages: RESET_PRODUCTS.map((p) => `- [${p.name} 重置监控](${siteUrl(`/${p.pagePath}`)}): ${p.subtitle}`),
  }),
  sitemap: {
    entries: () => loadResetSitemapEntries(),
  },
  alerts: (now) => loadResetAlerts(now),
});
