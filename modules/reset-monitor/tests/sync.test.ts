import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import http from "node:http";
import { gzipSync } from "node:zlib";
import { after, before, beforeEach, test } from "node:test";
import { config } from "@aihot/backend/config";
import { closeDb, sql } from "@aihot/backend/db";
import { clearSnapshotCache, loadResetAlerts, loadSnapshot } from "../backend/queries.ts";
import { syncAllProducts, syncProduct } from "../backend/sync.ts";
import { CODEX_SAMPLE, simpleSample } from "./fixtures/sample-payloads.ts";

let mode: "ok" | "500" = "ok";
let etagSuffix = "v1";
const seenHeaders: Array<{ url: string; ae: string | undefined; ua: string | undefined; inm: string | undefined }> = [];

const upstream = http.createServer((req, res) => {
  const reqUrl = req.url ?? "/";
  seenHeaders.push({
    url: reqUrl,
    ae: req.headers["accept-encoding"],
    ua: req.headers["user-agent"],
    inm: req.headers["if-none-match"],
  });

  if (mode === "500") {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "upstream_down" }));
    return;
  }

  const slug = reqUrl.replace("/api/v1/", "");
  const etag = `W/"${slug}-${etagSuffix}"`;
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, { etag });
    res.end();
    return;
  }

  const payload = slug === "codex-resets" ? CODEX_SAMPLE : simpleSample();
  const gz = gzipSync(Buffer.from(JSON.stringify(payload), "utf8"));
  res.writeHead(200, {
    "content-type": "application/json; charset=utf-8",
    "content-encoding": "gzip",
    etag,
  });
  res.end(gz);
});

await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", () => resolve()));
const { port } = upstream.address() as { port: number };
process.env.RESET_MONITOR_UPSTREAM_URL = `http://127.0.0.1:${port}`;

const prevAllowPrivate = config.allowPrivateNetworkFetch;
before(() => {
  config.allowPrivateNetworkFetch = true;
});

after(async () => {
  config.allowPrivateNetworkFetch = prevAllowPrivate;
  await new Promise<void>((resolve) => upstream.close(() => resolve()));
  await closeDb();
});

beforeEach(async () => {
  mode = "ok";
  etagSuffix = "v1";
  seenHeaders.length = 0;
  clearSnapshotCache();
  await sql`TRUNCATE reset_monitor_snapshots`;
});

test("syncAllProducts sends gzip + User-Agent, honors 304 ETag, and preserves snapshot + raises alert on failures", async () => {
  const first = await syncAllProducts();
  assert.equal(first.every((r) => r.status === "updated"), true);
  assert.equal(seenHeaders.length, 4);
  for (const h of seenHeaders) {
    assert.match(h.ae ?? "", /gzip/);
    assert.ok((h.ua ?? "").includes("reset-monitor/1.0"));
    assert.equal(h.inm, undefined);
  }

  const snap = await loadSnapshot("codex");
  assert.equal(snap?.etag, 'W/"codex-resets-v1"');
  assert.equal(snap?.payload.count, CODEX_SAMPLE.count);
  assert.equal(snap?.consecutive_failures, 0);

  // Second sync sends If-None-Match and receives 304
  seenHeaders.length = 0;
  const second = await syncProduct("codex");
  assert.equal(second.status, "not_modified");
  assert.equal(seenHeaders[0]?.inm, 'W/"codex-resets-v1"');

  // Upstream 500 preserves payload and triggers alert after 3 consecutive failures
  mode = "500";
  for (let i = 1; i <= 3; i++) {
    const errRes = await syncProduct("codex");
    assert.equal(errRes.status, "error");
    const row = await loadSnapshot("codex");
    assert.equal(row?.consecutive_failures, i);
    assert.equal(row?.payload.count, CODEX_SAMPLE.count, "existing snapshot must be preserved on error");
  }

  const alerts = await loadResetAlerts(Date.parse("2026-12-13T17:45:00.000+08:00"));
  assert.ok(alerts.some((f) => f.key === "reset-monitor.codex.sync-failed"));

  // Recovery clears failures on next 200
  mode = "ok";
  etagSuffix = "v2";
  const recovered = await syncProduct("codex");
  assert.equal(recovered.status, "updated");
  const afterRow = await loadSnapshot("codex");
  assert.equal(afterRow?.consecutive_failures, 0);
  assert.equal(afterRow?.etag, 'W/"codex-resets-v2"');
});
