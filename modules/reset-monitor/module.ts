import { defineModule } from "@aihot/contracts/modules";

export const resetMonitorModule = defineModule({
  name: "reset-monitor",
  en: true,
  pages: [
    { path: "codex-reset", file: "web/routes/reset-page.tsx", id: "reset-monitor-codex", en: true },
    { path: "antigravity-reset", file: "web/routes/reset-page.tsx", id: "reset-monitor-antigravity", en: true },
    { path: "claude-reset", file: "web/routes/reset-page.tsx", id: "reset-monitor-claude", en: true },
    { path: "grok-bot-reset", file: "web/routes/reset-page.tsx", id: "reset-monitor-grok-bot", en: true },
  ],
  apiPaths: [
    /^\/api\/site\/(?:en\/)?(?:codex|antigravity|claude|grok-bot)-reset(?:\/days\/\d{4}-\d{2}-\d{2})?$/,
    /^\/api\/v1\/(?:codex|antigravity|claude|grok-bot)-resets(?:\/recent)?$/,
    /^\/(?:codex|antigravity|claude|grok-bot)-reset\.md$/,
  ],
});
