import { isMultiTenantEnabled, rootSql } from "@aihot/backend/db";
import { loadTenantCatalogFromDb } from "@aihot/backend/tenant/loader";
import { startHeartbeat } from "@aihot/backend/operations/heartbeat";
import { startWorkerWatchdog } from "@aihot/backend/operations/watch";
import { closeSearchIndex } from "@aihot/backend/publication/search-index";
import { buildApp } from "./app.ts";
import { hasWebBuild } from "./http/web.ts";
import { handleHttpShutdown, prepareHttpProcess } from "./http/lifecycle.ts";

// Bound request queries and abandoned transactions so a slow query cannot wedge the API pool.
const listener = prepareHttpProcess({ statementTimeoutMs: 30_000, idleInTransactionTimeoutMs: 60_000 });

const mtMode = isMultiTenantEnabled();
const enableWeb = process.env.NODE_ENV === "production" || hasWebBuild();
if (mtMode) {
  const loaded = await loadTenantCatalogFromDb(rootSql);
  console.log(JSON.stringify({ level: "info", svc: "api", msg: "loaded multi-tenant catalog", scenes: loaded.count }));
}
const app = await buildApp({ originCache: true, l0Snapshots: !mtMode, web: enableWeb && !mtMode });
if (!enableWeb) {
  app.log.info("web build missing; serving API only in dev (run `npm run dev:web` or `npm run build -w @aihot/web`)");
}
const address = await app.listen(listener);
// An ephemeral local server learns its canonical origin only after the listener owns the port.
if (process.env.SITE_URL) {
  const site = new URL(process.env.SITE_URL);
  if (site.port === "0") {
    site.port = new URL(address).port;
    process.env.SITE_URL = site.origin;
  }
}
const stopHeartbeat = mtMode ? async () => {} : startHeartbeat(`api:${listener.port}`);
if (!mtMode) startWorkerWatchdog();

handleHttpShutdown(async () => {
  await app.close();
  await stopHeartbeat();
  closeSearchIndex();
});
