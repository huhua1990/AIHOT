import postgres from "postgres";
import { config } from "./config.ts";
import {
  assertSafeSchemaName,
  getCurrentScene,
  getCurrentTx,
  runInSceneContext,
  txStorage,
  type SceneRuntime,
} from "./tenant/context.ts";

// int8 and numeric come back as numbers: ids and scores in this schema stay far below 2^53.
const numberType = (oid: number) => ({
  to: oid,
  from: [oid],
  serialize: (value: unknown) => String(value),
  parse: (value: string) => Number(value),
});

export function isMultiTenantEnabled(): boolean {
  return process.env.AIHOT_MULTITENANT === "1";
}

export const rootSql = postgres(config.databaseUrl, {
  max: Number(process.env.DATABASE_POOL_MAX || 10),
  // Keep connections through quiet minutes: a reconnect costs a SCRAM exchange on the next request.
  idle_timeout: 600,
  connect_timeout: 10,
  onnotice: () => {},
  // CRITICAL for Schema-per-Scene: server-side prepared statements cache table OIDs from the first
  // search_path on a physical connection, which would cause cross-tenant table leakage across scenes.
  prepare: !isMultiTenantEnabled(),
  // Prepared statements keep PostgreSQL's plan cache: planning a detail read took longer than running
  // it. JIT compilation costs more than these short queries ever run.
  connection: { jit: "off" },
  types: {
    int8: numberType(20),
    numeric: numberType(1700),
  },
});

export type Sql = typeof rootSql;
export type Tx = postgres.TransactionSql;
export type Db = Sql | Tx;

/**
 * Execute `fn` inside a transaction pinned to `schema` via transaction-local search_path.
 * Automatically binds `tx` into `txStorage` so nested queries through `sql` stay isolated.
 */
export async function withSceneDb<T>(
  schema: string,
  fn: (tx: Tx) => Promise<T>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  baseSql: postgres.Sql<any> = rootSql,
): Promise<T> {
  const safeSchema = assertSafeSchemaName(schema);
  const result = await baseSql.begin(async (tx) => {
    await tx.unsafe(`SET LOCAL search_path TO "${safeSchema}", public`);
    return txStorage.run(tx, () => fn(tx));
  });
  return result as unknown as T;
}

/** Bind both SceneRuntime and a schema-pinned PostgreSQL transaction for the duration of `fn`. */
export async function runInSceneDb<T>(
  runtime: SceneRuntime,
  fn: (tx: Tx) => Promise<T>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  baseSql: postgres.Sql<any> = rootSql,
): Promise<T> {
  return runInSceneContext(runtime, () => withSceneDb(runtime.schema, fn, baseSql));
}

function createScopedSqlProxy(base: Sql): Sql {
  return new Proxy(base, {
    apply(_target, _thisArg, args) {
      const tx = getCurrentTx();
      if (tx) {
        return Reflect.apply(tx, tx, args);
      }
      const scene = getCurrentScene();
      if (scene) {
        return withSceneDb(scene.schema, (scopedTx) =>
          Promise.resolve(Reflect.apply(scopedTx, scopedTx, args)),
          base,
        );
      }
      return Reflect.apply(base, base, args);
    },
    get(target, prop, receiver) {
      if (prop === "unsafe") {
        return (...args: Parameters<Sql["unsafe"]>) => {
          const tx = getCurrentTx();
          if (tx) return tx.unsafe(...args);
          const scene = getCurrentScene();
          if (scene) {
            return withSceneDb(scene.schema, (scopedTx) =>
              Promise.resolve(scopedTx.unsafe(...args)),
              base,
            );
          }
          return base.unsafe(...args);
        };
      }
      if (prop === "begin") {
        return (optionsOrCb: unknown, maybeCb?: unknown) => {
          const tx = getCurrentTx();
          const cb = (typeof optionsOrCb === "function" ? optionsOrCb : maybeCb) as (inner: Tx) => unknown;
          if (tx) {
            return tx.savepoint((sp) => txStorage.run(sp, () => cb(sp)));
          }
          const scene = getCurrentScene();
          if (scene) {
            return withSceneDb(scene.schema, async (scopedTx) => cb(scopedTx), base);
          }
          return Reflect.apply(base.begin, base, typeof optionsOrCb === "function" ? [optionsOrCb] : [optionsOrCb, maybeCb]);
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export const sql: Sql = createScopedSqlProxy(rootSql);

/** Tighten per-session PostgreSQL timeouts before the process opens its first connection. */
export function setDbSessionTimeouts(params: {
  statementTimeoutMs?: number;
  idleInTransactionTimeoutMs?: number;
}): void {
  const conn = rootSql.options.connection as Record<string, string | number | undefined>;
  if (params.statementTimeoutMs !== undefined) conn.statement_timeout = params.statementTimeoutMs;
  if (params.idleInTransactionTimeoutMs !== undefined) conn.idle_in_transaction_session_timeout = params.idleInTransactionTimeoutMs;
}

export async function closeDb(): Promise<void> {
  await rootSql.end({ timeout: 5 });
}

/** First row of a query that always returns one (aggregates). */
export function one<T>(rows: readonly T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error("expected one row");
  return row;
}

/** Run one bounded statement per transaction until its last partial batch. */
export async function inBatches(size: number, run: (limit: number) => PromiseLike<{ count: number }>): Promise<number> {
  let total = 0;
  for (;;) {
    const { count } = await run(size);
    total += count;
    if (count < size) return total;
  }
}
