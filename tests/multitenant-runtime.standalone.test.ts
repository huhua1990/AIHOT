import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { promptText } from "@aihot/backend/editorial/prompts";
import { wrapTenantJobData, wrapTenantJobHandler } from "@aihot/backend/jobs/queue";
import { deriveSceneSchema, getCurrentScene, runInSceneContext, type SceneRuntime } from "@aihot/backend/tenant/context";
import { sceneRegistry, SceneRegistry } from "@aihot/backend/tenant/registry";
import { buildApp } from "../apps/api/src/app.ts";

function makeTenant(id: string, name: string, subject: string, workerEnabled = true): SceneRuntime {
  return {
    sceneId: id,
    schema: deriveSceneSchema(id),
    domain: `${id}.example.com`,
    version: 1,
    workerEnabled,
    site: {
      SITE: {
        name,
        subject,
        homeTitle: `${name} — ${subject}`,
        description: `${name} description`,
        tagline: `${subject} tagline`,
        locale: "zh-CN",
        defaultUrl: `https://${id}.example.com`,
        mcpPrefix: id.replace(/[^a-z0-9]/g, ""),
        interfaceVersion: "4.0.0",
        organization: { name, founder: null },
        crawlerName: `${name}Bot/1.0`,
        keywords: [subject],
        siteVerification: {},
        since: null,
        rootIcons: [],
        contactEmail: null,
        footerNote: null,
        icp: null,
        psb: null,
        github: null,
        poweredBy: null,
        feedbackExample: "",
        feedbackLead: "",
        feedbackEmailHint: "",
        llmsIntro: null,
        topicsTitle: `${subject} Topics`,
      },
    },
    industry: {
      taxonomy: {
        CATEGORIES: [
          { key: `${id}-cat`, tagColor: "indigo", label: `${subject}要闻`, section: subject, guide: subject },
        ],
      },
    },
    prompts: {
      prefilter: `Tenant prompt for {{siteName}} (${id})`,
    },
    secrets: {},
    enabledModules: [],
  };
}

describe("multi-tenant runtime (Phase 4.2 & 4.3)", () => {
  it("serves 5 distinct tenants concurrently from 1 Fastify app with originCache and zero bleed", async () => {
    const tenants = [
      makeTenant("ai-mt", "智讯日报", "AI"),
      makeTenant("ev-mt", "电车前线", "新能源"),
      makeTenant("anime-mt", "番剧情报", "动漫"),
      makeTenant("sec-mt", "漏洞哨兵", "安全"),
      makeTenant("trump-mt", "白宫风向", "政经"),
    ];
    for (const t of tenants) sceneRegistry.register(t);

    const app = await buildApp({
      originCache: { listenDb: false },
      l0Snapshots: false,
      web: false,
      tenant: { forceEnable: true, controlToken: "mt-secret-123", skipMigrations: true },
    });

    try {
      // Auth check on /internal/mt/health
      const unauth = await app.inject({ method: "GET", url: "/internal/mt/health" });
      assert.equal(unauth.statusCode, 401);
      const auth = await app.inject({
        method: "GET",
        url: "/internal/mt/health",
        headers: { authorization: "Bearer mt-secret-123" },
      });
      assert.equal(auth.statusCode, 200);
      assert.ok((auth.json() as { sceneCount: number }).sceneCount >= 5);

      // Unknown host returns 404
      const missing = await app.inject({
        method: "GET",
        url: "/api/site/bootstrap",
        headers: { host: "unknown-host.example.com" },
      });
      assert.equal(missing.statusCode, 404);

      // 25 concurrent requests across all 5 tenants (exercises originCache hit/miss + Proxy SITE/CATEGORIES)
      await Promise.all(
        Array.from({ length: 25 }, async (_, i) => {
          const t = tenants[i % tenants.length];
          const expectedName = (t.site as { SITE: { name: string } }).SITE.name;
          const res = await app.inject({
            method: "GET",
            url: "/api/site/bootstrap",
            headers: { host: `${t.domain}:3000` },
          });
          assert.equal(res.statusCode, 200);
          const body = res.json() as {
            sceneId: string;
            site: { name: string };
            categories: Array<{ key: string }>;
          };
          assert.equal(body.sceneId, t.sceneId);
          assert.equal(body.site.name, expectedName);
          assert.equal(body.categories[0]?.key, `${t.sceneId}-cat`);

          const headerRes = await app.inject({
            method: "GET",
            url: "/api/site/bootstrap",
            headers: { "x-aihot-scene": t.sceneId },
          });
          assert.equal(headerRes.statusCode, 200);
          assert.equal((headerRes.json() as { site: { name: string } }).site.name, expectedName);

          const metaRes = await app.inject({
            method: "GET",
            url: "/api/site/meta",
            headers: { "x-aihot-scene": t.sceneId },
          });
          assert.equal(metaRes.statusCode, 200);
          assert.equal(typeof (metaRes.json() as { changelogVersion: unknown }).changelogVersion, "string");
        }),
      );

      // Prompt override resolves per tenant
      for (const t of tenants) {
        const expectedName = (t.site as { SITE: { name: string } }).SITE.name;
        const rendered = runInSceneContext(t, () => promptText("prefilter"));
        assert.equal(rendered, `Tenant prompt for ${expectedName} (${t.sceneId})`);
      }
    } finally {
      await app.close();
      for (const t of tenants) sceneRegistry.unregister(t.sceneId);
    }
  });

  it("wraps PgBoss job payloads with __sceneId and skips disabled or missing tenants", async () => {
    const reg = new SceneRegistry();
    const active = makeTenant("worker-on", "Active", "AI", true);
    const paused = makeTenant("worker-off", "Paused", "NBA", false);
    reg.register(active);
    reg.register(paused);

    const prevEnv = process.env.AIHOT_MULTITENANT;
    process.env.AIHOT_MULTITENANT = "1";
    try {
      const payload = runInSceneContext(active, () => wrapTenantJobData({ sourceId: "rss-1" }));
      assert.deepEqual(payload, { sourceId: "rss-1", __sceneId: "worker-on" });

      const seen: string[] = [];
      const wrapped = wrapTenantJobHandler(
        async (data: { sourceId: string }) => {
          seen.push(`${getCurrentScene()?.sceneId}:${data.sourceId}`);
          return "ok";
        },
        { registry: reg, forceEnable: true },
      );

      const okRes = await wrapped({ sourceId: "rss-1", __sceneId: "worker-on" } as never);
      assert.equal(okRes, "ok");

      const skipPaused = await wrapped({ sourceId: "rss-2", __sceneId: "worker-off" } as never);
      assert.deepEqual(skipPaused, { skipped: true, sceneId: "worker-off" });

      const skipGone = await wrapped({ sourceId: "rss-3", __sceneId: "deleted" } as never);
      assert.deepEqual(skipGone, { skipped: true, sceneId: "deleted" });

      assert.deepEqual(seen, ["worker-on:rss-1"]);
    } finally {
      if (prevEnv === undefined) delete process.env.AIHOT_MULTITENANT;
      else process.env.AIHOT_MULTITENANT = prevEnv;
    }
  });
});
