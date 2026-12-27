import { AsyncLocalStorage } from "node:async_hooks";
import type postgres from "postgres";

const SCENE_ID_RE = /^[a-z0-9][a-z0-9_-]*$/i;
const SAFE_SCHEMA_RE = /^[a-z_][a-z0-9_]*$/;

/** Runtime configuration snapshot bound to a single tenant/scene via AsyncLocalStorage. */
export interface SceneRuntime {
  sceneId: string;
  schema: string;
  domain: string;
  version: number;
  workerEnabled: boolean;
  site: Record<string, unknown>;
  industry: Record<string, unknown>;
  prompts: Record<string, string>;
  secrets: Record<string, string>;
  enabledModules: string[];
}

export const sceneStorage = new AsyncLocalStorage<SceneRuntime>();
export const txStorage = new AsyncLocalStorage<postgres.TransactionSql>();

// Register process-global getter so browser-safe @aihot/site and @aihot/industry Proxy shims
// resolve the active tenant without importing node:async_hooks.
(globalThis as Record<symbol, unknown>)[Symbol.for("aihot.scene.getStore")] = () => sceneStorage.getStore();

/** Convert a sceneId (e.g. "ai-news") into a PostgreSQL-safe schema name ("scene_ai_news"). */
export function deriveSceneSchema(sceneId: string): string {
  const trimmed = sceneId.trim();
  if (!SCENE_ID_RE.test(trimmed)) {
    throw new Error(`Invalid sceneId for schema derivation: "${sceneId}"`);
  }
  const normalized = trimmed.toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const schema = `scene_${normalized}`;
  return assertSafeSchemaName(schema);
}

/** Strict allow-list check before interpolating any schema identifier into SET LOCAL search_path. */
export function assertSafeSchemaName(schema: string): string {
  if (!SAFE_SCHEMA_RE.test(schema)) {
    throw new Error(`Unsafe PostgreSQL schema identifier: "${schema}"`);
  }
  return schema;
}

export function runInSceneContext<T>(runtime: SceneRuntime, fn: () => T): T {
  return sceneStorage.run(runtime, fn);
}

export function getCurrentScene(): SceneRuntime | undefined {
  return sceneStorage.getStore();
}

export function requireCurrentScene(): SceneRuntime {
  const ctx = sceneStorage.getStore();
  if (!ctx) {
    throw new Error("Missing SceneRuntime context (called outside runInSceneContext)");
  }
  return ctx;
}

export function getCurrentTx(): postgres.TransactionSql | undefined {
  return txStorage.getStore();
}

/**
 * Wraps a static module export object (e.g. SITE, ITEM_COPY, CATEGORIES) in a transparent Proxy.
 * Inside a SceneRuntime context, reads resolve dynamically from the active tenant;
 * outside any context (classic single-tenant mode or module initialization), reads fall back safely.
 */
export function createScopedProxy<T extends object>(
  selector: (ctx: SceneRuntime) => T | undefined,
  fallback: T,
): T {
  const resolveTarget = (): T => {
    const ctx = sceneStorage.getStore();
    if (ctx) {
      const selected = selector(ctx);
      if (selected !== undefined) return selected;
    }
    return fallback;
  };

  return new Proxy(fallback, {
    get(_target, prop) {
      const real = resolveTarget();
      const value = Reflect.get(real, prop, real);
      return typeof value === "function" ? value.bind(real) : value;
    },
    has(_target, prop) {
      return prop in resolveTarget();
    },
    ownKeys() {
      return Reflect.ownKeys(resolveTarget());
    },
    getOwnPropertyDescriptor(_target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(resolveTarget(), prop);
      if (desc && !desc.configurable) {
        return { ...desc, configurable: true };
      }
      return desc;
    },
    getPrototypeOf() {
      return Object.getPrototypeOf(resolveTarget());
    },
  });
}
