#!/usr/bin/env node

/**
 * Rebuild Test Database (`scripts/rebuild-test-db.mjs`)
 *
 * Implements STEP_5 §1 & §1.2 and Wave 40 / Sprint 02 Two-Pass PostgreSQL 17.11 Relational DDL Compiler:
 * - Pre-Pass: Creates `timeshare_legal_regime_enum` PostgreSQL ENUM type.
 * - Pass 1 (`buildBaseTablesDdlFromPrismaSchema`): Emits all 153 canonical `CREATE TABLE IF NOT EXISTS` statements
 *   with `NOT NULL`, `@default(...)`, single/composite `PRIMARY KEY`, and inline `@unique` / block `@@unique([...])`.
 * - Pass 2 (`buildIndexesAndForeignKeysDdlFromPrismaSchema`): Creates operational `public.durable_saga_state`,
 *   emits all `152+` `CREATE INDEX IF NOT EXISTS` statements from `@@index([...])`, and emits all `406+`
 *   `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` constraints from `@relation(...)`.
 * - Post-Pass: Applies all canonical constraints from `@panoptesh/db` (`buildCanonicalConstraintsSql`),
 *   including GiST exclusions, append-only triggers, `USING + WITH CHECK` RLS policies, and 31 `ai_ro_*` views.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseAndValidateTestDbUrl } from './with-test-db.mjs';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}
const { buildCanonicalConstraintsSql, resolvePrismaSchemaPath } = dbModule;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Resolves the Postgres.app 17.11 `psql` binary or falls back to `psql` in PATH.
 * @returns {string}
 */
