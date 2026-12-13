import { L } from "@aihot/web/lib/i18n";
import type { AgentPart } from "@aihot/web/modules";

const agentPart: AgentPart = {
  tools: [
    {
      name: "get_leaderboard",
      does: L("查看大模型实测排名、评分与官方 API 价格", "Read AI model benchmark rankings, scores, and API pricing"),
      ask: L("现在综合榜或编程榜排名前十的模型有哪些？", "Which models lead the overall or coding leaderboard?"),
    },
  ],
};

export default agentPart;
