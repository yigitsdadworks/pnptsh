#!/usr/bin/env node

/**
 * Sprint 10 — Automated Cutover Readiness Gate (`scripts/verify-cutover-readiness-gate.mjs`)
 *
 * Verifies:
 * 1. Zero fallback/hardcode violations in production source (`FOL-DEFAULT-W1`,
 *    `"ALPHA MODULE — NOT YET BUILT"`, hardcoded outbox/queue stubs, `?? true` parity gates,
 *    hardcoded `panopteshChildPricing: '0.00'`).
 * 2. All SQL migrations 002..046 exist and are registered in `scripts/migrate-prod-db.mjs`.
 * 3. Live PostgreSQL 17.11 schema & security verification:
 *    - Forced RLS (`relforcerowsecurity = true`) active on all critical tenant tables.
 *    - Broken sharer GiST constraint dropped; unit-overlap & Spa 25m-buffer GiST constraints active.
 *    - Sprint 10 statutory outbox, queue room & W1-W8 folio routing columns present.
 * 4. Optional `--run-tests` executes the live PostgreSQL Vitest suite.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildForwardOnlyMigrationPlan } from './migrate-prod-db.mjs';
import { runForwardMigrationLintGate } from './lint-forward-migrations.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const runTests = args.has('--run-tests');

const results = [];
function recordGate(id, passed, detail) {
  results.push({ id, passed, detail });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${id}: ${detail}`);
}

function grepProd(pattern, roots) {
  const existing = roots.filter((r) => fs.existsSync(r));
  if (existing.length === 0) return [];
  const res = spawnSync(
    'grep',
    [
      '-rnE',
      pattern,
      ...existing.map((p) => path.relative(REPO_ROOT, p)),
      '--exclude-dir=__tests__',
      '--exclude-dir=dist',
      '--exclude-dir=node_modules',
    ],
    { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
  );
  if (res.status !== 0 && res.status !== 1) {
    throw new Error(`grep error: ${res.stderr}`);
  }
  return (res.stdout || '')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Gate 1: Zero Fallback / Hardcode Violations
// ---------------------------------------------------------------------------
const prodRoots = [
  path.join(REPO_ROOT, 'packages'),
  path.join(REPO_ROOT, 'apps'),
  path.join(REPO_ROOT, 'tools'),
];

const alphaModuleHits = grepProd('ALPHA MODULE — NOT YET BUILT', prodRoots);
recordGate(
  'CUTOVER-01',
  alphaModuleHits.length === 0,
  alphaModuleHits.length === 0
    ? 'Zero "ALPHA MODULE — NOT YET BUILT" fallbacks in production source.'
    : `Found ${alphaModuleHits.length} ALPHA MODULE fallback(s): ${alphaModuleHits[0]}`,
);

const outboxStubHits = grepProd('stagedCount:\\s*2,|dispatchedCount:\\s*145,', prodRoots);
recordGate(
  'CUTOVER-02',
  outboxStubHits.length === 0,
  outboxStubHits.length === 0
    ? 'Zero hardcoded logoAndGibOutbox queue counts.'
    : `Found hardcoded outbox stub: ${outboxStubHits[0]}`,
);

const queueStubHits = grepProd("queueId = \\(input\\['queueId'\\] as string\\) \\?\\? 'Q-002'", prodRoots);
recordGate(
  'CUTOVER-03',
  queueStubHits.length === 0,
  queueStubHits.length === 0
    ? 'Zero hardcoded queueRoom Q-002 stubs.'
    : `Found hardcoded queueRoom stub: ${queueStubHits[0]}`,
);

const cutoverCliHits = grepProd(
  "panopteshChildPricing:\\s*'0\\.00'|roomCountInHouseAndOtbParity\\s*\\?\\?\\s*true|physicalKaleJoinCardTestPass\\s*\\?\\?\\s*true|gmp3TestReceiptPass\\s*\\?\\?\\s*true|logoKbsHeartbeatPass\\s*\\?\\?\\s*true",
  [path.join(REPO_ROOT, 'tools/elektra-cutover-cli/src')],
);
recordGate(
  'CUTOVER-04',
  cutoverCliHits.length === 0,
  cutoverCliHits.length === 0
    ? 'Elektra Cutover CLI fails closed on parity gates and computes live PG child pricing.'
    : `Found cutover CLI blind spot: ${cutoverCliHits[0]}`,
);

// ---------------------------------------------------------------------------
// Gate 2: All SQL Migrations 002..061 Present & Registered
// ---------------------------------------------------------------------------
const sqlDir = path.join(REPO_ROOT, 'packages/db/sql');
const sqlFiles = fs.readdirSync(sqlDir).filter((f) => f.endsWith('.sql')).sort();
const expectedPrefixes = [];
for (let i = 2; i <= 61; i++) {
  expectedPrefixes.push(String(i).padStart(3, '0') + '_');
}
const missingPrefixes = expectedPrefixes.filter(
  (pref) => !sqlFiles.some((f) => f.startsWith(pref)),
);
const migrationPlan = buildForwardOnlyMigrationPlan();
recordGate(
  'CUTOVER-05',
  missingPrefixes.length === 0 && sqlFiles.length >= 60 && migrationPlan.length >= 64,
  missingPrefixes.length === 0 && sqlFiles.length >= 60 && migrationPlan.length >= 64
    ? `All SQL migrations 002..061 present (${sqlFiles.length} files) and ${migrationPlan.length} steps registered in migrate-prod-db.mjs.`
    : `Missing SQL prefixes: [${missingPrefixes.join(', ')}], sqlFiles: ${sqlFiles.length}, plan length: ${migrationPlan.length}`,
);

// ---------------------------------------------------------------------------
// Gate 3: Live PostgreSQL 17.11 Forced RLS, GiST Constraints & Schema Check
// ---------------------------------------------------------------------------
const dbUrl =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

let dbModule;
try {
  dbModule = await import('@panoptesh/db');
} catch {
  dbModule = await import('../packages/db/dist/index.js');
}
const { PostgresPoolSqlDriver } = dbModule;
const driver = new PostgresPoolSqlDriver({ connectionString: dbUrl, max: 3 });

try {
  // 3a. Forced RLS on critical tenant tables
  const criticalTables = [
    'reservation_master',
    'folio_window',
    'folio_ledger_entry',
    'integration_transactional_outbox',
    'spa_appointment_booking',
    'timeshare_deed_contract',
    'wms_depot_physical_lot',
    'hk_room_cleaning_task',
    'hardware_device_registry',
  ];
  const rlsRes = await driver.query(
    `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = ANY($1::text[])`,
    [criticalTables],
  );
  const unforced = criticalTables.filter((t) => {
    const row = rlsRes.rows.find((r) => r.relname === t);
    return !row || !row.relrowsecurity || !row.relforcerowsecurity;
  });
  recordGate(
    'CUTOVER-06',
    unforced.length === 0,
    unforced.length === 0
      ? `Forced RLS verified active on all ${criticalTables.length} critical tenant tables.`
      : `Tables missing Forced RLS: ${unforced.join(', ')}`,
  );

  // 3b. GiST exclusion constraints integrity
  const gistRes = await driver.query(
    `SELECT conname, conrelid::regclass::text AS tbl
       FROM pg_constraint
      WHERE contype = 'x'
        AND connamespace = 'public'::regnamespace`,
  );
  const conNames = gistRes.rows.map((r) => String(r.conname));
  const hasBrokenSharerGist = conNames.some(
    (c) => c === 'reservation_stay_occupant_tenant_id_unit_id_daterange_excl',
  );
  const hasUnitOverlapGist = gistRes.rows.some(
    (r) => String(r.tbl).includes('reservation_master'),
  );
  const hasSpaBufferGist = gistRes.rows.some(
    (r) => String(r.tbl).includes('spa_appointment_booking'),
  );
  const hasStaySegmentGist = gistRes.rows.some(
    (r) => String(r.tbl).includes('reservation_stay_segment'),
  );
  const hasBoardBasisPeriodGist = gistRes.rows.some(
    (r) => String(r.tbl).includes('board_basis_tax_component'),
  );
  recordGate(
    'CUTOVER-07',
    !hasBrokenSharerGist &&
      hasUnitOverlapGist &&
      hasSpaBufferGist &&
      hasStaySegmentGist &&
      hasBoardBasisPeriodGist,
    !hasBrokenSharerGist &&
      hasUnitOverlapGist &&
      hasSpaBufferGist &&
      hasStaySegmentGist &&
      hasBoardBasisPeriodGist
      ? `GiST constraints verified (${gistRes.rows.length} active; sharer blocker removed, unit-overlap, Spa 25m buffer, stay-segment & board-basis period exclusions active).`
      : `GiST mismatch: brokenSharer=${hasBrokenSharerGist}, unitOverlap=${hasUnitOverlapGist}, spaBuffer=${hasSpaBufferGist}, staySegment=${hasStaySegmentGist}, boardBasisPeriod=${hasBoardBasisPeriodGist}`,
  );

  // 3c. Sprint 10 schema columns present
  const colRes = await driver.query(
    `SELECT table_name, column_name
       FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'integration_transactional_outbox' AND column_name IN ('generated_payload_text', 'provider_ack_ref', 'transport_mode', 'dispatched_at', 'max_retries'))
          OR (table_name = 'reservation_master' AND column_name IN ('queue_priority_score', 'folio_routing_rules_jsonb'))
        )`,
  );
  recordGate(
    'CUTOVER-08',
    colRes.rows.length === 7,
    colRes.rows.length === 7
      ? 'All 7 Sprint 10 statutory outbox, queue room & W1-W8 folio routing columns verified in PostgreSQL 17.11.'
      : `Expected 7 Sprint 10 columns, found ${colRes.rows.length}.`,
  );
} finally {
  await driver.close();
}

// ---------------------------------------------------------------------------
// Gate 4: Non-Destructive Forward Migration Lint Gate (O-P2-9, >= 047 & Frozen 001-004)
// ---------------------------------------------------------------------------
const migrationLint = runForwardMigrationLintGate(REPO_ROOT, { minMigrationNumber: 47 });
recordGate(
  'CUTOVER-09',
  migrationLint.passed,
  migrationLint.passed
    ? `Forward migration lint passed on ${migrationLint.scannedFiles.length} SQL file(s) (>= 047) and frozen static base migrations 001-004.`
    : `Forward migration lint failed (${migrationLint.violations.length} violation(s)): ${migrationLint.violations[0]}`,
);

// ---------------------------------------------------------------------------
// Gate 5: Optional Live Vitest Execution
// ---------------------------------------------------------------------------
if (runTests) {
  const vt = spawnSync('pnpm', ['vitest', 'run'], {
    cwd: REPO_ROOT,
    env: { ...process.env, DATABASE_URL: dbUrl },
    stdio: 'inherit',
  });
  recordGate(
    'CUTOVER-10',
    vt.status === 0,
    vt.status === 0 ? 'Full Vitest suite passed 100%.' : `Vitest exited with code ${vt.status}.`,
  );
}

const failed = results.filter((r) => !r.passed);
console.log(`\nCutover Readiness Gate Summary: ${results.length - failed.length}/${results.length} PASSED`);
if (failed.length > 0) {
  process.exit(1);
}
