import { defineModule } from "@aihot/contracts/modules";

export default defineModule({
  name: "nba",
  pages: [
    { path: "games", file: "web/games.tsx" },
    { path: "games/:id", file: "web/game-detail.tsx" },
    { path: "standings", file: "web/standings.tsx" },
    { path: "players", file: "web/players.tsx" },
    { path: "players/:id", file: "web/player-detail.tsx" },
    { path: "buzz", file: "web/buzz.tsx" },
  ],
  apiPaths: [/^\/api\/site\/nba(?:\/|$)/],
});
