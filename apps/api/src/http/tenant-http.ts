import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { REPO_ROOT } from "@aihot/backend/config";
import { isMultiTenantEnabled, rootSql } from "@aihot/backend/db";
import { dispatchLocalCacheInvalidation } from "@aihot/backend/lib/cache-notify";
import { sceneStorage } from "@aihot/backend/tenant/context";
import {
  removeSceneFromDb,
  setSceneWorkerInDb,
  syncSceneToDatabase,
  type SceneSyncPayload,
} from "@aihot/backend/tenant/loader";
import { sceneRegistry } from "@aihot/backend/tenant/registry";

export interface TenantHttpOptions {
  /** Override env check for unit tests. */
  forceEnable?: boolean;
  /** Override control token check for unit tests. */
  controlToken?: string;
  /** Skip running SQL migrations during /internal/mt/scenes/:id/sync (useful in DB-less unit tests). */
  skipMigrations?: boolean;
  /** Custom sync hook (useful in DB-less unit tests). */
  onInvalidateScene?: (sceneId: string) => void;
}

function verifyBearer(authHeader: string | undefined, expected: string): boolean {
  if (!expected) return true;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const a = Buffer.from(authHeader.slice(7).trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function resolveRequestScene(req: FastifyRequest) {
  const headerScene = req.headers["x-aihot-scene"];
  if (typeof headerScene === "string" && headerScene.trim()) {
    return sceneRegistry.get(headerScene.trim());
  }
  const byHost = sceneRegistry.resolveByHost(req.headers.host);
  if (byHost) return byHost;
  // Single-tenant fallback inside MT engine simplifies local smoke testing on 127.0.0.1.
  if (sceneRegistry.size === 1) {
    return sceneRegistry.list()[0];
  }
  return undefined;
}

export function registerTenantHttp(app: FastifyInstance, options: TenantHttpOptions = {}): void {
  const enabled = options.forceEnable ?? isMultiTenantEnabled();
  if (!enabled) return;

  const expectedToken = (options.controlToken ?? process.env.MT_CONTROL_TOKEN ?? "").trim();

  const requireControlAuth = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!verifyBearer(req.headers.authorization, expectedToken)) {
      return reply.code(401).send({ error: "Unauthorized" });
    }
  };

  // Bind every tenant HTTP request into its own AsyncLocalStorage<SceneRuntime> frame.
  app.addHook("onRequest", (req, reply, done) => {
    const pathname = req.url.split("?")[0] ?? "/";
    if (pathname.startsWith("/internal/mt/") || pathname === "/api/health") {
      done();
      return;
    }
    const runtime = resolveRequestScene(req);
    if (!runtime) {
      if (sceneRegistry.size > 0) {
        reply.code(404).send({ error: "Unknown tenant scene for host", host: req.headers.host ?? null });
        return;
      }
      done();
      return;
    }
    sceneStorage.run(runtime, done);
  });

  // ── Internal Control Plane API (/internal/mt/*) ────────────────────────────

  app.get("/internal/mt/health", { preHandler: requireControlAuth }, async () => {
    const mem = process.memoryUsage();
    const scenes = sceneRegistry.list().map((s) => ({
      sceneId: s.sceneId,
      schema: s.schema,
      domain: s.domain,
      version: s.version,
      workerEnabled: s.workerEnabled,
      enabledModules: s.enabledModules,
    }));
    return {
      ok: true,
      multitenant: true,
      sceneCount: scenes.length,
      scenes,
      memoryMb: {
        rss: Number((mem.rss / 1024 / 1024).toFixed(1)),
        heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      },
      uptimeSec: Math.round(process.uptime()),
    };
  });

  app.post("/internal/mt/scenes/:sceneId/sync", { preHandler: requireControlAuth }, async (req, reply) => {
    const { sceneId } = req.params as { sceneId: string };
    const body = (req.body ?? {}) as Partial<SceneSyncPayload>;
    if (!body.domain?.trim()) {
      return reply.code(400).send({ error: "domain is required" });
    }
    const payload: SceneSyncPayload = {
      sceneId,
      domain: body.domain.trim(),
      version: Number(body.version || 1),
      workerEnabled: Boolean(body.workerEnabled),
      site: body.site ?? {},
      industry: body.industry ?? {},
      prompts: body.prompts ?? {},
      secrets: body.secrets ?? {},
      enabledModules: body.enabledModules ?? [],
      sources: body.sources,
    };
    try {
      const started = performance.now();
      const result = await syncSceneToDatabase(rootSql, REPO_ROOT, payload, {
        skipMigrations: options.skipMigrations,
      });
      dispatchLocalCacheInvalidation("all");
      options.onInvalidateScene?.(sceneId);
      return {
        ok: true,
        sceneId: result.runtime.sceneId,
        schema: result.runtime.schema,
        version: result.runtime.version,
        migrationsApplied: result.migrationsApplied,
        sourcesSynced: result.sourcesSynced,
        elapsedMs: Math.round(performance.now() - started),
      };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/internal/mt/scenes/:sceneId/worker", { preHandler: requireControlAuth }, async (req, reply) => {
    const { sceneId } = req.params as { sceneId: string };
    const body = (req.body ?? {}) as { enabled?: boolean };
    const runtime = await setSceneWorkerInDb(rootSql, sceneId, Boolean(body.enabled));
    if (!runtime) {
      return reply.code(404).send({ error: "Scene not found in multi-tenant registry" });
    }
    return { ok: true, sceneId, workerEnabled: runtime.workerEnabled };
  });

  app.delete("/internal/mt/scenes/:sceneId", { preHandler: requireControlAuth }, async (req) => {
    const { sceneId } = req.params as { sceneId: string };
    const query = (req.query ?? {}) as { dropSchema?: string };
    const dropSchema = query.dropSchema === "true" || query.dropSchema === "1";
    const removed = await removeSceneFromDb(rootSql, sceneId, dropSchema);
    dispatchLocalCacheInvalidation("all");
    options.onInvalidateScene?.(sceneId);
    return { ok: true, removed, droppedSchema: dropSchema };
  });
}
