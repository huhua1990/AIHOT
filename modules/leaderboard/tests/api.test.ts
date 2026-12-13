import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import http from "node:http";
import { gzipSync } from "node:zlib";
import { after, before, beforeEach, test } from "node:test";
import { config } from "@aihot/backend/config";
import { closeDb, sql } from "@aihot/backend/db";
import { installModules } from "@aihot/backend/modules";
import { buildApp } from "../../../apps/api/src/app.ts";
import { clearLeaderboardCache, loadLeaderboardMcpResult } from "../backend/queries.ts";
import { syncAllBoards, syncBoard } from "../backend/sync.ts";
import { leaderboardServerModule } from "../server.ts";

const SAMPLE_MD = `# 大模型排行榜（2026年12月）

综合排名示例。

- 更新：2026-12-13 14:16（北京时间）
- 评测：39 项评测、12 家机构

## 排名

| 名次 | 模型 | 厂商 | AIHOT 评分 | 上线日期 | 官方 API 价格（每百万 Token，输入 / 输出） |
| --- | --- | --- | --- | --- | --- |
| 1 | [Claude Fable 5.2](https://aihot.news/leaderboard/claude-fable-5-2) | Anthropic | 76.9 | 2026-11-09 | ¥53.44 / ¥267.22 |
`;

let failMode = false;
const upstream = http.createServer((req, res) => {
  if (failMode) {
    res.writeHead(500);
    res.end("err");
    return;
  }
  const etag = `W/"lb-${req.url}"`;
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, { etag });
    res.end();
    return;
  }
  const gz = gzipSync(Buffer.from(SAMPLE_MD, "utf8"));
  res.writeHead(200, {
    "content-type": "text/markdown; charset=utf-8",
    "content-encoding": "gzip",
    etag,
  });
  res.end(gz);
});

await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", () => resolve()));
const { port } = upstream.address() as { port: number };
process.env.LEADERBOARD_UPSTREAM_URL = `http://127.0.0.1:${port}`;

installModules([leaderboardServerModule]);
const app = await buildApp();
const prevAllowPrivate = config.allowPrivateNetworkFetch;

before(() => {
  config.allowPrivateNetworkFetch = true;
});

after(async () => {
  config.allowPrivateNetworkFetch = prevAllowPrivate;
  await app.close();
  await new Promise<void>((resolve) => upstream.close(() => resolve()));
  await closeDb();
});

beforeEach(async () => {
  failMode = false;
  clearLeaderboardCache();
  await sql`TRUNCATE leaderboard_snapshots`;
});

test("leaderboard endpoints handle empty state, sync, ETag 304, and validation", async () => {
  const emptyRes = await app.inject("/api/site/leaderboard");
  assert.equal(emptyRes.statusCode, 200);
  assert.equal(emptyRes.json().empty, true);

  const emptyMcp = await loadLeaderboardMcpResult("overall");
  assert.equal(emptyMcp.structured.empty, true);
  assert.ok(emptyMcp.text.length > 0);

  const synced = await syncAllBoards();
  assert.equal(synced.every((r) => r.status === "updated"), true);

  const cached = await syncBoard("overall");
  assert.equal(cached.status, "not_modified");

  const populatedRes = await app.inject("/api/site/leaderboard?board=overall");
  assert.equal(populatedRes.statusCode, 200);
  assert.equal(populatedRes.json().empty, false);
  assert.equal(populatedRes.json().payload.entries[0].model, "Claude Fable 5.2");

  const badBoard = await app.inject("/api/site/leaderboard?board=unknown");
  assert.equal(badBoard.statusCode, 400);

  const mdRes = await app.inject("/leaderboard.md");
  assert.equal(mdRes.statusCode, 200);
  assert.match(String(mdRes.headers["content-type"]), /text\/markdown/);
});
