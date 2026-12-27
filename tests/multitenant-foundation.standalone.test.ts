import assert from "node:assert/strict";
import { describe, it } from "node:test";
import postgres from "postgres";
import { withSceneDb } from "@aihot/backend/db";
import {
  assertSafeSchemaName,
  createScopedProxy,
  deriveSceneSchema,
  getCurrentScene,
  requireCurrentScene,
  runInSceneContext,
  type SceneRuntime,
} from "@aihot/backend/tenant/context";
import { SceneRegistry } from "@aihot/backend/tenant/registry";

function makeRuntime(sceneId: string, domain: string, siteName: string, workerEnabled = true): SceneRuntime {
  return {
    sceneId,
    schema: deriveSceneSchema(sceneId),
    domain,
    version: 1,
    workerEnabled,
    site: { SITE: { name: siteName, subject: siteName } },
    industry: { taxonomy: { CATEGORIES: [{ key: sceneId, label: siteName }] } },
    prompts: { system: `Prompt for ${siteName}` },
    secrets: {},
    enabledModules: [],
  };
}

describe("multi-tenant foundation (Phase 4.1)", () => {
  it("validates sceneId and blocks unsafe schema names", () => {
    assert.equal(deriveSceneSchema("ai-news"), "scene_ai_news");
    assert.equal(deriveSceneSchema("NBA_2026"), "scene_nba_2026");
    assert.throws(() => deriveSceneSchema("../etc"));
    assert.throws(() => deriveSceneSchema("ai; DROP TABLE x;"));
    assert.equal(assertSafeSchemaName("scene_ai"), "scene_ai");
    assert.throws(() => assertSafeSchemaName('scene_ai"; DROP SCHEMA public;--'));
    assert.throws(() => assertSafeSchemaName("1bad"));
  });

  it("resolves domains cleanly, supports hot replace, and unregisters in SceneRegistry", () => {
    const reg = new SceneRegistry();
    const aiV1 = makeRuntime("ai", "AI.Example.com", "AI v1", true);
    const nba = makeRuntime("nba", "nba.example.com", "NBA", false);
    reg.register(aiV1);
    reg.register(nba);

    assert.equal(reg.size, 2);
    assert.equal(reg.resolveByHost("ai.example.com:3001")?.sceneId, "ai");
    assert.equal(reg.resolveByHost("NBA.EXAMPLE.COM")?.sceneId, "nba");
    assert.equal(reg.resolveByHost("unknown.example.com"), undefined);
    assert.deepEqual(reg.listActiveWorkers().map((s) => s.sceneId), ["ai"]);

    // Hot replace with updated domain removes stale domain mapping
    const aiV2 = makeRuntime("ai", "ai2.example.com", "AI v2", false);
    reg.register(aiV2);
    assert.equal(reg.resolveByHost("ai.example.com"), undefined);
    assert.equal(reg.resolveByHost("ai2.example.com")?.version, 1);
    assert.equal((reg.get("ai")?.site as { SITE: { name: string } }).SITE.name, "AI v2");
    assert.equal(reg.listActiveWorkers().length, 0);

    assert.equal(reg.unregister("nba"), true);
    assert.equal(reg.resolveByHost("nba.example.com"), undefined);
    assert.equal(reg.size, 1);
  });

  it("isolates 50 concurrent async contexts via AsyncLocalStorage and scoped Proxy", async () => {
    const fallbackSite = { name: "Default Fallback", label: () => "fallback" };
    const SITE_PROXY = createScopedProxy(
      (ctx) => (ctx.site as { SITE: typeof fallbackSite }).SITE,
      fallbackSite,
    );

    // Outside context falls back cleanly
    assert.equal(getCurrentScene(), undefined);
    assert.throws(() => requireCurrentScene());
    assert.equal(SITE_PROXY.name, "Default Fallback");

    await Promise.all(
      Array.from({ length: 50 }, async (_, idx) => {
        const sceneId = idx % 2 === 0 ? `even-${idx}` : `odd-${idx}`;
        const expectedName = `Site ${sceneId}`;
        const rt = makeRuntime(sceneId, `${sceneId}.example.com`, expectedName);
        await runInSceneContext(rt, async () => {
          await new Promise((r) => setTimeout(r, (idx % 5) * 2));
          assert.equal(requireCurrentScene().sceneId, sceneId);
          assert.equal(SITE_PROXY.name, expectedName);
          await new Promise((r) => setTimeout(r, 1));
          assert.equal(SITE_PROXY.name, expectedName);
        });
      }),
    );

    assert.equal(getCurrentScene(), undefined);
    assert.equal(SITE_PROXY.name, "Default Fallback");
  });

  it("prevents cross-tenant data leakage across 200 concurrent interleaved PG queries (prepare: false)", async (t) => {
    const dbUrl =
      process.env.MT_TEST_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgres://aihot:aihot@127.0.0.1:5432/postgres";

    const testSql = postgres(dbUrl, {
      max: 4,
      prepare: false,
      connect_timeout: 3,
      onnotice: () => {},
    });

    try {
      await testSql`SELECT 1`;
    } catch (err) {
      await testSql.end({ timeout: 1 }).catch(() => {});
      t.skip(`PostgreSQL not reachable at ${dbUrl}: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }

    const schemaA = `mt_iso_a_${Date.now()}`;
    const schemaB = `mt_iso_b_${Date.now()}`;

    try {
      await testSql.unsafe(`CREATE SCHEMA "${schemaA}"`);
      await testSql.unsafe(`CREATE SCHEMA "${schemaB}"`);
      await testSql.unsafe(`CREATE TABLE "${schemaA}".items (id serial PRIMARY KEY, tenant text NOT NULL, seq int NOT NULL)`);
      await testSql.unsafe(`CREATE TABLE "${schemaB}".items (id serial PRIMARY KEY, tenant text NOT NULL, seq int NOT NULL)`);

      const results = await Promise.all(
        Array.from({ length: 200 }, async (_, idx) => {
          const isA = idx % 2 === 0;
          const schema = isA ? schemaA : schemaB;
          const expectedTenant = isA ? "A" : "B";
          return withSceneDb(
            schema,
            async (tx) => {
              await tx`INSERT INTO items (tenant, seq) VALUES (${expectedTenant}, ${idx})`;
              const rows = await tx<{ tenant: string; seq: number }[]>`SELECT tenant, seq FROM items WHERE seq = ${idx}`;
              const allRows = await tx<{ tenant: string }[]>`SELECT DISTINCT tenant FROM items`;
              return { expectedTenant, inserted: rows[0]?.tenant, distinct: allRows.map((r) => r.tenant) };
            },
            testSql,
          );
        }),
      );

      for (const r of results) {
        assert.equal(r.inserted, r.expectedTenant);
        assert.deepEqual(r.distinct, [r.expectedTenant]);
      }

      const [countA] = await testSql.unsafe<{ c: string }[]>(`SELECT count(*) AS c FROM "${schemaA}".items`);
      const [countB] = await testSql.unsafe<{ c: string }[]>(`SELECT count(*) AS c FROM "${schemaB}".items`);
      assert.equal(Number(countA.c), 100);
      assert.equal(Number(countB.c), 100);
    } finally {
      await testSql.unsafe(`DROP SCHEMA IF EXISTS "${schemaA}" CASCADE`).catch(() => {});
      await testSql.unsafe(`DROP SCHEMA IF EXISTS "${schemaB}" CASCADE`).catch(() => {});
      await testSql.end({ timeout: 2 }).catch(() => {});
    }
  });
});
