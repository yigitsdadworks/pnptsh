import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from '@playwright/test';
import {
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  insertBalancedFolioDoubleEntryTx,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { selectTargetServer } from '../api/index.mjs';
import {
  createPanopteshPortalServer,
  type PanopteshPortalServer,
} from '../apps/web-enterprise/src/portal-server.js';
import { refreshLivePgSnapshot } from '../apps/web-enterprise/src/live-pg-cache.js';
import {
  createPosKdsTerminalServer,
  type PosKdsTerminalServer,
} from '../apps/pos-kds-terminal/src/pos-kds-server.js';
import {
  createStaffMobilePwaServer,
  type StaffMobilePwaServer,
} from '../apps/staff-mobile-pwa/src/staff-pwa-server.js';
import {
  createGuestOwnerSuperAppServer,
  upsertOwnerCredentialAsync,
  type GuestOwnerSuperAppServer,
} from '../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET =
  process.env['PANOPTESH_SESSION_HMAC_SECRET'] ||
  'wave6-sprint08-e2e-session-secret-64chars-testing-only-abcdef12';
const BRIDGE_SECRET =
  process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] ||
  'wave6-sprint08-e2e-bridge-secret-64chars-testing-only-abcdef123';

function resolvePreinstalledChromiumExecutable(): string | undefined {
  const browsersPath =
    process.env['PLAYWRIGHT_BROWSERS_PATH'] ||
    path.join(process.env['HOME'] || '/tmp', 'Library/Caches/ms-playwright');
  const candidates: string[] = [
    path.join(browsersPath, 'Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  if (fs.existsSync(browsersPath)) {
    for (const entry of fs.readdirSync(browsersPath)) {
      if (entry.startsWith('chromium_headless_shell-')) {
        candidates.push(
          path.join(browsersPath, entry, 'chrome-headless-shell-mac-x64/chrome-headless-shell'),
          path.join(browsersPath, entry, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'),
          path.join(browsersPath, entry, 'chrome-headless-shell-linux/chrome-headless-shell'),
        );
      } else if (entry.startsWith('chromium-')) {
        candidates.push(
          path.join(browsersPath, entry, 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
          path.join(browsersPath, entry, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
          path.join(browsersPath, entry, 'chrome-linux/chrome'),
        );
      }
    }
  }
  return candidates.find((p) => fs.existsSync(p));
}

describe('Wave-6 Sprint 08 — Live Playwright Chromium Full Shift Smoke Certification (Zero Page Errors)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 12 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w6s08_${suf}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const sufUpper = suf.toUpperCase();
  const businessDate = new Date().toISOString().slice(0, 10);
  const stayDepartureDate = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  const walkinDepartureDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

  const gmUsername = `w6s08.gm.${suf}`;
  const gmPin = '842619';
  const gmBadgeHex = `BADGE${sufUpper.slice(0, 6)}`;
  let gmUserId = '';

  const unitWalkInId = crypto.randomUUID(); // 801: vacant inspected
  const unitOccupiedId = crypto.randomUUID(); // 802: occupied inspected -> moves to 803
  const unitMoveTargetId = crypto.randomUUID(); // 803: vacant inspected
  const unitOooTargetId = crypto.randomUUID(); // 804: vacant inspected (CMMS OOO)
  const unitHkDirtyId = crypto.randomUUID(); // 805: vacant dirty (/hk)

  const guestProfileId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();
  const stayId = crypto.randomUUID();
  const folioW1Id = crypto.randomUUID();
  const folioW2Id = crypto.randomUUID();
  const pnrCode = `PNR-W608-${sufUpper.slice(0, 5)}`;

  // Multi-deed co-owner fixtures
  const ownerProfileId = crypto.randomUUID();
  const ownerId = `OWN_${sufUpper}`;
  const ownerPassword = `PanoptesOwner!${sufUpper}`;
  const deed1Id = crypto.randomUUID();
  const deed2Id = crypto.randomUUID();
  const deed1No = `TS-D1-${sufUpper}`;
  const deed2No = `TS-D2-${sufUpper}`;
  const aidat1Id = crypto.randomUUID();

  let portalServer: PanopteshPortalServer | null = null;
  let posKdsServer: PosKdsTerminalServer | null = null;
  let staffPwaServer: StaffMobilePwaServer | null = null;
  let guestSuperAppServer: GuestOwnerSuperAppServer | null = null;
  let unifiedServer: http.Server | null = null;
  let baseUrl = '';
  let browser: Browser | null = null;

  const savedEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    for (const k of [
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_BRIDGE_HMAC_SECRET',
      'PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
    process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] = BRIDGE_SECRET;
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';

    // Seed real PostgreSQL 17.11 fixtures under dedicated tenantUuid
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantUuid, businessDate);
      await client.query(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = $2::date,
                campus_code = $3,
                campus_name = $4
          WHERE tenant_id = $1::uuid`,
        [tenantUuid, businessDate, `W6S08_${sufUpper}`, `Wave6 Sprint08 Resort ${sufUpper}`],
      );

      // 5 distinct physical units for PMS-01 walk-in, stay+move, CMMS OOO, and /hk
      const unitSeeds: Array<[string, string, string, string]> = [
        [unitWalkInId, '801', 'VACANT', 'INSPECTED'],
        [unitOccupiedId, '802', 'OCCUPIED', 'INSPECTED'],
        [unitMoveTargetId, '803', 'VACANT', 'INSPECTED'],
        [unitOooTargetId, '804', 'VACANT', 'INSPECTED'],
        [unitHkDirtyId, '805', 'VACANT', 'DIRTY'],
      ];
      for (const [uid, num, fo, hk] of unitSeeds) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, seller_vkn_id, block_id, category_id, unit_number,
             floor_number, hk_section_code, fo_occupancy_status, hk_condition_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6,
             8, 'SEC-8', $7, $8
           )`,
          [uid, tenantUuid, baseline.vknUuid, baseline.blockUuid, baseline.categoryUuid, num, fo, hk],
        );
      }

      // Seed daily BAR rate grid across 0..5 days so Walk-In & Reservation pricing resolve cleanly from PG
      const rpRes = await client.query<{ rate_plan_id: string }>(
        `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      for (const rpRow of rpRes.rows) {
        for (let d = 0; d <= 5; d++) {
          const stayDateStr = new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
          await client.query(
            `INSERT INTO public.rms_daily_rate_restriction_grid (
               tenant_id, rate_plan_id, category_id, stay_date,
               single_rate, double_rate, extra_adult_rate, bid_hurdle_price,
               stop_sell, closed_to_arrival_cta, closed_to_departure_ctd, min_los_nights, max_los_nights
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::date,
               2500.00, 3200.00, 900.00, 0.00,
               false, false, false, 1, 30
             )
             ON CONFLICT (rate_plan_id, category_id, stay_date) DO UPDATE SET
               single_rate = EXCLUDED.single_rate,
               double_rate = EXCLUDED.double_rate`,
            [tenantUuid, rpRow.rate_plan_id, baseline.categoryUuid, stayDateStr],
          );
        }
      }

      // Guest profile + checked-in reservation + 2 folio windows + balanced room charge ledger rows
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name, birth_date, gender
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', '41234567890',
           'TR', 'Ayse', 'Yilmaz', '1988-04-12'::date, 'F'
         )`,
        [guestProfileId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date,
           reservation_status, no_post_flag
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT_WEB', $7::date, $8::date,
           'CHECKED_IN', false
         )`,
        [
          reservationId,
          tenantUuid,
          pnrCode,
          guestProfileId,
          baseline.categoryUuid,
          unitOccupiedId,
          businessDate,
          stayDepartureDate,
        ],
      );

      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_EXTRAS', $4::uuid, 'OPEN'),
           ($5::uuid, $2::uuid, $3::uuid, 2, 'INCIDENTALS', $4::uuid, 'OPEN')`,
        [folioW1Id, tenantUuid, reservationId, baseline.vknUuid, folioW2Id],
      );

      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           target_folio_window_id, occupant_status, business_date
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
           $7::uuid, $8::uuid, $5::date, $6::date,
           $9::uuid, 'IN_HOUSE', $5::date
         )`,
        [
          stayId,
          tenantUuid,
          baseline.vknUuid,
          unitOccupiedId,
          businessDate,
          stayDepartureDate,
          reservationId,
          guestProfileId,
          folioW1Id,
        ],
      );

      await insertBalancedFolioDoubleEntryTx(client, baseline, {
        businessDate,
        netAmountTry: '1000.00',
        kdvRatePct: 10,
        kdvAmountTry: '100.00',
        konaklamaRatePct: 2,
        konaklamaAmountTry: '20.00',
        grossAmountTry: '1120.00',
        unitId: unitOccupiedId,
        folioWindowId: folioW1Id,
        sellerVknId: baseline.vknUuid,
        stayId,
        debitLeg: {
          trxCode: 'ROOM_NIGHT_ACCRUAL',
          usaliScheduleCode: 'ROOMS',
          logoGlAccountCode: '120.01.001',
          transactionGroup: 'ACCOMMODATION',
          isRevenue: false,
        },
        creditLeg: {
          trxCode: 'ROOM_REVENUE',
          usaliScheduleCode: 'ROOMS',
          logoGlAccountCode: '600.01.001',
          transactionGroup: 'ACCOMMODATION',
          isRevenue: true,
        },
      });

      // HK dirty task for unit 805 (/hk)
      await client.query(
        `INSERT INTO public.hk_room_cleaning_task (
           tenant_id, seller_vkn_id, unit_id, business_date, task_type,
           effort_credits, queue_position_order, task_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, 'CHECKOUT_CLEAN',
           1.50, 1, 'QUEUED'
         )`,
        [tenantUuid, baseline.vknUuid, unitHkDirtyId, businessDate],
      );

      // POS tables & PLUs (/pos + /kds)
      await client.query(
        `INSERT INTO public.pos_dining_table (
           table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'T-01', 4, 'VACANT'
         )
         ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
        [toDeterministicUuid(`pos_table:${tenantUuid}`, 'T-01'), tenantUuid, baseline.profitCenterUuid],
      );

      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'Termal Kuzu Sis', 'HOT_LINE',
           600.00, 'KDV_ROOM_FNB', false, false
         )`,
        [toDeterministicUuid(`plu:${tenantUuid}`, `PLU-GRILL-${sufUpper}`), tenantUuid, baseline.profitCenterUuid, `PLU-GRILL-${sufUpper}`],
      );

      // Co-owner golden profile + 2 deed contracts + open Aidat ledger
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', '51234567892',
           'TR', 'Mustafa', 'Karahan'
         )`,
        [ownerProfileId, tenantUuid],
      );

      for (const [cid, cno, uid, periodNo, price] of [
        [deed1Id, deed1No, unitOooTargetId, 11, '550000.00'],
        [deed2Id, deed2No, unitMoveTargetId, 22, '650000.00'],
      ] as const) {
        await client.query(
          `INSERT INTO public.timeshare_deed_contract (
             ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
             annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
             period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
             signed_at, handwritten_ack_verified, cooling_off_ends_at, contract_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
             $6, 15, 1, 24, 1, 1, $7::uuid, $8::numeric(18,2),
             NOW() - INTERVAL '45 days', true, NOW() - INTERVAL '31 days', 'VERIFIED_OFFICIAL'
           )`,
          [cid, tenantUuid, baseline.vknUuid, cno, uid, periodNo, ownerProfileId, price],
        );
      }

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
           principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date,
           4500.00, 0.00, 0.00, '2026-12', 'OPEN'
         )`,
        [aidat1Id, tenantUuid, baseline.vknUuid, baseline.hoaBudgetUuid, deed1Id, businessDate],
      );
    });

    const createdGm = await iamRepo.upsertStaffUser(tenantUuid, {
      username: gmUsername,
      fullName: 'Shift Certification GM',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      mifareBadgeUidHex: gmBadgeHex,
      pinCode: gmPin,
      supervisorOverrideCap: 50000,
      isActive: true,
    });
    gmUserId = createdGm.user_id;

    await upsertOwnerCredentialAsync(driver, {
      ownerId,
      tenantId: tenantUuid,
      profileId: ownerProfileId,
      fullName: 'Mustafa Karahan',
      email: `owner.${suf}@panoptesh.test`,
      tckn: '51234567892',
      phoneE164: '+905551112233',
      passwordPlaintext: ownerPassword,
      mustChangePassword: false,
    });

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: SESSION_SECRET,
      bridgeHmacSecret: BRIDGE_SECRET,
    });
    posKdsServer = createPosKdsTerminalServer({
      tenantId: tenantUuid,
      pgDriver: driver,
      sessionHmacSecret: SESSION_SECRET,
      bridgeHmacSecret: BRIDGE_SECRET,
    });
    staffPwaServer = createStaffMobilePwaServer({
      tenantId: tenantUuid,
      pgDriver: driver,
      sessionHmacSecret: SESSION_SECRET,
      bridgeHmacSecret: BRIDGE_SECRET,
    });
    guestSuperAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantUuid,
      pgDriver: driver,
      sessionHmacSecret: SESSION_SECRET,
      bridgeHmacSecret: BRIDGE_SECRET,
    });

    unifiedServer = http.createServer((req, res) => {
      const target = selectTargetServer(req.url || '/', {
        portalServer: portalServer!,
        posKdsServer: posKdsServer!,
        staffPwaServer: staffPwaServer!,
        guestSuperAppServer: guestSuperAppServer!,
      });
      target.emit('request', req, res);
    });

    await new Promise<void>((resolve) => {
      unifiedServer!.listen(0, '127.0.0.1', resolve);
    });
    const port = (unifiedServer.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    await refreshLivePgSnapshot(tenantUuid, true, 'full');

    const executablePath = resolvePreinstalledChromiumExecutable();
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      ...(executablePath ? { executablePath } : {}),
    });
  }, 60_000);

  afterAll(async () => {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (unifiedServer) {
      await new Promise<void>((resolve) => unifiedServer!.close(() => resolve()));
    }
    try {
      await driver.query(`DELETE FROM panoptesh_iam.owner_credential WHERE owner_id = $1`, [ownerId]);
      await driver.withTransaction(async (client) => {
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantUuid]);
      });
    } catch {
      // Best-effort tenant fixture cleanup
    }
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await driver.close();
  });

  it('exercises /login, PMS-01 (Walk-In + Room Move), PMS-05 (inline partial split), OPS-05/OPS-03 + /maintenance (CMMS OOO dates), /pos (discount + settle + KDS), /hk, and /owner-portal (multi-deed + 202 EFT) with 0 page errors', async () => {
    expect(browser).not.toBeNull();
    const staffCtx = await browser!.newContext({ viewport: { width: 1440, height: 1080 } });
    const page = await staffCtx.newPage();
    page.setDefaultTimeout(10_000);
    page.setDefaultNavigationTimeout(10_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      pageErrors.push(`STAFF_CTX: ${err.message}`);
    });

    // 1. /login — real PG iam_staff_user authentication
    await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="portal-login-form"]', { state: 'visible' });
    await page.fill('[data-testid="login-actor-input"]', gmUsername);
    await page.fill('[data-testid="login-badge-input"]', gmBadgeHex);
    await page.fill('[data-testid="login-pin-input"]', gmPin);
    const [loginResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/session/switch-badge') && r.request().method() === 'POST'),
      page.click('[data-testid="login-submit-btn"]'),
    ]);
    expect(loginResp.status()).toBe(200);
    await page.waitForURL((u) => u.searchParams.get('screen') === 'PMS-01' || u.pathname === '/', { timeout: 10_000 });

    // 2a. /?screen=PMS-01 — Walk-In Check-In onto vacant inspected unit 801
    await page.goto(`${baseUrl}/?screen=PMS-01`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="pms-01-tape-chart"]', { state: 'visible' });
    await page.click('[data-testid="pms-walk-in-checkin-btn"]');
    await page.waitForSelector('#panoptesh-walk-in-form', { state: 'visible' });
    await page.fill('#panoptesh-walkin-name', 'Kemal WalkInGuest');
    await page.fill('#panoptesh-walkin-tckn', '31234567894');
    await page.fill('#panoptesh-walkin-dob', '1991-06-15');
    await page.selectOption('#panoptesh-walkin-gender', 'M');
    await page.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel) as HTMLSelectElement | null;
        return Boolean(el && Array.from(el.options).some((o) => o.textContent?.includes('801') && o.value));
      },
      '#panoptesh-walkin-unit',
      { timeout: 10_000 },
    );
    const unit801Val = await page.locator('#panoptesh-walkin-unit').evaluate((el) => {
      const sel = el as HTMLSelectElement;
      const opt = Array.from(sel.options).find((o) => o.textContent?.includes('801') && o.value);
      return opt?.value || '';
    });
    expect(unit801Val).toBeTruthy();
    await page.selectOption('#panoptesh-walkin-unit', unit801Val);
    await page.fill('#panoptesh-walkin-departure', walkinDepartureDate);
    const [walkinResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/core-pms/walk-in') && r.request().method() === 'POST'),
      page.click('[data-testid="panoptesh-modal-confirm-btn"]'),
    ]);
    if (walkinResp.status() >= 300) {
      throw new Error(`walk-in status=${walkinResp.status()} body=${await walkinResp.text().catch(() => '')}`);
    }
    await page.waitForSelector('#panoptesh-walk-in-form', { state: 'detached' }).catch(() => {});
    await page.waitForLoadState('load').catch(() => {});

    // 2b. /?screen=PMS-01 — Room Move dropdown on checked-in unit 802 -> target unit 803
    await page.waitForSelector('[data-testid="pms-01-tape-chart"]', { state: 'visible' });
    const resBar = page.locator(`[data-testid^="tape-res-bar-802-"], [data-reservation-id="${pnrCode}"], [data-res-id="${reservationId}"]`).first();
    await resBar.waitFor({ state: 'visible' });
    await resBar.click();
    const moveSelect = page.locator('[data-testid="room-modal-move-target-select"]');
    await moveSelect.waitFor({ state: 'visible' });
    await page.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel) as HTMLSelectElement | null;
        return Boolean(el && Array.from(el.options).some((o) => o.textContent?.includes('803') && o.value));
      },
      '[data-testid="room-modal-move-target-select"]',
      { timeout: 10_000 },
    );
    const target803Val = await moveSelect.evaluate((el) => {
      const sel = el as HTMLSelectElement;
      const opt = Array.from(sel.options).find((o) => o.textContent?.includes('803') && o.value);
      return opt?.value || '';
    });
    expect(target803Val).toBeTruthy();
    await moveSelect.selectOption(target803Val);
    const [moveResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/move-room') && r.request().method() === 'POST'),
      page.click('[data-testid="modal-btn-room-move"]'),
    ]);
    if (moveResp.status() !== 200) {
      throw new Error(`move-room status=${moveResp.status()} body=${await moveResp.text().catch(() => '')}`);
    }
    await moveSelect.waitFor({ state: 'detached' }).catch(() => {});
    await page.waitForLoadState('load').catch(() => {});

    // 3. /?screen=PMS-05 — inline partial split on folio ledger row -> Window 2
    await page.goto(`${baseUrl}/?screen=PMS-05`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="live-folio-billing-panel"]', { state: 'visible' });
    const splitInput = page.locator('[data-testid="inline-folio-split-amount-input"]').first();
    await splitInput.waitFor({ state: 'visible' });
    await splitInput.fill('250.00');
    const splitForm = splitInput.locator('xpath=ancestor::form[1]');
    await splitForm.locator('select[name="targetWindowNumber"]').selectOption('2');
    const [transferResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/core-pms/folio/entries/') && r.url().includes('/transfer') && r.request().method() === 'POST'),
      page.waitForEvent('load'),
      splitForm.locator('button[type="submit"]').click(),
    ]);
    if (transferResp.status() !== 200) {
      throw new Error(`transfer status=${transferResp.status()} body=${await transferResp.text().catch(() => '')}`);
    }

    // Verify Window 2 debit split persisted in PostgreSQL
    const splitVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid AND entry_direction = 'D' AND gross_amount_try = 250.00`,
        [tenantUuid, folioW2Id],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(splitVerify).toBe(1);

    // 4. /?screen=OPS-05 (CMMS OOO date inputs) + /?screen=OPS-03 (0 errors) + /maintenance (CMMS OOO inputs)
    await page.goto(`${baseUrl}/?screen=OPS-05`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="live-cmms-work-order-panel"]', { state: 'visible' });
    const portalOooStart = page.locator('[data-testid="cmms-ooo-start-date"]');
    const portalOooEnd = page.locator('[data-testid="cmms-ooo-end-date"]');
    await portalOooStart.waitFor({ state: 'visible' });
    await portalOooEnd.waitFor({ state: 'visible' });
    await portalOooStart.fill('2027-07-01');
    await portalOooEnd.fill('2027-07-04');
    expect(await portalOooStart.inputValue()).toBe('2027-07-01');
    expect(await portalOooEnd.inputValue()).toBe('2027-07-04');

    await page.goto(`${baseUrl}/?screen=OPS-03`, { waitUntil: 'domcontentloaded' });
    await page.goto(`${baseUrl}/maintenance`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="maintenance-header"]', { state: 'visible' });
    expect(await page.locator('[data-testid="cmms-defect-ooo-start-input"]').isVisible()).toBe(true);
    expect(await page.locator('[data-testid="cmms-defect-ooo-end-input"]').isVisible()).toBe(true);
    expect(await page.locator('[data-testid="cmms-defect-hold-select"]').isVisible()).toBe(true);

    // 5. /pos — add item, apply 15% supervisor-authorized discount, fire course, verify /kds, settle check
    await page.goto(`${baseUrl}/pos`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="fnb-01-pos-terminal"]', { state: 'visible' });
    const firstMenuTile = page.locator('[data-testid^="pos-menu-item-"]').first();
    await firstMenuTile.waitFor({ state: 'visible' });
    const [openCheckResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/pos/open-check') && r.request().method() === 'POST'),
      firstMenuTile.click(),
    ]);
    expect(openCheckResp.status()).toBe(200);

    const modDetails = page.locator('[data-testid="pos-modifier-and-void-bar"]');
    await modDetails.locator('summary').click();
    await page.selectOption('[data-testid="pos-discount-type-select"]', 'PERCENT');
    await page.fill('[data-testid="pos-discount-value-input"]', '15');
    await page.fill('[data-testid="pos-discount-reason-input"]', 'SHIFT_SMOKE_RECOVERY');
    await page.fill('[data-testid="pos-supervisor-actor-input"]', gmUsername);
    await page.fill('[data-testid="pos-manager-pin-input"]', gmPin);
    const [discResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/pos/apply-discount') && r.request().method() === 'POST'),
      page.click('[data-testid="pos-apply-discount-btn"]'),
    ]);
    expect(discResp.status()).toBe(200);

    const [fireResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/pos/fire-course') && r.request().method() === 'POST'),
      page.click('[data-testid="pos-send-order-btn"]'),
    ]);
    expect(fireResp.status()).toBe(200);

    // /kds — verify kitchen board & fired ticket rendered in parallel staff tab
    const kdsPage = await staffCtx.newPage();
    kdsPage.setDefaultTimeout(10_000);
    kdsPage.setDefaultNavigationTimeout(10_000);
    kdsPage.on('pageerror', (err) => {
      pageErrors.push(`KDS_TAB: ${err.message}`);
    });
    await kdsPage.goto(`${baseUrl}/kds`, { waitUntil: 'domcontentloaded' });
    await kdsPage.waitForSelector('[data-testid="fnb-02-kds-board"]', { state: 'visible' });
    const kdsTicket = kdsPage.locator('[data-testid="kds-tickets-grid"] [data-testid^="kds-ticket-"]').first();
    await kdsTicket.waitFor({ state: 'visible' });
    expect(await kdsTicket.isVisible()).toBe(true);
    await kdsPage.close();

    // Dismiss any active toast notification before clicking Settle on /pos
    const toastCloseBtns = page.locator('.panoptesh-toast-close');
    const toastCount = await toastCloseBtns.count();
    for (let i = 0; i < toastCount; i++) {
      await toastCloseBtns.first().click().catch(() => {});
    }
    const fiscalBtn = page.locator('[data-testid="pos-print-fiscal-btn"]');
    await fiscalBtn.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }));
    const [settleResp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/pos/settle-check') && r.request().method() === 'POST'),
      fiscalBtn.click(),
    ]);
    if (settleResp.status() !== 200) {
      throw new Error(`settle status=${settleResp.status()} body=${await settleResp.text().catch(() => '')}`);
    }

    // 6. /hk — verify Housekeeping turnover screen loads live unit 805 without error
    await page.goto(`${baseUrl}/hk`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="ops-02-maid-turnover"]', { state: 'visible' });
    const hkBodyText = await page.locator('[data-testid="ops-02-maid-turnover"]').innerText();
    expect(hkBodyText).toContain('805');

    await staffCtx.close();

    // 7. /owner-portal — clean Co-Owner browser context: multi-deed + 202 EFT Aidat status
    const ownerCtx = await browser!.newContext();
    const ownerPage = await ownerCtx.newPage();
    ownerPage.setDefaultTimeout(10_000);
    ownerPage.setDefaultNavigationTimeout(10_000);
    ownerPage.on('pageerror', (err) => {
      pageErrors.push(`OWNER_CTX: ${err.message}`);
    });

    const ownerLoginRes = await ownerCtx.request.post(`${baseUrl}/api/superapp/auth/owner-login`, {
      data: { identifier: ownerId, password: ownerPassword },
    });
    expect(ownerLoginRes.status()).toBe(200);

    await ownerPage.goto(`${baseUrl}/owner-portal`, { waitUntil: 'domcontentloaded' });
    await ownerPage.waitForSelector('[data-testid="app-06-owner-portal"]', { state: 'visible' });
    const deedsText = await ownerPage.locator('[data-testid="owner-deeds-list"]').innerText();
    expect(deedsText).toContain(deed1No);
    expect(deedsText).toContain(deed2No);

    const deed1ContractOptVal = await ownerPage.locator('[data-testid="owner-pay-aidat-contract"]').evaluate(
      (el, targetNo) => {
        const sel = el as HTMLSelectElement;
        const opt = Array.from(sel.options).find(
          (o) => o.value === targetNo || o.textContent?.includes(targetNo),
        );
        return opt?.value || '';
      },
      deed1No,
    );
    expect(deed1ContractOptVal).toBeTruthy();
    await ownerPage.selectOption('[data-testid="owner-pay-aidat-contract"]', deed1ContractOptVal);
    await ownerPage.fill('[data-testid="owner-pay-aidat-amount"]', '1200.00');
    await ownerPage.selectOption('[data-testid="owner-pay-aidat-method"]', 'EFT_IBAN');
    await ownerPage.fill('[data-testid="owner-pay-aidat-ref"]', 'TR330006100519786457841326');
    const [aidatResp] = await Promise.all([
      ownerPage.waitForResponse((r) => r.url().includes('/api/superapp/pay-aidat') && r.request().method() === 'POST'),
      ownerPage.click('[data-testid="owner-pay-aidat-submit"]'),
    ]);
    expect(aidatResp.status()).toBe(202);
    const aidatBody = (await aidatResp.json()) as Record<string, unknown>;
    expect(aidatBody['status']).toBe('PENDING_BANK_VERIFICATION');
    await ownerPage.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel);
        return Boolean(el && /Pending Bank Verification/i.test(el.textContent || ''));
      },
      '[data-testid="aidat-payment-status"]',
      { timeout: 10_000 },
    );
    const aidatStatusText = await ownerPage.locator('[data-testid="aidat-payment-status"]').innerText();
    expect(aidatStatusText).toMatch(/Pending Bank Verification/i);

    await ownerCtx.close();

    // 8. Zero browser uncaught JS errors across the entire shift workflow
    expect(pageErrors).toEqual([]);
  }, 90_000);
});
