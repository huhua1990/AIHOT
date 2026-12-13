import { IconHistory } from "@aihot/web/components/icons";
import { L } from "@aihot/web/lib/i18n";
import { defineWebModule } from "@aihot/web/modules";

export const resetMonitorWebModule = defineWebModule({
  name: "reset-monitor",
  sidebar: {
    sectionKey: "models",
    section: L("模型", "Models"),
    items: [
      {
        to: "/codex-reset",
        label: L("重置监控", "Reset Monitor"),
        icon: IconHistory,
        covers: ["/antigravity-reset", "/claude-reset", "/grok-bot-reset"],
      },
    ],
  },
  tools: [
    {
      to: "/codex-reset",
      label: L("重置监控", "Reset Monitor"),
      icon: <IconHistory size={20} />,
    },
  ],
  agent: () => import("./web/agent-part.tsx"),
});
