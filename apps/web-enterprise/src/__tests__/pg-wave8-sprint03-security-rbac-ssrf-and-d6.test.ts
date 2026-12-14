/**
 * Wave-8 Sprint 03 — Live PostgreSQL 17.11 Security, RBAC, SSRF, Generic CRUD D6 Lockdown & Sandbox Guard
 *
 * Proves P0-07, P0-08, P0-09, P0-10, P0-18, P1-22, and Opus Audit-8 D6/LIMIT-1/Sandbox findings
 * against real PostgreSQL 17.11 with zero mocks, zero hardcodes, and zero fallbacks.
 */

import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  DynamicDomainTableRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import {
  buildActorContextFromSessionPayload,
  can,
  ROLE_CATALOGUE,
} from '@panoptesh/kernel';
import { seedSisterAppBaselineFixtureTx } from '../../../../packages/db/src/testing/index.js';
import {
  createPanopteshPortalServer,
  PORTAL_POS_SUPERVISOR_ROLES,
  type PanopteshPortalServer,
} from '../portal-server.js';
import { POS_SUPERVISOR_ROLES } from '../../../pos-kds-terminal/src/pos-kds-server.js';
import {
  createStaffMobilePwaServer,
  type StaffMobilePwaServer,
} from '../../../staff-mobile-pwa/src/staff-pwa-server.js';
import {
  DOMAIN_ROUTER_REGISTRY,
  type RpcExecutionContext,
} from '../../../edge-api-server/src/routers/domain-routers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractCookieValue(setCookies: string[], cookieName: string): string {
  for (const header of setCookies) {
    const match = header.match(new RegExp(`${cookieName}=([^;\\s]+)`));
    if (match?.[1]) {
      return `${cookieName}=${match[1]}`;
    }
  }
  return '';
}

