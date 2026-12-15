import { IconChart, IconMessage, IconUsers } from "@aihot/web/components/icons";
import { L } from "@aihot/web/lib/i18n";
import { defineWebModule } from "@aihot/web/modules";
import { IconBasketball } from "./web/shared.tsx";

export default defineWebModule({
  name: "nba",
  sidebar: {
    sectionKey: "nba",
    section: L("NBA 数据", "NBA Data"),
    items: [
      { to: "/games", label: L("赛程比分", "Games"), icon: IconBasketball },
      { to: "/standings", label: L("战绩战力", "Standings"), icon: IconChart },
      { to: "/players", label: L("球星榜", "Players"), icon: IconUsers },
      { to: "/buzz", label: L("球迷热议", "Fan Buzz"), icon: IconMessage },
    ],
  },
  tabs: [
    {
      key: "games",
      to: "/games",
      label: L("赛程", "Games"),
      icon: IconBasketball,
      covers: ["/standings", "/players", "/buzz"],
    },
  ],
  tools: [
    { to: "/standings", label: L("东西部战绩与战力榜", "NBA Standings & Power Rankings"), icon: <IconChart size={18} /> },
    { to: "/players", label: L("球星数据与 PK 对比", "NBA Player Stats & Compare"), icon: <IconUsers size={18} /> },
    { to: "/buzz", label: L("今日球迷辩论与金句", "NBA Fan Debates & Quotes"), icon: <IconMessage size={18} /> },
  ],
  agent: () => import("./web/AgentNbaPart.tsx"),
  topicPage: () => import("./web/TopicNbaHeader.tsx"),
});
