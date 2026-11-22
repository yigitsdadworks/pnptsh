#!/usr/bin/env node

/**
 * Non-Destructive Forward-Only PostgreSQL Migration Pipeline (`scripts/migrate-prod-db.mjs`)
 *
 * Applies idempotent PostgreSQL DDL migrations via `PostgresPoolSqlDriver` (`pg.Pool`) inside
 * a single atomic transaction per migration run, tracking applied SHA-256 checksums inside
 * `public.panoptesh_schema_migrations`.
 *
 * Safety Guarantees:
 * - Never invokes CLI `psql` (`execFileSync` forbidden).
 * - Never executes `DROP TABLE` or `DROP SCHEMA`.
 * - Rejects `panoptesh_test` when `--prod-only` flag is supplied to prevent accidental test-DB targeting.
 * - Idempotent across staging, production, and test databases.
 */

import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  buildEnumsDdlFromPrismaSchema,
  buildBaseTablesDdlFromPrismaSchema,
  buildIndexesAndForeignKeysDdlFromPrismaSchema,
} from './rebuild-test-db.mjs';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}
const { PostgresPoolSqlDriver, buildCanonicalConstraintsSql } = dbModule;

export function buildForwardOnlyMigrationPlan() {
  const migrations = [
    {
      migrationId: '001_canonical_enums_ddl',
      statements: [buildEnumsDdlFromPrismaSchema()],
    },
    {
      migrationId: '002_canonical_base_tables_ddl',
      statements: buildBaseTablesDdlFromPrismaSchema(),
    },
    {
      migrationId: '003_canonical_indexes_and_foreign_keys_ddl',
      statements: buildIndexesAndForeignKeysDdlFromPrismaSchema(),
    },
    {
      migrationId: '004_canonical_constraints_rls_and_runtime_ddl',
      statements: buildCanonicalConstraintsSql(),
    },
  ];

  return migrations.map((step) => {
    const joined = step.statements.join('\n\n');
    if (/\bDROP\s+(?:TABLE|SCHEMA)\b/i.test(joined)) {
      throw new Error(
        `SAFETY VIOLATION: Migration step '${step.migrationId}' contains forbidden DROP TABLE/SCHEMA statement.`,
      );
    }
    const sha256 = createHash('sha256').update(joined, 'utf8').digest('hex');
    return {
      migrationId: step.migrationId,
      statements: step.statements,
      sha256,
    };
  });
}

export async function runProdMigration(options = {}) {
  const prodOnly = Boolean(options.prodOnly);
  const dryRun = Boolean(options.dryRun);
  const connectionString = options.connectionString ?? process.env['DATABASE_URL'] ?? undefined;
  const externalDriver = options.driver;
  const driver =
    externalDriver ??
    new PostgresPoolSqlDriver(connectionString ? { connectionString } : {});
  const shouldCloseDriver = !externalDriver;

  try {
    const plan = buildForwardOnlyMigrationPlan();
    if (dryRun) {
      const dbHint = connectionString ? new URL(connectionString).pathname.replace(/^\//, '') : process.env['PGDATABASE'] ?? 'unknown';
      if (prodOnly && dbHint === 'panoptesh_test') {
        throw new Error(
          `SAFETY VIOLATION: --prod-only refuses to target test database 'panoptesh_test'.`,
        );
      }
      return {
        targetDb: dbHint,
        dryRun: true,
        appliedMigrations: [],
        skippedMigrations: [],
        plannedMigrations: plan.map((p) => ({
          migrationId: p.migrationId,
          sha256: p.sha256,
          statementCount: p.statements.length,
        })),
      };
    }

    const executeInTx = async (txClient) => {
      const dbRes = await txClient.query('SELECT current_database() AS db_name');
      const targetDb = String(dbRes.rows?.[0]?.db_name ?? '');
      if (!targetDb) {
        throw new Error('Failed to verify target current_database() in PostgreSQL connection.');
      }
      if (prodOnly && targetDb === 'panoptesh_test') {
        throw new Error(
          `SAFETY VIOLATION: --prod-only refuses to execute against test database 'panoptesh_test'.`,
        );
      }

      await txClient.query(`
        CREATE TABLE IF NOT EXISTS public.panoptesh_schema_migrations (
          migration_id TEXT PRIMARY KEY,
          sha256       TEXT NOT NULL,
          applied_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      const appliedMigrations = [];
      const skippedMigrations = [];

      for (const step of plan) {
        const existingRes = await txClient.query(
          'SELECT sha256 FROM public.panoptesh_schema_migrations WHERE migration_id = $1',
          [step.migrationId],
        );
        const existingHash = existingRes.rows?.[0]?.sha256;
        if (existingHash === step.sha256) {
          skippedMigrations.push(step.migrationId);
          continue;
        }

        for (const stmt of step.statements) {
          await txClient.query(stmt);
        }

        await txClient.query(
          `INSERT INTO public.panoptesh_schema_migrations (migration_id, sha256, applied_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (migration_id) DO UPDATE SET
             sha256 = EXCLUDED.sha256,
             applied_at = NOW()`,
          [step.migrationId, step.sha256],
        );
        appliedMigrations.push({
          migrationId: step.migrationId,
          sha256: step.sha256,
          statementCount: step.statements.length,
        });
      }

      return {
        targetDb,
        dryRun: false,
        appliedMigrations,
        skippedMigrations,
        plannedMigrations: plan.map((p) => ({
          migrationId: p.migrationId,
          sha256: p.sha256,
          statementCount: p.statements.length,
        })),
      };
    };

    if (typeof driver.withTransaction === 'function') {
      return await driver.withTransaction(executeInTx);
    }

    await driver.query('BEGIN');
    try {
      const outcome = await executeInTx(driver);
      await driver.query('COMMIT');
      return outcome;
    } catch (err) {
      await driver.query('ROLLBACK').catch(() => undefined);
      throw err;
    }
  } finally {
    if (shouldCloseDriver && typeof driver.close === 'function') {
      await driver.close();
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const prodOnly = process.argv.includes('--prod-only');
  const dryRun = process.argv.includes('--dry-run');
  const result = await runProdMigration({ prodOnly, dryRun });
  console.log(
    `[migrate-prod-db] Target='${result.targetDb}' dryRun=${String(result.dryRun)} ` +
      `applied=${result.appliedMigrations.length} skipped=${result.skippedMigrations.length}`,
  );
}
