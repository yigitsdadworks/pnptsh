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

export interface TenantTransactionOptions {
  readonly isolationLevel?: 'REPEATABLE READ READ ONLY' | 'READ COMMITTED' | undefined;
}

export interface TenantActorTransactionContext {
  readonly tenantUuid: string;
  readonly actorUserUuid: string | null;
  readonly actorKind: 'STAFF' | 'GUEST' | 'SYSTEM_SLA_WORKER';
  readonly departmentNo: number;
  readonly privilegeTier: 0 | 10 | 20 | 30 | 40 | 99;
  readonly supervisedDeptNos?: readonly number[] | undefined;
  readonly isYmmAuditor?: boolean | undefined;
  readonly allowedVknIds?: readonly string[] | undefined;
}

export interface SqlQueryDriver extends DatabaseQueryClient {
  query<T = unknown>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[]; rowCount: number }>;
  withTenantTransaction<R>(
    tenantUuid: string,
    fn: (client: DatabaseQueryClient) => Promise<R>,
    allowedVknIds?: readonly string[],
    options?: TenantTransactionOptions,
  ): Promise<R>;
  withTenantActorTransaction?<R>(
    actorCtx: TenantActorTransactionContext,
    fn: (client: DatabaseQueryClient) => Promise<R>,
    options?: TenantTransactionOptions,
  ): Promise<R>;
}

export interface PostgresErrorHttpMapping {
  readonly status: number;
  readonly code: string;
  readonly message: string;
}

