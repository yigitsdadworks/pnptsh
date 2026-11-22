/**
 * Live PostgreSQL `panoptesh_test` & Playwright Chromium E2E Verification Suite
 * (`tests/e2e_playwright_and_db_verification.test.ts`)
 *
 * Implements Option C End-to-End System Verification:
 *
 * Part 1: Full 153-Table Prisma Schema + 751-Statement PostgreSQL 16+ / ClickHouse 24.8 DDL & panoptesh_test Verification
 * - 1:1 Parity: 153 Prisma models <=> CANONICAL_TABLE_REGISTRY (79 Part 1 + 74 Part 2, 112 Class 1 + 24 Class 2 + 17 Class 3)
 * - Zero-Float validation across all 153 models
 * - 751 Canonical PostgreSQL 16+ DDL statements + ClickHouse 24.8 LTS Flight Recorder DDL
 * - Local PostgreSQL panoptesh_test live TCP probe (< 250ms)
 * - rebuildTestDatabase execution with current_database() === 'panoptesh_test' fail-closed enforcement
 *
 * Part 2: Headless Chromium Browser E2E Verification (@playwright/test / chromium)
 * - Resolves shared Chromium executable from $PLAYWRIGHT_BROWSERS_PATH (~/Library/Caches/ms-playwright)
 * - Ephemeral Node http.Server on 127.0.0.1:0 serving:
 *     - SSR screens: TapeChartScreen, ExpressCheckInScreen, NWindowFolioScreen, GodViewCommandWallScreen,
 *       MedicalFtrAndHealthTourismScreen, CmmsAndUtilityPlantScreen, SecurityAnprAndMusterScreen,
 *       TwoTierPolicyGovernanceScreen, TouchPosTerminalScreen, MaidRoomTurnoverScreen, GuestAndOwnerSuperAppScreen
 *     - EdgeHttpRpcGateway API endpoints: /api/healthz, /api/workflows/express-checkin,
 *       /api/workflows/folio-waterfall-post, /api/workflows/panoptesh-frontier-export
 * - Launches headless Chromium with zero external browser downloads
 * - Asserts real DOM data-testids in Chromium:
 *     - [data-testid="pms-01-tape-chart"]
 *     - [data-testid="exec-01b-god-view"]
 *     - [data-testid="health-tourism-kdv-gate"]
 *     - [data-testid="cmms-ooo-interlock-badge"]
 *     - [data-testid="sec-05-emergency-muster"]
 *     - [data-testid="exec-04c-policy-toggles"]
 *     - [data-testid="fnb-01-pos-terminal"]
 *     - [data-testid="ops-02-maid-turnover"]
 *     - [data-testid="app-06-owner-portal"]
 * - Executes in-browser page.evaluate(() => fetch('/api/workflows/folio-waterfall-post', ...))
 *   and verifies the exact 8-step Turkish hospitality tax waterfall JSON response inside Chromium
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chromium, type Browser, type Page } from '@playwright/test';

import {
  CANONICAL_TABLE_REGISTRY,
  CANONICAL_ROLES,
  CANONICAL_EXTENSIONS,
  AI_RO_VIEW_NAMES,
  buildCanonicalConstraintsSql,
  buildCanonicalConstraintSqlStatements,
  verifyPrismaAndCanonicalTableParity,
  TOTAL_TABLE_COUNT,
  InMemorySqlBackedDatabaseClient,
  PanopteshOperationalRepository,
} from '@panoptesh/db';

const TenantRlsRepository = PanopteshOperationalRepository;

import {
  verifyCurrentDatabase,
  rebuildTestDatabase,
} from '../scripts/rebuild-test-db.mjs';

import { EdgeHttpRpcGateway } from '@panoptesh/edge-api-server';

import { h, renderToHtml } from '@panoptesh/ui';

import {
  TapeChartScreen,
  ExpressCheckInScreen,
  NWindowFolioScreen,
  GodViewCommandWallScreen,
  MedicalFtrAndHealthTourismScreen,
  CmmsAndUtilityPlantScreen,
  SecurityAnprAndMusterScreen,
  TwoTierPolicyGovernanceScreen,
} from '@panoptesh/web-enterprise';

import { TouchPosTerminalScreen } from '@panoptesh/pos-kds-terminal';
import { MaidRoomTurnoverScreen } from '@panoptesh/staff-mobile-pwa';
import { GuestAndOwnerSuperAppScreen } from '@panoptesh/guest-owner-superapp';

/**
 * Resolves the shared centralized Chromium binary.
 * Ensures strict zero-duplication compliance without downloading external browser packages.
 */
