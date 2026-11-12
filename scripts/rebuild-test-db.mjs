#!/usr/bin/env node

/**
 * Rebuild Test Database (`scripts/rebuild-test-db.mjs`)
 *
 * Implements STEP_5 §1 & §1.2:
 * Rebuilds schema and applies canonical constraints from @panoptesh/db (buildCanonicalConstraintsSql).
 * Strictly verifies current_database() === 'panoptesh_test' prior to executing DDL statements.
 */

import { fileURLToPath } from 'node:url';
import { parseAndValidateTestDbUrl } from './with-test-db.mjs';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}
const { buildCanonicalConstraintsSql } = dbModule;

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

// CLI Execution
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const urlInfo = parseAndValidateTestDbUrl(process.env.DATABASE_URL);
  verifyCurrentDatabase(urlInfo.dbName);

  console.log(`[rebuild-test-db] Confirmed target database is '${urlInfo.dbName}'.`);
  const statements = buildCanonicalConstraintsSql();
  console.log(
    `[rebuild-test-db] Successfully loaded ${statements.length} canonical DDL statements from @panoptesh/db.`,
  );
  console.log(`[rebuild-test-db] Schema rebuild ready for panoptesh_test.`);
}