export function mapPostgresErrorToHttpStatus(err: unknown): PostgresErrorHttpMapping {
  const pgCode = String((err as { code?: unknown })?.code ?? '');
  const stderrText = String((err as { stderr?: unknown })?.stderr ?? '').trim();
  const baseMessage = err instanceof Error ? err.message : String(err);
  const rawMessage =
    stderrText && !baseMessage.includes(stderrText)
      ? `${baseMessage}\n${stderrText}`
      : baseMessage;
  if (
    pgCode === '23P01' ||
    rawMessage.includes('23P01') ||
    rawMessage.includes('violates exclusion constraint')
  ) {
    return { status: 409, code: 'EXCLUSION_OVERLAP_CONFLICT', message: rawMessage };
  }
  if (
    pgCode === '23505' ||
    rawMessage.includes('23505') ||
    rawMessage.includes('violates unique constraint')
  ) {
    return { status: 409, code: 'UNIQUE_CONSTRAINT_CONFLICT', message: rawMessage };
  }
  if (
    pgCode === '55000' ||
    rawMessage.includes('55000') ||
    rawMessage.includes('APPEND_ONLY') ||
    rawMessage.includes('immutable')
  ) {
    return { status: 409, code: 'APPEND_ONLY_IMMUTABILITY_VIOLATION', message: rawMessage };
  }
  if (
    pgCode === '23514' ||
    rawMessage.includes('23514') ||
    rawMessage.includes('violates check constraint')
  ) {
    return { status: 422, code: 'STATUTORY_CHECK_VIOLATION', message: rawMessage };
  }
  return { status: 500, code: 'POSTGRES_EXECUTION_ERROR', message: rawMessage };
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

    if (!connectionString && process.env['NODE_ENV'] === 'production') {
      throw new Error(
        'DATABASE_URL_REQUIRED: DATABASE_URL must be explicitly set when NODE_ENV=production.',
      );
    }

    const defaultPoolMax = Number(
      process.env['PG_POOL_MAX'] ||
        process.env['PANOPTESH_PG_POOL_MAX'] ||
        (process.env['VERCEL'] === '1' ? 3 : 6),
    );
    const poolConfig: pg.PoolConfig = connectionString
      ? {
          connectionString,
          max: options.max ?? defaultPoolMax,
          idleTimeoutMillis: options.idleTimeoutMillis ?? 15000,
          allowExitOnIdle: true,
        }
      : {
          host: options.host ?? process.env['PGHOST'] ?? '127.0.0.1',
          port: options.port ?? Number(process.env['PGPORT'] ?? 5432),
          database: options.database ?? process.env['PGDATABASE'] ?? 'panoptesh_test',
          user: options.user ?? process.env['PGUSER'] ?? undefined,
          password: options.password ?? process.env['PGPASSWORD'] ?? undefined,
          max: options.max ?? defaultPoolMax,
          idleTimeoutMillis: options.idleTimeoutMillis ?? 15000,
          allowExitOnIdle: true,
        };

    this.pool = new pg.Pool(poolConfig);
  }

  public async query<T = unknown>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[]; rowCount: number }> {
    const client = await this.pool.connect();
    let destroyClient = false;
    try {
      const result = await client.query(
        sql,
        params ? [...params] : undefined,
      );
      return {
        rows: (result.rows ?? []) as T[],
        rowCount: result.rowCount ?? (result.rows?.length ?? 0),
      };
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        destroyClient = true;
      }
      throw error;
    } finally {
      client.release(destroyClient || undefined);
    }
  }

  public async withTransaction<R>(
    fn: (client: DatabaseQueryClient) => Promise<R>,
    options?: TenantTransactionOptions,
  ): Promise<R> {
    const client = await this.pool.connect();
    let destroyClient = false;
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
      const beginSql =
        options?.isolationLevel === 'REPEATABLE READ READ ONLY'
          ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
          : 'BEGIN';
      await client.query(beginSql);
      const outcome = await fn(txClient);
      await client.query('COMMIT');
      return outcome;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        destroyClient = true;
      }
      throw error;
    } finally {
      client.release(destroyClient || undefined);
    }
  }

  public async withSession<R>(
    fn: (client: DatabaseQueryClient) => Promise<R>,
  ): Promise<R> {
    const client = await this.pool.connect();
    let destroyClient = false;
    const sessionClient: DatabaseQueryClient = {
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
      return await fn(sessionClient);
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        destroyClient = true;
      }
      throw error;
    } finally {
      client.release(destroyClient || undefined);
    }
  }

  public async withTenantTransaction<R>(
    tenantUuid: string,
    fn: (client: DatabaseQueryClient) => Promise<R>,
    allowedVknIds?: readonly string[],
    options?: TenantTransactionOptions,
  ): Promise<R> {
    return this.withTransaction(async (txClient) => {
      await txClient.query('SET LOCAL ROLE app_user');
      await txClient.query("SELECT set_config('app.current_tenant_id', $1, true)", [
        tenantUuid,
      ]);
      if (allowedVknIds !== undefined) {
        await txClient.query("SELECT set_config('app.allowed_vkn_ids', $1, true)", [
          allowedVknIds.join(','),
        ]);
      }
      return fn(txClient);
    }, options);
  }

  public async withTenantActorTransaction<R>(
    actorCtx: TenantActorTransactionContext,
    fn: (client: DatabaseQueryClient) => Promise<R>,
    options?: TenantTransactionOptions,
  ): Promise<R> {
    return this.withTransaction(async (txClient) => {
      // Drop superuser bypass inside the transaction so PostgreSQL 17.11 FORCED RLS applies strictly
      await txClient.query('SET LOCAL ROLE app_user');
      const supDeptsLiteral = `{${(actorCtx.supervisedDeptNos ?? []).filter((n) => Number.isInteger(n)).join(',')}}`;
      await txClient.query(
        `SELECT
           set_config('app.current_tenant_id',        $1, true),
           set_config('app.current_user_id',          $2, true),
           set_config('app.current_actor_kind',       $3, true),
           set_config('app.current_department_no',    $4, true),
           set_config('app.current_privilege_tier',   $5, true),
           set_config('app.current_supervised_depts', $6, true),
           set_config('app.current_is_ymm_auditor',   $7, true)`,
        [
          actorCtx.tenantUuid,
          actorCtx.actorUserUuid ?? '',
          actorCtx.actorKind,
          String(actorCtx.departmentNo),
          String(actorCtx.privilegeTier),
          supDeptsLiteral,
          actorCtx.isYmmAuditor ? 'true' : 'false',
        ],
      );
      if (actorCtx.allowedVknIds !== undefined) {
        await txClient.query("SELECT set_config('app.allowed_vkn_ids', $1, true)", [
          actorCtx.allowedVknIds.join(','),
        ]);
      }
      return fn(txClient);
    }, options);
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
