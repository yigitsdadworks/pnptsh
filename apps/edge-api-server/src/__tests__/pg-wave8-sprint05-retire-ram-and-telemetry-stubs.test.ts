import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import {
  EdgeHttpRpcGateway,
  resolveStationUsbBridgeUrl,
} from '../http-rpc-gateway.js';
import { DOMAIN_ROUTER_REGISTRY } from '../routers/domain-routers.js';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function getSetCookies(res: Response): string[] {
  const headers = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractCookieValue(setCookies: string[], cookieName: string): string {
  for (const raw of setCookies) {
    const firstPart = raw.split(';')[0]?.trim() ?? '';
    if (firstPart.startsWith(`${cookieName}=`)) {
      return firstPart;
    }
  }
  return '';
}

function getHandler(routerKey: keyof typeof DOMAIN_ROUTER_REGISTRY, procName: string) {
  const proc = (
    DOMAIN_ROUTER_REGISTRY[routerKey].procedures as Record<
      string,
      { handler?: (...args: any[]) => unknown }
    >
  )[procName];
  if (!proc?.handler) {
    throw new Error(`Handler ${routerKey}.${procName} is not attached`);
  }
  return proc.handler;
}

describe('Wave-8 Sprint 05 — Retire Edge RAM /api/pms/*, Eliminate Fabricated Telemetry Stubs, B2B Cari Fail-Closed, IAM RLS, Unified USB Bridge URL', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  const staffRepo = new CoreStaffIamRepository(driver);
  const tenantKey = `w8_s05_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-12-14';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId1 = crypto.randomUUID();
  const unitId2 = crypto.randomUUID();
  const profileId1 = crypto.randomUUID();
  const profileId2 = crypto.randomUUID();
  const childProfileId = crypto.randomUUID();
  const resId1 = crypto.randomUUID();
  const resId2 = crypto.randomUUID();
  const custodySessionId = crypto.randomUUID();

  const gmUsername = `w8s05_gm_${suf}`;
  const gmPin = '482913';
  const foUsername = `w8s05_fo_${suf}`;
  const foPin = '739154';
  const sessionSecret = `w8s05-secret-${crypto.randomBytes(16).toString('hex')}`;

  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let gmCookie = '';

  const gateway = new EdgeHttpRpcGateway({
    sessionHmacSecret: sessionSecret,
    autoWriteThroughPostgres: false,
  });

  const makeRpcCtx = () => ({
    actor: {
      id: gmUsername,
      username: gmUsername,
      roleCode: 'D01_GENERAL_MANAGER',
      departmentNo: 1,
      tenantId,
      tenantUuid: tenantId,
      allowedVknIds: [vknId],
      privilegeTier: 100,
      sgkVerified: true,
    },
    scopeContext: {
      vknId,
      tenantId,
    },
  });

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] ||
      'wave7-gate-test-key-not-a-secret-000000000000';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W8S5_${suf}`, `Wave8 Sprint05 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave8 Sprint05 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `W8B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Suite W8S5', 3, 2)`,
        [categoryId, tenantId, `W8C_${suf}`],
      );
      for (const [uId, uNo] of [
        [unitId1, '801'],
        [unitId2, '802'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 8, 'SEC-8', $5::uuid, 'OCCUPIED_STAYOVER', 'INSPECTED')`,
          [uId, tenantId, uNo, blockId, categoryId],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES
           ($1::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Deniz', 'Kaya', '1988-05-10'::date, 'F'),
           ($3::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Mert', 'Yilmaz', '1985-09-20'::date, 'M'),
           ($4::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Ece', 'Kaya', '2018-04-01'::date, 'F')`,
        [profileId1, tenantId, profileId2, childProfileId],
      );
      // Seed 2 CHECKED_IN reservations: (2 adults + 1 child) + (1 adult + 0 child, mobility impaired) = 4 in-house guests
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count, special_requests)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT_WEB', $7::date, '2026-12-18'::date, 'CHECKED_IN', 2, 1, 'High floor'),
           ($8::uuid, $2::uuid, $9, $10::uuid, $5::uuid, $11::uuid, 'DIRECT_WEB', $7::date, '2026-12-19'::date, 'CHECKED_IN', 1, 0, 'Wheelchair mobility assistance')`,
        [
          resId1,
          tenantId,
          `W8S5A_${suf.slice(0, 5)}`,
          profileId1,
          categoryId,
          unitId1,
          businessDate,
          resId2,
          `W8S5B_${suf.slice(0, 5)}`,
          profileId2,
          unitId2,
        ],
      );
      // Seed 1 active kids club custody session
      await client.query(
        `INSERT INTO public.kids_club_custody_session
           (custody_session_id, tenant_id, child_profile_id, age_zone_code, drop_off_guardian_id, checked_in_at, custody_state)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'MINI_4_7', $4::uuid, NOW(), 'IN_CUSTODY')`,
        [custodySessionId, tenantId, childProfileId, profileId1],
      );
    });

    // Seed 2 active IAM staff users via real repository (scrypt PIN hashes)
    await staffRepo.upsertStaffUser(tenantId, {
      username: gmUsername,
      fullName: 'Wave8 Sprint05 GM',
      roleCode: 'D01_GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmPin,
      isActive: true,
    });
    await staffRepo.upsertStaffUser(tenantId, {
      username: foUsername,
      fullName: 'Wave8 Sprint05 FO',
      roleCode: 'D05_RECEPTIONIST_AGENT',
      departmentNo: 5,
      pinCode: foPin,
      isActive: true,
    });

    // Boot live portal server for P1-16 group-rooming-import test
    portalServer = createPanopteshPortalServer({ sessionHmacSecret: sessionSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        username: gmUsername,
        pinCode: gmPin,
      }),
    });
    expect(loginRes.status).toBe(200);
    gmCookie = extractCookieValue(getSetCookies(loginRes), 'panoptesh_session');
    expect(gmCookie).toMatch(/^panoptesh_session=/);
  }, 45_000);

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
      portalServer = null;
    }
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.kids_club_custody_session WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.b2b_cari_account WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
      });
    } finally {
      await driver.close();
    }
  });

  // ---------------------------------------------------------------------------
  // 1. P0-06 & P1-17: Retired legacy RAM /api/pms/* routes return 410 Gone
  // ---------------------------------------------------------------------------
  it('P0-06 & P1-17: all 6 retired RAM-backed /api/pms/* routes on http-rpc-gateway return 410 LEGACY_EDGE_RAM_ROUTE_RETIRED', async () => {
    const retiredRoutes = [
      { method: 'GET', path: '/api/pms/tape-chart-grid' },
      { method: 'POST', path: '/api/pms/folio-split-transfer' },
      { method: 'POST', path: '/api/pms/folio-settle-payment' },
      { method: 'POST', path: '/api/pms/folio-void-rebate' },
      { method: 'POST', path: '/api/pms/guest-profile-update' },
      { method: 'POST', path: '/api/pms/night-audit-action' },
    ] as const;

    for (const route of retiredRoutes) {
      const res = await gateway.handleRequest({
        method: route.method,
        path: route.path,
        headers: {
          cookie: gmCookie,
          'x-tenant-id': tenantId,
        },
        body: {
          tenantId,
          reasonCode: 'TEST_VOID',
          actionType: 'PROCESS_NO_SHOW',
        },
      });
      expect(res.status, `${route.method} ${route.path}`).toBe(410);
      const body = res.body as Record<string, unknown>;
      expect(body['ok']).toBe(false);
      expect(body['error']).toBe('LEGACY_EDGE_RAM_ROUTE_RETIRED');
      expect(String(body['message'] ?? '')).toContain('/api/core-pms/*');
    }
  });

  // ---------------------------------------------------------------------------
  // 2. P0-15: Real PG Fire-Muster, Kids-Club & explicit 501 for stubbed tRPC
  // ---------------------------------------------------------------------------
  it('P0-15: securityGateAnprMuster.getEmergencyMusterRoll returns real PG counts (never hardcoded 342/88/430)', async () => {
    const handler = getHandler('securityGateAnprMuster', 'getEmergencyMusterRoll');
    const result = (await handler({ tenantId }, makeRpcCtx())) as Record<string, any>;

    expect(result['totalInHouseGuestsCount']).toBe(4);
    expect(result['totalOnDutyStaffCount']).toBe(2);
    expect(result['totalHeadCount']).toBe(6);
    expect(result['totalInHouseGuestsCount']).not.toBe(342);
    expect(result['totalOnDutyStaffCount']).not.toBe(88);
    expect(result['totalHeadCount']).not.toBe(430);
    expect(result['domainResult']?.['musterSummary']?.['mobilityImpairedGuestsFlagged']).toBe(1);
    expect(result['domainResult']?.['musterSummary']?.['source']).toBe('POSTGRES_LIVE');
  });

  it('P0-15: turnstileAndKidsClub returns real PG kids_club_custody_session count (never 14/40/28.00) and fails closed on stubbed check-in', async () => {
    const occHandler = getHandler('turnstileAndKidsClub', 'getFacilityOccupancyRate');
    const occResult = (await occHandler({ tenantId }, makeRpcCtx())) as Record<string, any>;

    expect(occResult['kidsClubChildrenInCustody']).toBe(1);
    expect(occResult['kidsClubChildrenInCustody']).not.toBe(14);
    expect(occResult['domainResult']?.['kidsClub']?.['childrenInCustody']).toBe(1);
    expect(JSON.stringify(occResult)).not.toContain('28.00');
    expect(JSON.stringify(occResult)).not.toContain('MALE_HOURS_ACTIVE');

    const checkInHandler = getHandler('turnstileAndKidsClub', 'registerKidsClubCheckIn');
    expect(() => checkInHandler({ tenantId }, makeRpcCtx())).toThrow(/NOT_IMPLEMENTED_ON_EDGE_TRPC/);
  });

  it('P0-15: retired operational telemetry stubs throw explicit 501 NOT_IMPLEMENTED_ON_EDGE_TRPC', () => {
    const stubProcedures: Array<[keyof typeof DOMAIN_ROUTER_REGISTRY, string]> = [
      ['securityGateAnprMuster', 'logGateVehiclePassage'],
      ['securityGateAnprMuster', 'assignSafeDepositBox'],
      ['kitchenCourseKds', 'advanceCourseFiring'],
      ['wristbandWallet', 'getWristbandBalance'],
      ['wristbandWallet', 'topUpWristbandBalance'],
      ['wmsFefoAndButchery', 'recordButcheryYieldBreakdown'],
      ['hkEffortCredit', 'updateRoomHousekeepingStatus'],
      ['hkEffortCredit', 'logLoanItemCustody'],
      ['cmmsAndLegionella', 'createMaintenanceWorkOrder'],
      ['cmmsAndLegionella', 'recordLegionellaLog'],
      ['hrDenklestirmeAndSgk', 'getStaffDenklestirmeBalance'],
      ['hrDenklestirmeAndSgk', 'verifySgkShiftClockIn'],
      ['hrDenklestirmeAndSgk', 'dispatchTroncToPayroll'],
      ['step7IntelligenceAndGodView', 'getOmniscientGodViewFrame'],
      ['step7IntelligenceAndGodView', 'triggerLayer2NightlySweep'],
    ];

    for (const [routerKey, procName] of stubProcedures) {
      const handler = getHandler(routerKey, procName);
      let caught: (Error & { statusCode?: number; code?: string }) | null = null;
      try {
        handler({ tenantId }, makeRpcCtx());
      } catch (err) {
        caught = err as Error & { statusCode?: number; code?: string };
      }
      expect(caught, `${routerKey}.${procName} should throw`).not.toBeNull();
      expect(caught?.code).toBe('NOT_IMPLEMENTED_ON_EDGE_TRPC');
      expect(caught?.statusCode).toBe(501);
    }
  });

  // ---------------------------------------------------------------------------
  // 3. P1-16: /api/pms/group-rooming-import fails closed with 422 (no 9990001111)
  // ---------------------------------------------------------------------------
  it('P1-16: POST /api/pms/group-rooming-import rejects unknown B2B agency with 422 B2B_CARI_ACCOUNT_NOT_FOUND and never inserts VKN 9990001111', async () => {
    const res = await fetch(`${portalBaseUrl}/api/pms/group-rooming-import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmCookie,
      },
      body: JSON.stringify({
        tenantId,
        groupCode: `GRP-W8S5-${suf.slice(0, 4)}`,
        agencyName: 'Nonexistent Tour Operator XYZ',
        arrivalDate: businessDate,
        departureDate: '2026-12-16',
        rows: [
          {
            guestName: 'Ali Veli',
            checkInDate: businessDate,
            checkOutDate: '2026-12-16',
          },
        ],
      }),
    });

    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status, `body: ${JSON.stringify(json)}`).toBe(422);
    expect(json['ok']).toBe(false);
    expect(json['error']).toBe('B2B_CARI_ACCOUNT_NOT_FOUND');

    // Verify ZERO bogus 9990001111 cari rows were created in PostgreSQL
    const cariCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.b2b_cari_account WHERE tenant_id = $1::uuid AND vkn_tax_number = '9990001111'`,
        [tenantId],
      );
      return Number(q.rows[0]?.cnt ?? 0);
    });
    expect(cariCheck).toBe(0);
  });

  // ---------------------------------------------------------------------------
  // 4. P1-11: IAM authentication enforces withTenantTransaction & fail-closed
  // ---------------------------------------------------------------------------
  it('P1-11: CoreStaffIamRepository enforces tenant-scoped RLS transaction and fails closed when requireTenantContext is true', async () => {
    const failedClosed = await staffRepo.authenticateStaffAndResolveTenant({
      username: foUsername,
      pinCode: foPin,
      requireTenantContext: true,
    });
    expect(failedClosed.status).toBe('INVALID_CREDENTIALS');

    const withExplicitTenant = await staffRepo.authenticateStaffAndResolveTenant({
      explicitTenantId: tenantId,
      username: foUsername,
      pinCode: foPin,
      requireTenantContext: true,
    });
    expect(withExplicitTenant.status).toBe('OK');
    if (withExplicitTenant.status === 'OK') {
      expect(withExplicitTenant.user.tenant_id.toLowerCase()).toBe(tenantId);
      expect(withExplicitTenant.user.username).toBe(foUsername);
    }

    const resolvedViaRls = await staffRepo.authenticateStaffAndResolveTenant({
      username: foUsername,
      pinCode: foPin,
    });
    expect(resolvedViaRls.status).toBe('OK');
    if (resolvedViaRls.status === 'OK') {
      expect(resolvedViaRls.user.tenant_id.toLowerCase()).toBe(tenantId);
    }
  });

  // ---------------------------------------------------------------------------
  // 5. P1-12: Unified PANOPTESH_STATION_USB_BRIDGE_URL / PANOPTESH_USB_BRIDGE_URL
  // ---------------------------------------------------------------------------
  it('P1-12: resolveStationUsbBridgeUrl consistently resolves explicit -> PANOPTESH_STATION_USB_BRIDGE_URL -> PANOPTESH_USB_BRIDGE_URL', () => {
    const prevStation = process.env['PANOPTESH_STATION_USB_BRIDGE_URL'];
    const prevLegacy = process.env['PANOPTESH_USB_BRIDGE_URL'];
    try {
      delete process.env['PANOPTESH_STATION_USB_BRIDGE_URL'];
      delete process.env['PANOPTESH_USB_BRIDGE_URL'];
      expect(resolveStationUsbBridgeUrl()).toBeUndefined();

      process.env['PANOPTESH_USB_BRIDGE_URL'] = 'http://127.0.0.1:9444';
      expect(resolveStationUsbBridgeUrl()).toBe('http://127.0.0.1:9444');

      process.env['PANOPTESH_STATION_USB_BRIDGE_URL'] = 'http://127.0.0.1:9445';
      expect(resolveStationUsbBridgeUrl()).toBe('http://127.0.0.1:9445');

      expect(resolveStationUsbBridgeUrl('http://127.0.0.1:9446')).toBe('http://127.0.0.1:9446');
    } finally {
      if (prevStation === undefined) delete process.env['PANOPTESH_STATION_USB_BRIDGE_URL'];
      else process.env['PANOPTESH_STATION_USB_BRIDGE_URL'] = prevStation;
      if (prevLegacy === undefined) delete process.env['PANOPTESH_USB_BRIDGE_URL'];
      else process.env['PANOPTESH_USB_BRIDGE_URL'] = prevLegacy;
    }
  });
});