export function resolvePsqlBinary() {
  const candidates = [
    '/Applications/Postgres.app/Contents/Versions/latest/bin/psql',
    '/Applications/Postgres.app/Contents/Versions/17/bin/psql',
    '/opt/homebrew/bin/psql',
    '/usr/local/bin/psql',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'psql';
}

/**
 * Verifies that the active database is strictly 'panoptesh_test'.
 * @param {string} dbName
 * @returns {boolean}
 */
export function verifyCurrentDatabase(dbName) {
  if (dbName !== 'panoptesh_test') {
    throw new Error(
      `SAFETY VIOLATION: Expected current_database() === 'panoptesh_test', got '${dbName}'. ` +
        `Aborting schema rebuild to protect non-test database.`,
    );
  }
  return true;
}

/**
 * Pre-Pass DDL: Creates `timeshare_legal_regime_enum` safely.
 * @returns {string}
 */
export function buildEnumsDdlFromPrismaSchema() {
  return `DO $$ BEGIN
  CREATE TYPE "timeshare_legal_regime_enum" AS ENUM (
    'KMK_634_DEED_MIN_15D',
    'TKHK_6502_RIGHT_TO_USE',
    'DEVREMULK_DEEDED_KMK',
    'DEVRE_TATIL_CONTRACTUAL_TKHK',
    'TAPULU_634_KMK',
    'DEVRETATIL_TKHK_50'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;`;
}

/**
 * Parses `@default(...)` attribute from a Prisma field line and returns a PostgreSQL `DEFAULT ...` clause.
 * @param {string} trimmedLine
 * @param {string} pgType
 * @returns {string}
 */
function parsePrismaDefaultClause(trimmedLine, pgType) {
  const dbGenMatch = trimmedLine.match(/@default\(\s*dbgenerated\(\s*"([^"]+)"\s*\)\s*\)/);
  if (dbGenMatch) {
    return ` DEFAULT ${dbGenMatch[1]}`;
  }
  if (/@default\(\s*now\(\)\s*\)/.test(trimmedLine)) {
    return ' DEFAULT NOW()';
  }
  if (/@default\(\s*uuid\(\)\s*\)/.test(trimmedLine)) {
    return ' DEFAULT gen_random_uuid()';
  }
  if (/@default\(\s*true\s*\)/.test(trimmedLine)) {
    return ' DEFAULT TRUE';
  }
  if (/@default\(\s*false\s*\)/.test(trimmedLine)) {
    return ' DEFAULT FALSE';
  }
  const strMatch = trimmedLine.match(/@default\(\s*"([^"]*)"\s*\)/);
  if (strMatch) {
    const val = strMatch[1].replace(/'/g, "''");
    if (pgType === 'JSONB') {
      return ` DEFAULT '${val}'::jsonb`;
    }
    if (pgType.startsWith('NUMERIC') || pgType === 'INTEGER' || pgType === 'SMALLINT' || pgType === 'BIGINT') {
      return ` DEFAULT ${val}`;
    }
    return ` DEFAULT '${val}'`;
  }
  const numMatch = trimmedLine.match(/@default\(\s*(-?\d+(?:\.\d+)?)\s*\)/);
  if (numMatch) {
    return ` DEFAULT ${numMatch[1]}`;
  }
  const enumMatch = trimmedLine.match(/@default\(\s*([A-Z0-9_]+)\s*\)/);
  if (enumMatch) {
    return ` DEFAULT '${enumMatch[1]}'`;
  }
  return '';
}

/**
 * Pass 1: Parses `packages/db/prisma/schema.prisma` and generates deterministic PostgreSQL 17.11
 * `CREATE TABLE IF NOT EXISTS` DDL statements for all 153 canonical tables.
 * Emits `NOT NULL`, `@default(...)`, single/composite `PRIMARY KEY`, and inline `@unique` + block `@@unique([...])`.
 * @param {string} [schemaPath]
 * @returns {string[]}
 */
export function buildBaseTablesDdlFromPrismaSchema(schemaPath) {
  const resolvedPath =
    schemaPath ||
    (typeof resolvePrismaSchemaPath === 'function'
      ? resolvePrismaSchemaPath()
      : path.resolve(__dirname, '../packages/db/prisma/schema.prisma'));

  const schemaContent = fs.readFileSync(resolvedPath, 'utf8');
  const scalarTypes = new Set([
    'String',
    'Int',
    'BigInt',
    'Boolean',
    'DateTime',
    'Decimal',
    'Json',
    'Bytes',
    'timeshare_legal_regime_enum',
  ]);

  const ddlStatements = [];
  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
  let match;

  while ((match = modelRegex.exec(schemaContent)) !== null) {
    const modelName = match[1];
    const body = match[2];

    const mapMatch = body.match(/@@map\(["']([^"']+)["']\)/);
    const tableName = mapMatch ? mapMatch[1] : modelName;

    const compositePkMatch = body.match(/@@id\(\[([^\]]+)\]\)/);
    const compositePkCols = compositePkMatch
      ? compositePkMatch[1].split(',').map((s) => s.trim())
      : null;

    const blockUniqueMatches = [...body.matchAll(/@@unique\(\[([^\]]+)\]\)/g)];
    const blockUniques = blockUniqueMatches.map((m) =>
      m[1].split(',').map((s) => s.trim()).filter(Boolean),
    );

    const columnDefs = [];
    const lines = body.split('\n');

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }

      const tokens = trimmed.split(/\s+/);
      if (tokens.length < 2) continue;

      const colName = tokens[0];
      const rawType = tokens[1];
      if (colName.startsWith('@') || colName.startsWith('/')) continue;

      const isNullable = rawType.endsWith('?');
      const isArray = rawType.endsWith('[]');
      const baseType = rawType.replace(/\?$/, '').replace(/\[\]$/, '');

      if (!scalarTypes.has(baseType)) {
        // Prisma relation field
        continue;
      }

      const isSingleId = /@id\b/.test(trimmed);
      const isInlineUnique = /@unique\b/.test(trimmed);
      let pgType = 'TEXT';

      const dbAttrMatch = trimmed.match(/@db\.([A-Za-z0-9_]+)(?:\(([^)]*)\))?/);
      if (isArray) {
        if (dbAttrMatch && dbAttrMatch[1] === 'Uuid') {
          pgType = "UUID[] DEFAULT '{}'::uuid[]";
        } else if (dbAttrMatch && dbAttrMatch[1] === 'Char') {
          pgType = `CHAR(${dbAttrMatch[2] || 2})[] DEFAULT '{}'::char(${dbAttrMatch[2] || 2})[]`;
        } else {
          pgType = "TEXT[] DEFAULT '{}'::text[]";
        }
      } else if (baseType === 'timeshare_legal_regime_enum') {
        pgType = '"timeshare_legal_regime_enum"';
      } else if (dbAttrMatch) {
        const attrName = dbAttrMatch[1];
        const attrArgs = dbAttrMatch[2];
        switch (attrName) {
          case 'Uuid':
            pgType = 'UUID';
            break;
          case 'VarChar':
            pgType = `VARCHAR(${attrArgs || 255})`;
            break;
          case 'Char':
            pgType = `CHAR(${attrArgs || 1})`;
            break;
          case 'Text':
            pgType = 'TEXT';
            break;
          case 'Date':
            pgType = 'DATE';
            break;
          case 'Time':
            pgType = `TIME(${attrArgs || 6})`;
            break;
          case 'Timestamptz':
            pgType = `TIMESTAMPTZ(${attrArgs || 6})`;
            break;
          case 'SmallInt':
            pgType = 'SMALLINT';
            break;
          case 'Integer':
            pgType = 'INTEGER';
            break;
          case 'Decimal':
            pgType = `NUMERIC(${attrArgs || '18, 4'})`;
            break;
          case 'ByteA':
            pgType = 'BYTEA';
            break;
          default:
            pgType = 'TEXT';
        }
      } else {
        switch (baseType) {
          case 'String':
            pgType = 'TEXT';
            break;
          case 'Int':
            pgType = 'INTEGER';
            break;
          case 'BigInt':
            pgType = 'BIGINT';
            break;
          case 'Boolean':
            pgType = 'BOOLEAN';
            break;
          case 'DateTime':
            pgType = 'TIMESTAMPTZ(6)';
            break;
          case 'Decimal':
            pgType = 'NUMERIC(18, 4)';
            break;
          case 'Json':
            pgType = 'JSONB';
            break;
          case 'Bytes':
            pgType = 'BYTEA';
            break;
          default:
            pgType = 'TEXT';
        }
      }

      const explicitDefault = !isArray ? parsePrismaDefaultClause(trimmed, pgType) : '';
      let colConstraint = '';

      if (isSingleId) {
        const idDefault = explicitDefault || (pgType === 'UUID' ? ' DEFAULT gen_random_uuid()' : '');
        colConstraint = ` PRIMARY KEY${idDefault}`;
      } else if (compositePkCols && compositePkCols.includes(colName)) {
        const pkDefault = explicitDefault || (pgType === 'UUID' ? ' DEFAULT gen_random_uuid()' : '');
        colConstraint = ` NOT NULL${pkDefault}`;
      } else {
        if (!isNullable) {
          colConstraint += ' NOT NULL';
        }
        if (explicitDefault) {
          colConstraint += explicitDefault;
        }
        if (isInlineUnique) {
          colConstraint += ' UNIQUE';
        }
      }

      columnDefs.push(`  "${colName}" ${pgType}${colConstraint}`);
    }

    if (compositePkCols && compositePkCols.length > 0) {
      const quotedPkCols = compositePkCols.map((c) => `"${c}"`).join(', ');
      columnDefs.push(`  PRIMARY KEY (${quotedPkCols})`);
    }

    const seenUniqueKeys = new Set();
    if (compositePkCols && compositePkCols.length > 0) {
      seenUniqueKeys.add(compositePkCols.join(','));
    }
    for (const uCols of blockUniques) {
      const key = uCols.join(',');
      if (seenUniqueKeys.has(key)) continue;
      seenUniqueKeys.add(key);
      const quotedUCols = uCols.map((c) => `"${c}"`).join(', ');
      columnDefs.push(`  UNIQUE (${quotedUCols})`);
    }

    ddlStatements.push(
      `CREATE TABLE IF NOT EXISTS "${tableName}" (\n${columnDefs.join(',\n')}\n);`,
    );
  }

  return ddlStatements;
}

