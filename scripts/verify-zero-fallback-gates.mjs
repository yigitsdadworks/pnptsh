#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const skipDb = args.has('--skip-db');

function listWorkspaceSrcDirs(topDir) {
  const base = path.join(REPO_ROOT, topDir);
  if (!fs.existsSync(base)) return [];
  const dirs = [];
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const srcDir = path.join(base, entry.name, 'src');
    if (fs.existsSync(srcDir) && fs.statSync(srcDir).isDirectory()) {
      dirs.push(srcDir);
    }
  }
  return dirs.sort();
}

function relPaths(absPaths) {
  return absPaths.map((p) => path.relative(REPO_ROOT, p) || p);
}

const ALL_PKG_SRC = listWorkspaceSrcDirs('packages');
const ALL_APP_SRC = listWorkspaceSrcDirs('apps');
const ALL_PROD_SRC = [...ALL_PKG_SRC, ...ALL_APP_SRC];

function runGrep(pattern, roots, { excludeTestHelpersDir = false } = {}) {
  const existingRoots = roots.filter((r) => fs.existsSync(r));
  if (existingRoots.length === 0) {
    return { status: 1, matches: [] };
  }
  const grepArgs = [
    '-rnE',
    pattern,
    ...relPaths(existingRoots),
    '--exclude-dir=__tests__',
    '--exclude-dir=dist',
    '--exclude-dir=node_modules',
    '--exclude=verify-zero-fallback-gates.mjs',
  ];
  if (excludeTestHelpersDir) {
    grepArgs.push('--exclude-dir=testing');
  }
  const res = spawnSync('grep', grepArgs, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  if (res.error) {
    throw res.error;
  }
  if (res.status !== 0 && res.status !== 1) {
    throw new Error(`grep exited with status ${res.status}: ${res.stderr}`);
  }
  const lines = (res.stdout || '')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean);
  return { status: res.status, matches: lines };
}

function resolvePsqlBinary() {
  const candidates = [
    '/Applications/Postgres.app/Contents/Versions/latest/bin/psql',
    '/Applications/Postgres.app/Contents/Versions/17/bin/psql',
    '/opt/homebrew/bin/psql',
    '/usr/local/bin/psql',
    'psql',
  ];
  for (const c of candidates) {
    if (c === 'psql' || fs.existsSync(c)) {
      return c;
    }
  }
  return 'psql';
}

