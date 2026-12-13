import { L } from "@aihot/web/lib/i18n";
import type { AgentPart } from "@aihot/web/modules";
import { RESET_PRODUCTS } from "../contracts.ts";

const agentPart: AgentPart = {
  tools: RESET_PRODUCTS.map((p) => ({
    name: p.mcpTool,
    does: L(`查看 ${p.name} 额度重置与发卡状态、预告和近 90 天统计`, `Check ${p.nameEn} quota resets, upcoming notices, and 90-day stats`),
    ask: L(`${p.name} 今天重置了吗？`, `Has ${p.nameEn} reset today?`),
  })),
  api: {
    group: L("重置监控", "Reset Monitor"),
    rows: RESET_PRODUCTS.map((p) => [
      `/api/v1/${p.apiSlug}`,
      L(`${p.name} 全量重置记录与监控状态（近 7 天加 /recent）`, `${p.nameEn} reset history and monitor status (/recent for last 7 days)`),
      L("每 10 分钟", "Every 10 min"),
    ]),
  },
};

export default agentPart;
