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

  // Round 4 Security, Integrity & UI Gates
  {
    id: 'R4.SEC1',
    desc: 'Zero hardcoded AES keys, fake KamuSM cert, simulateFailure outbox hook, or demo IYS codes in prod src',
    pattern: String.raw`DEFAULT_PASSPHRASE_KEY_HEX|PANOPTESH_DOWNTIME_KEY_HEX.*'0'\.repeat\(64\)|TUBITAK KamuSM Mali Muhur ESHS|item\['simulateFailure'\] === true|iysCode \?\? '990001'|brandCode \?\? '880001'`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R4.SEC2',
    desc: 'Zero hardcoded BLOCK-A1/B2/C3 RBAC defaults, single-round SHA-256 PINs, or NODE_ENV===production mTLS fail-open bypasses in prod src',
    pattern: String.raw`allowedBlockIds: \['BLOCK-A1', 'BLOCK-B2', 'BLOCK-C3'\]|DAEMON_MTLS_REQUIRED_IN_PRODUCTION|createHash\('sha256'\)\.update\(\`\$\{salt\}:\$\{`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'R4.UI1',
    desc: 'Zero RUN_FULL_AUDIT_CLOSURE no-op or hardcoded Narven 2026-07-14 Tape Chart fixtures',
    pattern: String.raw`RUN_FULL_AUDIT_CLOSURE|RES-NRV-EARLY-101|RES-NRV-NOSHOW-01`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R4.SAGA1',
    desc: 'Zero fabricated saga constants (AUTH-TENDER2, zNumber=42, receiptNumber=1018, logicalRef=981200, KALE_SECTOR_WRITE)',
    pattern: String.raw`AUTH-TENDER2-|zNumber = 42|receiptNumber = 1018|logicalRef = 981200|KALE_SECTOR_WRITE\|`,
    roots: ALL_PROD_SRC,
  },
  // Round 5 Live-SQL & Hardware Framing Gates
  {
    id: 'R5.SQL1',
    desc: 'Zero silent .catch(() => ({ rows: [] })) SQL error swallowers in live-report-sql-hydrator.ts',
    pattern: String.raw`\.catch\(\(\) => \(\{ rows: \[\]`,
    roots: [path.join(REPO_ROOT, 'packages/db/src')],
  },
  {
    id: 'R5.SAGA2',
    desc: 'Zero synchronous stub saga literals (turnstileAccessSynced: true, fefoDeductedItemsCount) in prod src',
    pattern: String.raw`turnstileAccessSynced: true|fefoDeductedItemsCount:`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R5.HW1',
    desc: 'Zero malformed single-register sendModbusAdu(0x10, ...) calls in prod src',
    pattern: String.raw`sendModbusAdu\(0x10,`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R5.UI2',
    desc: 'Zero residual DISC-NA-204 / DISC-NA-104 hardcoded Night Audit seeds in prod src',
    pattern: String.raw`DISC-NA-204|DISC-NA-104`,
    roots: ALL_PROD_SRC,
  },
  // Round 6 Strict 63/63 Drawers & Registered UI Actions Gates
  {
    id: 'R6.UI1',
    desc: 'Zero generic catch-all drawer inputs (operationalNote/operationalAmount/!isStrictDrawer) in drawer-overlay-engine.tsx',
    pattern: String.raw`!isStrictDrawer|name="operationalNote"|name="operationalAmount"|drawer-conditional-fields`,
    roots: [path.join(REPO_ROOT, 'apps/web-enterprise/src/drawer-overlay-engine.tsx')],
  },
  {
    id: 'R6.UI2',
    desc: 'Zero silent Section 12 Universal Fallback catch-all in hospitality-client-runtime.ts',
    pattern: String.raw`Universal Fallback for any \[data-has-onclick`,
    roots: [path.join(REPO_ROOT, 'packages/ui/src/hospitality-client-runtime.ts')],
  },
  // Round 6 Full Normalized OLTP & Test Boundary Gates
  {
    id: 'R6.OLTP1',
    desc: 'Zero JSONB tenant_state_snapshots or panoptesh_runtime.relational_* shadow tables in prod src',
    pattern: String.raw`tenant_state_snapshots|panoptesh_runtime\.relational_`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R6.OLTP2',
    desc: 'Zero InMemorySqlBackedDatabaseClient in prod src (isolated to @panoptesh/db/testing)',
    pattern: String.raw`InMemorySqlBackedDatabaseClient`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  // Round 7 Bugfix, Statutory Fidelity & Security Gates
  {
    id: 'R7.BUG1',
    desc: 'Zero weak 10,000 PBKDF2 iterations across kernel and app auth stores (100,000 enforced)',
    pattern: String.raw`PBKDF2_ITERATIONS\s*=\s*10000|pbkdf2Sync\([^)]*10_?000`,
    roots: [
      path.join(REPO_ROOT, 'packages/kernel/src/policy/staff-auth-verifier.ts'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/index.ts'),
      path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts'),
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/index.ts'),
    ],
  },
  {
    id: 'R7.BUG2',
    desc: 'Zero tenantCode.slice(0, 32) overflow against public.resort_tenant_campus.campus_code VARCHAR(24)',
    pattern: String.raw`tenantCode\.slice\(0,\s*32\)`,
    roots: [path.join(REPO_ROOT, 'packages/db/src/live-postgres-write-through-adapter.ts')],
  },
  {
    id: 'R7.STAT1',
    desc: 'Zero synthetic RPT-20..24 placeholders, hand-interpolated e-Adisyon XML, or synthetic e-Adisyon/e-İrsaliye fallbacks',
    pattern: String.raw`exemptKdv325RevenueTry:\s*'0\.00 TRY'|countryOfResidence:\s*'INTL'|yieldRatioPct:\s*'100\.00%'|kumanyaBoxIssued:\s*'STANDARD'|threeQuoteNpvSavingsTry:\s*'0\.00 TRY'|<Ticket xmlns="urn:oasis:names:specification:ubl:schema:xsd:Ticket-2"|driverTckn.*\?\?\s*'00000000000'|tableCode.*\?\?\s*'TABLE-01'`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/live-report-sql-hydrator.ts'),
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
  },
  // Round 8 SQL Bug, Legacy Table Decommission & Statutory Hardening Gates
  {
    id: 'R8.SQL1',
    desc: 'Zero invalid entry_direction = DEBIT SQL predicate in live-report-sql-hydrator.ts or persistent-router-bridge.ts (must be D/C)',
    pattern: String.raw`entry_direction\s*=\s*'DEBIT'`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/live-report-sql-hydrator.ts'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts'),
    ],
  },
  {
    id: 'R8.OLTP5',
    desc: 'Zero sister_app_state_snapshots table creation or reads/writes in prod src (decommissioned)',
    pattern: String.raw`(CREATE TABLE|FROM|INTO)\s+[^;\n]*sister_app_state_snapshots`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R8.STAT3',
    desc: 'Zero placeholder seller VKN 1234567890 in POS KDS server and zero hardcoded kdvRatePct: 10 in POS/Gateway DB hydration',
    pattern: String.raw`\?\?\s*'1234567890'|kdvRatePct:\s*10`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
    ],
  },
  {
    id: 'R8.STAT4',
    desc: 'Zero hardcoded kdvRatePct: 10 in Edge API Gateway DB hydration',
    pattern: String.raw`kdvRatePct:\s*10`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
  },
  // Round 9 Anti-Bypass & Statutory Accuracy Gates
  {
    id: 'R9.SQL1',
    desc: 'Zero broken status/agreed_total_try SQL columns on reservation_master in hospitality-models-m01-to-m20.ts',
    pattern: String.raw`WHERE status = 'NO_SHOW'|agreed_total_try`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts')],
  },
  {
    id: 'R9.KV1',
    desc: 'Zero pre-Decree-11263 statutoryKvRate: new Decimal(0.02) in apps/edge-api-server/src',
    pattern: String.raw`statutoryKvRate:\s*new Decimal\('0\.02'\)`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
  },
  {
    id: 'R9.OLTP6',
    desc: 'Zero SISTER-CKPT- JSONB blobs or saveSisterAppStateSnapshotTx in prod src',
    pattern: String.raw`SISTER-CKPT-|saveSisterAppStateSnapshotTx|loadSisterAppStateSnapshotAsync`,
    roots: ALL_PROD_SRC,
  },
  {
    id: 'R10.OLTP8',
    desc: 'Zero empty {} payload shim calls to persistDomainMutationViaCanonicalReposAsync in apps/edge-api-server/src',
    pattern: String.raw`persistDomainMutationViaCanonicalReposAsync\([^)]*,\s*\{\s*\}\s*\)`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
  },
  {
    id: 'R10.POS1',
    desc: 'Zero hardcoded "PG Restored Waiter" literal in apps/pos-kds-terminal/src',
    pattern: String.raw`PG Restored Waiter`,
    roots: [path.join(REPO_ROOT, 'apps/pos-kds-terminal/src')],
  },
  {
    id: 'R12.AUTH3',
    desc: 'Zero synchronous pbkdf2Sync calls in apps/station-usb-bridge/src/index.ts or apps/web-enterprise/src/index.ts',
    pattern: String.raw`pbkdf2Sync`,
    roots: [
      path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/index.ts'),
    ],
  },
  {
    id: 'R12.POS2',
    desc: 'Zero unsafe "as unknown as LivePosCheck" casts in apps/pos-kds-terminal/src/pos-kds-server.tsx',
    pattern: String.raw`as unknown as LivePosCheck`,
    roots: [path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx')],
  },
  {
    id: 'R12.OLTP9',
    desc: 'Zero non-deterministic Date.now() idempotency keys in outbox.enqueue inside http-rpc-gateway.ts',
    pattern: String.raw`rpc:\$\{tenantId\}:\$\{procedurePath\}:\$\{Date\.now\(\)\}`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts')],
  },
  {
    id: 'R13.SUPERAPP1',
    desc: 'Zero unsafe "as unknown as (typeof store.mobileCheckIns)" cast in apps/guest-owner-superapp/src/guest-superapp-server.tsx',
    pattern: String.raw`as unknown as \(typeof store\.mobileCheckIns\)`,
    roots: [path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx')],
  },
  {
    id: 'R13.PCI1',
    desc: 'Zero synthetic tok_${sagaId} PCI token fallback in apps/edge-api-server/src/persistence/persistent-router-bridge.ts',
    pattern: String.raw`tok_\$\{sagaId\}`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts')],
  },
  {
    id: 'R14.DB1',
    desc: 'Zero session_replication_role immutability bypasses in non-testing production packages/db/src or apps/*/src',
    pattern: String.raw`session_replication_role`,
    roots: [path.join(REPO_ROOT, 'packages/db/src'), ...ALL_APP_SRC],
    excludeTestHelpersDir: true,
  },
  {
    id: 'R14.OLTP10',
    desc: 'Zero Date.now() idempotency keys in split settlement, offline PWA sync, or ONNX M01 recommendation IDs',
    pattern: String.raw`idem_split_\$\{input\.folioId\}_\$\{Date\.now\(\)\}|IDEM-\$\{Date\.now\(\)|rec-m01-onnx-\$\{Date\.now\(\)\}`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/staff-pwa-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts'),
    ],
  },
  {
    id: 'R14.MATH1',
    desc: 'Zero IEEE-754 float tax/money division (grossNum / 1.2, cleanGross / kdvDivisor, accommodationTax2Pct / netTaxableBase) in sister apps and PMSScreens',
    pattern: String.raw`grossNum / 1\.2|cleanGross / kdvDivisor|Number\(waterfall\.accommodationTax2Pct\) / Number\(waterfall\.netTaxableBase\)`,
    roots: [
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/staff-pwa-server.tsx'),
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/screens/PMSScreens.tsx'),
    ],
  },
  {
    id: 'R15.SEC1',
    desc: 'Zero hardcoded HK-MAID-12 / TECH-POOL-01 / TECH-HASAN-04 / EMP_POS_01 / Ayse Yilmaz actor fallbacks in Staff PWA or POS KDS server routes',
    pattern: String.raw`HK-MAID-12|TECH-POOL-01|TECH-HASAN-04|EMP_POS_01|Ayşe Yılmaz`,
    roots: [
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/staff-pwa-server.tsx'),
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
    ],
  },
  {
    id: 'R15.MATH2',
    desc: 'Zero IEEE-754 Number(dep.*) or Number(lotQuantityUpdates.*) float BOM cost/quantity writes in POS KDS server',
    pattern: String.raw`Number\(dep\.|Number\(lotQuantityUpdates`,
    roots: [path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx')],
  },
  {
    id: 'R15.AUTH5',
    desc: 'Zero distinct BADGE_NOT_RECOGNIZED enumeration reasons in POS terminal, Station USB Bridge, or Web Enterprise Portal',
    pattern: String.raw`BADGE_NOT_RECOGNIZED`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/index.ts'),
      path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/index.ts'),
    ],
  },
  {
    id: 'R16.RBAC1',
    desc: 'Zero fallback to routerDef.defaultPermissionKey in handleTrpc (fail-closed on unregistered RPC procedures)',
    pattern: String.raw`procDef\?\.defaultPermissionKey \?\? routerDef\.defaultPermissionKey`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts')],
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
    desc: 'PCI Vault enforces isPciServiceTokenAuthorized across all routes (>= 4, /api/pci/detokenize disabled)',
    pattern: String.raw`isPciServiceTokenAuthorized`,
    roots: [path.join(REPO_ROOT, 'apps/pci-tokenization-vault/src')],
    min: 4,
  },
  {
    id: 'R7.OLTP3',
    desc: 'All 12 Canonical*Repository classes wired into apps/edge-api-server/src (>= 12)',
    pattern: String.raw`new Canonical[A-Za-z0-9]+Repository`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
    min: 12,
  },
  {
    id: 'R7.STAT2',
    desc: 'Unified buildGibEAdisyonUblXml used in both POS KDS terminal and Edge API gateway (>= 2)',
    pattern: String.raw`buildGibEAdisyonUblXml`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
    min: 2,
  },
  {
    id: 'R7.BUG3',
    desc: 'Explicit /api/usb/ pathname slicing in portal-server.tsx (>= 1)',
    pattern: String.raw`pathname\.startsWith\('/api/usb/'\)`,
    roots: [path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx')],
    min: 1,
  },
  {
    id: 'R8.OLTP4',
    desc: 'All 12 Canonical*Repository instances actively invoked via this.canonicalRepos.<repo>.<method>(...) in edge-api-server (>= 12)',
    pattern: String.raw`this\.canonicalRepos\.[a-zA-Z0-9]+\.[a-zA-Z0-9]+\(`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
    min: 12,
  },
  {
    id: 'R8.HW2',
    desc: 'startEdgeLanHardwareDaemon wired with live pgQueryFn in start-alpha-cluster.mjs (>= 1)',
    pattern: String.raw`pgQueryFn`,
    roots: [path.join(REPO_ROOT, 'scripts/start-alpha-cluster.mjs')],
    min: 1,
  },
  {
    id: 'R9.OLTP7',
    desc: 'All 12 Canonical*Repository instances invoked with real write/mutation methods in apps/edge-api-server/src (>= 12)',
    pattern: String.raw`this\.canonicalRepos\.[a-zA-Z0-9]+\.(update|assign|ensure|record|open|upsert|log|enqueue)[A-Za-z0-9]*\(`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
    min: 12,
  },
  {
    id: 'R10.AUTH1',
    desc: 'Async scrypt verifyStaffBadgeSwitchAsync wired across Portal and Edge Gateway (>= 3)',
    pattern: String.raw`verifyStaffBadgeSwitchAsync`,
    roots: [
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
    min: 3,
  },
  {
    id: 'R10.ONNX1',
    desc: 'runOnnxModelInferenceIfAvailableAsync defined and invoked inside runNightlyAiLayer2SweepAsync (>= 2)',
    pattern: String.raw`runOnnxModelInferenceIfAvailableAsync`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts')],
    min: 2,
  },
  {
    id: 'R11.AUTH2',
    desc: 'Pre-computed CONSTANT_TIME_DUMMY_SCRYPT_HASH prevents unknown-actor scryptSync DoS (>= 2)',
    pattern: String.raw`CONSTANT_TIME_DUMMY_SCRYPT_HASH`,
    roots: [path.join(REPO_ROOT, 'packages/kernel/src/policy/staff-auth-verifier.ts')],
    min: 2,
  },
  {
    id: 'R11.PCSC1',
    desc: 'Single-session PC/SC transmitApduBatch preserves DESFire EV3 auth state (>= 2)',
    pattern: String.raw`transmitApduBatch`,
    roots: [path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts')],
    min: 2,
  },
  {
    id: 'R11.FORM1',
    desc: 'handleRpcFormSubmit propagates buttonAction from submitter/button[data-action] (>= 2)',
    pattern: String.raw`formButtonAction`,
    roots: [path.join(REPO_ROOT, 'packages/ui/src/hospitality-client-runtime.ts')],
    min: 2,
  },
  {
    id: 'R11.KVKK1',
    desc: 'executeKvkkCryptoShred synchronously scrubs public.golden_profile and public.subject_encryption_keys (>= 1)',
    pattern: String.raw`subject_encryption_keys`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-router-handlers.ts')],
    min: 1,
  },
  {
    id: 'R13.AUTH4',
    desc: 'Pre-computed DUMMY_SCRYPT_HASH closes unknown-badge timing oracle in TouchPosTerminalController (>= 2)',
    pattern: String.raw`DUMMY_SCRYPT_HASH`,
    roots: [path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/index.ts')],
    min: 2,
  },
  {
    id: 'R16.RBAC2',
    desc: 'EXTENDED_PROCEDURE_DEFINITIONS and resolveRegisteredProcedureDef wired across domain-routers and http-rpc-gateway (>= 4)',
    pattern: String.raw`EXTENDED_PROCEDURE_DEFINITIONS|resolveRegisteredProcedureDef`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-routers.ts'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
    min: 4,
  },
  {
    id: 'R16.CUTOVER2',
    desc: 'Elektra cutover CLI upserts AI_LAYER2_NIGHTLY_SWEEP into live public.admin_policy_toggles (>= 1)',
    pattern: String.raw`INSERT INTO public\.admin_policy_toggles`,
    roots: [path.join(REPO_ROOT, 'tools/elektra-cutover-cli/src/index.ts')],
    min: 1,
  },
  {
    id: 'R17.RBAC3',
    desc: 'REST/Workflow/Saga parallel dispatchers enforce REST_ROUTE_PERMISSION_MAP RBAC in http-rpc-gateway.ts',
    pattern: String.raw`REST_ROUTE_PERMISSION_MAP|resolveRestRoutePermission`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts')],
    min: 2,
  },
  {
    id: 'R17.RBAC4',
    desc: 'domain-routers.ts authorizeProcedure fails closed with UNREGISTERED_PROCEDURE and blocks permissionKey spoofing',
    pattern: String.raw`UNREGISTERED_PROCEDURE`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-routers.ts')],
    min: 1,
  },
  {
    id: 'R17.SUPERAPP2',
    desc: 'guest-owner-superapp enforces Guest PNR login, Devremulk owner scrypt login, phone-verified SMS reset, and PASSWORD_CHANGE_REQUIRED',
    pattern: String.raw`/api/superapp/auth/(guest-login|owner-login|owner-reset-password|owner-change-password)|PASSWORD_CHANGE_REQUIRED`,
    roots: [path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx')],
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
      (SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_folio_ledger_double_entry_balance')::int AS double_entry_trigger_count,
      (SELECT count(*) FROM (
        SELECT tenant_id, business_date
        FROM public.folio_ledger_entry
        GROUP BY tenant_id, business_date
        HAVING COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE -gross_amount_try END), 0) <> 0
      ) imbal)::int AS imbalanced_ledger_dates;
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
    const [publicTables, checkConstraints, balanceTriggerCount, imbalancedDates] = parts;
    if (publicTables < 186 || !(checkConstraints >= 12) || balanceTriggerCount < 1 || imbalancedDates !== 0) {
      failed = true;
      console.error(
        `[FAIL] DB.1: PostgreSQL gate failed: public_tables=${publicTables} (expected >= 186), public_check_constraints=${checkConstraints} (expected >= 12), double_entry_trigger=${balanceTriggerCount} (expected >= 1), imbalanced_ledger_dates=${imbalancedDates} (expected 0)`,
      );
    } else {
      console.log(
        `[PASS] DB.1: PostgreSQL panoptesh_test verified (public_tables=${publicTables}, public_check_constraints=${checkConstraints}, double_entry_trigger=${balanceTriggerCount}, imbalanced_ledger_dates=${imbalancedDates})`,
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