const zeroMatchGates = [
  // Part 1: Spots 1-3
  {
    id: 'P1.1',
    desc: 'Zero non-statutory kvRateOverride: 0.02 shortcuts in prod src',
    pattern: String.raw`kvRateOverride:.*['"]0\.02['"]`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P1.2',
    desc: 'Zero fake sampleValueDecimal / TCKN 10000000146 / ClickHouse DDL in prod src',
    pattern: String.raw`sampleValueDecimal|TCKN 10000000146|buildClickHouseGodViewDdl`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P1.3',
    desc: 'Zero executePsql or execFileSync in packages/db/src',
    pattern: String.raw`executePsql|execFileSync`,
    roots: [path.join(REPO_ROOT, 'packages/db/src')],
  },
  {
    id: 'P1.4',
    desc: 'Zero synthetic report ratio/utility multipliers or hardcoded balance constants in prod src',
    pattern: String.raw`utilityRoomsBasis \*|totalNetRevenueMoney\.multiply\(new Decimal\('0\.(20|60)'\)\)|Money\.from\('37216\.00'|7111210\.00`,
    roots: ALL_PROD_SRC,
  },

  // Part 2: Spots 4-6
  {
    id: 'P2.1',
    desc: 'Zero hardcoded fake UI copy / telemetry / personas in prod src',
    pattern: String.raw`SQLite emergency packs|718m remaining|14s Elapsed|482 occupied|1,248 registered guests|HL7 FHIR R4: CONNECTED_ACK|249,800,000\.00 TRY|403,150,000\.00 TRY|Hans Gruber`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P2.2',
    desc: 'Zero rigged Trial Balance tautologies or default guest/student strings in apps/*/src',
    pattern: String.raw`totalCreditMoney = totalCreditMoney\.add\(bal\)|totalCredits: cur\.totalCredits\.add\(amt\)|12\.0 \+ cumulativeCredits|'Ali Kaya'|'12345678901'|COMMON_PROCEDURE_ALIASES`,
    roots: ALL_APP_SRC,
  },
  {
    id: 'P2.3',
    desc: 'Zero duplicate unauthenticated folio mutations or direct SHA-256 BLE-KALE minting in apps/*/src',
    pattern: String.raw`pmsSubpath === 'folio-settle-payment'|pmsSubpath === 'folio-void-rebate'|BLE-KALE-402-SEED`,
    roots: ALL_APP_SRC,
  },

  // Part 3: Spots 7-9
  {
    id: 'P3.1',
    desc: 'Zero embedded keys, dev secrets, self-mocking endpoints, or simulated stubs in prod src',
    pattern: String.raw`DEV_STATIC_MALI_MUHUR_PKCS8_DER_B64|PANOPTESH_KBS_DEV_SIFRE|KALE_MASTER_AES_KEY|PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026|PANOPTESH_PCI_DSS_HSM_MASTER_KEY_ENCRYPTION_KEY_2026|panoptesh-internal-pci-service-token|panoptesh-narven-campus-iam-hmac-v1-master-seed|panoptes-session-secret-default|ARP announcement simulation|TUBITAK KamuSM TSA 2026|/api/mock-external/`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P3.2',
    desc: 'Zero fake connector ACKs, Code 325 bypass, hil-hardware-simulators, or default 1234 PIN in prod src',
    pattern: String.raw`logicalRef: 10001|@panoptesh/hil-hardware-simulators|defaultPin: '1234'|wireDispatched: false`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P3.3',
    desc: 'Zero unauthenticated default flags, default actors, wildcard CORS, or impersonation headers in prod src',
    pattern: String.raw`requireAuthenticatedActor \?\? false|requireAuth === true|requireServiceAuth = .*isProd|DEFAULT_AUTHORIZED_GATEWAY_ACTOR|DEFAULT_PORTAL_ACTOR|Access-Control-Allow-Origin', '\*'|actor = bodyActor|x-panoptesh-allowed-vkns|!this\.requireAuthenticatedActor`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'P3.TEST_BOUNDARY',
    desc: 'Zero test-auth-helpers / @panoptesh/kernel/testing imports in prod src or cluster scripts',
    pattern: String.raw`@panoptesh/kernel/testing|test-auth-helpers`,
    roots: [...ALL_PROD_SRC, path.join(REPO_ROOT, 'scripts')],
    excludeTestHelpersDir: true,
  },
];

const minCountGates = [
  // Part 1 wiring
  {
    id: 'P1.W1',
    desc: 'Live SQL report hydrator call sites in apps/*/src',
    pattern: String.raw`hydrateLiveReportDataSource`,
    roots: ALL_APP_SRC,
    min: 1,
  },
  {
    id: 'P1.W2',
    desc: 'TransactionalOutboxWorker processBatchAsync call sites in apps/*/src',
    pattern: String.raw`processBatchAsync`,
    roots: ALL_APP_SRC,
    min: 1,
  },
  {
    id: 'P1.W3',
    desc: 'AI Copilot invokeRegisteredCopilotTool call sites in apps/*/src',
    pattern: String.raw`invokeRegisteredCopilotTool`,
    roots: ALL_APP_SRC,
    min: 1,
  },
  {
    id: 'P1.W4',
    desc: 'PostgresPoolSqlDriver call sites in apps/*/src',
    pattern: String.raw`PostgresPoolSqlDriver`,
    roots: ALL_APP_SRC,
    min: 1,
  },

  // Part 2 wiring
  {
    id: 'P2.W1',
    desc: 'All 3 sister apps wire PostgreSQL transactions',
    pattern: String.raw`withTenantTransaction|PostgresPoolSqlDriver|LivePostgresWriteThroughAdapter`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src'),
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src'),
    ],
    min: 3,
  },
  {
    id: 'P2.W2',
    desc: 'SuperApp wires PCI Vault /api/pci/authorize-and-charge',
    pattern: String.raw`/api/pci/authorize-and-charge`,
    roots: [path.join(REPO_ROOT, 'apps/guest-owner-superapp/src')],
    min: 1,
  },
  {
    id: 'P2.W3',
    desc: 'Edge API Server queries public.folio_ledger_entry for Trial Balance',
    pattern: String.raw`FROM public\.folio_ledger_entry`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
    min: 1,
  },

  // Part 3 security & auth
  {
    id: 'P3.S1',
    desc: 'Signed session/actor verification across Gateway, Portal & all 3 sister apps (>= 5)',
    pattern: String.raw`verifySignedSessionToken|verifyActorSessionSignature`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src'),
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src'),
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src'),
    ],
    min: 5,
  },
  {
    id: 'P3.S2',
    desc: 'PCI Vault enforces isPciServiceTokenAuthorized across all routes (>= 5)',
    pattern: String.raw`isPciServiceTokenAuthorized`,
    roots: [path.join(REPO_ROOT, 'apps/pci-tokenization-vault/src')],
    min: 5,
  },
];

