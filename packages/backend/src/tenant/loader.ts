import type postgres from "postgres";
import { runMigrations } from "../../../../scripts/migrate.ts";
import { withSceneDb } from "../db.ts";
import { assertSafeSchemaName, deriveSceneSchema, type SceneRuntime } from "./context.ts";
import { sceneRegistry } from "./registry.ts";

export interface SceneSourceInput {
  id: string;
  name: string;
  kind: string;
  config?: Record<string, unknown>;
  tier?: string;
  owner_entity_id?: string | null;
  participation_mode?: string;
  interval_minutes?: number;
  tags?: string[];
  site_fulltext?: boolean;
  syndicate_fulltext?: boolean;
  enabled?: boolean;
}

export interface SceneSyncPayload {
  sceneId: string;
  domain: string;
  version: number;
  workerEnabled?: boolean;
  site?: Record<string, unknown>;
  industry?: Record<string, unknown>;
  prompts?: Record<string, string>;
  secrets?: Record<string, string>;
  enabledModules?: string[];
  sources?: SceneSourceInput[];
}

export interface TenantCatalogRow {
  scene_id: string;
  schema_name: string;
  domain: string;
  version: number;
  worker_enabled: boolean;
  payload: SceneSyncPayload;
  updated_at: string | Date;
}

export function buildSceneRuntime(payload: SceneSyncPayload): SceneRuntime {
  const schema = deriveSceneSchema(payload.sceneId);
  return {
    sceneId: payload.sceneId,
    schema,
    domain: payload.domain,
    version: payload.version || 1,
    workerEnabled: Boolean(payload.workerEnabled),
    site: payload.site ?? {},
    industry: payload.industry ?? {},
    prompts: payload.prompts ?? {},
    secrets: payload.secrets ?? {},
    enabledModules: payload.enabledModules ?? [],
  };
}

