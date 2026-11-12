#!/usr/bin/env node

/**
 * Ephemeral Test Database Runner (`scripts/with-test-db.mjs`)
 *
 * Implements STEP_5 §1.2 & §4.1 Test Database Safety Guard:
 * Parses DATABASE_URL (defaulting to postgresql://postgres:postgres@127.0.0.1:5432/panoptesh_test)
 * and strictly asserts that the target database name ends with '_test' (e.g. 'panoptesh_test').
 * Test runs can NEVER accidentally connect to, mutate, or drop a production or staging database.
 */

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const DEFAULT_TEST_DATABASE_URL =
  'postgresql://postgres:postgres@127.0.0.1:5432/panoptesh_test';

/**
 * Validates that the given database URL targets a database ending with '_test'.
 * Throws a fail-closed safety violation Error if invalid or targeting non-test database.
 * @param {string} [rawUrl]
 * @returns {{ rawUrl: string, dbName: string, parsed: URL }}
 */
export function parseAndValidateTestDbUrl(
  rawUrl = process.env.DATABASE_URL || DEFAULT_TEST_DATABASE_URL,
) {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.trim() === '') {
    throw new Error('DATABASE_URL must be a non-empty string');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (err) {
    throw new Error(`Invalid DATABASE_URL format: ${rawUrl}`);
  }

  // Extract database name from pathname: e.g. "/panoptesh_test" -> "panoptesh_test"
  const cleanPath = parsed.pathname.replace(/^\/+/, '');
  const dbName = cleanPath.split('/')[0] || '';

  if (!dbName) {
    throw new Error(`Database name is missing in DATABASE_URL: ${rawUrl}`);
  }

  if (!dbName.endsWith('_test')) {
    throw new Error(
      `SAFETY VIOLATION: Target database name must strictly end with '_test' (got '${dbName}'). ` +
        `Test runs can NEVER accidentally touch a production, staging, or non-test database.`,
    );
  }

  return {
    rawUrl,
    dbName,
    parsed,
  };
}

// Direct CLI Execution
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const targetUrl = process.env.DATABASE_URL || DEFAULT_TEST_DATABASE_URL;
  const { dbName } = parseAndValidateTestDbUrl(targetUrl);

  process.env.DATABASE_URL = targetUrl;
  process.env.PANOPTESH_TEST_DB = dbName;

  const commandArgs = process.argv.slice(2);
  if (commandArgs.length === 0) {
    console.log(
      `[with-test-db] Safety guard passed: verified test database '${dbName}' (${targetUrl})`,
    );
    process.exit(0);
  }

  const [cmd, ...args] = commandArgs;
  const child = spawn(cmd, args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: targetUrl,
      PANOPTESH_TEST_DB: dbName,
    },
    shell: true,
  });

  child.on('error', (err) => {
    console.error(`[with-test-db] Failed to execute '${cmd}':`, err);
    process.exit(1);
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code ?? 0);
    }
  });
}
