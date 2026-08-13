// @haizhu/database/client — PostgreSQL pool singleton.
import pg, { type Pool, type PoolClient } from "pg";
import { loadEnv } from "@haizhu/config";

let pool: Pool | null = null;

/**
 * Minimal query-capable target. Both `PoolClient` and a `{ query }` wrapper
 * satisfy this interface, so repository functions can accept either without
 * TypeScript complaining about incompatible overloaded signatures.
 */
export interface Queryable {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<pg.QueryResult<T>>;
}

/** Wrap the standalone `query` function in an object that satisfies Queryable. */
function standaloneQuery(): Queryable {
  return {
    query<T extends pg.QueryResultRow = pg.QueryResultRow>(
      text: string,
      params?: unknown[]
    ): Promise<pg.QueryResult<T>> {
      return query<T>(text, params);
    },
  };
}

/**
 * Coerce an optional PoolClient into a Queryable. Use this in repository
 * functions that accept `client?: PoolClient` for transaction support:
 *
 *   const q = asQueryable(client);
 *   await q.query<...>(...);
 */
export function asQueryable(client?: PoolClient): Queryable {
  return client ?? standaloneQuery();
}

export function getPool(): Pool {
  if (pool) return pool;
  const env = loadEnv();
  pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "haizhuproxy",
  });
  pool.on("error", (err) => {
    // eslint-disable-next-line no-console
    console.error("[pg pool] idle client error", err);
  });
  return pool;
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<pg.QueryResult<T>> {
  return getPool().query<T>(text, params as unknown[]);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