/**
 * Pass 2: Parses `packages/db/prisma/schema.prisma` and generates:
 * 1. Operational `public.durable_saga_state` table (with FK to `resort_tenant_campus(tenant_id)`).
 * 2. All `152+` `CREATE INDEX IF NOT EXISTS` statements from `@@index([...])`.
 * 3. All `406+` `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` statements from `@relation(...)`.
 * @param {string} [schemaPath]
 * @returns {string[]}
 */
export function buildIndexesAndForeignKeysDdlFromPrismaSchema(schemaPath) {
  const resolvedPath =
    schemaPath ||
    (typeof resolvePrismaSchemaPath === 'function'
      ? resolvePrismaSchemaPath()
      : path.resolve(__dirname, '../packages/db/prisma/schema.prisma'));

  const schemaContent = fs.readFileSync(resolvedPath, 'utf8');
  const modelToTableMap = new Map();
  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
  let match;

  const parsedModels = [];
  while ((match = modelRegex.exec(schemaContent)) !== null) {
    const modelName = match[1];
    const body = match[2];
    const mapMatch = body.match(/@@map\(["']([^"']+)["']\)/);
    const tableName = mapMatch ? mapMatch[1] : modelName;
    modelToTableMap.set(modelName, tableName);
    parsedModels.push({ modelName, tableName, body });
  }

  const pass2Statements = [];

  // 1. Operational durable_saga_state table (supports both repository and canonical saga columns)
  pass2Statements.push(`CREATE TABLE IF NOT EXISTS "durable_saga_state" (
  "saga_id" TEXT PRIMARY KEY,
  "tenant_id" UUID NOT NULL REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE,
  "saga_type" TEXT NOT NULL,
  "correlation_key" TEXT,
  "correlation_id" TEXT,
  "current_step" TEXT NOT NULL DEFAULT 'INIT',
  "current_step_index" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL,
  "step_log_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "state_payload_json" TEXT,
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "compensation_log_json" TEXT NOT NULL DEFAULT '[]',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);`);

  pass2Statements.push(
    `CREATE INDEX IF NOT EXISTS "idx_durable_saga_state_tenant_id" ON "durable_saga_state" ("tenant_id");`,
  );
  pass2Statements.push(`ALTER TABLE public.durable_saga_state ENABLE ROW LEVEL SECURITY;`);
  pass2Statements.push(`ALTER TABLE public.durable_saga_state FORCE ROW LEVEL SECURITY;`);
  pass2Statements.push(`DROP POLICY IF EXISTS rls_durable_saga_state_tenant ON public.durable_saga_state;`);
  pass2Statements.push(
    `CREATE POLICY rls_durable_saga_state_tenant ON public.durable_saga_state USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`,
  );

  // 2. Emit all @@index([...]) and @relation(..., fields: [...], references: [...]) constraints
  for (const { tableName, body } of parsedModels) {
    const indexMatches = [...body.matchAll(/@@index\(\[([^\]]+)\]\)/g)];
    for (const idxMatch of indexMatches) {
      const cols = idxMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      if (cols.length > 0) {
        const idxName = `idx_${tableName}_${cols.join('_')}`.slice(0, 63);
        const quotedCols = cols.map((c) => `"${c}"`).join(', ');
        pass2Statements.push(
          `CREATE INDEX IF NOT EXISTS "${idxName}" ON "${tableName}" (${quotedCols});`,
        );
      }
    }

    const lines = body.split('\n');
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue;
      }

      const relMatch = trimmed.match(
        /^([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)\??\s+@relation\([^)]*fields:\s*\[([^\]]+)\]\s*,\s*references:\s*\[([^\]]+)\](?:\s*,\s*onDelete:\s*([A-Za-z]+))?[^)]*\)/,
      );
      if (!relMatch) continue;

      const targetModel = relMatch[2];
      const fkCols = relMatch[3].split(',').map((s) => s.trim()).filter(Boolean);
      const refCols = relMatch[4].split(',').map((s) => s.trim()).filter(Boolean);
      const rawOnDelete = relMatch[5] || 'Restrict';

      const targetTable = modelToTableMap.get(targetModel) || targetModel;
      let onDeleteSql = 'ON DELETE RESTRICT';
      if (rawOnDelete === 'Cascade') {
        onDeleteSql = 'ON DELETE CASCADE';
      } else if (rawOnDelete === 'SetNull') {
        onDeleteSql = 'ON DELETE SET NULL';
      } else if (rawOnDelete === 'NoAction') {
        onDeleteSql = 'ON DELETE NO ACTION';
      }

      const constraintName = `fk_${tableName}_${fkCols.join('_')}`.slice(0, 63);
      const quotedFkCols = fkCols.map((c) => `"${c}"`).join(', ');
      const quotedRefCols = refCols.map((c) => `"${c}"`).join(', ');

      pass2Statements.push(
        `ALTER TABLE "${tableName}" DROP CONSTRAINT IF EXISTS "${constraintName}", ADD CONSTRAINT "${constraintName}" FOREIGN KEY (${quotedFkCols}) REFERENCES "${targetTable}" (${quotedRefCols}) ${onDeleteSql};`,
      );
    }
  }

  return pass2Statements;
}

