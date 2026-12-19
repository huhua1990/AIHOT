import type { AgentPart } from "@aihot/web/modules";
import leaderboardAgentPart from "@aihot/leaderboard/web-agent";
import resetMonitorAgentPart from "@aihot/reset-monitor/web-agent";

export const agentParts: readonly AgentPart[] = [
  leaderboardAgentPart,
  resetMonitorAgentPart,
];
