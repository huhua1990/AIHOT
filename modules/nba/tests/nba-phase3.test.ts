import { stub } from "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { installModules } from "@aihot/backend/modules";
import { buildApp } from "../../../apps/api/src/app.ts";
import {
  generateDailyFanDebate,
  generateDuePostgameBriefs,
  generateDuePregameBriefs,
  generateWeeklyPowerRankings,
} from "../backend/ai.ts";
import { ensureTeamsSeeded } from "../backend/sync.ts";
import nbaServerModule from "../server.ts";

let stubHits = 0;
const llmStub = await stub((_hit, req) => {
  stubHits++;
  const body = JSON.parse(req.body) as { messages?: Array<{ content?: string }> };
  const promptText = body.messages?.map((m) => m.content ?? "").join("\n") ?? "";

  let content: unknown;
  if (promptText.includes("即将开打")) {
    content = {
      headline: "湖凯大战前瞻：内线对位决定走势",
      tldr: "两队近期状态接近，篮板控制和三分稳定性是本场关键。",
      watchPoints: ["詹姆斯与塔图姆正面对位", "外线三分命中率", "替补得分火力"],
      fanTakeaway: "宿敌重逢，谁能先把节奏拖进自己舒适区？",
    };
  } else if (promptText.includes("一分钟赛后复盘")) {
    content = {
      headline: "掘金末节轰出攻势客场带走胜利",
      tldr: "约基奇全能发挥稳定军心，掘金在最后五分钟打出 14 比 4 锁定胜局。",
      turningPoint: "第四节还剩 3 分半时约基奇连续助攻底角三分命中",
      red: [{ player: "Nikola Jokic", stats: "32+12+10", reason: "盘活全队进攻" }],
      black: [{ player: "Guest Bench", stats: "2分 1-7", reason: "外线手感冰凉" }],
      fanTakeaway: "卫冕冠军级别的末节执行力。",
    };
  } else if (promptText.includes("战力榜")) {
    content = {
      rankings: [
        { abbr: "BOS", tier: "争冠第一梯队", blurbZh: "攻防效率稳居联盟前列，阵容深度出色。", mvpRank: 2 },
        { abbr: "LAL", tier: "冲冠劲旅", blurbZh: "核心健康出勤，近期连胜势头强劲。", mvpRank: 4 },
      ],
    };
  } else {
    content = {
      topicTitle: "湖人与凯尔特人谁的季后赛容错率更高？",
      contextTldr: "近期两队都有稳定胜率表现，球迷围绕锋线深度与核心经验展开激烈讨论。",
      sideALabel: "支持凯尔特人",
      sideAArgs: ["首发五人组外线火力均衡", "防守端换防弹性大"],
      sideBLabel: "支持湖人",
      sideBArgs: ["内线冲击与罚球制造能力占优", "老将关键球更稳"],
      quoteText: "细节决定四月之后的胜负归属。",
      quoteAuthor: "勒布朗·詹姆斯",
      quoteContext: "赛后接受采访",
    };
  }

  return {
    id: `nba-stub-${stubHits}`,
    choices: [{ message: { content: JSON.stringify(content) } }],
    usage: { prompt_tokens: 10, completion_tokens: 20 },
  };
});

Object.assign(process.env, {
  NBA_EDITORIAL_MODEL: "default",
  LLM_BASE_URL: `${llmStub.url}/v1`,
  LLM_API_KEY: "test-key",
  LLM_MODEL: "courtside-test-model",
});

installModules([nbaServerModule]);
const app = await buildApp();

before(async () => {
  await ensureTeamsSeeded();
  await sql`UPDATE nba_teams SET wins = 52, losses = 20, win_pct = 0.722, conf_rank = 1, streak = 'W5', last_10 = '8-2' WHERE team_id = '2'`;
  await sql`UPDATE nba_teams SET wins = 47, losses = 25, win_pct = 0.653, conf_rank = 3, streak = 'W3', last_10 = '7-3' WHERE team_id = '13'`;

  await sql`
    INSERT INTO nba_games (
      game_id, season, season_type, game_date_bj, tipoff_at, status,
      home_team_id, away_team_id, marquee_score, venue
    )
    VALUES (
      'p3-pregame-1', '2025-26', 'regular', '2026-04-02', '2026-04-02T10:30:00Z',
      'scheduled', '13', '2', 92, 'Crypto.com Arena'
    )
    ON CONFLICT (game_id) DO NOTHING
  `;

  await sql`
    INSERT INTO nba_games (
      game_id, season, season_type, game_date_bj, tipoff_at, status, period,
      home_team_id, away_team_id, home_score, away_score, marquee_score, game_score
    )
    VALUES (
      'p3-postgame-1', '2025-26', 'regular', '2026-04-01', '2026-04-01T02:30:00Z',
      'final', 4, '7', '13', 118, 110, 88, 84
    )
    ON CONFLICT (game_id) DO NOTHING
  `;
});

