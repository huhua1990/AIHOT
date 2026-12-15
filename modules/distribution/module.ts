import { defineModule } from "@aihot/contracts/modules";

export default defineModule({
  name: "distribution",
  pages: [
    {
      path: "distribution",
      file: "web/workbench.tsx",
      admin: true,
      nav: "内容分发",
    },
    {
      path: "runs",
      file: "web/runs.tsx",
      admin: true,
      nav: "运行监控",
    },
  ],
  apiPaths: [/^\/api\/admin\/distribution(?:\/|$)/],
});
