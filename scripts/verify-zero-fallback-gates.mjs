#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const skipDb = args.has('--skip-db') || args.has('--static-only');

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

  // Wave-7 Static Gates (SG.1 .. SG.3, SG.6, SG.11)
  {
    id: 'SG.1',
    desc: 'Zero resolveSseTenantUuid hits under apps/ and packages/ (N1)',
    pattern: String.raw`resolveSseTenantUuid`,
    roots: [path.join(REPO_ROOT, 'apps'), path.join(REPO_ROOT, 'packages')],
  },
  {
    id: 'SG.2',
    desc: 'Zero ensureSisterAppBaselineTx hits in apps/*/src, packages/*/src and api/ (N11)',
    pattern: String.raw`ensureSisterAppBaselineTx`,
    roots: [...ALL_PROD_SRC, path.join(REPO_ROOT, 'api')],
    excludeTestHelpersDir: true,
  },
  {
    id: 'SG.3',
    desc: 'Zero INSERT INTO public.pos_menu_plu_item hits in apps/*/src (N4)',
    pattern: String.raw`INSERT INTO public\.pos_menu_plu_item`,
    roots: ALL_APP_SRC,
  },
  {
    id: 'SG.6',
    desc: 'Zero equal-branch numeric ternary in packages/db/src/pg-pool-driver.ts (P2-3)',
    pattern: String.raw`\?\s*([0-9]+)\s*:\s*\1\b`,
    roots: [path.join(REPO_ROOT, 'packages/db/src/pg-pool-driver.ts')],
  },
  {
    id: 'SG.11',
    desc: "Zero DECREE_11263, resolveStatutoryKonaklamaTaxRate, or new Decimal('0.02') in prod src (N19)",
    pattern: String.raw`DECREE_11263|resolveStatutoryKonaklamaTaxRate|new Decimal\('0\.02'\)`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  // Wave-15 Sprint 03 — D6/D7/D3 Purge & Legacy Snapshot Write-Through Retirement Gates
  {
    id: 'W15.S3.1',
    desc: "Zero legacy RAM->PG snapshot write-through (flushTenantStateToPostgresAsync / persistTenantSnapshotToPostgresAsync / case 'flush-to-postgres') in prod src (O-P0-5)",
    pattern: String.raw`flushTenantStateToPostgresAsync|persistTenantSnapshotToPostgresAsync|case 'flush-to-postgres'`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W15.S3.2',
    desc: "Zero self-ETTN generators or e-Irsaliye hardcoded fallbacks ('Panoptesh Resort WMS' / 'Receiving Party' / 'Assigned Driver') in prod src (O-P0-6)",
    pattern: String.raw`ettnUuid\s*\?\?\s*crypto\.randomUUID\(\)|buildGibEAdisyonUblXml|buildGibEIrsaliyeDespatchAdviceXml|buildSharedGibEAdisyonUblXml|Panoptesh Resort WMS|Receiving Party|Assigned Driver`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W15.S3.3',
    desc: "Zero TENANT_DEFAULT_VKN or '4543-****-****-1234' masked PAN defaults in prod src (O-P2-3, O-P2-6)",
    pattern: String.raw`TENANT_DEFAULT_VKN|4543-\*\*\*\*-\*\*\*\*-\d{4}`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W15.S3.4',
    desc: "Zero 'default-tenant' fallbacks in POS KDS server, Finance/PMS screens, router-state-synchronizer, or edge gateway (O-P2-3)",
    pattern: String.raw`'default-tenant'`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/screens/FinanceAndStatutoryScreens.tsx'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/screens/PMSScreens.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/state/router-state-synchronizer.ts'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
  },
  {
    id: 'W15.S3.5',
    desc: "Zero '4200.00' gateway fallback, 'THERMAL_MAIN'/'FOLIO_W1' superapp hardcodes, or silent 'TR'/'BB' reservation fallbacks (N-P1-5, O-P2-4, O-P2-5)",
    pattern: String.raw`'4200\.00'|'THERMAL_MAIN'|'FOLIO_W1'|citizenshipCountry \|\| 'TR'|board_basis_code \|\| 'BB'`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx'),
      path.join(REPO_ROOT, 'packages/db/src/repositories/reservation-lifecycle-repository.ts'),
    ],
  },
  // Wave-16 Sprint 03 — Statutory Integrity, D6 Fallback Purge & Dead D7 Code Deletion Gates
  {
    id: 'W16.S3.1',
    desc: "Zero local GP-* Gider Pusulası fabrication or dead D7 self-ETTN/GİB integrator/no-timeout KBS code in prod src (O-P0-5, O-P2-8)",
    pattern: String.raw`GP-\$\{input\.contractNumber\}|GP-DEV-\$\{input\.contractNumber\}|export function lockImmutableEttn|export function buildFinalCheckoutInvoice|export function generateDevremulkCoolingOffGiderPusulasi|export class HttpGibSpecialIntegratorClient|export class HttpKbsSoapTransmitter`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W16.S3.2',
    desc: "Zero six-pack downtime hardcoded defaults ('101', 'Guest', '123***01', '2026-11-10', 'FAC-01') in http-rpc-gateway.ts (O-P2-2)",
    pattern: String.raw`roomNumber \?\? '101'|primaryGuestName \?\? 'Guest'|tcknOrPassportMasked \?\? '123\*\*\*01'|arrivalDateIso \?\? '2026-11-10|facilityId \?\? 'FAC-01'`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts')],
  },
  {
    id: 'W16.S3.3',
    desc: "Zero residual 'default-tenant', 'KVKK-2026-v1', 'Suite 101', 'MB-WATER', or 'Hotel Operator Entity' fallbacks across apps & connector-tr-statutory (O-P2-2, N-P2-2)",
    pattern: String.raw`'default-tenant'|'KVKK-2026-v1'|'Suite 101'|'MB-WATER'|'Hotel Operator Entity'`,
    roots: [
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/staff-pwa-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      path.join(REPO_ROOT, 'packages/connector-tr-statutory/src/index.ts'),
    ],
  },
  {
    id: 'W16.S3.4',
    desc: "Zero generic KDV* fallback in statutory-tax-rates.ts and zero divergent signed_at + 14d NULL cooling_off fallback in timeshare-hoa-repository.ts (O-P2-1, O-P1-7)",
    pattern: String.raw`genericKdvPct|COALESCE\(cooling_off_ends_at,\s*signed_at \+ INTERVAL '14 days'\)`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories/statutory-tax-rates.ts'),
      path.join(REPO_ROOT, 'packages/db/src/repositories/timeshare-hoa-repository.ts'),
    ],
  },
  // Wave-17 Sprint 03 — Statutory Triggers, Multi-VKN HOA GL, Audit System Actor & Fail-Closed Gates
  {
    id: 'W17.S3.1',
    desc: "Zero invented suspense GL account '399.99.999' across production source (O-P2-2)",
    pattern: String.raw`399\.99\.999`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W17.S3.2',
    desc: "Zero tenantId ?? 'default-tenant' fallback in DLQ outbox worker / packages/db (O-P2-3)",
    pattern: String.raw`tenantId\s*\?\?\s*'default-tenant'`,
    roots: [path.join(REPO_ROOT, 'packages/db/src')],
    excludeTestHelpersDir: true,
  },
  {
    id: 'W17.S3.3',
    desc: "Zero 'OR seller_vkn_id IS NULL' HOA GL cross-VKN leakage in external-integration-adapters.ts and zero 'SELECT CURRENT_DATE::text' fallback in timeshare-hoa-repository.ts (N-P0-3, N-P2-2)",
    pattern: String.raw`OR seller_vkn_id IS NULL|SELECT CURRENT_DATE::text`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories/external-integration-adapters.ts'),
      path.join(REPO_ROOT, 'packages/db/src/repositories/timeshare-hoa-repository.ts'),
    ],
  },
  // Wave-18 Sprint 01 — ÖKC / GMP-3 Zero-Fabrication Fiscal Integrity, Gider Pusulası DOC_NUMBER & D6 Purge
  {
    id: 'W18.S1.1',
    desc: 'Zero fabricated ÖKC/GMP-3 identifiers (GMP3-TR-, GMP3-TEST-, gib.gov.tr/okc/qr, EJ_${Date.now() across prod src (O-P0-1)',
    pattern: String.raw`GMP3-TR-|GMP3-TEST-|gib\.gov\.tr/okc/qr|EJ_\$\{Date\.now\(`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W18.S1.2',
    desc: "Zero hardcoded '10.10.0.10' or ?? 'SYNCED' fiscal status defaults across prod src (O-P0-1, O-P2-7)",
    pattern: String.raw`'10\.10\.0\.10'|\?\?\s*'SYNCED'`,
    roots: ALL_PROD_SRC,
    excludeTestHelpersDir: true,
  },
  {
    id: 'W18.S1.3',
    desc: "Zero DOC_NUMBER ?? docTrackNr fallback in connector-logo-rest and zero hardcoded '450000' price / '2026' usage_year defaults in dynamic-domain-table-repository.ts (O-P1-2, O-P2-7)",
    pattern: String.raw`DOC_NUMBER\s*\?\?\s*docTrackNr|defaultValue:\s*'450000'|column:\s*'usage_year'[^}\n]*defaultValue:\s*'2026'`,
    roots: [
      path.join(REPO_ROOT, 'packages/connector-logo-rest/src'),
      path.join(REPO_ROOT, 'packages/db/src/repositories/dynamic-domain-table-repository.ts'),
    ],
  },
  // Wave-19 Sprint 01 — Ledger integrity, projection-only bridge, minibar 391 split
  {
    id: 'W19.S1.2',
    desc: 'resolveStatutoryTaxRateTx (fallbackRatePct resolver) deleted; minibar WMS cost-as-price branch and /water|su|soda/ regex removed (P1-1 / P2-1)',
    pattern: String.raw`resolveStatutoryTaxRateTx|moving_weighted_avg_try|water\|su\|soda`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories/core-folio-night-audit-repository.ts'),
      path.join(REPO_ROOT, 'packages/db/src/repositories/index.ts'),
      path.join(REPO_ROOT, 'packages/db/src/sister-app-pg-helper.ts'),
      path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src'),
    ],
    excludeTestHelpersDir: true,
  },
  {
    id: 'W19.S1.3',
    desc: "Portal bridge: zero 'SETTLED_ROOM_CHARGE' settlementType fallback, zero fabricated CMMS/spa defaults (WO-CMMS-, STAFF-MOBILE, FOLIO-1001, SuperApp Guest)",
    pattern: String.raw`\?\?\s*'SETTLED_ROOM_CHARGE'|WO-CMMS-\$|'STAFF-MOBILE'|'SuperApp Guest'|returnTempCelsius:\s*55`,
    roots: [path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx')],
  },
  // Wave-19 Sprint 02 — ÖKC Tahsilat, TKHK, KBS, WMS, system actors
  {
    id: 'W19.S2.1',
    desc: "POS/portal: zero substring 'rak' tax guess, zero Adisyon fallback description, zero covers: 2, zero receiptSequenceNumber ?? 0",
    pattern: String.raw`includes\('rak'\)|Adisyon \$\{|covers:\s*2\b|receiptSequenceNumber \?\? 0`,
    roots: [
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
    ],
  },
  {
    id: 'W19.S2.2',
    desc: 'WMS 3-way match: zero synthetic wms_efatura ETTN derivation',
    pattern: String.raw`wms_efatura`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
  },
  {
    id: 'W19.S2.3',
    desc: 'KBS: zero campus/first-block/credential facility-code fallbacks; zero HOTEL_VUK Logo voucher default',
    pattern: String.raw`campusFacilityFallback|pgFallbackFacilityCode|pgFallbackFallbackFacilityCode|fallbackFacilityCode|HOTEL_VUK`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories'),
      path.join(REPO_ROOT, 'packages/contracts/src'),
    ],
  },
  {
    id: 'W19.S2.4',
    desc: 'TKHK: cashDownpaymentTry deleted from cayma flow',
    pattern: String.raw`cashDownpaymentTry`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src'),
    ],
  },
  {
    id: 'W19.S2.5',
    desc: 'System actors: zero unkeyed iam_staff_user first-row picks (ORDER BY user_id ASC LIMIT 1 / privilege_tier DESC LIMIT 1 / tenant-only LIMIT 1)',
    pattern: String.raw`iam_staff_user WHERE tenant_id = \$1::uuid LIMIT 1|is_active = true ORDER BY user_id ASC LIMIT 1|ORDER BY privilege_tier DESC`,
    roots: [
      path.join(REPO_ROOT, 'packages/db/src/repositories'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src'),
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
    ],
  },
  // Wave-19 Sprint 03 — FORCE RLS tenant enumeration, credential KEK & plaintext rejection
  {
    id: 'W19.S3.1',
    desc: 'Worker/cron/SLA/outbox tenant enumeration uses list_active_tenants(); zero bare SELECT tenant_id FROM public.resort_tenant_campus (P0-5)',
    pattern: String.raw`SELECT tenant_id::text( AS tenant_id)? FROM public\.resort_tenant_campus( ORDER BY (tenant_id|created_at) ASC)?[\x27\x60]`,
    roots: [
      path.join(REPO_ROOT, 'scripts/run-background-worker.mjs'),
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      path.join(REPO_ROOT, 'packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts'),
    ],
  },
  {
    id: 'W19.S3.2',
    desc: 'Integration credentials: legacy PCI_VAULT_KEK_REQUIRED code, plaintext passthrough and swallowed decrypt-to-null/undefined removed (P1-6 / P2-8)',
    pattern: String.raw`PANOPTES_PCI_VAULT_KEK_REQUIRED|: c\.secret_encrypted;|secretPlaintext = (null|undefined);\s*$`,
    roots: [path.join(REPO_ROOT, 'packages/db/src/repositories/external-integration-adapters.ts')],
  },
  // Wave-19 Sprint 05 — read-model correctness, security headers, fail-closed auth & D6 hardening
  {
    id: 'W19.S5.1',
    desc: 'Deterministic staff PIN salt removed from staff-auth-verifier (P2-7)',
    pattern: String.raw`salt_staff_`,
    roots: [path.join(REPO_ROOT, 'packages/kernel/src')],
  },
  {
    id: 'W19.S5.2',
    desc: 'Fabricated RAM fixtures/labels purged from portal, gateway, domain router handlers and PG read-through (P1-5 / P2-12)',
    pattern: String.raw`Panorama Restaurant|STD_ROOM_A|20% KDV|RES-CRS-1001|GST-9901`,
    roots: [
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-router-handlers.ts'),
      path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts'),
    ],
  },
  {
    id: 'W19.S5.3',
    desc: "Bridge HK handler has no 'UNIT-101' default and PIN rate limiter has no swallowed { locked: false } catch (P1-3 / P2-6)",
    pattern: String.raw`'UNIT-101'|checkStaffPinRateLimit\([^)]*\)\.catch`,
    roots: [path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx')],
  },
  {
    id: 'W19.S5.4',
    desc: "PG read-through has no 'default-tenant' fallback and no swallowed catch-to-RAM (P1-5)",
    pattern: String.raw`'default-tenant'|Non-blocking fallback when PG table is empty`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts')],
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
    desc: 'Canonical ExternalIntegrationHubRepository dispatchStatutoryOutboxBatch call sites in apps/*/src',
    pattern: String.raw`dispatchStatutoryOutboxBatch`,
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
    desc: 'SuperApp fails closed on online card payments (D3: no card data stored)',
    pattern: String.raw`ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED`,
    roots: [path.join(REPO_ROOT, 'apps/guest-owner-superapp/src')],
    min: 2,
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
    desc: 'SuperApp payment webhook fails closed when PANOPTESH_PAYMENT_WEBHOOK_SECRET is unset (N13)',
    pattern: String.raw`PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED`,
    roots: [path.join(REPO_ROOT, 'apps/guest-owner-superapp/src')],
    min: 1,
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
    desc: 'Decision D7: Direct GİB e-Adisyon/UBL-TR issuance retired (410 GIB_DIRECT_ISSUANCE_RETIRED) on Edge API gateway (>= 3)',
    pattern: String.raw`GIB_DIRECT_ISSUANCE_RETIRED`,
    roots: [
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
    ],
    min: 3,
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
    desc: 'All 11 non-nightAudit Canonical*Repository instances invoked with real write/mutation methods in apps/edge-api-server/src (nightAudit writes solely via CoreFolioAndNightAuditRepository, >= 11)',
    pattern: String.raw`this\.canonicalRepos\.[a-zA-Z0-9]+\.(update|assign|ensure|record|open|upsert|log|enqueue)[A-Za-z0-9]*\(`,
    roots: [path.join(REPO_ROOT, 'apps/edge-api-server/src')],
    min: 11,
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

// ---------------------------------------------------------------------------
// Wave-7 Custom Static Gates (SG.4, SG.5, SG.7, SG.8, SG.9, SG.10)
// ---------------------------------------------------------------------------

// SG.4 (P2-2): Raw error leakage grep count <= Sprint 01 report accepted count (0)
{
  // Accepted count from llm-notes/alpharemed-wave7/reports/wave7-sprint-01-report.md §3.2
  const SG4_ACCEPTED_MAX_COUNT = 0;
  const sg4Files = [];
  for (const appSrc of ALL_APP_SRC) {
    for (const entry of fs.readdirSync(appSrc, { withFileTypes: true })) {
      if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
        sg4Files.push(path.join(appSrc, entry.name));
      }
    }
  }
  const sg4Pattern = String.raw`(message|error|detail): *(\(?(err|e|error|cause)( as Error)?\)?\.message|String\((err|e|error|cause)\)|(err|e|error|cause) instanceof Error \? (err|e|error|cause)\.message)`;
  const { matches: sg4Matches } = runGrep(sg4Pattern, sg4Files);
  if (sg4Matches.length > SG4_ACCEPTED_MAX_COUNT) {
    failed = true;
    console.error(
      `[FAIL] SG.4: Raw error leakage in apps/*/src/*.{ts,tsx} (${sg4Matches.length} > accepted ${SG4_ACCEPTED_MAX_COUNT})`,
    );
    for (const m of sg4Matches.slice(0, 20)) console.error(`       ${m}`);
  } else {
    console.log(
      `[PASS] SG.4: Raw error leakage in apps/*/src/*.{ts,tsx} (count=${sg4Matches.length} <= accepted ${SG4_ACCEPTED_MAX_COUNT})`,
    );
  }
}

// SG.5 (Test integrity): Wave-7 test manifest exists and has 0 skip/only/todo/fails markers
{
  // Note: Sprint 10a test file is named pg-wave7-sprint10-cashier-shift-tender-gl-and-closed-period.test.ts
  const WAVE7_TEST_MANIFEST = [
    'packages/connector-logo-rest/src/__tests__/logo-sales-invoice-payload.test.ts',
    'apps/web-enterprise/src/__tests__/pg-wave7-sprint01-tenant-realtime-and-error-opacity.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint02-logo-document-pipeline.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint03-tax-base-and-rate-schedule.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint04-no-runtime-fabrication.test.ts',
    'apps/pos-kds-terminal/src/__tests__/pg-wave7-sprint05-plu-master-integrity.test.ts',
    'apps/web-enterprise/src/__tests__/pg-wave7-sprint05-crud-workflow-owned.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint06-outbox-lease-and-revision-log.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint07-pii-and-cayma.test.ts',
    'apps/guest-owner-superapp/src/__tests__/pg-wave7-sprint08-no-card-data.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint08-card-storage-dropped.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint09-rms-pace-forecast-and-bar.test.ts',
    'apps/web-enterprise/src/__tests__/pg-wave7-sprint09-rms-routes.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint10-cashier-shift-tender-gl-and-closed-period.test.ts',
    'apps/web-enterprise/src/__tests__/pg-wave7-sprint10-cashier-and-deposit-routes.test.ts',
    'packages/db/src/__tests__/pg-wave7-sprint11-owner-statement.test.ts',
    'apps/guest-owner-superapp/src/__tests__/pg-wave7-sprint11-owner-statement-route.test.ts',
    'apps/web-enterprise/src/__tests__/pg-wave7-sprint11-owner-statement-portal-route.test.ts',
  ];
  const forbiddenTestMarkerRe = /\.skip\(|\.only\(|\.todo\(|skipIf\(|runIf\(|test\.fails/;
  const sg5Violations = [];
  for (const relFile of WAVE7_TEST_MANIFEST) {
    const absFile = path.join(REPO_ROOT, relFile);
    if (!fs.existsSync(absFile)) {
      sg5Violations.push(`MISSING: ${relFile}`);
      continue;
    }
    const lines = fs.readFileSync(absFile, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (forbiddenTestMarkerRe.test(lines[i])) {
        sg5Violations.push(`${relFile}:${i + 1}: ${lines[i].trim()}`);
      }
    }
  }
  if (sg5Violations.length > 0) {
    failed = true;
    console.error(`[FAIL] SG.5: Wave-7 test manifest integrity failed (${sg5Violations.length} issue(s))`);
    for (const v of sg5Violations.slice(0, 20)) console.error(`       ${v}`);
  } else {
    console.log(`[PASS] SG.5: All ${WAVE7_TEST_MANIFEST.length} Wave-7 manifest test files exist with 0 skip/only/todo/fails markers.`);
  }
}

// SG.7 (N11, N15, owner rule "no fake data"): W7-04.8 sweep allow-list + forbidden literals
{
  const sg7Roots = [...ALL_PROD_SRC, path.join(REPO_ROOT, 'api'), path.join(REPO_ROOT, 'scripts')];
  const { matches: forbiddenFakeMatches } = runGrep(
    String.raw`simulation/|seedNarven|demo-fixtures|buildDemoCutoverFixture`,
    sg7Roots,
    { excludeTestHelpersDir: true },
  );
  // Explicit allow-list derived from llm-notes/alpharemed-wave7/reports/wave7-sprint-04-report.md (W7-04.8 Class C/D)
  // plus Sprint 09 statistical sampleCount/samples in rms-pace-forecast-repository.ts
  const SG7_CLASS_C_ALLOWLIST = [
    { file: 'apps/edge-api-server/src/godview/godview-flight-recorder.ts', pattern: /witness sample/ },
    { file: 'apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts', pattern: /Zero built-in demo fixture arrays are allowed/ },
    { file: 'apps/edge-api-server/src/http-rpc-gateway.ts', pattern: /sampleGmp3Frame|sampleFrameHex|gmp3SampleFrameHex|unseeded FK parent/ },
    { file: 'apps/edge-api-server/src/routers/domain-router-handlers.ts', pattern: /zero static seed units/ },
    { file: 'apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.ts', pattern: /sampleSize|without seeded PostgreSQL campus/ },
    { file: 'apps/guest-owner-superapp/src/guest-superapp-server.tsx', pattern: /dummy scrypt/ },
    { file: 'apps/pos-kds-terminal/src/index.ts', pattern: /DUMMY_SCRYPT_SALT|touch_pos_constant_time_dummy_salt|DUMMY_SCRYPT_HASH|dummyBuf/ },
    { file: 'apps/staff-mobile-pwa/src/screens/StaffMobileScreens.tsx', pattern: /compliant sample is logged/ },
    { file: 'apps/station-usb-bridge/src/index.ts', pattern: /DUMMY_SCRYPT_SALT|station_binder_constant_time_dummy_salt/ },
    { file: 'apps/web-enterprise/src/index.ts', pattern: /DUMMY_BADGE_SALT|enterprise_portal_constant_time_dummy_salt/ },
    { file: 'apps/web-enterprise/src/screens/CommercialAndCrmScreens.tsx', pattern: /samplePriceFormatted/ },
    { file: 'apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx', pattern: /HACCP witness sample/ },
    { file: 'apps/web-enterprise/src/screens/Depts13To16CompleteScreens.tsx', pattern: /Target Demographic/ },
    { file: 'apps/web-enterprise/src/screens/LivePgDomainTable.tsx', pattern: /Replaces static mock tables/ },
    { file: 'apps/web-enterprise/src/screens/PMSScreens.tsx', pattern: /sample 8-step tax quote|seedLines|liveWindowSeedLinesByWin/ },
    { file: 'packages/contracts/src/report-catalogue.ts', pattern: /haccp_witness_sample_72h/ },
    { file: 'packages/contracts/src/structural-allowlist.ts', pattern: /dimensionless demographic ratio/ },
    { file: 'packages/db/src/canonical-table-registry.ts', pattern: /haccp_witness_sample_72h/ },
    { file: 'packages/db/src/live-report-sql-hydrator.ts', pattern: /sample_qr_code|haccp_witness_sample_72h/ },
    { file: 'packages/db/src/repositories/reservation-repository.ts', pattern: /without application-level mocks/ },
    { file: 'packages/db/src/repositories/rms-pace-forecast-repository.ts', pattern: /samples|sampleCount|sample_count/ },
    { file: 'packages/db/src/repositories/timeshare-hoa-repository.ts', pattern: /Zero mocks, zero fallbacks/ },
    { file: 'packages/domain/src/identity/golden-profile-engine.ts', pattern: /sampleCipher/ },
    { file: 'packages/domain/src/reports/complete-32-report-families-engine.ts', pattern: /HACCP 72-hour witness samples/ },
    { file: 'packages/kernel/src/policy/staff-auth-verifier.ts', pattern: /dummy scrypt|CONSTANT_TIME_DUMMY_SCRYPT_SALT|constant_time_dummy/ },
    { file: 'packages/ui/src/hospitality-client-runtime.ts', pattern: /minimal mock row/ },
  ];
  const { matches: sweepMatches } = runGrep(
    String.raw`Narven|demo|Demo|mock|dummy|seed|sample`,
    sg7Roots,
    { excludeTestHelpersDir: true },
  );
  const unallowedSweep = [];
  for (const line of sweepMatches) {
    const firstColon = line.indexOf(':');
    const secondColon = line.indexOf(':', firstColon + 1);
    const relFile = line.slice(0, firstColon);
    const text = line.slice(secondColon + 1);
    const allowed = SG7_CLASS_C_ALLOWLIST.some(
      (entry) => entry.file === relFile && entry.pattern.test(text),
    );
    if (!allowed) {
      unallowedSweep.push(line);
    }
  }
  const sg7Violations = [...forbiddenFakeMatches, ...unallowedSweep];
  if (sg7Violations.length > 0) {
    failed = true;
    console.error(`[FAIL] SG.7: Fake-data sweep found ${sg7Violations.length} unallowed hit(s)`);
    for (const v of sg7Violations.slice(0, 20)) console.error(`       ${v}`);
  } else {
    console.log(
      `[PASS] SG.7: Fake-data sweep clean (0 forbidden literals; all ${sweepMatches.length} sweep hits match Sprint 04/09 allow-list).`,
    );
  }
}

// SG.8 (D3, P1-3): Zero card data / PCI vault references in prod src & apps/pci-tokenization-vault/ removed
{
  const sg8Roots = [...ALL_PROD_SRC, path.join(REPO_ROOT, 'api')];
  const pciDirExists = fs.existsSync(path.join(REPO_ROOT, 'apps/pci-tokenization-vault'));
  const { matches: sg8ExactMatches } = runGrep(
    String.raw`pciVaultUrl|PCI_VAULT_URL|vcc_vault_token|savedCardTokens|payments/tokenize|PostgresPciVaultStore|\bcardPan\b|card-pan|[cC][vV][vV]`,
    sg8Roots,
    { excludeTestHelpersDir: true },
  );
  if (pciDirExists || sg8ExactMatches.length > 0) {
    failed = true;
    console.error(
      `[FAIL] SG.8: Card/PCI vault gate failed (pciDirExists=${pciDirExists}, matches=${sg8ExactMatches.length})`,
    );
    for (const m of sg8ExactMatches.slice(0, 20)) console.error(`       ${m}`);
  } else {
    console.log('[PASS] SG.8: Zero card/PCI vault references in prod src and apps/pci-tokenization-vault/ does not exist.');
  }
}

// SG.9 (N13, N14): W7-08.7 step 3 non-empty literal-fallback regex has 0 hits in prod src, api and scripts
// (excludes empty-string '' normalizations followed by fail-closed checks and single-char version defaults like '1')
{
  const sg9Roots = [...ALL_PROD_SRC, path.join(REPO_ROOT, 'api'), path.join(REPO_ROOT, 'scripts')];
  const { matches: sg9Matches } = runGrep(
    String.raw`(SECRET|TOKEN|KEY|KEK|PASSWORD)[A-Z_]*['"]\]\s*(\?\?|\|\|)\s*['"][^'"]{2,}['"]`,
    sg9Roots,
    { excludeTestHelpersDir: true },
  );
  if (sg9Matches.length > 0) {
    failed = true;
    console.error(
      `[FAIL] SG.9: W7-08.7 literal-fallback regex found ${sg9Matches.length} hit(s) in prod src/api/scripts`,
    );
    for (const m of sg9Matches.slice(0, 20)) console.error(`       ${m}`);
  } else {
    console.log('[PASS] SG.9: Zero secret/token/key/KEK/password literal fallbacks in prod src, api and scripts.');
  }
}

// SG.10 (D7, N17): Logo sole issuer (a) no GIB outbox inserts, (b) frozen UBL signers unused,
// (c) Logo field names confined to LOGO_SALES_INVOICE_FIELD_MAP & pre-existing Logo builders, (d) no Math.random in db repos
{
  const sg10Violations = [];

  // (a) No INSERT INTO public.integration_transactional_outbox naming GIB_EFATURA|GIB_EARSIV|GIB_UBL_TR|GIB_EADISYON within 6 lines
  const gibTargetRe = /'GIB_(EFATURA|EARSIV|UBL_TR|EADISYON)'/;
  const walkProdFiles = (dir, out) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '__tests__' || entry.name === 'testing' || entry.name === 'dist' || entry.name === 'node_modules') {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkProdFiles(full, out);
      } else if (entry.isFile() && /\.(ts|tsx|js|mjs)$/.test(entry.name)) {
        out.push(full);
      }
    }
  };
  const prodFiles = [];
  for (const r of ALL_PROD_SRC) walkProdFiles(r, prodFiles);
  for (const absFile of prodFiles) {
    const lines = fs.readFileSync(absFile, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (/INSERT\s+INTO\s+public\.integration_transactional_outbox/i.test(lines[i])) {
        const windowEnd = Math.min(lines.length - 1, i + 6);
        for (let j = i; j <= windowEnd; j++) {
          if (gibTargetRe.test(lines[j])) {
            sg10Violations.push(`(a) ${path.relative(REPO_ROOT, absFile)}:${j + 1}: ${lines[j].trim()}`);
          }
        }
      }
    }
  }

  // (b) Frozen UBL signers have 0 call sites outside packages/contracts/src, packages/connector-tr-statutory/src and tests
  const { matches: sg10bMatches } = runGrep(
    String.raw`buildSignedGibInvoiceXml|buildSharedGibEAdisyonUblXml|signGibEAdisyonTicketXml|buildFinalCheckoutInvoice`,
    ALL_PROD_SRC,
    { excludeTestHelpersDir: true },
  );
  for (const m of sg10bMatches) {
    if (
      !m.startsWith('packages/contracts/src/') &&
      !m.startsWith('packages/connector-tr-statutory/src/')
    ) {
      sg10Violations.push(`(b) ${m}`);
    }
  }

  // (c) "ARP_CODE", "MASTER_CODE", "ADD_TAX_CODE" confined to connector-logo-rest/src/index.ts
  const { matches: sg10cMatches } = runGrep(
    String.raw`"ARP_CODE"|"MASTER_CODE"|"ADD_TAX_CODE"`,
    ALL_PROD_SRC,
    { excludeTestHelpersDir: true },
  );
  for (const m of sg10cMatches) {
    if (!m.startsWith('packages/connector-logo-rest/src/index.ts:')) {
      sg10Violations.push(`(c) ${m}`);
    }
  }

  // (d) Math.random has 0 hits in packages/db/src/repositories
  const { matches: sg10dMatches } = runGrep(
    String.raw`Math\.random`,
    [path.join(REPO_ROOT, 'packages/db/src/repositories')],
    { excludeTestHelpersDir: true },
  );
  for (const m of sg10dMatches) {
    sg10Violations.push(`(d) ${m}`);
  }

  if (sg10Violations.length > 0) {
    failed = true;
    console.error(`[FAIL] SG.10: Logo sole-issuer / N17 static gate failed (${sg10Violations.length} violation(s))`);
    for (const v of sg10Violations.slice(0, 20)) console.error(`       ${v}`);
  } else {
    console.log('[PASS] SG.10: Zero GIB outbox inserts, frozen UBL signers unused, Logo fields confined, 0 Math.random in db repos.');
  }
}

// W19.S1.1 — Portal cross-app bridge is projection-only: applyCrossAppMutationToPortal has zero repo write calls
{
  const portalSrc = fs.readFileSync(path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'), 'utf8');
  const startIdx = portalSrc.indexOf('async function applyCrossAppMutationToPortal(');
  const endIdx = portalSrc.indexOf('\n  async function ', startIdx + 10);
  const body = startIdx >= 0 ? portalSrc.slice(startIdx, endIdx > startIdx ? endIdx : undefined) : '';
  const forbidden = body.match(
    /postPosRoomChargeByUnit|\.createWorkOrder\(|updateUnitHousekeepingStatus|getCoreFolioNightAuditRepo\(\)|getCoreHkCmmsRepo\(\)|getReservationLifecycleRepo\(\)|liveSpaBookings|livePostedLineItems/g,
  );
  const taxResolverGone = !/resolveStatutoryTaxRateTx/.test(
    fs.readFileSync(path.join(REPO_ROOT, 'packages/db/src/repositories/core-folio-night-audit-repository.ts'), 'utf8'),
  );
  if (!body || (forbidden && forbidden.length > 0) || !taxResolverGone) {
    failed = true;
    console.error(
      `[FAIL] W19.S1.1: portal bridge must be projection-only (found: ${forbidden ? [...new Set(forbidden)].join(', ') : body ? 'none' : 'applyCrossAppMutationToPortal not found'}; resolveStatutoryTaxRateTx deleted=${taxResolverGone})`,
    );
  } else {
    console.log('[PASS] W19.S1.1: applyCrossAppMutationToPortal has zero repository write calls; resolveStatutoryTaxRateTx deleted.');
  }
}

// W19.S5.5 — Security headers on every HTTP surface + required-behaviour presence checks
{
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const problems = [];
  const hdr = read('packages/kernel/src/http/security-headers.ts');
  for (const needle of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Content-Security-Policy']) {
    if (!hdr.includes(needle)) problems.push(`security-headers.ts missing ${needle}`);
  }
  for (const rel of [
    'apps/web-enterprise/src/portal-server.tsx',
    'apps/staff-mobile-pwa/src/staff-pwa-server.tsx',
    'apps/pos-kds-terminal/src/pos-kds-server.tsx',
    'apps/guest-owner-superapp/src/guest-superapp-server.tsx',
  ]) {
    if (!read(rel).includes('applySecurityHeaders(res)')) problems.push(`${rel} does not call applySecurityHeaders(res)`);
  }
  const portal = read('apps/web-enterprise/src/portal-server.tsx');
  if (!portal.includes('INVALID_BRIDGE_HK_PAYLOAD')) problems.push('portal missing INVALID_BRIDGE_HK_PAYLOAD');
  if (!portal.includes('RATE_LIMIT_STORE_UNAVAILABLE') && !portal.includes('AUTH_RATE_LIMIT_UNAVAILABLE')) {
    problems.push('portal PIN rate limiter is not fail-closed');
  }
  if (!/FROM public\.bridge_event_dedup[\s\S]{0,400}source_app = \$2/.test(portal)) {
    problems.push('GET /api/bridge/events is not PG-backed by bridge_event_dedup');
  }
  if (!read('packages/kernel/src/policy/staff-auth-verifier.ts').includes('STAFF_PIN_SALT_REQUIRED')) {
    problems.push('staff-auth-verifier missing STAFF_PIN_SALT_REQUIRED');
  }
  if (!read('apps/edge-api-server/src/persistence/persistent-router-bridge.ts').includes('PG_READ_FAILED')) {
    problems.push('persistent-router-bridge missing PG_READ_FAILED');
  }
  if (problems.length > 0) {
    failed = true;
    console.error(`[FAIL] W19.S5.5: ${problems.join('; ')}`);
  } else {
    console.log('[PASS] W19.S5.5: Security headers on all 4 servers; HK payload validation, fail-closed PIN limiter, PG-backed bridge journal, salt guard & PG_READ_FAILED present.');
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

  // ---------------------------------------------------------------------------
  // Live Behavioral Contract Checks (BC.1 .. BC.17) inside Rolled-Back Tx
  // ---------------------------------------------------------------------------
  let kernelModule;
  try {
    kernelModule = await import('@panoptesh/kernel');
  } catch {
    kernelModule = await import('../packages/kernel/dist/index.js');
  }
  let dbModule;
  try {
    dbModule = await import('@panoptesh/db');
  } catch {
    dbModule = await import('../packages/db/dist/index.js');
  }
  let dbTestingModule;
  try {
    dbTestingModule = await import('@panoptesh/db/testing');
  } catch {
    dbTestingModule = await import('../packages/db/dist/testing/index.js');
  }
  const { Money, computeGrossInclusiveTaxBreakdown } = kernelModule;
  const {
    PostgresPoolSqlDriver,
    CorePmsOperationsRepository,
    CoreFolioAndNightAuditRepository,
    ReservationLifecycleRepository,
    resolveTenantWriteContextTx,
    computeIdentityDocBlindIndex,
    computeAdditivePickupForecast,
  } = dbModule;
  const { seedSisterAppBaselineFixtureTx } = dbTestingModule;
  const driver = new PostgresPoolSqlDriver({ connectionString: dbUrl, max: 3 });

  // Pure Behavioral Checks (BC.8, BC.15)
  try {
    const b1 = computeGrossInclusiveTaxBreakdown(Money.from('11100.00', 'TRY'), 10, 1);
    const b2 = computeGrossInclusiveTaxBreakdown(Money.from('11200.00', 'TRY'), 10, 2);
    const ok1 =
      b1.netMoney.amount.toFixed(2) === '10000.00' &&
      b1.konaklamaMoney.amount.toFixed(2) === '100.00' &&
      b1.kdvMoney.amount.toFixed(2) === '1000.00';
    const ok2 =
      b2.netMoney.amount.toFixed(2) === '10000.00' &&
      b2.konaklamaMoney.amount.toFixed(2) === '200.00' &&
      b2.kdvMoney.amount.toFixed(2) === '1000.00';
    if (!ok1 || !ok2) {
      failed = true;
      console.error(
        `[FAIL] BC.8: computeGrossInclusiveTaxBreakdown D1 lock failed (11100@10/1=${b1.netMoney.amount.toFixed(2)}/${b1.konaklamaMoney.amount.toFixed(2)}/${b1.kdvMoney.amount.toFixed(2)}, 11200@10/2=${b2.netMoney.amount.toFixed(2)}/${b2.konaklamaMoney.amount.toFixed(2)}/${b2.kdvMoney.amount.toFixed(2)})`,
      );
    } else {
      console.log(
        '[PASS] BC.8: computeGrossInclusiveTaxBreakdown locked D1 rule (11100@10%/1% -> 10000/100/1000; 11200@10%/2% -> 10000/200/1000).',
      );
    }
  } catch (err) {
    failed = true;
    console.error(`[FAIL] BC.8: Pure check threw: ${err?.message ?? String(err)}`);
  }

  try {
    const f1 = computeAdditivePickupForecast(10, [2, 4, 6, 8]);
    const f2 = computeAdditivePickupForecast(5, [1, 2, 3]);
    const ok1 =
      f1.forecastRooms === 15 &&
      f1.method === 'ADDITIVE_PICKUP_MEDIAN_DOW8W' &&
      f1.sampleCount === 4;
    const ok2 =
      f2.forecastRooms === 5 &&
      f2.method === 'OTB_ONLY_INSUFFICIENT_HISTORY' &&
      f2.sampleCount === 3;
    if (!ok1 || !ok2) {
      failed = true;
      console.error(`[FAIL] BC.15: computeAdditivePickupForecast mismatch: ${JSON.stringify({ f1, f2 })}`);
    } else {
      console.log(
        '[PASS] BC.15: computeAdditivePickupForecast verified (10+[2,4,6,8]->15 ADDITIVE_PICKUP_MEDIAN_DOW8W; 5+[1,2,3]->5 OTB_ONLY_INSUFFICIENT_HISTORY).',
      );
    }
  } catch (err) {
    failed = true;
    console.error(`[FAIL] BC.15: Pure check threw: ${err?.message ?? String(err)}`);
  }

  class BehavioralRollbackSentinel extends Error {
    constructor(report) {
      super('BEHAVIORAL_GATE_ROLLBACK');
      this.report = report;
    }
  }

  async function expectPgErrorInSavepoint(tx, spName, fn, expectedSqlStates) {
    await tx.query(`SAVEPOINT ${spName}`);
    try {
      await fn();
      await tx.query(`RELEASE SAVEPOINT ${spName}`);
      return { rejected: false, code: null, message: '' };
    } catch (err) {
      await tx.query(`ROLLBACK TO SAVEPOINT ${spName}`);
      await tx.query(`RELEASE SAVEPOINT ${spName}`);
      const code = String(err?.code ?? '');
      const message = err?.message ?? String(err);
      if (expectedSqlStates && !expectedSqlStates.includes(code)) {
        return { rejected: false, code, message };
      }
      return { rejected: true, code, message };
    }
  }

  async function runIsolatedCheck(tx, name, fn) {
    const sp = `sp_chk_${name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    await tx.query(`SAVEPOINT ${sp}`);
    try {
      const result = await fn();
      await tx.query(`RELEASE SAVEPOINT ${sp}`);
      return { ok: true, result };
    } catch (err) {
      try {
        await tx.query('RESET ROLE');
      } catch {
        // ignore if already reset or tx aborted before rollback
      }
      await tx.query(`ROLLBACK TO SAVEPOINT ${sp}`);
      await tx.query(`RELEASE SAVEPOINT ${sp}`);
      return { ok: false, error: err?.message ?? String(err) };
    }
  }

  try {
    let bcReport = null;
    try {
      await driver.withTransaction(async (tx) => {
        const suffix = crypto.randomUUID().slice(0, 8);
        const tenantSlugA = `zfg_a_${suffix}`;
        const tenantSlugB = `zfg_b_${suffix}`;
        const baseA = await seedSisterAppBaselineFixtureTx(tx, tenantSlugA, '2026-12-13');
        const baseB = await seedSisterAppBaselineFixtureTx(tx, tenantSlugB, '2026-12-13');

        // BC.1: Live DB Triggers Active & Append-Only Enforcement
        const trgRes = await tx.query(
          `SELECT tgname, COUNT(*)::int AS cnt
             FROM pg_trigger
            WHERE tgenabled <> 'D'
              AND tgname = ANY($1::text[])
            GROUP BY tgname`,
          [
            [
              'trg_folio_ledger_double_entry_balance',
              'folio_ledger_entry_append_only',
              'ts_refund_payable_append_only',
              'trg_bump_campus_self_revision',
              'trg_notify_realtime_event_outbox',
              'trg_tenant_rev_ins',
            ],
          ],
        );
        const trgMap = new Map(trgRes.rows.map((r) => [String(r.tgname), Number(r.cnt)]));
        const refundId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO public.ts_refund_payable (
             refund_payable_id, tenant_id, ts_contract_id, buyer_profile_id,
             refund_amount_try, penalty_amount_try, termination_mode, penalty_free,
             statutory_window_verified
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1000.00, 0.00, 'STATUTORY_14D_PENALTY_FREE', true, true)`,
          [refundId, baseA.tenantUuid, baseA.tsContractUuid, baseA.profileUuid],
        );
        const appendOnlyUpdate = await expectPgErrorInSavepoint(
          tx,
          'sp_bc1_upd',
          () =>
            tx.query(
              `UPDATE public.ts_refund_payable SET refund_amount_try = 0.00 WHERE refund_payable_id = $1::uuid`,
              [refundId],
            ),
        );
        const appendOnlyDelete = await expectPgErrorInSavepoint(
          tx,
          'sp_bc1_del',
          () =>
            tx.query(`DELETE FROM public.ts_refund_payable WHERE refund_payable_id = $1::uuid`, [
              refundId,
            ]),
        );

        // BC.2: tenant_revision_event statement-level trigger log (W7-06) + resort_tenant_campus xmin invariance (BC.14)
        const campusXminBeforeRes = await tx.query(
          `SELECT xmin::text AS xmin FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
          [baseA.tenantUuid],
        );
        const campusXminBefore = String(campusXminBeforeRes.rows[0]?.xmin ?? '');
        const revBeforeRes = await tx.query(
          `SELECT COALESCE(MAX(rev_id), 0)::text AS rev FROM public.tenant_revision_event WHERE tenant_id = $1::uuid`,
          [baseA.tenantUuid],
        );
        const revBefore = BigInt(revBeforeRes.rows[0]?.rev ?? '0');
        const extraBlockId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO public.campus_building_block (
             block_id, tenant_id, block_code, block_name, block_type
           ) VALUES ($1::uuid, $2::uuid, $3, 'BC2 Block', 'HOTEL_WING')`,
          [extraBlockId, baseA.tenantUuid, `BC2_${suffix}`],
        );
        const revAfterInsRes = await tx.query(
          `SELECT COALESCE(MAX(rev_id), 0)::text AS rev FROM public.tenant_revision_event WHERE tenant_id = $1::uuid`,
          [baseA.tenantUuid],
        );
        const revAfterInsert = BigInt(revAfterInsRes.rows[0]?.rev ?? '0');
        await tx.query(
          `UPDATE public.campus_building_block SET block_name = 'BC2 Block Updated' WHERE block_id = $1::uuid`,
          [extraBlockId],
        );
        const revAfterUpdRes = await tx.query(
          `SELECT COALESCE(MAX(rev_id), 0)::text AS rev FROM public.tenant_revision_event WHERE tenant_id = $1::uuid`,
          [baseA.tenantUuid],
        );
        const revAfterUpdate = BigInt(revAfterUpdRes.rows[0]?.rev ?? '0');
        const campusXminAfterRes = await tx.query(
          `SELECT xmin::text AS xmin FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
          [baseA.tenantUuid],
        );
        const campusXminAfter = String(campusXminAfterRes.rows[0]?.xmin ?? '');

        // BC.3: pos_check_discount CHECK Constraint Bounds
        const posCheckId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO public.pos_check_header (
             pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, business_date
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-12-13'::date)`,
          [posCheckId, baseA.tenantUuid, baseA.profitCenterUuid, baseA.vknUuid, baseA.staffUserUuid],
        );
        const rejPctZero = await expectPgErrorInSavepoint(
          tx,
          'sp_bc3_pct0',
          () =>
            tx.query(
              `INSERT INTO public.pos_check_discount (
                 tenant_id, pos_check_id, scope, discount_type, discount_value,
                 discount_amount_try, net_reduction_try, vat_reduction_try, reason
               ) VALUES ($1::uuid, $2::uuid, 'CHECK', 'PERCENT', 0, 0, 0, 0, 'invalid-zero')`,
              [baseA.tenantUuid, posCheckId],
            ),
          ['23514'],
        );
        const rejPctOver100 = await expectPgErrorInSavepoint(
          tx,
          'sp_bc3_pct101',
          () =>
            tx.query(
              `INSERT INTO public.pos_check_discount (
                 tenant_id, pos_check_id, scope, discount_type, discount_value,
                 discount_amount_try, net_reduction_try, vat_reduction_try, reason
               ) VALUES ($1::uuid, $2::uuid, 'CHECK', 'PERCENT', 100.01, 100, 90, 10, 'invalid-over100')`,
              [baseA.tenantUuid, posCheckId],
            ),
          ['23514'],
        );
        const rejFixedNeg = await expectPgErrorInSavepoint(
          tx,
          'sp_bc3_fixneg',
          () =>
            tx.query(
              `INSERT INTO public.pos_check_discount (
                 tenant_id, pos_check_id, scope, discount_type, discount_value,
                 discount_amount_try, net_reduction_try, vat_reduction_try, reason
               ) VALUES ($1::uuid, $2::uuid, 'CHECK', 'FIXED_TRY', -5, 0, 0, 0, 'invalid-neg')`,
              [baseA.tenantUuid, posCheckId],
            ),
          ['23514'],
        );
        await tx.query(
          `INSERT INTO public.pos_check_discount (
             tenant_id, pos_check_id, scope, discount_type, discount_value,
             discount_amount_try, net_reduction_try, vat_reduction_try, reason
           ) VALUES ($1::uuid, $2::uuid, 'CHECK', 'PERCENT', 15, 15, 13.64, 1.36, 'valid-pct')`,
          [baseA.tenantUuid, posCheckId],
        );

        // BC.4: spa_health_intake_form (spa_medical_intake) Default PENDING_REVIEW / FALSE
        const spaDefaultRes = await tx.query(
          `INSERT INTO public.spa_health_intake_form (tenant_id, guest_name)
           VALUES ($1::uuid, $2)
           RETURNING thermal_clearance_status, kvkk_signed`,
          [baseA.tenantUuid, `TenantAOnly_${suffix}`],
        );
        const spaRow = spaDefaultRes.rows[0];
        const spaInvalidStatusRej = await expectPgErrorInSavepoint(
          tx,
          'sp_bc4_status',
          () =>
            tx.query(
              `INSERT INTO public.spa_health_intake_form (tenant_id, guest_name, thermal_clearance_status)
               VALUES ($1::uuid, 'BadStatus', 'AUTO_BYPASS_CLEARED')`,
              [baseA.tenantUuid],
            ),
          ['23514'],
        );
        await tx.query(
          `INSERT INTO public.spa_health_intake_form (tenant_id, guest_name)
           VALUES ($1::uuid, $2)`,
          [baseB.tenantUuid, `TenantBOnly_${suffix}`],
        );

        // BC.5: Cross-Tenant Isolation Enforcement under Forced RLS (app_user)
        await tx.query(`SET LOCAL ROLE app_user`);
        await tx.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [baseA.tenantUuid]);
        const visibleRowsRes = await tx.query(
          `SELECT tenant_id::text AS tenant_id, guest_name FROM public.spa_health_intake_form`,
        );
        const crossTenantInsertRej = await expectPgErrorInSavepoint(
          tx,
          'sp_bc5_rls_ins',
          () =>
            tx.query(
              `INSERT INTO public.spa_health_intake_form (tenant_id, guest_name)
               VALUES ($1::uuid, 'CrossTenantInjected')`,
              [baseB.tenantUuid],
            ),
          ['42501'],
        );
        const crossTenantUpdRes = await tx.query(
          `UPDATE public.spa_health_intake_form SET guest_name = 'BREACHED' WHERE tenant_id = $1::uuid`,
          [baseB.tenantUuid],
        );
        await tx.query(`RESET ROLE`);

        // Savepoint-backed SqlQueryDriver bound to this rolled-back transaction so
        // real production repositories run inside the gate's transaction under Forced RLS.
        let spDrvSeq = 0;
        const txBoundDriver = {
          query: (text, params) => tx.query(text, params),
          withTransaction: async (fn) => {
            const sp = `sp_drv_${++spDrvSeq}`;
            await tx.query(`SAVEPOINT ${sp}`);
            try {
              const res = await fn(tx);
              await tx.query(`RELEASE SAVEPOINT ${sp}`);
              return res;
            } catch (err) {
              await tx.query(`ROLLBACK TO SAVEPOINT ${sp}`);
              await tx.query(`RELEASE SAVEPOINT ${sp}`);
              throw err;
            }
          },
          withTenantTransaction: async (tenantUuid, fn, allowedVknIds) => {
            const sp = `sp_drv_${++spDrvSeq}`;
            await tx.query(`SAVEPOINT ${sp}`);
            try {
              await tx.query('SET LOCAL ROLE app_user');
              await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantUuid]);
              if (allowedVknIds !== undefined) {
                await tx.query("SELECT set_config('app.allowed_vkn_ids', $1, true)", [
                  allowedVknIds.join(','),
                ]);
              }
              const res = await fn(tx);
              await tx.query('RESET ROLE');
              await tx.query(`RELEASE SAVEPOINT ${sp}`);
              return res;
            } catch (err) {
              try {
                await tx.query('RESET ROLE');
              } catch {
                // ignore before savepoint rollback
              }
              await tx.query(`ROLLBACK TO SAVEPOINT ${sp}`);
              await tx.query(`RELEASE SAVEPOINT ${sp}`);
              throw err;
            }
          },
        };

        // Shared dedicated folio window (linked to baseA.resUuid) + 1 balanced charge for BC.6, BC.16, BC.17
        const bcResWindowId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO public.folio_window (
             folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
             seller_vkn_id, payer_profile_id, window_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [bcResWindowId, baseA.tenantUuid, baseA.resUuid, baseA.vknUuid, baseA.profileUuid],
        );
        const bcChargeBatchId = crypto.randomUUID();
        const bcChargeDebitId = crypto.randomUUID();
        const bcChargeCreditId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description
           ) VALUES
             ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-12-13'::date, 'D', 'ROOM_CHG', 'SCH-01-ROOMS', '120.01.001',
              1000.00, 10, 100.00, 1, 10.00, 1110.00, 'TRY', 1110.00, 1110.00, 0.00, 1000.00, false, 'CHARGE', $7::uuid, 'BC6 Room Charge Dr'),
             ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-12-13'::date, 'C', 'ROOM_CHG', 'SCH-01-ROOMS', '600.01.001',
              1000.00, 10, 100.00, 1, 10.00, 1110.00, 'TRY', 1110.00, 0.00, 1110.00, 1000.00, true, 'CHARGE', $7::uuid, 'BC6 Room Charge Cr')`,
          [
            bcChargeDebitId,
            bcChargeCreditId,
            baseA.tenantUuid,
            bcResWindowId,
            baseA.vknUuid,
            baseA.unitUuid,
            bcChargeBatchId,
          ],
        );

        // BC.6 (N17, D7): issueFolioInvoice queues LOGO_SALES_INVOICE with NULL gib_invoice_number/gib_ettn_uuid and 0 GIB% outbox rows
        let bc6InvoiceId = null;
        const bc6 = await runIsolatedCheck(tx, 'bc6', async () => {
          const opsRepo = new CorePmsOperationsRepository(txBoundDriver);
          const inv = await opsRepo.issueFolioInvoice(baseA.tenantUuid, {
            reservationId: baseA.resUuid,
            windowNumber: 1,
            documentType: 'E_ARSIV',
          });
          bc6InvoiceId = inv.invoice_id;
          const invRowRes = await tx.query(
            `SELECT gib_invoice_number, gib_ettn_uuid, logo_sync_status, already_sent_to_gib
               FROM public.e_document_invoice
              WHERE invoice_id = $1::uuid`,
            [inv.invoice_id],
          );
          const invRow = invRowRes.rows[0];
          const logoOutboxRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt
               FROM public.integration_transactional_outbox
              WHERE tenant_id = $1::uuid
                AND target_system = 'LOGO_SALES_INVOICE'
                AND idempotency_key = $2`,
            [baseA.tenantUuid, `logo_invoice:${baseA.tenantUuid}:${bcResWindowId}:${baseA.vknUuid}`],
          );
          const gibOutboxRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt
               FROM public.integration_transactional_outbox
              WHERE tenant_id = $1::uuid
                AND target_system LIKE 'GIB%'`,
            [baseA.tenantUuid],
          );
          return {
            invoiceId: inv.invoice_id,
            gibInvoiceNumberIsNull: invRow?.gib_invoice_number === null,
            gibEttnUuidIsNull: invRow?.gib_ettn_uuid === null,
            logoSyncStatus: invRow?.logo_sync_status,
            alreadySentToGib: invRow?.already_sent_to_gib,
            logoOutboxCount: Number(logoOutboxRes.rows[0]?.cnt ?? 0),
            gibOutboxCount: Number(gibOutboxRes.rows[0]?.cnt ?? 0),
          };
        });

        // BC.7 (D7): CHECK constraints reject ISSUED without gib_invoice_number and reject BOGUS status (23514)
        const bc7 = await runIsolatedCheck(tx, 'bc7', async () => {
          if (!bc6InvoiceId) {
            throw new Error('BC6_INVOICE_NOT_CREATED');
          }
          const issuedWithoutGib = await expectPgErrorInSavepoint(
            tx,
            'sp_bc7_issued',
            () =>
              tx.query(
                `UPDATE public.e_document_invoice SET logo_sync_status = 'ISSUED' WHERE invoice_id = $1::uuid`,
                [bc6InvoiceId],
              ),
            ['23514'],
          );
          const bogusStatus = await expectPgErrorInSavepoint(
            tx,
            'sp_bc7_bogus',
            () =>
              tx.query(
                `UPDATE public.e_document_invoice SET logo_sync_status = 'BOGUS' WHERE invoice_id = $1::uuid`,
                [bc6InvoiceId],
              ),
            ['23514'],
          );
          return {
            issuedWithoutGibRejected: issuedWithoutGib.rejected && issuedWithoutGib.code === '23514',
            bogusStatusRejected: bogusStatus.rejected && bogusStatus.code === '23514',
          };
        });

        // BC.9 (N11): Unprovisioned tenant throws TENANT_NOT_PROVISIONED and inserts 0 rows
        const bc9 = await runIsolatedCheck(tx, 'bc9', async () => {
          const randomTenant = crypto.randomUUID();
          const randomActor = crypto.randomUUID();
          let errMsg = '';
          await tx.query('SAVEPOINT sp_bc9_resolve');
          try {
            await resolveTenantWriteContextTx(tx, randomTenant, { staffUserUuid: randomActor });
            await tx.query('RELEASE SAVEPOINT sp_bc9_resolve');
          } catch (err) {
            errMsg = err?.message ?? String(err);
            await tx.query('ROLLBACK TO SAVEPOINT sp_bc9_resolve');
            await tx.query('RELEASE SAVEPOINT sp_bc9_resolve');
          }
          const countsRes = await tx.query(
            `SELECT
               (SELECT COUNT(*)::int FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid) AS vkn_cnt,
               (SELECT COUNT(*)::int FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid) AS plu_cnt,
               (SELECT COUNT(*)::int FROM public.reservation_master WHERE tenant_id = $1::uuid) AS res_cnt,
               (SELECT COUNT(*)::int FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid) AS ts_cnt`,
            [randomTenant],
          );
          const c = countsRes.rows[0];
          return {
            threwTenantNotProvisioned: errMsg.startsWith('TENANT_NOT_PROVISIONED'),
            errorMessage: errMsg,
            allZero:
              Number(c?.vkn_cnt ?? -1) === 0 &&
              Number(c?.plu_cnt ?? -1) === 0 &&
              Number(c?.res_cnt ?? -1) === 0 &&
              Number(c?.ts_cnt ?? -1) === 0,
          };
        });

        // BC.10 (N7): Production writer ReservationLifecycleRepository.upsertProfile encrypts TCKN + stores blind index
        const bc10 = await runIsolatedCheck(tx, 'bc10', async () => {
          const prevKvkkKek = process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];
          const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
          if (!prevKvkkKek) {
            // Ephemeral rolled-back test KEK strictly for this gate check
            process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = crypto.randomBytes(32).toString('hex');
          }
          if (!prevBlindKey) {
            // Ephemeral rolled-back blind-index key strictly for this gate check
            process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = crypto.randomBytes(32).toString('hex');
          }
          try {
            const resRepo = new ReservationLifecycleRepository(txBoundDriver);
            const testDoc = '12345678950';
            const created = await resRepo.upsertProfile(baseA.tenantUuid, {
              firstName: 'Gate',
              lastName: 'BlindIndex',
              citizenshipCountry: 'TR',
              tcknOrPassport: testDoc,
            });
            const rowRes = await tx.query(
              `SELECT tckn_or_passport, identity_doc_blind_index
                 FROM public.golden_profile
                WHERE profile_id = $1::uuid`,
              [created.profile_id],
            );
            const row = rowRes.rows[0];
            const expectedBlind = computeIdentityDocBlindIndex(testDoc);
            return {
              blindIndexMatches: row?.identity_doc_blind_index === expectedBlind,
              plaintextNotStored: row?.tckn_or_passport !== testDoc,
              storedPlaintext: row?.tckn_or_passport,
            };
          } finally {
            if (prevKvkkKek === undefined) {
              delete process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];
            } else {
              process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = prevKvkkKek;
            }
            if (prevBlindKey === undefined) {
              delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
            } else {
              process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
            }
          }
        });

        // BC.11 (N9, D5): Cooling-off senet INSERT rejected with P0001 TKHK6502_COOLING_OFF_NO_DEBT
        const bc11 = await runIsolatedCheck(tx, 'bc11', async () => {
          const coolingContractId = crypto.randomUUID();
          await tx.query(
            `INSERT INTO public.timeshare_deed_contract (
               ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
               annual_period_no, period_nights, buyer_profile_id, total_contract_price,
               signed_at, cooling_off_ends_at, contract_status
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
               $5::uuid, 2, 15, $6::uuid, 240000.00, NOW(), NOW() + INTERVAL '7 days', 'ACTIVE'
             )`,
            [
              coolingContractId,
              baseA.tenantUuid,
              baseA.vknUuid,
              `DVR-COOL-${suffix}`,
              baseA.unitUuid,
              baseA.profileUuid,
            ],
          );
          const senetRej = await expectPgErrorInSavepoint(
            tx,
            'sp_bc11_senet',
            () =>
              tx.query(
                `INSERT INTO public.promissory_senet_note (
                   tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no,
                   total_installments, due_date, amount_try
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 12, '2027-02-01'::date, 20000.00)`,
                [baseA.tenantUuid, baseA.vknUuid, coolingContractId],
              ),
            ['P0001'],
          );
          return {
            rejectedP0001: senetRej.rejected && senetRej.code === 'P0001',
            messageMatches: senetRej.message.startsWith('TKHK6502_COOLING_OFF_NO_DEBT'),
            code: senetRej.code,
            message: senetRej.message,
          };
        });

        // BC.12 (N12): Second OPEN cashier_shift_session rejected 23505 + folio_ledger_entry.cashier_shift_session_id exists
        const bc12 = await runIsolatedCheck(tx, 'bc12', async () => {
          await tx.query(
            `INSERT INTO public.cashier_shift_session (
               tenant_id, cashier_user_id, profit_center_id, business_date, opening_float_try, shift_status
             ) VALUES ($1::uuid, $2::uuid, $3::uuid, '2026-12-13'::date, 500.00, 'OPEN')`,
            [baseA.tenantUuid, baseA.staffUserUuid, baseA.profitCenterUuid],
          );
          const dupOpen = await expectPgErrorInSavepoint(
            tx,
            'sp_bc12_dup_shift',
            () =>
              tx.query(
                `INSERT INTO public.cashier_shift_session (
                   tenant_id, cashier_user_id, profit_center_id, business_date, opening_float_try, shift_status
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, '2026-12-13'::date, 500.00, 'OPEN')`,
                [baseA.tenantUuid, baseA.staffUserUuid, baseA.profitCenterUuid],
              ),
            ['23505'],
          );
          const colRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt
               FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'folio_ledger_entry'
                AND column_name = 'cashier_shift_session_id'`,
          );
          return {
            duplicateOpenRejected23505: dupOpen.rejected && dupOpen.code === '23505',
            hasShiftSessionIdCol: Number(colRes.rows[0]?.cnt ?? 0) === 1,
          };
        });

        // BC.13 (Wave-7 tables Forced RLS): relrowsecurity & relforcerowsecurity + Tenant B invisible under Tenant A
        const bc13 = await runIsolatedCheck(tx, 'bc13', async () => {
          const w7Tables = [
            'tenant_revision_event',
            'rms_bar_threshold_rule',
            'rms_pace_forecast_snapshot',
            'logo_service_card_map',
            'folio_tender_gl_account',
          ];
          const rlsMetaRes = await tx.query(
            `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
               FROM pg_class c
               JOIN pg_namespace n ON n.oid = c.relnamespace
              WHERE n.nspname = 'public'
                AND c.relname = ANY($1::text[])`,
            [w7Tables],
          );
          const missingForcedRls = w7Tables.filter((t) => {
            const r = rlsMetaRes.rows.find((row) => row.relname === t);
            return !r || !r.relrowsecurity || !r.relforcerowsecurity;
          });

          // Ensure Tenant B has at least one row in each of the 5 tables
          const rpBRes = await tx.query(
            `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid LIMIT 1`,
            [baseB.tenantUuid],
          );
          const rpB = rpBRes.rows[0]?.rate_plan_id;
          await tx.query(
            `INSERT INTO public.rms_bar_threshold_rule (
               tenant_id, category_id, rate_plan_id, occupancy_from_pct, occupancy_to_pct, single_rate, double_rate
             ) VALUES ($1::uuid, $2::uuid, $3::uuid, 0, 50, 3000.00, 4200.00)`,
            [baseB.tenantUuid, baseB.categoryUuid, rpB],
          );
          await tx.query(
            `INSERT INTO public.rms_pace_forecast_snapshot (
               tenant_id, snapshot_date, target_stay_date, segment_code, otb_rooms, otb_room_revenue_try, forecast_final_rooms
             ) VALUES ($1::uuid, '2026-12-13'::date, '2026-12-14'::date, 'ALL', 5, 15000.00, 5)`,
            [baseB.tenantUuid],
          );
          await tx.query(
            `INSERT INTO public.logo_service_card_map (tenant_id, trx_code, logo_service_code)
             VALUES ($1::uuid, 'ROOM_CHG', 'SRV-ROOM-B')
             ON CONFLICT (tenant_id, trx_code) DO NOTHING`,
            [baseB.tenantUuid],
          );

          await tx.query(`SET LOCAL ROLE app_user`);
          await tx.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [baseA.tenantUuid]);
          const leakedTables = [];
          for (const tbl of w7Tables) {
            const leakRes = await tx.query(
              `SELECT COUNT(*)::int AS cnt FROM public.${tbl} WHERE tenant_id = $1::uuid`,
              [baseB.tenantUuid],
            );
            if (Number(leakRes.rows[0]?.cnt ?? 0) > 0) {
              leakedTables.push(tbl);
            }
          }
          await tx.query(`RESET ROLE`);
          return {
            missingForcedRls,
            leakedTables,
            allIsolated: missingForcedRls.length === 0 && leakedTables.length === 0,
          };
        });

        // BC.14 (N6): Legacy bump_tenant_revision trigger & function completely removed (BC.2 checks rev_id + campus xmin)
        const bc14 = await runIsolatedCheck(tx, 'bc14', async () => {
          const oldTrgRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt
               FROM pg_trigger t
               JOIN pg_proc p ON p.oid = t.tgfoid
              WHERE p.proname = 'bump_tenant_revision'`,
          );
          const regProcRes = await tx.query(
            `SELECT (to_regprocedure('public.bump_tenant_revision()') IS NULL) AS is_null`,
          );
          return {
            legacyTriggerCount: Number(oldTrgRes.rows[0]?.cnt ?? -1),
            legacyProcDropped: Boolean(regProcRes.rows[0]?.is_null),
          };
        });

        // BC.16 (N16): Unmapped tender fails closed FOLIO_TENDER_GL_NOT_MAPPED with unchanged ledger count;
        // mapped CASH tender posts debit leg to 100.01.001 (not 102.01.001)
        const bc16 = await runIsolatedCheck(tx, 'bc16', async () => {
          const folioRepo = new CoreFolioAndNightAuditRepository(txBoundDriver);
          const beforeCntRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
            [baseA.tenantUuid],
          );
          const countBefore = Number(beforeCntRes.rows[0]?.cnt ?? 0);
          let unmappedErr = '';
          try {
            await folioRepo.postFolioPayment(baseA.tenantUuid, {
              reservationId: baseA.resUuid,
              windowNumber: 1,
              tenderCode: 'UNMAPPED_CRYPTO_BC16',
              amountTry: '100.00',
              postedByUserId: baseA.staffUserUuid,
            });
          } catch (err) {
            unmappedErr = err?.message ?? String(err);
          }
          const afterFailCntRes = await tx.query(
            `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
            [baseA.tenantUuid],
          );
          const countAfterFail = Number(afterFailCntRes.rows[0]?.cnt ?? 0);

          const cashEntry = await folioRepo.postFolioPayment(baseA.tenantUuid, {
            reservationId: baseA.resUuid,
            windowNumber: 1,
            tenderCode: 'CASH',
            amountTry: '100.00',
            postedByUserId: baseA.staffUserUuid,
            description: 'BC16 Cash Payment',
          });
          const debitLegRes = await tx.query(
            `SELECT logo_gl_account_code
               FROM public.folio_ledger_entry
              WHERE tenant_id = $1::uuid
                AND journal_batch_id = (
                  SELECT journal_batch_id
                    FROM public.folio_ledger_entry
                   WHERE entry_id = $2::uuid
                   LIMIT 1
                )
                AND entry_direction = 'D'
              LIMIT 1`,
            [baseA.tenantUuid, cashEntry.entry_id],
          );
          const debitGlCode = String(debitLegRes.rows[0]?.logo_gl_account_code ?? '');
          return {
            unmappedRejected: unmappedErr.startsWith('FOLIO_TENDER_GL_NOT_MAPPED'),
            unmappedErr,
            ledgerCountUnchangedOnFail: countBefore === countAfterFail,
            debitGlCode,
            cashMappedCorrectly: debitGlCode === '100.01.001' && debitGlCode !== '102.01.001',
          };
        });

        // BC.17 (N18): Closed business date blocks INSERT (FOLIO_BUSINESS_DATE_CLOSED); UPDATE blocked (FOLIO_LEDGER_APPEND_ONLY)
        const bc17 = await runIsolatedCheck(tx, 'bc17', async () => {
          const bdRes = await tx.query(
            `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
               FROM public.resort_tenant_campus
              WHERE tenant_id = $1::uuid`,
            [baseA.tenantUuid],
          );
          const closedDate = String(bdRes.rows[0]?.bd ?? '');
          if (!closedDate) {
            throw new Error('BC17_MISSING_CAMPUS_BUSINESS_DATE');
          }
          await tx.query(
            `INSERT INTO public.night_audit_run_log (
               tenant_id, business_date_closed, cutoff_partition_ts,
               guest_ledger_balance, city_ledger_balance, deposit_ledger_balance
             ) VALUES ($1::uuid, $2::date, NOW(), 0.00, 0.00, 0.00)`,
            [baseA.tenantUuid, closedDate],
          );
          const closedInsertRej = await expectPgErrorInSavepoint(
            tx,
            'sp_bc17_closed_ins',
            () =>
              tx.query(
                `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                   business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                   amount_net_try, is_revenue, transaction_group, journal_batch_id
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6::date, 'D', 'ROOM_CHG', 'SCH-01-ROOMS', '120.01.001',
                   100.00, 10, 10.00, 1, 1.00, 111.00, 'TRY', 111.00, 111.00, 0.00,
                   100.00, false, 'CHARGE', $7::uuid
                 )`,
                [
                  crypto.randomUUID(),
                  baseA.tenantUuid,
                  bcResWindowId,
                  baseA.vknUuid,
                  baseA.unitUuid,
                  closedDate,
                  crypto.randomUUID(),
                ],
              ),
            ['P0001'],
          );
          const appendOnlyRej = await expectPgErrorInSavepoint(
            tx,
            'sp_bc17_append_upd',
            () =>
              tx.query(
                `UPDATE public.folio_ledger_entry SET description = 'TAMPERED' WHERE entry_id = $1::uuid`,
                [bcChargeDebitId],
              ),
            ['P0001'],
          );
          return {
            closedDateRejected:
              closedInsertRej.rejected &&
              closedInsertRej.code === 'P0001' &&
              closedInsertRej.message.startsWith('FOLIO_BUSINESS_DATE_CLOSED'),
            closedDateMsg: closedInsertRej.message,
            appendOnlyRejected:
              appendOnlyRej.rejected &&
              appendOnlyRej.code === 'P0001' &&
              appendOnlyRej.message.startsWith('FOLIO_LEDGER_APPEND_ONLY'),
            appendOnlyMsg: appendOnlyRej.message,
          };
        });

        throw new BehavioralRollbackSentinel({
          bc1: {
            triggersActive:
              (trgMap.get('trg_folio_ledger_double_entry_balance') ?? 0) >= 1 &&
              (trgMap.get('folio_ledger_entry_append_only') ?? 0) >= 1 &&
              (trgMap.get('ts_refund_payable_append_only') ?? 0) >= 1 &&
              (trgMap.get('trg_bump_campus_self_revision') ?? 0) >= 1 &&
              (trgMap.get('trg_notify_realtime_event_outbox') ?? 0) >= 1 &&
              (trgMap.get('trg_tenant_rev_ins') ?? 0) >= 100,
            bumpTenantRevisionTables: trgMap.get('trg_tenant_rev_ins') ?? 0,
            appendOnlyRejected: appendOnlyUpdate.rejected && appendOnlyDelete.rejected,
          },
          bc2: {
            revBefore: revBefore.toString(),
            revAfterInsert: revAfterInsert.toString(),
            revAfterUpdate: revAfterUpdate.toString(),
            campusXminBefore,
            campusXminAfter,
            campusXminUnchanged: campusXminBefore.length > 0 && campusXminBefore === campusXminAfter,
            bumpedStrictly:
              revAfterInsert > revBefore &&
              revAfterUpdate > revAfterInsert &&
              campusXminBefore.length > 0 &&
              campusXminBefore === campusXminAfter,
          },
          bc3: {
            rejectedZeroPct: rejPctZero.rejected,
            rejectedOver100Pct: rejPctOver100.rejected,
            rejectedNegFixed: rejFixedNeg.rejected,
          },
          bc4: {
            defaultClearanceStatus: spaRow?.thermal_clearance_status,
            defaultKvkkSigned: spaRow?.kvkk_signed,
            invalidStatusRejected: spaInvalidStatusRej.rejected,
          },
          bc5: {
            visibleTenantIds: visibleRowsRes.rows.map((r) => String(r.tenant_id)),
            allVisibleBelongToA:
              visibleRowsRes.rows.length === 1 &&
              visibleRowsRes.rows.every((r) => String(r.tenant_id) === baseA.tenantUuid),
            crossTenantInsertRejected: crossTenantInsertRej.rejected,
            crossTenantUpdateCount: crossTenantUpdRes.rowCount,
          },
          bc6,
          bc7,
          bc9,
          bc10,
          bc11,
          bc12,
          bc13,
          bc14,
          bc16,
          bc17,
        });
      });
    } catch (err) {
      if (err instanceof BehavioralRollbackSentinel) {
        bcReport = err.report;
      } else {
        throw err;
      }
    }

    if (!bcReport.bc1.triggersActive || !bcReport.bc1.appendOnlyRejected) {
      failed = true;
      console.error(`[FAIL] BC.1: Live DB trigger behavioral check failed: ${JSON.stringify(bcReport.bc1)}`);
    } else {
      console.log(
        `[PASS] BC.1: Live DB triggers active (${bcReport.bc1.bumpTenantRevisionTables} tenant_revision triggers; append-only UPDATE/DELETE rejected).`,
      );
    }

    if (!bcReport.bc2.bumpedStrictly) {
      failed = true;
      console.error(`[FAIL] BC.2: tenant_revision trigger bump / campus xmin check failed: ${JSON.stringify(bcReport.bc2)}`);
    } else {
      console.log(
        `[PASS] BC.2: O(1) tenant_revision_event bumped cleanly (${bcReport.bc2.revBefore} -> ${bcReport.bc2.revAfterInsert} -> ${bcReport.bc2.revAfterUpdate}; resort_tenant_campus xmin unchanged=${bcReport.bc2.campusXminBefore}).`,
      );
    }

    if (!bcReport.bc3.rejectedZeroPct || !bcReport.bc3.rejectedOver100Pct || !bcReport.bc3.rejectedNegFixed) {
      failed = true;
      console.error(`[FAIL] BC.3: pos_check_discount CHECK bounds failed: ${JSON.stringify(bcReport.bc3)}`);
    } else {
      console.log(
        '[PASS] BC.3: pos_check_discount CHECK constraint rejected PERCENT<=0, PERCENT>100, and FIXED_TRY<=0 (accepted valid bounds).',
      );
    }

    if (
      bcReport.bc4.defaultClearanceStatus !== 'PENDING_REVIEW' ||
      bcReport.bc4.defaultKvkkSigned !== false ||
      !bcReport.bc4.invalidStatusRejected
    ) {
      failed = true;
      console.error(`[FAIL] BC.4: spa_health_intake_form default/check failed: ${JSON.stringify(bcReport.bc4)}`);
    } else {
      console.log(
        "[PASS] BC.4: spa_health_intake_form defaults strictly to thermal_clearance_status='PENDING_REVIEW' and kvkk_signed=false.",
      );
    }

    if (
      !bcReport.bc5.allVisibleBelongToA ||
      !bcReport.bc5.crossTenantInsertRejected ||
      bcReport.bc5.crossTenantUpdateCount !== 0
    ) {
      failed = true;
      console.error(`[FAIL] BC.5: Cross-tenant RLS isolation failed: ${JSON.stringify(bcReport.bc5)}`);
    } else {
      console.log(
        '[PASS] BC.5: Forced RLS under app_user strictly isolated Tenant A from Tenant B (0 leaked rows, cross-tenant INSERT rejected 42501, UPDATE=0).',
      );
    }

    // BC.6
    if (
      !bcReport.bc6.ok ||
      !bcReport.bc6.result.gibInvoiceNumberIsNull ||
      !bcReport.bc6.result.gibEttnUuidIsNull ||
      bcReport.bc6.result.logoSyncStatus !== 'QUEUED' ||
      bcReport.bc6.result.alreadySentToGib !== false ||
      bcReport.bc6.result.logoOutboxCount !== 1 ||
      bcReport.bc6.result.gibOutboxCount !== 0
    ) {
      failed = true;
      console.error(`[FAIL] BC.6: Logo sole-issuer invoice pipeline failed: ${JSON.stringify(bcReport.bc6)}`);
    } else {
      console.log(
        '[PASS] BC.6: issueFolioInvoice(E_ARSIV) created QUEUED invoice with NULL gib_invoice_number/gib_ettn_uuid, already_sent_to_gib=false, 1 LOGO_SALES_INVOICE outbox row, 0 GIB% rows.',
      );
    }

    // BC.7
    if (
      !bcReport.bc7.ok ||
      !bcReport.bc7.result.issuedWithoutGibRejected ||
      !bcReport.bc7.result.bogusStatusRejected
    ) {
      failed = true;
      console.error(`[FAIL] BC.7: e_document_invoice logo_sync_status CHECK constraints failed: ${JSON.stringify(bcReport.bc7)}`);
    } else {
      console.log(
        "[PASS] BC.7: e_document_invoice CHECK rejected logo_sync_status='ISSUED' without gib_invoice_number (23514) and 'BOGUS' (23514).",
      );
    }

    // BC.9
    if (
      !bcReport.bc9.ok ||
      !bcReport.bc9.result.threwTenantNotProvisioned ||
      !bcReport.bc9.result.allZero
    ) {
      failed = true;
      console.error(`[FAIL] BC.9: Unprovisioned tenant resolver check failed: ${JSON.stringify(bcReport.bc9)}`);
    } else {
      console.log(
        '[PASS] BC.9: resolveTenantWriteContextTx threw TENANT_NOT_PROVISIONED on unknown UUID and inserted 0 rows across VKN/PLU/reservation/timeshare.',
      );
    }

    // BC.10
    if (
      !bcReport.bc10.ok ||
      !bcReport.bc10.result.blindIndexMatches ||
      !bcReport.bc10.result.plaintextNotStored
    ) {
      failed = true;
      console.error(`[FAIL] BC.10: Golden profile PII encryption / blind index failed: ${JSON.stringify(bcReport.bc10)}`);
    } else {
      console.log(
        '[PASS] BC.10: ReservationLifecycleRepository.upsertProfile stored matching identity_doc_blind_index and suppressed plaintext tckn_or_passport.',
      );
    }

    // BC.11
    if (
      !bcReport.bc11.ok ||
      !bcReport.bc11.result.rejectedP0001 ||
      !bcReport.bc11.result.messageMatches
    ) {
      failed = true;
      console.error(`[FAIL] BC.11: TKHK 6502 cooling-off senet guard failed: ${JSON.stringify(bcReport.bc11)}`);
    } else {
      console.log(
        '[PASS] BC.11: Cooling-off promissory_senet_note INSERT rejected with P0001 TKHK6502_COOLING_OFF_NO_DEBT.',
      );
    }

    // BC.12
    if (
      !bcReport.bc12.ok ||
      !bcReport.bc12.result.duplicateOpenRejected23505 ||
      !bcReport.bc12.result.hasShiftSessionIdCol
    ) {
      failed = true;
      console.error(`[FAIL] BC.12: Cashier shift attribution / uniqueness check failed: ${JSON.stringify(bcReport.bc12)}`);
    } else {
      console.log(
        '[PASS] BC.12: Second OPEN cashier_shift_session rejected with 23505 and folio_ledger_entry.cashier_shift_session_id exists.',
      );
    }

    // BC.13
    if (!bcReport.bc13.ok || !bcReport.bc13.result.allIsolated) {
      failed = true;
      console.error(`[FAIL] BC.13: Wave-7 tables Forced RLS isolation failed: ${JSON.stringify(bcReport.bc13)}`);
    } else {
      console.log(
        '[PASS] BC.13: Forced RLS verified active and Tenant B invisible under Tenant A across all 5 Wave-7 tables.',
      );
    }

    // BC.14
    if (
      !bcReport.bc14.ok ||
      bcReport.bc14.result.legacyTriggerCount !== 0 ||
      !bcReport.bc14.result.legacyProcDropped
    ) {
      failed = true;
      console.error(`[FAIL] BC.14: Legacy bump_tenant_revision removal check failed: ${JSON.stringify(bcReport.bc14)}`);
    } else {
      console.log(
        '[PASS] BC.14: Zero pg_trigger rows call bump_tenant_revision and public.bump_tenant_revision() is dropped (BC.2 verified rev_id bump & campus xmin invariance).',
      );
    }

    // BC.16
    if (
      !bcReport.bc16.ok ||
      !bcReport.bc16.result.unmappedRejected ||
      !bcReport.bc16.result.ledgerCountUnchangedOnFail ||
      !bcReport.bc16.result.cashMappedCorrectly
    ) {
      failed = true;
      console.error(`[FAIL] BC.16: Tender GL account mapping check failed: ${JSON.stringify(bcReport.bc16)}`);
    } else {
      console.log(
        `[PASS] BC.16: Unmapped tender rejected FOLIO_TENDER_GL_NOT_MAPPED with unchanged ledger count; CASH debit leg mapped to ${bcReport.bc16.result.debitGlCode} (not 102.01.001).`,
      );
    }

    // BC.17
    if (
      !bcReport.bc17.ok ||
      !bcReport.bc17.result.closedDateRejected ||
      !bcReport.bc17.result.appendOnlyRejected
    ) {
      failed = true;
      console.error(`[FAIL] BC.17: Closed-period lock & ledger append-only check failed: ${JSON.stringify(bcReport.bc17)}`);
    } else {
      console.log(
        '[PASS] BC.17: Closed business_date INSERT rejected P0001 FOLIO_BUSINESS_DATE_CLOSED and ledger UPDATE rejected P0001 FOLIO_LEDGER_APPEND_ONLY.',
      );
    }
  } finally {
    await driver.close();
  }
} else {
  console.log('[SKIP] DB.1 & BC.1..BC.5: Live PostgreSQL checks skipped (--skip-db)');
}

if (failed) {
  console.error('\nZero-Fallback Gate Audit FAILED.');
  process.exit(1);
}

console.log('\nZero-Fallback Gate Audit PASSED (100% green).');