export async function ensureTenantCatalogTable(baseSql: postgres.Sql<any>): Promise<void> {
  await baseSql`
    CREATE TABLE IF NOT EXISTS public.mt_scenes (
      scene_id text PRIMARY KEY,
      schema_name text NOT NULL,
      domain text NOT NULL,
      version integer NOT NULL DEFAULT 1,
      worker_enabled boolean NOT NULL DEFAULT false,
      payload jsonb NOT NULL DEFAULT '{}'::jsonb,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
}

export async function syncSceneSourcesInTx(tx: postgres.TransactionSql, sources: SceneSourceInput[]): Promise<number> {
  const [tbl] = await tx<{ exists: boolean }[]>`
    SELECT to_regclass('sources') IS NOT NULL AS exists
  `;
  if (!tbl?.exists) return 0;

  let synced = 0;
  for (const s of sources) {
    if (!s?.id || !s?.name || !s?.kind) continue;
    await tx`
      INSERT INTO sources (
        id, name, kind, config, tier, owner_entity_id,
        participation_mode, interval_minutes, tags,
        site_fulltext, syndicate_fulltext, enabled
      ) VALUES (
        ${s.id},
        ${s.name},
        ${s.kind},
        ${tx.json((s.config ?? {}) as never)},
        ${s.tier ?? "T1"},
        ${s.owner_entity_id ?? null},
        ${s.participation_mode ?? "editorial"},
        ${s.interval_minutes ?? 60},
        ${s.tags ?? []},
        ${Boolean(s.site_fulltext)},
        ${Boolean(s.syndicate_fulltext)},
        ${s.enabled !== false}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        kind = EXCLUDED.kind,
        config = EXCLUDED.config,
        tier = EXCLUDED.tier,
        owner_entity_id = EXCLUDED.owner_entity_id,
        participation_mode = EXCLUDED.participation_mode,
        interval_minutes = EXCLUDED.interval_minutes,
        tags = EXCLUDED.tags,
        site_fulltext = EXCLUDED.site_fulltext,
        syndicate_fulltext = EXCLUDED.syndicate_fulltext,
        enabled = EXCLUDED.enabled
    `;
    synced += 1;
  }
  return synced;
}

export async function syncSceneToDatabase(
  baseSql: postgres.Sql<any>,
  repoRoot: string,
  payload: SceneSyncPayload,
  opts: { skipMigrations?: boolean } = {},
): Promise<{ runtime: SceneRuntime; migrationsApplied: number; sourcesSynced: number }> {
  await ensureTenantCatalogTable(baseSql);
  const runtime = buildSceneRuntime(payload);
  let migrationsApplied = 0;
  let sourcesSynced = 0;

  if (!opts.skipMigrations) {
    migrationsApplied = await runMigrations(baseSql, repoRoot, { schema: runtime.schema });
  } else {
    await baseSql.unsafe(`CREATE SCHEMA IF NOT EXISTS "${assertSafeSchemaName(runtime.schema)}"`);
  }

  if (Array.isArray(payload.sources) && payload.sources.length > 0) {
    sourcesSynced = await withSceneDb(runtime.schema, (tx) => syncSceneSourcesInTx(tx, payload.sources!), baseSql);
  }

  const storedPayload: SceneSyncPayload = { ...payload, workerEnabled: runtime.workerEnabled };
  await baseSql`
    INSERT INTO public.mt_scenes (scene_id, schema_name, domain, version, worker_enabled, payload, updated_at)
    VALUES (
      ${runtime.sceneId},
      ${runtime.schema},
      ${runtime.domain},
      ${runtime.version},
      ${runtime.workerEnabled},
      ${baseSql.json(storedPayload as never)},
      now()
    )
    ON CONFLICT (scene_id) DO UPDATE SET
      schema_name = EXCLUDED.schema_name,
      domain = EXCLUDED.domain,
      version = EXCLUDED.version,
      worker_enabled = EXCLUDED.worker_enabled,
      payload = EXCLUDED.payload,
      updated_at = now()
  `;

  sceneRegistry.register(runtime);
  return { runtime, migrationsApplied, sourcesSynced };
}

export async function loadTenantCatalogFromDb(baseSql: postgres.Sql<any>): Promise<{ count: number; maxUpdatedAt: string | null }> {
  await ensureTenantCatalogTable(baseSql);
  const rows = await baseSql<TenantCatalogRow[]>`
    SELECT scene_id, schema_name, domain, version, worker_enabled, payload, updated_at
    FROM public.mt_scenes
    ORDER BY scene_id
  `;

  const aliveIds = new Set<string>();
  let maxUpdatedAt: string | null = null;
  for (const row of rows) {
    aliveIds.add(row.scene_id);
    const merged: SceneSyncPayload = {
      ...(row.payload ?? {}),
      sceneId: row.scene_id,
      domain: row.domain,
      version: row.version,
      workerEnabled: row.worker_enabled,
    };
    sceneRegistry.register(buildSceneRuntime(merged));
    const ts = row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at);
    if (!maxUpdatedAt || ts > maxUpdatedAt) maxUpdatedAt = ts;
  }

  for (const existing of sceneRegistry.list()) {
    if (!aliveIds.has(existing.sceneId)) {
      sceneRegistry.unregister(existing.sceneId);
    }
  }
  return { count: rows.length, maxUpdatedAt };
}

export async function setSceneWorkerInDb(
  baseSql: postgres.Sql<any>,
  sceneId: string,
  enabled: boolean,
): Promise<SceneRuntime | null> {
  await ensureTenantCatalogTable(baseSql);
  const updated = await baseSql<TenantCatalogRow[]>`
    UPDATE public.mt_scenes
    SET worker_enabled = ${enabled}, updated_at = now()
    WHERE scene_id = ${sceneId}
    RETURNING scene_id, schema_name, domain, version, worker_enabled, payload, updated_at
  `;
  const row = updated[0];
  if (!row) return null;
  const runtime = buildSceneRuntime({
    ...(row.payload ?? {}),
    sceneId: row.scene_id,
    domain: row.domain,
    version: row.version,
    workerEnabled: row.worker_enabled,
  });
  sceneRegistry.register(runtime);
  return runtime;
}

export async function removeSceneFromDb(
  baseSql: postgres.Sql<any>,
  sceneId: string,
  dropSchema = false,
): Promise<boolean> {
  await ensureTenantCatalogTable(baseSql);
  const schema = deriveSceneSchema(sceneId);
  const deleted = await baseSql`DELETE FROM public.mt_scenes WHERE scene_id = ${sceneId} RETURNING scene_id`;
  sceneRegistry.unregister(sceneId);
  if (dropSchema) {
    await baseSql.unsafe(`DROP SCHEMA IF EXISTS "${assertSafeSchemaName(schema)}" CASCADE`);
  }
  return deleted.length > 0;
}
