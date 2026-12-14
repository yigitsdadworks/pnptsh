import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  CoreHkAndCmmsRepository,
  HkInterlockError,
  OtaChannelManagerRepository,
  PostgresPoolSqlDriver,
  type StatutoryOutboxTransport,
  toDeterministicUuid,
} from '../index.js';
import { createStaffMobilePwaServer } from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';

const SESSION_HMAC_SECRET = 'w4-sprint04-test-session-secret-0123456789abcdef';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-4 Sprint 04 — Live PG 17.11 HK OCCUPIED->OCCUPIED_STAYOVER, Bare Room Normalization, Same-Day OOO Guard & Immediate OTA_ARI Dispatch', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const otaRepo = new OtaChannelManagerRepository(driver);

  const tenantKey = `w4s04_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-09-15';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const stdCatId = crypto.randomUUID();
  const unitStayoverId = crypto.randomUUID(); // Room 101 — OCCUPIED in PG
  const unitArrivalId = crypto.randomUUID(); // Room 102 — VACANT in PG, same-day CONFIRMED arrival
  const supervisorUserId = crypto.randomUUID();
  const stayoverGuestId = crypto.randomUUID();
  const arrivalGuestId = crypto.randomUUID();
  const stayoverResId = crypto.randomUUID();
  const sameDayArrivalResId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();

  let staffServer: ReturnType<typeof createStaffMobilePwaServer> | null = null;
  let staffBaseUrl = '';
  let staffAuthToken = '';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W404_${suf}`, `Wave4 Sprint04 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave4 Sprint04 Resort AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `BW4_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, is_composite_parent, max_adults, max_children, hk_departure_credits)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal Suite', false, 2, 1, 1.50)`,
        [stdCatId, tenantId, `DLX4_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, '101', $4::uuid, 1, 'SEC-1', $5::uuid, 'OCCUPIED', 'DIRTY'),
           ($2::uuid, $3::uuid, '102', $4::uuid, 1, 'SEC-1', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unitStayoverId, unitArrivalId, tenantId, blockId, stdCatId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Derya Supervisor', 'HOUSEKEEPING_SUP', 7, 30, true)`,
        [supervisorUserId, tenantId, `sup4_${suf}`],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, citizenship_country, first_name, last_name, vip_loyalty_tier)
         VALUES
           ($1::uuid, $3::uuid, 'TR', 'Mert', 'StayoverGuest', 'GOLD'),
           ($2::uuid, $3::uuid, 'TR', 'Selin', 'ArrivalGuest', 'CLASSIC')`,
        [stayoverGuestId, arrivalGuestId, tenantId],
      );
      // 101: CHECKED_IN stayover (2026-09-14..2026-09-18)
      // 102: Same-day CONFIRMED arrival on businessDate (2026-09-15..2026-09-17)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $3::uuid, $4, $5::uuid, $7::uuid, $8::uuid, 'DIRECT_WEB', '2026-09-14'::date, '2026-09-18'::date, 2, 0, 'CHECKED_IN', 20000.00),
           ($2::uuid, $3::uuid, $6, $9::uuid, $7::uuid, $10::uuid, 'DIRECT_WEB', $11::date, '2026-09-17'::date, 2, 0, 'CONFIRMED', 12000.00)`,
        [
          stayoverResId,
          sameDayArrivalResId,
          tenantId,
          `PNR-S-${suf}`,
          stayoverGuestId,
          `PNR-A-${suf}`,
          stdCatId,
          unitStayoverId,
          arrivalGuestId,
          unitArrivalId,
          businessDate,
        ],
      );
      // Package + cancel policy + rate plan + daily grid for OTA ARI push test
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Yarim Pansiyon Termal')`,
        [packageId, tenantId, `HB4_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 3, 'FIRST_NIGHT', 1)`,
        [cancelPolicyId, tenantId, `POL4_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, currency_code)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Standard', $4::uuid, $5::uuid, 'TRY')`,
        [ratePlanId, tenantId, `BAR4_${suf.slice(0, 4)}`, packageId, cancelPolicyId],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, category_id, rate_plan_id, stay_date, single_rate, double_rate, extra_adult_rate, stop_sell, closed_to_arrival_cta, closed_to_departure_ctd, min_los_nights, max_los_nights)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::date, 4500.00, 6200.00, 1800.00, false, false, false, 1, 14)`,
        [tenantId, stdCatId, ratePlanId, businessDate],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: supervisorUserId,
      displayName: 'Derya Supervisor',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: [],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04B1C2D3${supervisorUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${supervisorUserId}`,
      plainPinCode: '4829',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    staffAuthToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: supervisorUserId,
        staffUserUuid: supervisorUserId,
        displayName: 'Derya Supervisor',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: toDeterministicUuid('tenant', tenantKey),
        tenantId: tenantKey,
        stationId: 'HK-W4S04',
        allowedVknIds: [vknId],
        allowedOutletIds: [],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_HMAC_SECRET,
    );

    staffServer = createStaffMobilePwaServer({
      tenantId: tenantKey,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      requireAuth: false,
      enablePostgresWriteThrough: true,
    });
    await new Promise<void>((resolve, reject) => {
      staffServer!.once('error', reject);
      staffServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = staffServer.address() as AddressInfo;
    staffBaseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (staffServer) {
      await new Promise<void>((resolve) => staffServer!.close(() => resolve()));
    }
    await driver.close();
  });

  it('W4-4.1a: Staff PWA SSR renders PG OCCUPIED room 101 as OCCUPIED_STAYOVER (Occupied Stayover), NEVER VACANT', async () => {
    // Hydrate from live PG first via /api/staff/live-state
    const stateRes = await fetch(`${staffBaseUrl}/api/staff/live-state?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Authorization: `Bearer ${staffAuthToken}` },
    });
    expect(stateRes.status).toBe(200);

    // Fetch SSR HTML for /hk
    const htmlRes = await fetch(`${staffBaseUrl}/hk?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Authorization: `Bearer ${staffAuthToken}` },
    });
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();

    // Room 101 has fo_occupancy_status = 'OCCUPIED' in PG -> mapped to OCCUPIED_STAYOVER -> renders "Thermal Wing · Occupied", NEVER "Vacant"
    const card101Idx = html.indexOf('data-testid="turnover-card-101"');
    const card102Idx = html.indexOf('data-testid="turnover-card-102"');
    expect(card101Idx).toBeGreaterThan(-1);
    expect(card102Idx).toBeGreaterThan(card101Idx);
    const card101Html = html.slice(card101Idx, card102Idx);
    expect(card101Html).toContain('Thermal Wing · Occupied');
    expect(card101Html).not.toContain('Thermal Wing · Vacant');
    // Room 102 is VACANT in PG -> renders "Thermal Wing · Vacant"
    const card102Html = html.slice(card102Idx, card102Idx + 1200);
    expect(card102Html).toContain('Thermal Wing · Vacant');
  });

  it('W4-4.1b: /api/staff/hk/stage with bare room "101" updates existing "Thermal Wing · 101" card in-place without duplicating RAM rows', async () => {
    const beforeRes = await fetch(`${staffBaseUrl}/api/staff/live-state?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Authorization: `Bearer ${staffAuthToken}` },
    });
    const beforeState = (await beforeRes.json()) as {
      roomTurnovers: Array<{ roomNumber: string; hkCondition: string; foStatus?: string }>;
    };
    const countBefore = beforeState.roomTurnovers.length;
    expect(beforeState.roomTurnovers.some((r) => r.roomNumber === 'Thermal Wing · 101')).toBe(true);

    // Post bare roomNumber '101' (without 'Thermal Wing · ' prefix)
    const stageRes = await fetch(`${staffBaseUrl}/api/staff/hk/stage?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffAuthToken}`,
      },
      body: JSON.stringify({
        roomNumber: '101',
        hkCondition: 'CLEANING_IN_PROGRESS',
      }),
    });
    expect(stageRes.status).toBe(200);
    const stageBody = (await stageRes.json()) as {
      ok: boolean;
      room: { roomNumber: string; hkCondition: string };
    };
    expect(stageBody.ok).toBe(true);
    expect(stageBody.room.roomNumber).toBe('Thermal Wing · 101');
    expect(stageBody.room.hkCondition).toBe('CLEANING_IN_PROGRESS');

    const afterRes = await fetch(`${staffBaseUrl}/api/staff/live-state?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Authorization: `Bearer ${staffAuthToken}` },
    });
    const afterState = (await afterRes.json()) as {
      roomTurnovers: Array<{ roomNumber: string; hkCondition: string }>;
    };
    expect(afterState.roomTurnovers.length).toBe(countBefore);
    expect(afterState.roomTurnovers.filter((r) => r.roomNumber.includes('101')).length).toBe(1);
    expect(afterState.roomTurnovers.find((r) => r.roomNumber === 'Thermal Wing · 101')?.hkCondition).toBe(
      'CLEANING_IN_PROGRESS',
    );

    // Verify PostgreSQL physical_unit persisted the transition
    const pgCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitStayoverId],
      );
      return res.rows[0]?.hk_condition_status;
    });
    expect(pgCheck).toBe('CLEANING_IN_PROGRESS');
  });

  it('W4-4.1c: createWorkOrder (OOO) rejects a room with a same-day CONFIRMED arrival (409 ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO) unless forceOccupiedOverride: true', async () => {
    // 1. Direct repository call without override -> must reject with 409 ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO
    let caughtErr: unknown = null;
    try {
      await hkRepo.createWorkOrder(tenantKey, {
        unitId: unitArrivalId,
        holdClassification: 'OOO',
        woPriority: 'P1',
        issueDescription: 'Thermal valve replacement',
        actorUserId: supervisorUserId,
      });
    } catch (err) {
      caughtErr = err;
    }
    expect(caughtErr).toBeInstanceOf(HkInterlockError);
    expect((caughtErr as HkInterlockError).statusCode).toBe(409);
    expect((caughtErr as HkInterlockError).code).toBe('ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO');

    // 2. HTTP POST /api/staff/create-cmms-ticket without override -> must return HTTP 409
    const httpRejectRes = await fetch(`${staffBaseUrl}/api/staff/create-cmms-ticket?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffAuthToken}`,
      },
      body: JSON.stringify({
        unitId: unitArrivalId,
        roomNumber: '102',
        workOrderType: 'OOO',
        severity: 'OOO_BLOCKING',
        defectCategory: 'PLUMBING',
        description: 'Thermal valve replacement',
      }),
    });
    expect(httpRejectRes.status).toBe(409);
    const httpRejectBody = (await httpRejectRes.json()) as { ok: boolean; error: string };
    expect(httpRejectBody.ok).toBe(false);
    expect(httpRejectBody.error).toBe('ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO');

    // 3. Direct repository call WITH forceOccupiedOverride: true -> must succeed, set OUT_OF_ORDER, and write audit_trail_events
    const forcedWo = await hkRepo.createWorkOrder(tenantKey, {
      unitId: unitArrivalId,
      holdClassification: 'OOO',
      woPriority: 'P1',
      issueDescription: 'Emergency thermal pipe leak',
      forceOccupiedOverride: true,
      overrideReason: 'GUEST_REASSIGNED_AT_DESK',
      actorUserId: supervisorUserId,
    });
    expect(forcedWo.hold_classification).toBe('OOO');

    const pgAfter = await driver.withTenantTransaction(tenantId, async (client) => {
      const unitRes = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitArrivalId],
      );
      const auditRes = await client.query<{ action_type: string; public_diff_jsonb: Record<string, unknown> }>(
        `SELECT action_type, public_diff_jsonb
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND aggregate_id = $2::uuid`,
        [tenantId, forcedWo.wo_id],
      );
      return {
        hkStatus: unitRes.rows[0]?.hk_condition_status,
        audit: auditRes.rows[0],
      };
    });
    expect(pgAfter.hkStatus).toBe('OUT_OF_ORDER');
    expect(pgAfter.audit?.action_type).toBe('CMMS_OOO_OCCUPIED_OVERRIDE');
    expect(pgAfter.audit?.public_diff_jsonb?.['guardType']).toBe('SAME_DAY_CONFIRMED_ARRIVAL');
  });

  it('W4-4.2: pushAriInventoryUpdate leaves PENDING when unconfigured, dispatches ACK_CONFIRMED with transport, and falls back to FAILED_RETRY on failure', async () => {
    const prevEnvUrl = process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];
    delete process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];

    try {
      const channelId = crypto.randomUUID();
      await driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.channel_manager_connection
             (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active)
           VALUES ($1::uuid, $2::uuid, $3, 'Booking.com Live ARI', 'https://ota-ari.example.invalid/v1/ari', 15.00, true)`,
          [channelId, tenantId, `BKG_${suf.slice(0, 6).toUpperCase()}`],
        );
      });
      await otaRepo.upsertSkuMapping(tenantKey, {
        channelId,
        categoryId: stdCatId,
        ratePlanId,
        externalRoomCode: 'EXT-DLX-1',
        externalRateCode: 'EXT-BAR-1',
        rateMultiplierPct: 100,
      });

      // Case 1: Unconfigured endpoint & no transport -> stays PENDING in PG outbox
      const pendingPush = await otaRepo.pushAriInventoryUpdate(tenantKey, channelId, {
        startDate: businessDate,
        days: 2,
      });
      expect(pendingPush.immediateDispatch).toBeNull();
      const pendingRow = await driver.withTenantTransaction(tenantId, async (client) => {
        const r = await client.query<{ delivery_status: string }>(
          `SELECT delivery_status FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, pendingPush.outboxId],
        );
        return r.rows[0];
      });
      expect(pendingRow?.delivery_status).toBe('PENDING');

      // Case 2: Injected transport succeeds -> immediately transitions to ACK_CONFIRMED
      const okTransport: StatutoryOutboxTransport = {
        async dispatch(req) {
          expect(req.targetSystem).toBe('OTA_ARI');
          return { ok: true, ackRef: `OTA-ACK-${req.outboxId.slice(0, 8)}` };
        },
      };
      const ackPush = await otaRepo.pushAriInventoryUpdate(tenantKey, channelId, {
        startDate: businessDate,
        days: 2,
        autoDispatchTransport: okTransport,
      });
      expect(ackPush.immediateDispatch).not.toBeNull();
      expect(ackPush.immediateDispatch?.ackConfirmed).toBeGreaterThanOrEqual(1);

      const ackRow = await driver.withTenantTransaction(tenantId, async (client) => {
        const r = await client.query<{ delivery_status: string; provider_ack_ref: string | null }>(
          `SELECT delivery_status, provider_ack_ref FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, ackPush.outboxId],
        );
        return r.rows[0];
      });
      expect(ackRow?.delivery_status).toBe('ACK_CONFIRMED');
      expect(ackRow?.provider_ack_ref).toContain('OTA-ACK-');

      // Case 3: Failing/offline transport -> preserves outbox durability and transitions to FAILED_RETRY with backoff
      const failingTransport: StatutoryOutboxTransport = {
        async dispatch() {
          return { ok: false, error: 'HTTP_503: OTA gateway offline', retryable: true };
        },
      };
      const retryPush = await otaRepo.pushAriInventoryUpdate(tenantKey, channelId, {
        startDate: businessDate,
        days: 2,
        autoDispatchTransport: failingTransport,
      });
      expect(retryPush.immediateDispatch).not.toBeNull();
      expect(retryPush.immediateDispatch?.failedRetry).toBeGreaterThanOrEqual(1);

      const retryRow = await driver.withTenantTransaction(tenantId, async (client) => {
        const r = await client.query<{
          delivery_status: string;
          retry_count: number;
          last_error_detail: string | null;
        }>(
          `SELECT delivery_status, retry_count, last_error_detail
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, retryPush.outboxId],
        );
        return r.rows[0];
      });
      expect(retryRow?.delivery_status).toBe('FAILED_RETRY');
      expect(retryRow?.retry_count).toBe(1);
      expect(retryRow?.last_error_detail).toContain('HTTP_503');
    } finally {
      if (prevEnvUrl !== undefined) {
        process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'] = prevEnvUrl;
      } else {
        delete process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];
      }
    }
  });
});