after(async () => {
  await app.close();
  await llmStub.close();
  await stopBoss();
  await closeDb();
});

test("NBA AI generators honor MODEL_CALLS_ENABLED, record receipts, remain idempotent, and power Agent/MCP endpoints", async () => {
  const fixedNow = new Date("2026-04-02T04:00:00Z");

  // 1. Valve off: zero calls made.
  process.env.MODEL_CALLS_ENABLED = "false";
  assert.deepEqual(await generateDuePregameBriefs({ now: fixedNow }), { generated: 0, skipped: "model_calls_disabled" });
  assert.deepEqual(await generateDuePostgameBriefs({ now: fixedNow }), { generated: 0, skipped: "model_calls_disabled" });
  assert.deepEqual(await generateWeeklyPowerRankings({ now: fixedNow }), { generated: 0, skipped: "model_calls_disabled" });
  assert.deepEqual(await generateDailyFanDebate({ now: fixedNow }), { generated: 0, skipped: "model_calls_disabled" });
  assert.equal(stubHits, 0);

  // 2. Valve on: generate pregame brief, postgame brief, power rankings, and daily fan debate through receipts.
  process.env.MODEL_CALLS_ENABLED = "true";
  const pre = await generateDuePregameBriefs({ now: fixedNow });
  const post = await generateDuePostgameBriefs({ now: fixedNow });
  const power = await generateWeeklyPowerRankings({ now: fixedNow });
  const debate = await generateDailyFanDebate({ now: fixedNow });

  assert.equal(pre.generated, 1);
  assert.equal(post.generated, 1);
  assert.equal(power.generated, 2);
  assert.equal(debate.generated, 1);
  assert.equal(stubHits, 4);

  // Receipts written for every purpose.
  const receipts = await sql<Array<{ purpose: string }>>`
    SELECT purpose FROM receipts WHERE purpose LIKE 'nba_%'
  `;
  const purposes = new Set(receipts.map((r) => r.purpose));
  assert.deepEqual(
    ["nba_pregame_brief", "nba_postgame_brief", "nba_power_rankings", "nba_fan_debate"].every((p) => purposes.has(p)),
    true,
  );

  // 3. Re-running is idempotent with zero new LLM calls.
  await generateDuePregameBriefs({ now: fixedNow });
  await generateDuePostgameBriefs({ now: fixedNow });
  await generateWeeklyPowerRankings({ now: fixedNow });
  await generateDailyFanDebate({ now: fixedNow });
  assert.equal(stubHits, 4);

  // 4. Agent Markdown endpoints work cleanly without triggering LLM calls.
  for (const path of ["/api/v1/agent/nba/games", "/api/v1/agent/nba/standings", "/api/v1/agent/nba/buzz"]) {
    const res = await app.inject({ method: "GET", url: path });
    assert.equal(res.statusCode, 200, path);
    assert.match(String(res.headers["content-type"]), /text\/markdown/);
    assert.ok(res.headers.etag);
  }
  const gamesMd = await app.inject({ method: "GET", url: "/api/v1/agent/nba/games" });
  assert.ok(gamesMd.body.includes("湖凯大战前瞻"));

  // 5. MCP Streamable HTTP exposes NBA tools and returns both text and structured content.
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  const client = new Client({ name: "nba-phase3-test", version: "1.0.0" }, { capabilities: {} });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(`${address}/api/mcp`)));
    const listed = await client.listTools();
    const names = new Set(listed.tools.map((t) => t.name));
    assert.ok(names.has("courtside_get_nba_games"));
    assert.ok(names.has("courtside_get_nba_standings"));
    assert.ok(names.has("courtside_get_nba_buzz"));

    const callRes = await client.callTool({ name: "courtside_get_nba_buzz", arguments: {} });
    const text = (callRes.content as Array<{ type: string; text?: string }>)[0]?.text ?? "";
    assert.ok(text.includes("湖人与凯尔特人"));
    assert.ok(callRes.structuredContent);
  } finally {
    await client.close();
  }
  assert.equal(stubHits, 4);
});