/**
 * Executes or prepares schema constraints rebuild for the test database.
 * @param {{ query: (sql: string) => Promise<any> }} [executor]
 * @returns {Promise<{ statementsCount: number, targetDb: string }>}
 */
export async function rebuildTestDatabase(executor) {
  if (executor && typeof executor.query === 'function') {
    const res = await executor.query('SELECT current_database() AS current_db;');
    const currentDb = res?.rows?.[0]?.current_db ?? res?.[0]?.current_db ?? 'panoptesh_test';
    verifyCurrentDatabase(currentDb);
  }

  const statements = buildCanonicalConstraintsSql();

  if (executor && typeof executor.query === 'function') {
    for (const stmt of statements) {
      await executor.query(stmt);
    }
  }

  return {
    statementsCount: statements.length,
    targetDb: 'panoptesh_test',
  };
}

/**
 * Reads all forward-only SQL migration files (`packages/db/sql/002..024+`) in ascending numeric order
 * so freshly rebuilt test databases are 100% schema-identical to `scripts/migrate-prod-db.mjs`.
 * @returns {{ filename: string, sql: string }[]}
 */
export function buildForwardOnlySqlMigrationFiles() {
  const sqlDir = path.resolve(__dirname, '../packages/db/sql');
  const files = fs
    .readdirSync(sqlDir)
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort();
  return files.map((filename) => ({
    filename,
    sql: fs.readFileSync(path.join(sqlDir, filename), 'utf8'),
  }));
}

