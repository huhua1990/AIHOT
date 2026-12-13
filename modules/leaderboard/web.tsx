import { IconChart } from "@aihot/web/components/icons";
import { L } from "@aihot/web/lib/i18n";
import { defineWebModule } from "@aihot/web/modules";

export const leaderboardWebModule = defineWebModule({
  name: "leaderboard",
  sidebar: {
    sectionKey: "models",
    section: L("模型", "Models"),
    items: [
      {
        to: "/leaderboard",
        label: L("模型榜", "Leaderboard"),
        icon: IconChart,
        covers: [
          "/leaderboard/category/coding",
          "/leaderboard/category/reasoning",
          "/leaderboard/category/professional",
          "/leaderboard/category/knowledge",
        ],
      },
    ],
  },
  tools: [
    {
      to: "/leaderboard",
      label: L("模型榜", "Leaderboard"),
      icon: <IconChart size={20} />,
    },
  ],
  agent: () => import("./web/agent-part.tsx"),
});
