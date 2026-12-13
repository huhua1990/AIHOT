import { defineModule } from "@aihot/contracts/modules";

export const leaderboardModule = defineModule({
  name: "leaderboard",
  en: true,
  pages: [
    { path: "leaderboard", file: "web/routes/leaderboard-page.tsx", id: "leaderboard-main", en: true },
    { path: "leaderboard/category/:category", file: "web/routes/leaderboard-page.tsx", id: "leaderboard-category", en: true },
  ],
  apiPaths: [
    /^\/api\/site\/(?:en\/)?leaderboard$/,
    /^\/leaderboard\.md$/,
  ],
});