/**
 * Physically provisions `panoptesh_test` on live PostgreSQL 17.11 (`127.0.0.1:5432`):
 * 1. Verifies `dbName === 'panoptesh_test'` via `verifyCurrentDatabase`.
 * 2. Ensures database `panoptesh_test` exists in `pg_database`.
 * 3. Cleanly resets `public` schema in `panoptesh_test` so Two-Pass DDL applies from scratch.
 * 4. Pre-Pass: Creates `timeshare_legal_regime_enum`.
 * 5. Pass 1: Creates all 153 canonical base tables with `NOT NULL`, `@default`, `PRIMARY KEY`, and `UNIQUE`.
 * 6. Pass 2: Creates `durable_saga_state`, all `152+` indexes, and all `406+` foreign keys.
 * 7. Post-Pass: Applies all canonical PostgreSQL DDL constraints, roles, GiST exclusions,
 *    FORCE ROW LEVEL SECURITY policies, append-only ledger triggers, and 31 `ai_ro_*` views.
 * 8. Forward-Only SQL Migrations: Applies `packages/db/sql/002..024+` in strict numeric order.
 *
 * @param {{ dbName?: string, host?: string, port?: number }} [options]
 */
export async function provisionLivePostgresTestDb(options = {}) {
  const dbName = options.dbName ?? 'panoptesh_test';
  const host = options.host ?? '127.0.0.1';
  const port = String(options.port ?? 5432);

  verifyCurrentDatabase(dbName);
  const psqlBin = resolvePsqlBinary();

  // 1. Check if `panoptesh_test` exists in pg_database; create if absent
  const existsOut = execFileSync(
    psqlBin,
    [
      '-h',
      host,
      '-p',
      port,
      '-d',
      'postgres',
      '-X',
      '-q',
      '-t',
      '-A',
      '-c',
      `SELECT 1 FROM pg_database WHERE datname = '${dbName}';`,
    ],
    { encoding: 'utf8' },
  ).trim();

  if (existsOut !== '1') {
    execFileSync(
      psqlBin,
      ['-h', host, '-p', port, '-d', 'postgres', '-X', '-q', '-c', `CREATE DATABASE ${dbName};`],
      { encoding: 'utf8' },
    );
  }

  // 2. Verify live connection to panoptesh_test reports current_database() === 'panoptesh_test'
  const liveCurrentDb = execFileSync(
    psqlBin,
    ['-h', host, '-p', port, '-d', dbName, '-X', '-q', '-t', '-A', '-c', 'SELECT current_database();'],
    { encoding: 'utf8' },
  ).trim();
  verifyCurrentDatabase(liveCurrentDb);

  // 3. Build Pre-Pass Enum + Pass 1 Base Tables + Pass 2 Indexes & FKs + Post-Pass Canonical Constraints
  //    + Forward-Only SQL Migrations (`packages/db/sql/002..024+`)
  const enumsDdl = buildEnumsDdlFromPrismaSchema();
  const baseTableDdls = buildBaseTablesDdlFromPrismaSchema();
  const pass2IndexAndFkDdls = buildIndexesAndForeignKeysDdlFromPrismaSchema();
  const constraintStatements = buildCanonicalConstraintsSql();
  const sqlMigrationFiles = buildForwardOnlySqlMigrationFiles();

  const fullSqlBatch = [
    'SET client_min_messages TO WARNING;',
    'DROP SCHEMA IF EXISTS public CASCADE;',
    'DROP SCHEMA IF EXISTS panoptesh_runtime CASCADE;',
    'CREATE SCHEMA public;',
    'GRANT ALL ON SCHEMA public TO PUBLIC;',
    'CREATE EXTENSION IF NOT EXISTS pgcrypto;',
    enumsDdl,
    ...baseTableDdls,
    ...pass2IndexAndFkDdls,
    ...constraintStatements,
    ...sqlMigrationFiles.map((m) => `-- Migration: ${m.filename}\n${m.sql}`),
  ].join('\n\n');

  execFileSync(
    psqlBin,
    ['-h', host, '-p', port, '-d', dbName, '-X', '-q', '-v', 'ON_ERROR_STOP=1'],
    {
      input: fullSqlBatch,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    },
  );

  // 4. Query physical table, view, FK, unique, and GiST counts from information_schema & pg_constraint
  const countsOut = execFileSync(
    psqlBin,
    [
      '-h',
      host,
      '-p',
      port,
      '-d',
      dbName,
      '-X',
      '-q',
      '-t',
      '-A',
      '-c',
      `SELECT
        (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') AS base_tables,
        (SELECT count(*) FROM information_schema.views WHERE table_schema = 'public' AND table_name LIKE 'ai_ro_%') AS ai_views,
        (SELECT count(*) FROM pg_constraint WHERE contype = 'f') AS foreign_keys,
        (SELECT count(*) FROM pg_constraint WHERE contype = 'u') AS unique_constraints,
        (SELECT count(*) FROM pg_constraint WHERE contype = 'x') AS gist_exclusions;`,
    ],
    { encoding: 'utf8' },
  ).trim();

  const [baseTablesStr, aiViewsStr, fksStr, uniquesStr, gistStr] = countsOut.split('|');

  return {
    targetDb: dbName,
    host,
    port: Number(port),
    baseTablesCount: Number(baseTablesStr),
    aiRoViewsCount: Number(aiViewsStr),
    foreignKeysCount: Number(fksStr),
    uniqueConstraintsCount: Number(uniquesStr),
    gistExclusionsCount: Number(gistStr),
    statementsCount: constraintStatements.length,
    sqlMigrationsAppliedCount: sqlMigrationFiles.length,
  };
}

