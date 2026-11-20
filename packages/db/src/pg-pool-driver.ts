/**
 * @panoptesh/db - Live PostgreSQL Connection Pool Driver (`packages/db/src/pg-pool-driver.ts`)
 *
 * Implements `PostgresPoolSqlDriver` conforming to `DatabaseQueryClient` and `SqlQueryDriver`:
 * - Maintains a shared `pg.Pool` (`max: 20`, `idleTimeoutMillis: 15000`) connected to
 *   `process.env.DATABASE_URL ?? 'postgresql://postgres@localhost:5432/panoptesh_test'`.
 * - Provides parameterized `query<T>(sql, params)` and interactive
 *   `withTenantTransaction<R>(tenantUuid, fn)` executing `BEGIN`,
 *   `SELECT set_config('app.current_tenant_id', $1, true)`, and `COMMIT` / `ROLLBACK`.
 */

import pg from 'pg';
import type { DatabaseQueryClient } from './read-replica.js';

export interface SqlQueryDriver extends DatabaseQueryClient {
  query<T = unknown>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[]; rowCount: number }>;
  withTenantTransaction<R>(
    tenantUuid: string,
    fn: (client: DatabaseQueryClient) => Promise<R>,
  ): Promise<R>;
}

export interface PostgresPoolDriverOptions {
  readonly connectionString?: string | undefined;
  readonly host?: string | undefined;
  readonly port?: number | undefined;
  readonly database?: string | undefined;
  readonly user?: string | undefined;
  readonly password?: string | undefined;
  readonly max?: number | undefined;
  readonly idleTimeoutMillis?: number | undefined;
}

export class PostgresPoolSqlDriver implements SqlQueryDriver, DatabaseQueryClient {
  private readonly pool: pg.Pool;
  private closed = false;

  constructor(options: PostgresPoolDriverOptions = {}) {
    const connectionString =
      options.connectionString ??
      process.env['DATABASE_URL'] ??
      undefined;

    const poolConfig: pg.PoolConfig = connectionString
      ? {
          connectionString,
          max: options.max ?? 20,
          idleTimeoutMillis: options.idleTimeoutMillis ?? 500,
          allowExitOnIdle: true,
        }
      : {
          host: options.host ?? process.env['PGHOST'] ?? '127.0.0.1',
          port: options.port ?? Number(process.env['PGPORT'] ?? 5432),
          database: options.database ?? process.env['PGDATABASE'] ?? 'panoptesh_test',
          user: options.user ?? process.env['PGUSER'] ?? undefined,
          password: options.password ?? process.env['PGPASSWORD'] ?? undefined,
          max: options.max ?? 20,
          idleTimeoutMillis: options.idleTimeoutMillis ?? 500,
          allowExitOnIdle: true,
        };

    this.pool = new pg.Pool(poolConfig);
  }

  public async query<T = unknown>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[]; rowCount: number }> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        sql,
        params ? [...params] : undefined,
      );
      return {
        rows: (result.rows ?? []) as T[],
        rowCount: result.rowCount ?? (result.rows?.length ?? 0),
      };
    } finally {
      client.release(true);
    }
  }

  public async withTenantTransaction<R>(
    tenantUuid: string,
    fn: (client: DatabaseQueryClient) => Promise<R>,
  ): Promise<R> {
    const client = await this.pool.connect();
    const txClient: DatabaseQueryClient = {
      query: async <T = unknown>(
        sql: string,
        params?: unknown[],
      ): Promise<{ rows: T[]; rowCount: number }> => {
        const res = await client.query(sql, params ? [...params] : undefined);
        return {
          rows: (res.rows ?? []) as T[],
          rowCount: res.rowCount ?? (res.rows?.length ?? 0),
        };
      },
    };

    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        tenantUuid,
      ]);
      const outcome = await fn(txClient);
      await client.query('COMMIT');
      return outcome;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback failure on dead connection
      }
      throw error;
    } finally {
      client.release(true);
    }
  }

  public async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    await this.pool.end();
  }
}

let sharedPostgresPoolDriver: PostgresPoolSqlDriver | null = null;

export function getSharedPostgresPoolDriver(
  options?: PostgresPoolDriverOptions,
): PostgresPoolSqlDriver {
  if (!sharedPostgresPoolDriver) {
    sharedPostgresPoolDriver = new PostgresPoolSqlDriver(options);
  }
  return sharedPostgresPoolDriver;
}

export async function closeSharedPostgresPoolDriver(): Promise<void> {
  if (sharedPostgresPoolDriver) {
    const current = sharedPostgresPoolDriver;
    sharedPostgresPoolDriver = null;
    await current.close();
  }
}