let failed = false;

console.log('=== Panoptesh Round-3 Zero-Fallback & Security Gate Audit ===');

for (const gate of zeroMatchGates) {
  const { matches } = runGrep(gate.pattern, gate.roots, {
    excludeTestHelpersDir: Boolean(gate.excludeTestHelpersDir),
  });
  if (matches.length > 0) {
    failed = true;
    console.error(`[FAIL] ${gate.id}: ${gate.desc} (${matches.length} prohibited matches)`);
    for (const m of matches.slice(0, 20)) {
      console.error(`       ${m}`);
    }
  } else {
    console.log(`[PASS] ${gate.id}: ${gate.desc} (0 matches)`);
  }
}

for (const gate of minCountGates) {
  const { matches } = runGrep(gate.pattern, gate.roots);
  if (matches.length < gate.min) {
    failed = true;
    console.error(`[FAIL] ${gate.id}: ${gate.desc} (expected >= ${gate.min}, got ${matches.length})`);
  } else {
    console.log(`[PASS] ${gate.id}: ${gate.desc} (count=${matches.length} >= ${gate.min})`);
  }
}

if (!skipDb) {
  const dbUrl = process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
  const psqlBin = resolvePsqlBinary();
  const sql = `
    SELECT
      (SELECT count(*) FROM pg_tables WHERE schemaname = 'public')::int AS public_tables,
      (SELECT count(*) FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace)::int AS public_check_constraints,
      (SELECT count(*) FROM pg_tables t
       WHERE t.schemaname = 'public'
         AND (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM public.%I', t.tablename), false, true, '')))[1]::text::int = 0
      )::int AS empty_public_tables;
  `.trim();

  const dbRes = spawnSync(psqlBin, [dbUrl, '-At', '-c', sql], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (dbRes.error || dbRes.status !== 0) {
    failed = true;
    console.error(
      `[FAIL] DB.1: Failed to verify panoptesh_test via ${psqlBin}: ${dbRes.error?.message || dbRes.stderr}`,
    );
  } else {
    const parts = (dbRes.stdout || '').trim().split('|').map((v) => Number.parseInt(v, 10));
    const [publicTables, checkConstraints, emptyTables] = parts;
    if (publicTables !== 154 || !(checkConstraints >= 12) || emptyTables !== 0) {
      failed = true;
      console.error(
        `[FAIL] DB.1: PostgreSQL gate failed: public_tables=${publicTables} (expected 154), public_check_constraints=${checkConstraints} (expected >= 12), empty_public_tables=${emptyTables} (expected 0)`,
      );
    } else {
      console.log(
        `[PASS] DB.1: PostgreSQL panoptesh_test verified (public_tables=${publicTables}, public_check_constraints=${checkConstraints}, empty_public_tables=${emptyTables})`,
      );
    }
  }
} else {
  console.log('[SKIP] DB.1: Live PostgreSQL check skipped (--skip-db)');
}

if (failed) {
  console.error('\nZero-Fallback Gate Audit FAILED.');
  process.exit(1);
}

console.log('\nZero-Fallback Gate Audit PASSED (100% green).');