function getSetCookies(res: Response): string[] {
  const headersAny = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof headersAny.getSetCookie === 'function') {
    return headersAny.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function makeRoleActor(roleCode: string, tenantUuid: string) {
  const roleDef = ROLE_CATALOGUE.find((r) => r.roleCode === roleCode);
  expect(roleDef, `Role ${roleCode} must exist in ROLE_CATALOGUE`).toBeDefined();
  return buildActorContextFromSessionPayload({
    actorId: `test-${roleCode.toLowerCase()}`,
    tenantUuid,
    tenantId: tenantUuid,
    roleCode,
    roleIndex: roleDef!.roleIndex,
    departmentNo: roleDef!.departmentNo,
    isActive: true,
    sgkVerified: true,
  });
}

describe('Wave-8 Sprint 03 — Security, RBAC, SSRF, Generic CRUD D6 Lockdown & Sandbox Guard', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const iamRepo = new CoreStaffIamRepository(driver);
  const dynamicRepo = new DynamicDomainTableRepository(driver);
  const integrationHubRepo = new ExternalIntegrationHubRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w8s03_sec_${suf}`;
  const businessDate = '2026-11-18';
  const sessionSecret = 'wave8-sprint03-hmac-session-secret-64chars-testing-only-112233';

  let tenantUuid = '';
  let profitCenterUuid = '';
  let reservationUuid = '';
  let vknUuid = '';
  let unitUuid = '';
  let ownerProfileUuid = '';
  let otherProfileUuid = '';
  let tsContractUuid = '';
  let tsContractNo = '';
  let cashierAUserUuid = '';
  let cashierBUserUuid = '';
  let hkAttendantUserUuid = '';
  let gmUserUuid = '';

  const cashierAUsername = `w8s03_ca_${suf}`;
  const cashierAPin = '419283';
  const cashierBUsername = `w8s03_cb_${suf}`;
  const cashierBPin = '528394';
  const hkUsername = `w8s03_hk_${suf}`;
  const hkPin = '317263';
  const gmUsername = `w8s03_gm_${suf}`;
  const gmPin = '639405';

  const savedEnv: Record<string, string | undefined> = {};
  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let staffServer: StaffMobilePwaServer | null = null;
  let staffBaseUrl = '';

  let cashierACookie = '';
  let cashierBCookie = '';
  let hkCookie = '';
  let gmCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
      'PANOPTES_INTEGRATION_SANDBOX_MODE',
      'NODE_ENV',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;

    await driver.withTransaction(async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
      tenantUuid = base.tenantUuid;
      profitCenterUuid = base.profitCenterUuid;
      reservationUuid = base.resUuid;
      vknUuid = base.vknUuid;
      unitUuid = base.unitUuid;
      ownerProfileUuid = base.profileUuid;

      otherProfileUuid = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Other', 'Owner')`,
        [otherProfileUuid, tenantUuid],
      );

      tsContractUuid = crypto.randomUUID();
      tsContractNo = `TS-W8S03-${suf}`.slice(0, 24);
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, buyer_profile_id, total_contract_price,
           signed_at, cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
           $5::uuid, 12, 15, $6::uuid, 450000.00,
           NOW() - interval '30 days', NOW() - interval '15 days', 'ACTIVE'
         )`,
        [tsContractUuid, tenantUuid, vknUuid, tsContractNo, unitUuid, ownerProfileUuid],
      );
    });

    const cashierA = await iamRepo.upsertStaffUser(tenantUuid, {
      username: cashierAUsername,
      fullName: 'W8S03 Cashier A',
      roleCode: 'D05_FRONT_OFFICE_CASHIER',
      departmentNo: 5,
      pinCode: cashierAPin,
      isActive: true,
    });
    cashierAUserUuid = cashierA.user_id;

    const cashierB = await iamRepo.upsertStaffUser(tenantUuid, {
      username: cashierBUsername,
      fullName: 'W8S03 Cashier B',
      roleCode: 'D05_FRONT_OFFICE_CASHIER',
      departmentNo: 5,
      pinCode: cashierBPin,
      isActive: true,
    });
    cashierBUserUuid = cashierB.user_id;

    const hk = await iamRepo.upsertStaffUser(tenantUuid, {
      username: hkUsername,
      fullName: 'W8S03 Room Attendant',
      roleCode: 'D07_ROOM_ATTENDANT',
      departmentNo: 7,
      pinCode: hkPin,
      isActive: true,
    });
    hkAttendantUserUuid = hk.user_id;

    const gm = await iamRepo.upsertStaffUser(tenantUuid, {
      username: gmUsername,
      fullName: 'W8S03 General Manager',
      roleCode: 'D01_GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmPin,
      isActive: true,
    });
    gmUserUuid = gm.user_id;

    portalServer = createPanopteshPortalServer({ sessionHmacSecret: sessionSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    portalBaseUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;

    staffServer = createStaffMobilePwaServer({
      tenantId: tenantUuid,
      sessionHmacSecret: sessionSecret,
      portalBridgeUrl: portalBaseUrl,
      pgDriver: driver,
    });
    await new Promise<void>((resolve) => staffServer!.listen(0, '127.0.0.1', () => resolve()));
    staffBaseUrl = `http://127.0.0.1:${(staffServer.address() as AddressInfo).port}`;

    const loginUser = async (username: string, pinCode: string): Promise<string> => {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, pinCode }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      expect(res.status, `login ${username}: ${JSON.stringify(json)}`).toBe(200);
      return extractCookieValue(getSetCookies(res), 'panoptesh_session');
    };

    cashierACookie = await loginUser(cashierAUsername, cashierAPin);
    cashierBCookie = await loginUser(cashierBUsername, cashierBPin);
    hkCookie = await loginUser(hkUsername, hkPin);
    gmCookie = await loginUser(gmUsername, gmPin);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    if (staffServer) {
      await new Promise<void>((resolve) => staffServer!.close(() => resolve()));
    }
    if (tenantUuid) {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.cashier_shift_session WHERE tenant_id = $1::uuid`, [tenantUuid]);
      });
    }
    await driver.close();
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('P0-10: action-registry bitmasks, POS_SUPERVISOR_ROLES, Cashier B 403 CASHIER_SHIFT_NOT_OWNER, and Night Audit RBAC', async () => {
    // 1. FIN_AUDIT_VERIFY excludes basic FO clerks/cashiers, includes Night Auditor / FOM / Duty Mgr / Finance / GM
    expect(can(makeRoleActor('D05_FRONT_OFFICE_CASHIER', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(false);
    expect(can(makeRoleActor('D05_RECEPTIONIST_FRONT_DESK_AGENT', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(false);
    expect(can(makeRoleActor('D05_NIGHT_AUDITOR', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(true);
    expect(can(makeRoleActor('D05_FRONT_OFFICE_MANAGER', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(true);
    expect(can(makeRoleActor('D05_ASSISTANT_FOM_DUTY_MANAGER', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(true);
    expect(can(makeRoleActor('D16_FINANCIAL_CONTROLLER', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(true);
    expect(can(makeRoleActor('D01_GENERAL_MANAGER', tenantUuid), 'FIN_AUDIT_VERIFY').allowed).toBe(true);

    // 2. Fixed department bitmasks for HK / CMMS / Security
    expect(can(makeRoleActor('D07_ROOM_ATTENDANT', tenantUuid), 'HK_LOAN_ITEM_CUSTODY_LOG').allowed).toBe(true);
    const dept8Role = ROLE_CATALOGUE.find((r) => r.departmentNo === 8)!;
    expect(can(makeRoleActor(dept8Role.roleCode, tenantUuid), 'CMMS_LEGIONELLA_LOG_RECORD').allowed).toBe(true);
    expect(can(makeRoleActor('D05_RECEPTIONIST_FRONT_DESK_AGENT', tenantUuid), 'SEC_SAFE_DEPOSIT_BOX_ASSIGN').allowed).toBe(true);
    const dept4Role = ROLE_CATALOGUE.find((r) => r.departmentNo === 4)!;
    expect(can(makeRoleActor(dept4Role.roleCode, tenantUuid), 'SEC_SAFE_DEPOSIT_BOX_ASSIGN').allowed).toBe(false);

    // 3. POS_SUPERVISOR_ROLES in both pos-kds-server and portal-server use real ROLE_CATALOGUE codes
    for (const set of [POS_SUPERVISOR_ROLES, PORTAL_POS_SUPERVISOR_ROLES]) {
      expect(set.has('D09_FOOD_BEVERAGE_DIRECTOR')).toBe(true);
      expect(set.has('D09_RESTAURANT_OUTLET_MANAGER')).toBe(true);
      expect(set.has('D09_HEAD_WAITER_CAPTAIN')).toBe(true);
      expect(set.has('D05_ASSISTANT_FOM_DUTY_MANAGER')).toBe(true);
      expect(set.has('D09_FB_DIRECTOR')).toBe(false);
      expect(set.has('D09_FB_CAPTAIN')).toBe(false);
    }

    // 4. Cashier A opens shift -> Cashier B (D05_FRONT_OFFICE_CASHIER) gets 403 CASHIER_SHIFT_NOT_OWNER on blind close
    const openRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({ profitCenterId: profitCenterUuid, openingFloatTry: 500 }),
    });
    const openJson = (await openRes.json()) as { shift?: { shift_session_id: string } };
    expect(openRes.status).toBe(201);
    const shiftId = openJson.shift!.shift_session_id;

    const hijackCloseRes = await fetch(
      `${portalBaseUrl}/api/core-pms/cashier/shifts/${shiftId}/close-blind`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cashierBCookie },
        body: JSON.stringify({ blindDeclaredCashTry: 500 }),
      },
    );
    const hijackCloseJson = (await hijackCloseRes.json()) as Record<string, unknown>;
    expect(hijackCloseRes.status, JSON.stringify(hijackCloseJson)).toBe(403);
    expect(hijackCloseJson['error']).toBe('CASHIER_SHIFT_NOT_OWNER');

    // 5. Basic cashier (D05_FRONT_OFFICE_CASHIER) cannot run Night Audit rollover or set-business-date
    for (const endpoint of [
      '/api/core-pms/night-audit/rollover',
      '/api/core-pms/night-audit/set-business-date',
      '/api/pms/night-audit-action',
    ]) {
      const naRes = await fetch(`${portalBaseUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
        body: JSON.stringify({ businessDate: '2026-11-19', actionType: 'EXECUTE_EOD_ROLLOVER' }),
      });
      expect(naRes.status, `${endpoint} must reject D05_FRONT_OFFICE_CASHIER with 403`).toBe(403);
    }
    expect(cashierAUserUuid).not.toBe(cashierBUserUuid);
  });

  it('P0-07 & Opus D6: SECONDARY_ERP_SCREEN_TABLE_MAP RBAC, no _ validation bypass, readOnly tables & no fake VKN/LIMIT 1', async () => {
    // 1. Housekeeping attendant denied (403) on SECONDARY_ERP_SCREEN_TABLE_MAP screens
    for (const screenCode of ['PMS-12', 'FIN-04', 'TS-01']) {
      const res = await fetch(`${portalBaseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: hkCookie },
        body: JSON.stringify({
          screenCode,
          actionType: 'MUTATION',
          payload: { rate_plan_code: 'HACK-01', name: 'Unauthorized' },
        }),
      });
      expect(res.status, `HK attendant must get 403 on ${screenCode}`).toBe(403);
    }

    // 2. Underscore key does NOT bypass validateDrawerDomainPayload on strict drawer
    const bypassRes = await fetch(`${portalBaseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({
        screenCode: 'PMS-02-DEP',
        actionType: 'MUTATION',
        parentWorkspace: 'PMS-02',
        payload: { bogus_underscore_bypass: '1' },
      }),
    });
    const bypassJson = (await bypassRes.json()) as Record<string, unknown>;
    expect(bypassRes.status, JSON.stringify(bypassJson)).toBe(400);
    expect(bypassJson['error']).toBe('VALIDATION_ERROR');

    // 3. Financial/statutory/deed/folio/assembly/pay-by-link tables marked readOnly: true
    for (const key of [
      'folio_window',
      'ts_tapu_transfer_dossier',
      'hoa_general_assembly_proxy_vote',
      'pay_by_link_intent',
      'ts_club_points_ledger',
      'timeshare_deed_contract',
      'promissory_senet_note',
      'cashier_shift_session',
      'city_ledger_ar_settlement',
      'e_document_invoice',
    ]) {
      expect(DYNAMIC_DOMAIN_TABLE_REGISTRY[key]?.readOnly, `table ${key} must be readOnly`).toBe(true);
    }

    const pblRes = await fetch(`${portalBaseUrl}/api/domain/records/pay_by_link_intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({ amount_requested: 100, currency_code: 'TRY', vpos_gateway_code: 'TEST' }),
    });
    expect(pblRes.status).toBe(403);
    expect(((await pblRes.json()) as Record<string, unknown>)['error']).toBe('USE_DOMAIN_WORKFLOW_ENDPOINT');

    // 4. No fake default FX rates (36.50/37.20) or 5000 TRY gift-card defaults
    const fxBuy = DYNAMIC_DOMAIN_TABLE_REGISTRY['fx_daily_exchange_rate']?.fields.find((f) => f.column === 'buy_rate_try');
    const fxSell = DYNAMIC_DOMAIN_TABLE_REGISTRY['fx_daily_exchange_rate']?.fields.find((f) => f.column === 'sell_rate_try');
    const gcInit = DYNAMIC_DOMAIN_TABLE_REGISTRY['gift_card_stored_value_voucher']?.fields.find((f) => f.column === 'initial_amount_try');
    expect(fxBuy?.defaultValue).toBeUndefined();
    expect(fxSell?.defaultValue).toBeUndefined();
    expect(gcInit?.defaultValue).toBeUndefined();

    // 5. Missing VKN fails closed with 422 (no fake 'Panoptes Hospitality A.S.' VKN fabrication)
    const emptyTenantKey = `w8s03_novkn_${suf}`;
    await expect(
      dynamicRepo.insertRow(emptyTenantKey, 'gift_card_stored_value_voucher', {
        voucher_code_qr: `GC-NOVKN-${suf}`,
        initial_amount_try: 1000,
        expires_on_date: '2027-12-31',
      }),
    ).rejects.toMatchObject({ statusCode: 422, code: 'TENANT_LEGAL_ENTITY_VKN_NOT_CONFIGURED' });

    // 6. KIDS_CUSTODY fails closed with 422 when child/guardian UUIDs are omitted (no LIMIT 1 arbitrary person)
    await expect(
      dynamicRepo.insertRow(
        tenantUuid,
        'kids_club_custody_session',
        { custody_status: 'CHECKED_IN', pickup_pin_hash: 'hash-test' },
        { actorId: gmUsername, actorUserUuid: gmUserUuid },
      ),
    ).rejects.toMatchObject({ statusCode: 422, code: 'EXPLICIT_PROFILE_ID_REQUIRED' });
  });

  it('P0-08 & P1-22: :4100 /api/superapp/* RBAC, RCI deposit explicit owner & price preservation, and unpaid Window 3 block', async () => {
    // 1. Housekeeping attendant gets 403 on all :4100 /api/superapp/* routes
    for (const ep of ['/api/superapp/rci-deposit', '/api/superapp/aidat-mahsup', '/api/superapp/express-checkout']) {
      const r = await fetch(`${portalBaseUrl}${ep}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: hkCookie },
        body: JSON.stringify({ reservationId: reservationUuid, tsContractId: tsContractUuid }),
      });
      expect(r.status, `HK attendant must get 403 on ${ep}`).toBe(403);
    }

    // 2. RCI deposit requires explicit ownerProfileId (422) and rejects wrong owner (403)
    const missingOwnerRes = await fetch(`${portalBaseUrl}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({ tsContractId: tsContractUuid, periodDurationDays: 15 }),
    });
    expect(missingOwnerRes.status).toBe(422);
    expect(((await missingOwnerRes.json()) as Record<string, unknown>)['error']).toBe(
      'EXPLICIT_OWNER_PROFILE_ID_REQUIRED',
    );

    const wrongOwnerRes = await fetch(`${portalBaseUrl}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({
        tsContractId: tsContractUuid,
        ownerProfileId: otherProfileUuid,
        periodDurationDays: 15,
      }),
    });
    expect(wrongOwnerRes.status).toBe(403);
    expect(((await wrongOwnerRes.json()) as Record<string, unknown>)['error']).toBe('OWNER_CONTRACT_MISMATCH');

    // Valid owner -> 200 and total_contract_price remains 450000.00 (never overwritten to 0.00)
    const validRciRes = await fetch(`${portalBaseUrl}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({
        tsContractId: tsContractUuid,
        ownerProfileId: ownerProfileUuid,
        periodDurationDays: 15,
      }),
    });
    expect(validRciRes.status).toBe(200);
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const c = await client.query<{ total_contract_price: string; contract_status: string }>(
        `SELECT total_contract_price::text, contract_status FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, tsContractUuid],
      );
      expect(c.rows[0]?.contract_status).toBe('DEPOSITED_RCI');
      expect(Number(c.rows[0]?.total_contract_price)).toBe(450000);
    });

    // 3. Express checkout blocks unpaid Window 3 when payer_cari_id IS NULL
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const w3Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id,
           window_number, window_purpose, payer_cari_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 3, 'CORPORATE_MASTER', NULL, 'OPEN')`,
        [w3Id, tenantUuid, reservationUuid, vknUuid],
      );
      const batchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date,
           entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           debit_amount_try, credit_amount_try, amount_net_try, gross_amount_try, net_amount_try,
           kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, fx_amount, journal_batch_id
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'D', 'SPA_EXTRA', 'SPA', '120.01.001', 750.00, 0.00, 750.00, 750.00, 750.00, 0.00, 0.00, 0.00, 750.00, $6::uuid),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'C', 'SPA_EXTRA', 'SPA', '600.03.001', 0.00, 750.00, 750.00, 750.00, 750.00, 0.00, 0.00, 0.00, 750.00, $6::uuid)`,
        [crypto.randomUUID(), tenantUuid, w3Id, vknUuid, businessDate, batchId, crypto.randomUUID()],
      );
    });

    const coRes = await fetch(`${portalBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({ reservationId: reservationUuid }),
    });
    const coJson = (await coRes.json()) as Record<string, unknown>;
    expect(coRes.status, JSON.stringify(coJson)).toBe(402);
    expect(coJson['error']).toBe('OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT');
    expect(Number(coJson['folioBalanceTry'])).toBeGreaterThanOrEqual(750);
  });

  it('P0-09: Staff Mobile PWA POST /api/bridge/configure enforces IT/Exec RBAC and blocks SSRF URLs', async () => {
    expect(hkAttendantUserUuid).toBeTruthy();

    // 1. Housekeeping attendant -> 403
    const hkRes = await fetch(`${staffBaseUrl}/api/bridge/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hkCookie },
      body: JSON.stringify({ portalBridgeUrl: portalBaseUrl }),
    });
    expect(hkRes.status).toBe(403);

    // 2. Exec/GM admin with metadata IP -> 400 SSRF_METADATA_IP_BLOCKED
    const metaRes = await fetch(`${staffBaseUrl}/api/bridge/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({ portalBridgeUrl: 'http://169.254.169.254/latest/meta-data/' }),
    });
    const metaJson = (await metaRes.json()) as Record<string, unknown>;
    expect(metaRes.status, JSON.stringify(metaJson)).toBe(400);
    expect(metaJson['error']).toBe('SSRF_METADATA_IP_BLOCKED');

    // 3. Exec/GM admin with RFC1918 private IP -> 400 SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED
    const rfcRes = await fetch(`${staffBaseUrl}/api/bridge/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({ portalBridgeUrl: 'http://10.0.0.5:8080' }),
    });
    expect(rfcRes.status).toBe(400);
    expect(((await rfcRes.json()) as Record<string, unknown>)['error']).toBe('SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED');

    // 4. Exec/GM admin with unapproved external URL -> 400 BRIDGE_URL_NOT_ALLOWLISTED
    const extRes = await fetch(`${staffBaseUrl}/api/bridge/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmCookie },
      body: JSON.stringify({ portalBridgeUrl: 'https://evil.example.com' }),
    });
    expect(extRes.status).toBe(400);
    expect(((await extRes.json()) as Record<string, unknown>)['error']).toBe('BRIDGE_URL_NOT_ALLOWLISTED');
  });

  it('P0-18 & Opus Sandbox Guard: KDV 13/l dual-control verification & PANOPTES_INTEGRATION_SANDBOX_MODE prod fail-closed', async () => {
    const approveProc = DOMAIN_ROUTER_REGISTRY.ftrClinic13l.procedures.approveKdvk13lExemption!;
    const makeCtx = (roleCode: string): RpcExecutionContext => ({
      rpcId: `rpc-w8s03-${suf}`,
      router: 'ftrClinic13l',
      procedure: 'approveKdvk13lExemption',
      callType: 'MUTATION',
      actor: {
        id: gmUserUuid,
        staffUserUuid: gmUserUuid,
        tenantUuid,
        tenantId: tenantUuid,
        roleCode,
        departmentNo: roleCode.startsWith('D07') ? 7 : 1,
        privilegeTier: 40,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: [vknUuid],
      },
      scopeContext: { vknId: vknUuid },
      tenantId: tenantUuid,
    });

    // 1. Unauthorized actor role rejected
    await expect(
      approveProc.handler!(
        {
          tenantId: tenantUuid,
          physicianApprovedBy: gmUserUuid,
          auditorApprovedBy: cashierAUserUuid,
          foreignPassportNumber: 'DE123456',
          entryStampScanUri: 's3://stamps/1.png',
        },
        makeCtx('D07_ROOM_ATTENDANT'),
      ),
    ).rejects.toThrow(/KDVK_13L_UNAUTHORIZED_ACTOR/);

    // 2. Dual-control violation (physicianApprovedBy === auditorApprovedBy) rejected
    await expect(
      approveProc.handler!(
        {
          tenantId: tenantUuid,
          physicianApprovedBy: gmUserUuid,
          auditorApprovedBy: gmUserUuid,
          foreignPassportNumber: 'DE123456',
          entryStampScanUri: 's3://stamps/1.png',
        },
        makeCtx('D01_GENERAL_MANAGER'),
      ),
    ).rejects.toThrow(/KDVK_13L_DUAL_CONTROL_VIOLATION/);

    // 3. Fabricated/non-existent approver UUID rejected against PG iam_staff_user
    await expect(
      approveProc.handler!(
        {
          tenantId: tenantUuid,
          physicianApprovedBy: crypto.randomUUID(),
          auditorApprovedBy: crypto.randomUUID(),
          foreignPassportNumber: 'DE123456',
          entryStampScanUri: 's3://stamps/1.png',
        },
        makeCtx('D01_GENERAL_MANAGER'),
      ),
    ).rejects.toThrow(/KDVK_13L_UNVERIFIED_APPROVER_UUID/);

    // 4. Opus Sandbox Guard: NODE_ENV=production + PANOPTES_INTEGRATION_SANDBOX_MODE=true fails closed
    const prevNodeEnv = process.env['NODE_ENV'];
    const prevSandbox = process.env['PANOPTES_INTEGRATION_SANDBOX_MODE'];
    try {
      process.env['NODE_ENV'] = 'production';
      process.env['PANOPTES_INTEGRATION_SANDBOX_MODE'] = 'true';
      await expect(
        integrationHubRepo.dispatchStatutoryOutboxBatch(tenantUuid),
      ).rejects.toThrow(/INTEGRATION_SANDBOX_FORBIDDEN_IN_PRODUCTION/);
    } finally {
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
      if (prevSandbox === undefined) delete process.env['PANOPTES_INTEGRATION_SANDBOX_MODE'];
      else process.env['PANOPTES_INTEGRATION_SANDBOX_MODE'] = prevSandbox;
    }
  });
});