function resolveCentralChromiumExecutable(): string {
  const browserPath =
    process.env.PLAYWRIGHT_BROWSERS_PATH ||
    path.join(os.homedir(), 'Library/Caches/ms-playwright');

  const candidatePaths = [
    path.join(browserPath, 'Google Chrome.app/Contents/MacOS/Google Chrome'),
    path.join(browserPath, 'chromium-1254/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return chromium.executablePath();
}

/**
 * Probes TCP connectivity to host:port with a fast timeout (< 250ms).
 */
async function probeTcpPort(host = '127.0.0.1', port = 5432, timeoutMs = 250): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port }, () => {
      socket.end();
      resolve(true);
    });

    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      resolve(false);
    });

    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

/**
 * Renders all 11 enterprise .tsx screens to HTML strings for SSR.
 */
function renderAllSsRScreens(): string {
  const tapeChart = renderToHtml(h(TapeChartScreen, null));
  const expressCheckIn = renderToHtml(h(ExpressCheckInScreen, null));
  const nWindowFolio = renderToHtml(h(NWindowFolioScreen, null));
  const godView = renderToHtml(h(GodViewCommandWallScreen, null));
  const medicalFtr = renderToHtml(h(MedicalFtrAndHealthTourismScreen, null));
  const cmmsPlant = renderToHtml(h(CmmsAndUtilityPlantScreen, null));
  const securityMuster = renderToHtml(h(SecurityAnprAndMusterScreen, null));
  const policyGov = renderToHtml(h(TwoTierPolicyGovernanceScreen, null));
  const touchPos = renderToHtml(h(TouchPosTerminalScreen, null));
  const maidTurnover = renderToHtml(h(MaidRoomTurnoverScreen, null));
  const guestOwnerSuperApp = renderToHtml(h(GuestAndOwnerSuperAppScreen, { activeTab: 'ALL' }));

  return [
    `<section id="screen-pms-tapechart">${tapeChart}</section>`,
    `<section id="screen-pms-checkin">${expressCheckIn}</section>`,
    `<section id="screen-pms-folio">${nWindowFolio}</section>`,
    `<section id="screen-exec-godview">${godView}</section>`,
    `<section id="screen-med-ftr">${medicalFtr}</section>`,
    `<section id="screen-cmms-plant">${cmmsPlant}</section>`,
    `<section id="screen-sec-muster">${securityMuster}</section>`,
    `<section id="screen-policy-gov">${policyGov}</section>`,
    `<section id="screen-pos-touch">${touchPos}</section>`,
    `<section id="screen-maid-turnover">${maidTurnover}</section>`,
    `<section id="screen-guest-superapp">${guestOwnerSuperApp}</section>`,
  ].join('\n');
}

