import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { installModules } from "@aihot/backend/modules";
import { mcpToolName } from "@aihot/contracts/mcp";
import { buildApp } from "../../../apps/api/src/app.ts";
import { resetMonitorServerModule } from "../server.ts";
import { clearSnapshotCache, loadResetMcpResult } from "../backend/queries.ts";
import { CODEX_SAMPLE } from "./fixtures/sample-payloads.ts";

installModules([resetMonitorServerModule]);
const app = await buildApp();

after(async () => {
  await app.close();
  await closeDb();
});

beforeEach(async () => {
  clearSnapshotCache();
  await sql`TRUNCATE reset_monitor_snapshots`;
});

test("reset-monitor HTTP and MCP endpoints handle empty database gracefully", async () => {
  const siteRes = await app.inject("/api/site/codex-reset");
  assert.equal(siteRes.statusCode, 200);
  const siteBody = siteRes.json();
  assert.equal(siteBody.empty, true);
  assert.equal(siteBody.product.key, "codex");

  const v1Res = await app.inject("/api/v1/codex-resets");
  assert.equal(v1Res.statusCode, 503);

  const mdRes = await app.inject("/codex-reset.md");
  assert.equal(mdRes.statusCode, 200);
  assert.match(mdRes.body, /暂未完成首次数据同步/);

  const mcp = await loadResetMcpResult("codex");
  assert.ok(mcp.text.length > 0);
  assert.equal(mcp.structured.empty, true);
  assert.equal(mcpToolName(resetMonitorServerModule.agent!.abilities![0]!.mcp.tool), mcpToolName("get_codex_resets"));
});

test("reset-monitor endpoints serve populated snapshots, day details, 400 validation, v1 JSON, and 304 ETag", async () => {
  await sql`
    INSERT INTO reset_monitor_snapshots (product_key, schema_version, etag, payload, upstream_checked_at, last_attempt_at, last_success_at)
    VALUES (
      'codex',
      1,
      'W/"upstream-1"',
      ${sql.json(CODEX_SAMPLE as never)},
      ${new Date("2026-12-13T17:32:00.056+08:00")},
      ${new Date("2026-12-13T17:34:00.000+08:00")},
      ${new Date("2026-12-13T17:34:00.000+08:00")}
    )
  `;

  const siteRes = await app.inject("/api/site/codex-reset");
  assert.equal(siteRes.statusCode, 200);
  assert.equal(siteRes.json().stats90d.quotaResetCount, 2);

  const enSiteRes = await app.inject("/api/site/en/codex-reset");
  assert.equal(enSiteRes.statusCode, 200);
  assert.equal(enSiteRes.json().stats90d.resetCardCount, 1);

  const dayOk = await app.inject("/api/site/codex-reset/days/2026-12-12");
  assert.equal(dayOk.statusCode, 200);
  assert.equal(dayOk.json().events.length, 1);
  assert.equal(dayOk.json().events[0].relatedPosts.length, 1);

  const dayBad = await app.inject("/api/site/codex-reset/days/2026-02-30");
  assert.equal(dayBad.statusCode, 400);

  const v1Res = await app.inject("/api/v1/codex-resets");
  assert.equal(v1Res.statusCode, 200);
  assert.equal(v1Res.headers["access-control-allow-origin"], "*");
  assert.equal(v1Res.json().count, 5);

  const v1Recent = await app.inject("/api/v1/codex-resets/recent");
  assert.equal(v1Recent.statusCode, 200);
  assert.equal(v1Recent.json().count, 3);

  const v1Cached = await app.inject({
    url: "/api/v1/codex-resets",
    headers: { "if-none-match": String(v1Res.headers.etag) },
  });
  assert.equal(v1Cached.statusCode, 304);

  const mdRes = await app.inject("/codex-reset.md");
  assert.equal(mdRes.statusCode, 200);
  assert.match(String(mdRes.headers["content-type"]), /text\/markdown/);
  assert.match(String(mdRes.headers.link), /rel="canonical"/);

  const agentRes = await app.inject("/api/v1/agent/codex-resets");
  assert.equal(agentRes.statusCode, 200);
  assert.match(agentRes.body, /Codex 额度重置/);
});