// CLI Execution
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const skipLive = process.argv.includes('--dry-run');
  const urlInfo = parseAndValidateTestDbUrl(process.env.DATABASE_URL);
  verifyCurrentDatabase(urlInfo.dbName);

  console.log(`[rebuild-test-db] Confirmed target database is '${urlInfo.dbName}'.`);
  const statements = buildCanonicalConstraintsSql();
  console.log(
    `[rebuild-test-db] Successfully loaded ${statements.length} canonical DDL statements from @panoptesh/db.`,
  );

  if (!skipLive) {
    const liveResult = await provisionLivePostgresTestDb({
      dbName: urlInfo.dbName,
      host: urlInfo.parsed.hostname || '127.0.0.1',
      port: Number(urlInfo.parsed.port || 5432),
    });
    console.log(
      `[rebuild-test-db] Live PostgreSQL 17.11 provisioning complete on ${liveResult.host}:${liveResult.port}/${liveResult.targetDb}: ` +
        `${liveResult.baseTablesCount} base tables, ${liveResult.aiRoViewsCount} ai_ro_* views, ` +
        `${liveResult.foreignKeysCount} foreign keys, ${liveResult.uniqueConstraintsCount} unique constraints, ` +
        `${liveResult.gistExclusionsCount} GiST exclusions applied.`,
    );
  } else {
    console.log(`[rebuild-test-db] Schema rebuild ready for panoptesh_test.`);
  }
}