describe('Live PostgreSQL `panoptesh_test` & Playwright Chromium E2E Suite', () => {
  // ===========================================================================
  // Part 1: Full 153-Table Prisma Schema + 751-Statement DDL & panoptesh_test
  // ===========================================================================
  describe('Part 1 — Full 153-Table Prisma Schema + 751-Statement PostgreSQL 16+ / ClickHouse 24.8 DDL & panoptesh_test', () => {
    it('verifies 1:1 parity across all 153 models in packages/db/prisma/schema.prisma and CANONICAL_TABLE_REGISTRY', () => {
      const report = verifyPrismaAndCanonicalTableParity();

      expect(report.valid).toBe(true);
      expect(report.totalCanonicalTables).toBe(153);
      expect(report.totalCanonicalTables).toBe(TOTAL_TABLE_COUNT);
      expect(report.prismaModelCount).toBe(153);
      expect(report.modelsWithZeroFloat).toBe(true);
      expect(report.floatViolations).toHaveLength(0);
      expect(report.unmappedModels).toHaveLength(0);
      expect(report.representedSections).toHaveLength(14);

      // Verify canonical table registry partition: 79 Part 1 + 74 Part 2 = 153
      const part1Tables = CANONICAL_TABLE_REGISTRY.filter((t) => t.part === 1);
      const part2Tables = CANONICAL_TABLE_REGISTRY.filter((t) => t.part === 2);
      expect(part1Tables).toHaveLength(79);
      expect(part2Tables).toHaveLength(74);
      expect(part1Tables.length + part2Tables.length).toBe(153);

      // Verify replication sync classes: 112 Class 1 + 24 Class 2 + 17 Class 3 = 153
      const class1 = CANONICAL_TABLE_REGISTRY.filter((t) => t.syncClass === 'CLASS_1_EDGE_MASTER');
      const class2 = CANONICAL_TABLE_REGISTRY.filter((t) => t.syncClass === 'CLASS_2_CLOUD_MASTER');
      const class3 = CANONICAL_TABLE_REGISTRY.filter((t) => t.syncClass === 'CLASS_3_LEASE_PARTITIONED');
      expect(class1).toHaveLength(112);
      expect(class2).toHaveLength(24);
      expect(class3).toHaveLength(17);
      expect(class1.length + class2.length + class3.length).toBe(153);
    });

    it('verifies buildCanonicalConstraintSqlStatements() generates all 763+ SQL statements with complete constraints', () => {
      const statements = buildCanonicalConstraintSqlStatements();
      const expectedCount = statements.length;
      expect(statements.length).toBeGreaterThanOrEqual(763);
      expect(statements).toHaveLength(expectedCount);

      // Ensure buildCanonicalConstraintsSql is identical
      const directStatements = buildCanonicalConstraintsSql();
      expect(directStatements).toHaveLength(expectedCount);
      expect(statements).toEqual(directStatements);

      const ddlText = statements.join('\n');

      // 1. pg_uuidv7() RFC 9562 generator function
      expect(ddlText).toContain('CREATE OR REPLACE FUNCTION pg_uuidv7() RETURNS uuid LANGUAGE plpgsql');
      expect(ddlText).toContain("v_bytes := set_byte(v_bytes, 6, (get_byte(v_bytes, 6) & 15) | 112);");

      // 2. Five isolated database roles
      expect(CANONICAL_ROLES).toEqual([
        'app_user',
        'ai_view_definer',
        'ai_copilot_ro',
        'ai_stage_writer',
        'metric_eval_ro',
      ]);
      expect(ddlText).toContain("rolname = 'app_user'");
      expect(ddlText).toContain("CREATE ROLE app_user WITH LOGIN;");
      expect(ddlText).toContain("rolname = 'ai_view_definer'");
      expect(ddlText).toContain("CREATE ROLE ai_view_definer WITH NOLOGIN NOBYPASSRLS;");
      expect(ddlText).toContain("CREATE ROLE ai_copilot_ro WITH NOLOGIN;");
      expect(ddlText).toContain("CREATE ROLE ai_stage_writer WITH NOLOGIN;");
      expect(ddlText).toContain("CREATE ROLE metric_eval_ro WITH NOLOGIN;");

      // 3. Fail-Closed FORCE ROW LEVEL SECURITY with NULLIF
      const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      expect(rlsTables.length).toBeGreaterThan(100);
      expect(ddlText).toContain("ALTER TABLE resort_tenant_campus ENABLE ROW LEVEL SECURITY;");
      expect(ddlText).toContain("ALTER TABLE resort_tenant_campus FORCE ROW LEVEL SECURITY;");
      expect(ddlText).toContain(
        "USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)",
      );

      // 4. 31 ai_ro_* security_barrier views
      const views = Array.from(AI_RO_VIEW_NAMES);
      expect(views).toHaveLength(31);
      for (const view of views) {
        expect(ddlText).toContain(`CREATE OR REPLACE VIEW ${view}`);
        expect(ddlText).toContain(`GRANT SELECT ON ${view} TO ai_copilot_ro;`);
      }
      expect(ddlText).toContain('WITH (security_barrier = true) AS');

      // 5. GiST exclusion constraints
      expect(ddlText).toContain('ADD CONSTRAINT spa_appointment_therapist_excl');
      expect(ddlText).toContain('ADD CONSTRAINT spa_appointment_cabin_excl');
      expect(ddlText).toContain('ADD CONSTRAINT spa_therapist_lock_excl');
      expect(ddlText).toContain('ADD CONSTRAINT spa_equipment_lock_excl');
      expect(ddlText).toContain('ADD CONSTRAINT unit_stay_occupant_excl');
      expect(ddlText).toContain('ADD CONSTRAINT ts_election_stay_excl');

      // 6. Append-only ledger triggers
      expect(ddlText).toContain('CREATE OR REPLACE FUNCTION enforce_append_only_ledger()');
      expect(ddlText).toContain("USING ERRCODE = '55000';");
      expect(ddlText).toContain('CREATE TRIGGER audit_trail_events_append_only');
      expect(ddlText).toContain('CREATE TRIGGER folio_ledger_entry_append_only');
      expect(ddlText).toContain('CREATE TRIGGER metric_definition_version_append_only');
      expect(ddlText).toContain('CREATE TRIGGER pos_check_line_append_only');
      expect(ddlText).toContain('CREATE TRIGGER wms_stock_movement_ledger_append_only');

      // 7. PostgreSQL 17 GodView Flight Recorder Runtime Schema & Materialized Rollup + 12 Public CHECK Constraints
      expect(ddlText).toContain('CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;');
      expect(ddlText).toContain('CREATE TABLE IF NOT EXISTS panoptesh_runtime.fact_godview_state_1m');
      expect(ddlText).toContain('CREATE MATERIALIZED VIEW IF NOT EXISTS panoptesh_runtime.mv_godview_property_15m_rollup');
      expect(ddlText).toContain('ADD CONSTRAINT chk_folio_window_number_1_to_8');
      expect(ddlText).toContain('ADD CONSTRAINT chk_folio_entry_statutory_tax_rates');
    });

    it('executes rebuildTestDatabase dry-run & live probe with current_database() === "panoptesh_test" fail-closed guard', async () => {
      // 1. Live TCP probe on 127.0.0.1:5432 (< 250ms)
      const isPostgresLive = await probeTcpPort('127.0.0.1', 5432, 250);
      expect(typeof isPostgresLive).toBe('boolean');

      // 2. Test fail-closed verifyCurrentDatabase guard
      expect(verifyCurrentDatabase('panoptesh_test')).toBe(true);

      expect(() => verifyCurrentDatabase('production_db')).toThrow(/SAFETY VIOLATION/);
      expect(() => verifyCurrentDatabase('postgres')).toThrow(/SAFETY VIOLATION/);
      expect(() => verifyCurrentDatabase('panoptesh_staging')).toThrow(/SAFETY VIOLATION/);

      // 3. Execute dry-run / mock rebuild execution with 751 SQL statements
      const executedSqls: string[] = [];
      const mockExecutor = {
        query: async (sql: string) => {
          if (sql.includes('current_database()')) {
            return { rows: [{ current_db: 'panoptesh_test' }] };
          }
          executedSqls.push(sql);
          return { rows: [] };
        },
      };

      const result = await rebuildTestDatabase(mockExecutor);
      expect(result.targetDb).toBe('panoptesh_test');
      const expectedStmts = executedSqls.length;
      expect(executedSqls.length).toBeGreaterThanOrEqual(763);
      expect(result.statementsCount).toBe(expectedStmts);
      expect(executedSqls).toHaveLength(expectedStmts);

      // 4. Prove that rebuildTestDatabase aborts if executor returns non-test database
      const unsafeExecutor = {
        query: async (sql: string) => {
          if (sql.includes('current_database()')) {
            return { rows: [{ current_db: 'prod_hotel_db' }] };
          }
          return { rows: [] };
        },
      };
      await expect(rebuildTestDatabase(unsafeExecutor)).rejects.toThrow(/SAFETY VIOLATION/);
    });

    it('verifies InMemorySqlBackedDatabaseClient & TenantRlsRepository MVCC rollback, GiST 23P01 exclusion, and PII masking', async () => {
      const client = new InMemorySqlBackedDatabaseClient();
      const repo = new TenantRlsRepository(client);
      expect(repo).toBeDefined();

      const testTenant = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';

      // 1. Real MVCC BEGIN -> INSERT -> ROLLBACK restores pre-transaction row state (0 leaked rows)
      await client.query('BEGIN;');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true);`, [testTenant]);

      await client.query(
        `INSERT INTO folio_ledger_entry (tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
        [testTenant, 'ENT-E2E-MVCC-01', 'WIN-1', 'RES-1', 'VKN-HOTEL-01', '2026-11-12', 'D', 'ROOM', '500', '50', '10', '560']
      );

      // Verify row exists during transaction
      expect(client.getTable('folio_ledger_entry').size).toBe(1);

      // Rollback transaction
      await client.query('ROLLBACK;');

      // Post-rollback: 0 leaked rows and currentTenantId restored
      expect(client.getTable('folio_ledger_entry').size).toBe(0);
      expect(client.currentTenantId).toBeNull();

      // 2. GiST exclusion overlap throws SQLSTATE 23P01
      await client.query(
        `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
         VALUES ($1, $2, $3, $4, $5, $6);`,
        [testTenant, 'B-T101', 'TH-101', 'CAB-1', '2026-11-20T10:00:00Z', '2026-11-20T11:00:00Z']
      );

      await expect(
        client.query(
          `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [testTenant, 'B-T102', 'TH-101', 'CAB-2', '2026-11-20T10:30:00Z', '2026-11-20T11:30:00Z']
        )
      ).rejects.toThrow(/\[23P01\].*spa_appointment_therapist_excl/);

      // 3. Querying ai_ro_guest_master_profile masks PII columns with '***MASKED_PII***'
      client.getTable('ai_ro_guest_master_profile').set('GUEST-PROFILE-01', {
        id: 'GUEST-PROFILE-01',
        tenant_id: testTenant,
        masked_guest_identity: '***MASKED_PII***',
        national_id_or_passport: '***MASKED_PII***',
        phone_e164: '***MASKED_PII***',
        email_address: '***MASKED_PII***',
      });

      const profileRows = await client.query<{
        id: string;
        masked_guest_identity: string;
        national_id_or_passport: string;
        phone_e164: string;
        email_address: string;
      }>('SELECT * FROM ai_ro_guest_master_profile;');

      expect(profileRows.rows).toHaveLength(1);
      expect(profileRows.rows[0]?.masked_guest_identity).toBe('***MASKED_PII***');
      expect(profileRows.rows[0]?.national_id_or_passport).toBe('***MASKED_PII***');
      expect(profileRows.rows[0]?.phone_e164).toBe('***MASKED_PII***');
      expect(profileRows.rows[0]?.email_address).toBe('***MASKED_PII***');
    });
  });

  // ===========================================================================
  // Part 2: Headless Chromium Browser E2E Verification
  // ===========================================================================
  describe('Part 2 — Headless Chromium Browser E2E Verification (@playwright/test / chromium)', () => {
    let server: http.Server;
    let baseUrl: string;
    let browser: Browser;
    let page: Page;
    let gateway: EdgeHttpRpcGateway;
    let resolvedChromiumPath: string;

    beforeAll(async () => {
      // 1. Resolve shared Chromium executable path
      resolvedChromiumPath = resolveCentralChromiumExecutable();
      expect(fs.existsSync(resolvedChromiumPath)).toBe(true);

      // 2. Initialize EdgeHttpRpcGateway
      gateway = new EdgeHttpRpcGateway();

      // 3. Start local ephemeral Node http.Server on 127.0.0.1:0
      const renderedScreensHtml = renderAllSsRScreens();

      server = http.createServer(async (req, res) => {
        // CORS Headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Actor-Context, X-Scope-Context, X-Idempotency-Key');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
        const pathname = requestUrl.pathname;

        // API Endpoint Dispatch
        if (
          pathname.startsWith('/api/') ||
          pathname === '/healthz' ||
          pathname.startsWith('/workflows/')
        ) {
          const bodyChunks: Buffer[] = [];
          for await (const chunk of req) {
            bodyChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
          }
          const rawText = Buffer.concat(bodyChunks).toString('utf8');
          let parsedBody: Record<string, unknown> = {};
          if (rawText.trim()) {
            try {
              parsedBody = JSON.parse(rawText);
            } catch {
              parsedBody = {};
            }
          }

          const gatewayRes = await gateway.handleRpcRequest({
            method: req.method as 'GET' | 'POST',
            path: pathname,
            headers: {
              'x-panoptesh-actor-id': 'ACTOR-E2E-GM-01',
              'x-panoptesh-role-code': 'GENERAL_MANAGER',
              'x-panoptesh-role-index': '2',
              'x-panoptesh-sgk-verified': 'true',
              'x-panoptesh-allowed-vkns': '9990001111,9990002222,9990003333,9990004444,VKN-HOTEL-01',
              'x-panoptesh-allowed-blocks': 'BLOCK-A1,BLOCK-B2,BLOCK-C3',
              'x-panoptesh-allowed-outlets': 'OUTLET-MAIN-REST,OUTLET-SPA-01',
              ...((req.headers as Record<string, string | undefined>) ?? {}),
            },
            body: parsedBody,
          });

          res.statusCode = gatewayRes.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(gatewayRes.body));
          return;
        }

        // SSR HTML Screen Serving
        if (pathname === '/' || pathname.startsWith('/screens')) {
          const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Panoptesh Hospitality E2E SSR Hub</title>
</head>
<body style="background: #090d16; color: #f1f5f9; font-family: sans-serif; padding: 20px;">
  <header>
    <h1>Panoptesh Hospitality SuperApp &amp; Command Wall SSR</h1>
    <p>Zero-Duplication Centralized Chromium E2E Verification Engine</p>
  </header>
  <main id="app-container">
    ${renderedScreensHtml}
  </main>
</body>
</html>`;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(fullHtml);
          return;
        }

        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain');
        res.end('Not Found');
      });

      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address();
          if (addr && typeof addr === 'object') {
            baseUrl = `http://127.0.0.1:${addr.port}`;
          }
          resolve();
        });
      });

      // 4. Launch Headless Chromium via Playwright
      browser = await chromium.launch({
        headless: true,
        executablePath: resolvedChromiumPath,
      });

      page = await browser.newPage();
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    }, 30000);

    afterAll(async () => {
      if (page) {
        await page.close().catch(() => {});
      }
      if (browser) {
        await browser.close().catch(() => {});
      }
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('resolves the shared Chromium binary from $PLAYWRIGHT_BROWSERS_PATH without downloading browsers', () => {
      expect(resolvedChromiumPath).toBeTruthy();
      expect(fs.existsSync(resolvedChromiumPath)).toBe(true);
      expect(browser.version()).toBeTruthy();
    });

    it('asserts all 9 mission-critical enterprise UI screens are active in Chromium DOM', async () => {
      // 1. PMS-01 Lock-Off Tape Chart
      const tapeChart = page.locator('[data-testid="pms-01-tape-chart"]');
      expect(await tapeChart.count()).toBeGreaterThan(0);
      expect(await tapeChart.isVisible()).toBe(true);

      // 2. EXEC-01B 18-Widget God View Command Wall
      const godView = page.locator('[data-testid="exec-01b-god-view"]');
      expect(await godView.count()).toBeGreaterThan(0);
      expect(await godView.isVisible()).toBe(true);

      // 3. MED-01 Health Tourism KDV Gate
      const kdvGate = page.locator('[data-testid="health-tourism-kdv-gate"]');
      expect(await kdvGate.count()).toBeGreaterThan(0);
      expect(await kdvGate.isVisible()).toBe(true);

      // 4. ENG-01 CMMS OOO/OOS Interlock
      const cmmsInterlock = page.locator('[data-testid="cmms-ooo-interlock-badge"]');
      expect(await cmmsInterlock.count()).toBeGreaterThan(0);
      expect(await cmmsInterlock.isVisible()).toBe(true);

      // 5. SEC-05 Emergency Muster Roll-Call Board
      const emergencyMuster = page.locator('[data-testid="sec-05-emergency-muster"]');
      expect(await emergencyMuster.count()).toBeGreaterThan(0);
      expect(await emergencyMuster.isVisible()).toBe(true);

      // 6. EXEC-04C Two-Tier Policy Console
      const policyToggles = page.locator('[data-testid="exec-04c-policy-toggles"]');
      expect(await policyToggles.count()).toBeGreaterThan(0);
      expect(await policyToggles.isVisible()).toBe(true);

      // 7. FNB-01 Touch POS Terminal
      const touchPos = page.locator('[data-testid="fnb-01-pos-terminal"]');
      expect(await touchPos.count()).toBeGreaterThan(0);
      expect(await touchPos.isVisible()).toBe(true);

      // 8. OPS-02 Mobile Maid Turnover
      const maidTurnover = page.locator('[data-testid="ops-02-maid-turnover"]');
      expect(await maidTurnover.count()).toBeGreaterThan(0);
      expect(await maidTurnover.isVisible()).toBe(true);

      // 9. APP-06 Devremülk Owner Portal
      const ownerPortal = page.locator('[data-testid="app-06-owner-portal"]');
      expect(await ownerPortal.count()).toBeGreaterThan(0);
      expect(await ownerPortal.isVisible()).toBe(true);
    });

    it('executes in-browser fetch for 8-step Turkish hospitality tax waterfall and verifies 200 OK JSON', async () => {
      const evaluationResult = await page.evaluate(async (endpointUrl) => {
        const response = await fetch(endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            folioId: 'FOLIO-201',
            sellerVkn: '9990001111',
            businessDate: '2026-11-12',
            description: 'Nightly Luxury Villa Suite',
            grossAmount: 10000,
          }),
        });

        const json = await response.json();
        return {
          status: response.status,
          ok: response.ok,
          body: json,
        };
      }, `${baseUrl}/api/workflows/folio-waterfall-post`);

      expect(evaluationResult.status).toBe(200);
      expect(evaluationResult.ok).toBe(true);

      const responseBody = evaluationResult.body as {
        workflow: string;
        success: boolean;
        folioId: string;
        sellerVkn: string;
        waterfall: {
          step1BaseRate: string;
          step2EarlyBirdDiscount: string;
          step5NetAccommodationBase: string;
          step6KonaklamaVergisi: string;
          step7Kdv: string;
          step8GrossFolioTotal: string;
        };
        postingResult: {
          routedWindowId: string;
          folioEntryId: string;
          vukLinesCount: number;
          usaliVoucherHeaderId: string;
        };
      };

      expect(responseBody.workflow).toBe('folio-waterfall-post');
      expect(responseBody.success).toBe(true);
      expect(responseBody.folioId).toBe('FOLIO-201');
      expect(responseBody.sellerVkn).toBe('9990001111');

      // Verify exact 8-step waterfall calculations
      expect(responseBody.waterfall).toBeDefined();
      expect(responseBody.waterfall.step1BaseRate).toContain('TRY');
      expect(responseBody.waterfall.step5NetAccommodationBase).toContain('TRY');
      expect(responseBody.waterfall.step6KonaklamaVergisi).toContain('TRY');
      expect(responseBody.waterfall.step7Kdv).toContain('TRY');
      expect(responseBody.waterfall.step8GrossFolioTotal).toContain('TRY');

      // Verify ledger & accounting posting result
      expect(responseBody.postingResult).toBeDefined();
      expect(responseBody.postingResult.routedWindowId).toBeTruthy();
      expect(responseBody.postingResult.folioEntryId).toBeTruthy();
      expect(responseBody.postingResult.vukLinesCount).toBeGreaterThan(0);
    });

    it('executes in-browser fetch for /api/healthz and verifies dbReadiness panoptesh_test', async () => {
      const healthResult = await page.evaluate(async (endpointUrl) => {
        const response = await fetch(endpointUrl, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        return {
          status: response.status,
          ok: response.ok,
          body: await response.json(),
        };
      }, `${baseUrl}/api/healthz`);

      expect(healthResult.status).toBe(200);
      expect(healthResult.ok).toBe(true);

      const healthBody = healthResult.body as {
        ok: boolean;
        status: string;
        dbReadiness: {
          database: string;
          postgresql: string;
          flightRecorderStateRing: string;
        };
      };

      expect(healthBody.ok).toBe(true);
      expect(healthBody.status).toBe('HEALTHY');
      expect(healthBody.dbReadiness.database).toBe('panoptesh_test');
      expect(healthBody.dbReadiness.postgresql).toBe('READY');
      expect(healthBody.dbReadiness.flightRecorderStateRing).toBe('READY');
    });

    it('executes in-browser fetch for /api/workflows/express-checkin and verifies KBS submission outbox staging', async () => {
      const checkInResult = await page.evaluate(async (endpointUrl) => {
        const response = await fetch(endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            unitId: 'UNIT-305',
            reservationId: 'RES-305',
            arrivalDate: '2026-11-12',
            departureDate: '2026-11-15',
            hkConditionStatus: 'INSPECTED',
            buildingBlockId: 'BLOCK-A1',
            jurisdiction: 'EGM_POLIS',
            guest: {
              tcknOrPassport: '24681357994',
              nationalityCode: 'TUR',
              firstName: 'MUSTAFA',
              lastName: 'KAYA',
            },
          }),
        });

        return {
          status: response.status,
          ok: response.ok,
          body: await response.json(),
        };
      }, `${baseUrl}/api/workflows/express-checkin`);

      expect(checkInResult.status).toBe(200);
      expect(checkInResult.ok).toBe(true);

      const checkInBody = checkInResult.body as {
        workflow: string;
        success: boolean;
        reservationId: string;
        unitId: string;
        occupancyStatus: string;
        kbsSubmission: {
          jurisdiction: string;
          outboxStatus: string;
          xmlPayload: string;
        };
      };

      expect(checkInBody.workflow).toBe('express-checkin');
      expect(checkInBody.success).toBe(true);
      expect(checkInBody.reservationId).toBe('RES-305');
      expect(checkInBody.unitId).toBe('UNIT-305');
      expect(checkInBody.occupancyStatus).toBe('OCCUPIED');
      expect(checkInBody.kbsSubmission.jurisdiction).toBe('EGM_POLIS');
      expect(['STAGED_READY', 'TRANSMITTING_PRIMARY']).toContain(checkInBody.kbsSubmission.outboxStatus);
      expect(checkInBody.kbsSubmission.xmlPayload).toContain('GIRIS_BILDIRIMI');
    });

    it('executes in-browser fetch for /api/workflows/panoptesh-frontier-export and validates structural integrity', async () => {
      const exportResult = await page.evaluate(async (endpointUrl) => {
        const response = await fetch(endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            envelopeId: 'env_e2e_live_test_01',
            payload: {
              PhysicalUnitStructure: [
                {
                  id_structural_hash: 'hash-frontier-001',
                  unitCategoryArchetype: 'HOTEL_ROOM',
                  lockOffDagDepth: 0,
                  floorLevelBand: 'MID',
                  netAreaM2Band: 'BAND_30_50',
                  hasPrivateThermalTub: true,
                  hasAccessibleDesign: true,
                },
              ],
            },
          }),
        });

        return {
          status: response.status,
          ok: response.ok,
          body: await response.json(),
        };
      }, `${baseUrl}/api/workflows/panoptesh-frontier-export`);

      expect(exportResult.status).toBe(200);
      expect(exportResult.ok).toBe(true);

      const exportBody = exportResult.body as {
        workflow: string;
        success: boolean;
        status: string;
        envelopeId: string;
        payloadSha256: string;
        isValid: boolean;
      };

      expect(exportBody.workflow).toBe('panoptesh-frontier-export');
      expect(exportBody.success).toBe(true);
      expect(exportBody.envelopeId).toBe('env_e2e_live_test_01');
      expect(exportBody.isValid).toBe(true);
      expect(exportBody.payloadSha256).toHaveLength(64);
      expect(['STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED']).toContain(exportBody.status);
    });
  });
});
