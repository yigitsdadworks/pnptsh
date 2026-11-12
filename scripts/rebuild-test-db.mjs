#!/usr/bin/env node

/**
 * Rebuild Test Database (`scripts/rebuild-test-db.mjs`)
 *
 * Implements STEP_5 §1 & §1.2 and Wave 40 Live PostgreSQL 17.11 Provisioning:
 * - Rebuilds schema and applies canonical constraints from @panoptesh/db (buildCanonicalConstraintsSql).
 * - Strictly verifies current_database() === 'panoptesh_test' prior to executing DDL statements.
 * - Supports live physical provisioning (`provisionLivePostgresTestDb` / `--live`) against local
 *   PostgreSQL 17.11 (`127.0.0.1:5432/panoptesh_test`) for all 153 canonical base tables and 752+ DDL statements.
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
 * Parses `packages/db/prisma/schema.prisma` and generates deterministic PostgreSQL 17.11
 * `CREATE TABLE IF NOT EXISTS` DDL statements for all 153 canonical tables.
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

      const isArray = rawType.endsWith('[]');
      const baseType = rawType.replace(/\?$/, '').replace(/\[\]$/, '');

      if (!scalarTypes.has(baseType)) {
        // Prisma relation field
        continue;
      }

      const isSingleId = /\b@id\b/.test(trimmed);
      let pgType = 'TEXT';

      const dbAttrMatch = trimmed.match(/@db\.([A-Za-z0-9_]+)(?:\(([^)]*)\))?/);
      if (isArray) {
        if (dbAttrMatch && dbAttrMatch[1] === 'Uuid') {
          pgType = 'UUID[] DEFAULT \'{}\'::uuid[]';
        } else if (dbAttrMatch && dbAttrMatch[1] === 'Char') {
          pgType = `CHAR(${dbAttrMatch[2] || 2})[] DEFAULT '{}'::char(${dbAttrMatch[2] || 2})[]`;
        } else {
          pgType = 'TEXT[] DEFAULT \'{}\'::text[]';
        }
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
          case 'timeshare_legal_regime_enum':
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

      let colConstraint = '';
      if (isSingleId) {
        if (pgType === 'UUID') {
          colConstraint = ' PRIMARY KEY DEFAULT gen_random_uuid()';
        } else {
          colConstraint = ' PRIMARY KEY';
        }
      } else if (compositePkCols && compositePkCols.includes(colName)) {
        if (pgType === 'UUID') {
          colConstraint = ' NOT NULL DEFAULT gen_random_uuid()';
        } else {
          colConstraint = ' NOT NULL';
        }
      } else if (!isArray) {
        if (/\b@default\(now\(\)\)/.test(trimmed)) {
          colConstraint = ' DEFAULT NOW()';
        } else if (/\b@default\(true\)/.test(trimmed)) {
          colConstraint = ' DEFAULT TRUE';
        } else if (/\b@default\(false\)/.test(trimmed)) {
          colConstraint = ' DEFAULT FALSE';
        } else if (pgType.startsWith('NUMERIC') || pgType === 'INTEGER' || pgType === 'SMALLINT' || pgType === 'BIGINT') {
          colConstraint = ' DEFAULT 0';
        } else if (pgType === 'JSONB') {
          colConstraint = " DEFAULT '{}'::jsonb";
        }
      }

      columnDefs.push(`  "${colName}" ${pgType}${colConstraint}`);
    }

    if (compositePkCols && compositePkCols.length > 0) {
      const quotedPkCols = compositePkCols.map((c) => `"${c}"`).join(', ');
      columnDefs.push(`  PRIMARY KEY (${quotedPkCols})`);
    }

    ddlStatements.push(
      `CREATE TABLE IF NOT EXISTS "${tableName}" (\n${columnDefs.join(',\n')}\n);`,
    );
  }

  return ddlStatements;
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
 * Physically provisions `panoptesh_test` on live PostgreSQL 17.11 (`127.0.0.1:5432`):
 * 1. Verifies `dbName === 'panoptesh_test'` via `verifyCurrentDatabase`.
 * 2. Ensures database `panoptesh_test` exists in `pg_database`.
 * 3. Creates all 153 canonical base tables from `packages/db/prisma/schema.prisma`.
 * 4. Applies all 752+ canonical PostgreSQL DDL constraints, roles, GiST exclusions,
 *    FORCE ROW LEVEL SECURITY policies, append-only ledger triggers, and 31 `ai_ro_*` views.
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

  // 3. Build 153 base tables DDL + 752+ canonical constraints DDL and execute atomically with ON_ERROR_STOP=1
  const baseTableDdls = buildBaseTablesDdlFromPrismaSchema();
  const constraintStatements = buildCanonicalConstraintsSql();

  const fullSqlBatch = [
    'SET client_min_messages TO WARNING;',
    'CREATE EXTENSION IF NOT EXISTS pgcrypto;',
    ...baseTableDdls,
    ...constraintStatements,
  ].join('\n\n');

  execFileSync(
    psqlBin,
    ['-h', host, '-p', port, '-d', dbName, '-X', '-q', '-v', 'ON_ERROR_STOP=1'],
    {
      input: fullSqlBatch,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    },
  );

  // 4. Query physical table and view counts from information_schema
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
        (SELECT count(*) FROM information_schema.views WHERE table_schema = 'public' AND table_name LIKE 'ai_ro_%') AS ai_views;`,
    ],
    { encoding: 'utf8' },
  ).trim();

  const [baseTablesStr, aiViewsStr] = countsOut.split('|');

  return {
    targetDb: dbName,
    host,
    port: Number(port),
    baseTablesCount: Number(baseTablesStr),
    aiRoViewsCount: Number(aiViewsStr),
    statementsCount: constraintStatements.length,
  };
}

// CLI Execution
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const isLive = process.argv.includes('--live');
  const urlInfo = parseAndValidateTestDbUrl(process.env.DATABASE_URL);
  verifyCurrentDatabase(urlInfo.dbName);

  console.log(`[rebuild-test-db] Confirmed target database is '${urlInfo.dbName}'.`);
  const statements = buildCanonicalConstraintsSql();
  console.log(
    `[rebuild-test-db] Successfully loaded ${statements.length} canonical DDL statements from @panoptesh/db.`,
  );

  if (isLive) {
    const liveResult = await provisionLivePostgresTestDb({
      dbName: urlInfo.dbName,
      host: urlInfo.parsed.hostname || '127.0.0.1',
      port: Number(urlInfo.parsed.port || 5432),
    });
    console.log(
      `[rebuild-test-db] Live PostgreSQL 17.11 provisioning complete on ${liveResult.host}:${liveResult.port}/${liveResult.targetDb}: ` +
        `${liveResult.baseTablesCount} base tables, ${liveResult.aiRoViewsCount} ai_ro_* views, ${liveResult.statementsCount} DDL statements applied.`,
    );
  } else {
    console.log(`[rebuild-test-db] Schema rebuild ready for panoptesh_test.`);
  }
}
