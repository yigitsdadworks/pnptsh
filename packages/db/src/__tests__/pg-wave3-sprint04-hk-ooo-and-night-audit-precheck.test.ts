import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  HkInterlockError,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '../index.js';
import {
  createStaffMobilePwaServer,
  persistHkTurnoverTx,
} from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';

const SESSION_HMAC_SECRET = 'w3-sprint04-test-session-secret-0123456789abcdef';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-3 Sprint 04 — Live PostgreSQL 17.11 HK Hydration/History, Occupied OOO Guard & Night Audit Pre-Check Blockers', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `w3s04_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const day1 = '2026-08-10';
  const day2 = '2026-08-11';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const villaCatId = crypto.randomUUID();
  const stdCatId = crypto.randomUUID();
  const unitVillaId = crypto.randomUUID();
  const unitOccupiedId = crypto.randomUUID();
  const maidUserId = crypto.randomUUID();
  const supervisorUserId = crypto.randomUUID();
  const vipGuestId = crypto.randomUUID();
  const occupiedGuestId = crypto.randomUUID();
  const vipArrivalResId = crypto.randomUUID();
  const occupiedStayResId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const hkTaskTodayId = crypto.randomUUID();
  const shiftSessionId = crypto.randomUUID();
  const posTrxId = crypto.randomUUID();

  let staffServer: ReturnType<typeof createStaffMobilePwaServer> | null = null;
  let staffBaseUrl = '';
  let staffAuthToken = '';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W304_${suf}`, `Wave3 Sprint04 Resort ${suf}`, day1],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave3 Sprint04 Resort AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `84${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Villa Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `B04_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, is_composite_parent, max_adults, max_children, hk_departure_credits)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Thermal Lock-Off Villa', true, 4, 2, 2.50),
           ($2::uuid, $3::uuid, $5, 'Deluxe Thermal Room', false, 2, 1, 1.00)`,
        [villaCatId, stdCatId, tenantId, `VILLA_${suf}`, `DLX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, 'V-101', $4::uuid, 1, 'SEC-V', $5::uuid, 'VACANT', 'DIRTY'),
           ($2::uuid, $3::uuid, '201', $4::uuid, 2, 'SEC-2', $6::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitVillaId, unitOccupiedId, tenantId, blockId, villaCatId, stdCatId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Zeynep Attendant', 'ROOM_ATTENDANT', 7, 10, true),
           ($2::uuid, $3::uuid, $5, 'Kemal Supervisor', 'HOUSEKEEPING_SUP', 7, 30, true)`,
        [maidUserId, supervisorUserId, tenantId, `maid_${suf}`, `sup_${suf}`],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, citizenship_country, first_name, last_name, vip_loyalty_tier)
         VALUES
           ($1::uuid, $3::uuid, 'TR', 'Elif', 'VipGuest', 'DIAMOND'),
           ($2::uuid, $3::uuid, 'TR', 'Can', 'InHouseGuest', 'CLASSIC')`,
        [vipGuestId, occupiedGuestId, tenantId],
      );
      // VIP arriving today (day1) in V-101, and CHECKED_IN guest staying in 201 (day1..2026-08-14)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $3::uuid, $4, $5::uuid, $7::uuid, $8::uuid, 'DIRECT_WEB', $10::date, '2026-08-13'::date, 2, 0, 'CONFIRMED', 18000.00),
           ($2::uuid, $3::uuid, $6, $9::uuid, $11::uuid, $12::uuid, 'DIRECT_WEB', '2026-08-09'::date, '2026-08-14'::date, 2, 0, 'CHECKED_IN', 15000.00)`,
        [
          vipArrivalResId,
          occupiedStayResId,
          tenantId,
          `PNR-VIP-${suf}`,
          vipGuestId,
          `PNR-OCC-${suf}`,
          villaCatId,
          unitVillaId,
          occupiedGuestId,
          day1,
          stdCatId,
          unitOccupiedId,
        ],
      );
      // Today's HK room cleaning task assigned to maidUserId with 2.50 credits & DND discrepancy
      await client.query(
        `INSERT INTO public.hk_room_cleaning_task
           (hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id,
            task_type, effort_credits, queue_position_order, sleep_skip_discrepancy, task_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::uuid,
            'CHECKOUT_TURNOVER', 2.50, 1, 'DND', 'QUEUED')`,
        [hkTaskTodayId, tenantId, vknId, unitVillaId, day1, maidUserId],
      );
      // Profit center for cashier_shift_session FK
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr,
            department_no, usali_schedule_code, logo_cost_center_code)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'Front Desk Cashier', 5, 'ROOMS', 'CC-05')`,
        [profitCenterId, tenantId, vknId, `PC04_${suf}`],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: supervisorUserId,
      displayName: 'Kemal Supervisor',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: [],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${supervisorUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${supervisorUserId}`,
      plainPinCode: '8426',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    staffAuthToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: supervisorUserId,
        staffUserUuid: supervisorUserId,
        displayName: 'Kemal Supervisor',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: toDeterministicUuid('tenant', tenantKey),
        tenantId: tenantKey,
        stationId: 'HK-W3S04',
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

  it('W3-4.1a: ensureStaffHydratedFromPostgres returns real assignedMaidId, effortCredits, isLockOffVilla & vipArrivalToday + fallback forms include data-screen-code="OPS-02"', async () => {
    const res = await fetch(`${staffBaseUrl}/api/staff/live-state`, {
      headers: {
        Authorization: `Bearer ${staffAuthToken}`,
        Cookie: `panoptesh_session=${staffAuthToken}`,
      },
    });
    expect(res.status).toBe(200);
    const liveState = (await res.json()) as {
      roomTurnovers: Array<{
        unitId?: string;
        roomNumber: string;
        assignedMaidId: string;
        effortCredits?: number;
        isLockOffVilla?: boolean;
        vipArrivalToday?: boolean;
        sleepSkipDiscrepancy?: string;
      }>;
    };

    const villaRoom = liveState.roomTurnovers.find(
      (r) => r.unitId === unitVillaId || r.roomNumber.includes('V-101'),
    );
    expect(villaRoom).toBeDefined();
    expect(villaRoom!.assignedMaidId).toBe(maidUserId);
    expect(villaRoom!.assignedMaidId).not.toBe('UNASSIGNED');
    expect(villaRoom!.effortCredits).toBe(2.5);
    expect(villaRoom!.isLockOffVilla).toBe(true);
    expect(villaRoom!.vipArrivalToday).toBe(true);
    expect(villaRoom!.sleepSkipDiscrepancy).toBe('DND');

    // Verify SSR routes render 200 and zero <form data-rpc-form="true"> omit data-screen-code
    for (const route of ['/hk', '/valet', '/maintenance']) {
      const htmlRes = await fetch(`${staffBaseUrl}${route}`, {
        headers: {
          Authorization: `Bearer ${staffAuthToken}`,
          Cookie: `panoptesh_session=${staffAuthToken}`,
        },
      });
      expect(htmlRes.status).toBe(200);
      const html = await htmlRes.text();
      const renderedRpcForms = html.match(/<form[^>]*data-rpc-form="true"[^>]*>/g) ?? [];
      for (const formTag of renderedRpcForms) {
        expect(formTag).toContain('data-screen-code="OPS-02"');
      }
    }

    // Verify all 6 Staff PWA fallback <form data-rpc-form="true"> templates in staff-pwa-server.tsx carry data-screen-code="OPS-02"
    const serverSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'apps/staff-mobile-pwa/src/staff-pwa-server.tsx'),
      'utf8',
    );
    const fallbackRpcForms = serverSrc.match(/<form[^>]*data-rpc-form="true"[^>]*>/g) ?? [];
    expect(fallbackRpcForms.length).toBeGreaterThanOrEqual(6);
    for (const formTag of fallbackRpcForms) {
      expect(formTag).toContain('data-screen-code="OPS-02"');
    }
  });

  it('W3-4.1b: persistHkTurnoverTx on two consecutive business dates creates 2 distinct hk_room_cleaning_task rows without overwriting history', async () => {
    // Clean any pre-existing tasks on unitOccupiedId first
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitOccupiedId],
      );
      const tenantCtx = {
        tenantUuid: tenantId,
        operatorVknUuid: vknId,
        actorStaffUserUuid: supervisorUserId,
      };
      await persistHkTurnoverTx(
        client,
        tenantCtx,
        {
          roomNumber: '201',
          blockCode: 'Thermal Villa Wing',
          hkCondition: 'CLEAN_UNINSPECTED',
          assignedMaidId: maidUserId,
          linenKitScanned: true,
          effortCredits: 1.0,
        },
        1,
      );

      // Advance tenant business_date to day2 (2026-08-11)
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = $2::date WHERE tenant_id = $1::uuid`,
        [tenantId, day2],
      );

      await persistHkTurnoverTx(
        client,
        tenantCtx,
        {
          roomNumber: '201',
          blockCode: 'Thermal Villa Wing',
          hkCondition: 'INSPECTED',
          assignedMaidId: maidUserId,
          linenKitScanned: true,
          effortCredits: 1.5,
        },
        1,
      );

      // Restore business date back to day1 for remaining tests
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = $2::date WHERE tenant_id = $1::uuid`,
        [tenantId, day1],
      );

      const rowsRes = await client.query<{
        hk_task_id: string;
        business_date: string;
        task_status: string;
        effort_credits: string;
      }>(
        `SELECT hk_task_id::text, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                task_status, effort_credits::text
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
          ORDER BY business_date ASC`,
        [tenantId, unitOccupiedId],
      );
      expect(rowsRes.rows.length).toBe(2);
      expect(rowsRes.rows[0]!.business_date).toBe(day1);
      expect(rowsRes.rows[0]!.task_status).toBe('CLEAN_DONE');
      expect(rowsRes.rows[1]!.business_date).toBe(day2);
      expect(rowsRes.rows[1]!.task_status).toBe('INSPECTED');
      expect(rowsRes.rows[0]!.hk_task_id).not.toBe(rowsRes.rows[1]!.hk_task_id);
    });
  });

  it('W3-4.2: createWorkOrder (OOO) on CHECKED_IN room rejects with 409 OCCUPIED_ROOM_REQUIRES_RELOCATION_BEFORE_OOO unless forceOccupiedOverride: true (logged to audit_trail_events)', async () => {
    // 1. Direct repository rejection
    let caughtErr: unknown = null;
    try {
      await hkRepo.createWorkOrder(tenantKey, {
        unitId: unitOccupiedId,
        workOrderType: 'OOO',
        holdClassification: 'OOO',
        issueDescription: 'Thermal pipe valve leak',
      });
    } catch (err) {
      caughtErr = err;
    }
    expect(caughtErr).toBeInstanceOf(HkInterlockError);
    expect((caughtErr as HkInterlockError).statusCode).toBe(409);
    expect((caughtErr as HkInterlockError).code).toBe('OCCUPIED_ROOM_REQUIRES_RELOCATION_BEFORE_OOO');

    // Confirm physical_unit was NOT flipped to OUT_OF_ORDER
    await driver.withTenantTransaction(tenantId, async (client) => {
      const unitCheck = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitOccupiedId],
      );
      expect(unitCheck.rows[0]?.hk_condition_status).not.toBe('OUT_OF_ORDER');
    });

    // 2. Staff PWA HTTP rejection (409)
    const httpRes = await fetch(`${staffBaseUrl}/api/staff/create-cmms-ticket`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffAuthToken}`,
        Cookie: `panoptesh_session=${staffAuthToken}`,
      },
      body: JSON.stringify({
        unitId: unitOccupiedId,
        roomNumber: '201',
        severity: 'OOO_BLOCKING',
        workOrderType: 'OOO',
        description: 'Thermal valve burst',
      }),
    });
    expect(httpRes.status).toBe(409);
    const httpBody = (await httpRes.json()) as { ok: boolean; error: string };
    expect(httpBody.ok).toBe(false);
    expect(httpBody.error).toBe('OCCUPIED_ROOM_REQUIRES_RELOCATION_BEFORE_OOO');

    // 3. Explicit forceOccupiedOverride: true succeeds and logs to audit_trail_events
    const wo = await hkRepo.createWorkOrder(tenantKey, {
      unitId: unitOccupiedId,
      workOrderType: 'OOO',
      holdClassification: 'OOO',
      issueDescription: 'Emergency burst pipe',
      forceOccupiedOverride: true,
      overrideReason: 'Emergency water shutoff while guest relocates',
      actorUserId: supervisorUserId,
    });
    expect(wo.hold_classification).toBe('OOO');

    await driver.withTenantTransaction(tenantId, async (client) => {
      const unitCheck = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitOccupiedId],
      );
      expect(unitCheck.rows[0]?.hk_condition_status).toBe('OUT_OF_ORDER');

      const auditCheck = await client.query<{
        action_type: string;
        reason_code: string;
        aggregate_id: string;
      }>(
        `SELECT action_type, reason_code, aggregate_id::text
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid
            AND action_type = 'CMMS_OOO_OCCUPIED_OVERRIDE'
            AND aggregate_id = $2::uuid`,
        [tenantId, wo.wo_id],
      );
      expect(auditCheck.rows.length).toBe(1);
      expect(auditCheck.rows[0]!.reason_code).toBe('FORCE_OCCUPIED_OOO_OVERRIDE');
    });
  });

  it('W3-4.3: getNightAuditPreCheck blocks on open cashier_shift_session, unbatched bank_pos_valor_settlement & unresolved HK discrepancy, and flips canRollover: true once all three are cleared', async () => {
    // Mark VIP arrival CHECKED_IN (so it's not a due-in blocker) and resolve initial DND task first
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.reservation_master SET reservation_status = 'CHECKED_IN' WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, vipArrivalResId],
      );
      await client.query(
        `UPDATE public.hk_room_cleaning_task
            SET sleep_skip_discrepancy = 'NONE', discrepancy_resolved_at = NOW()
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });

    // Baseline: clean state -> canRollover === true
    const cleanPre = await folioRepo.getNightAuditPreCheck(tenantKey);
    expect(cleanPre.openCashierShiftsCount).toBe(0);
    expect(cleanPre.unbatchedEftPosCount).toBe(0);
    expect(cleanPre.unresolvedHkDiscrepanciesCount).toBe(0);
    expect(cleanPre.blockers).toEqual([]);
    expect(cleanPre.canRollover).toBe(true);
    expect(cleanPre.canRolloverCleanly).toBe(true);

    // Seed all 3 operational blockers
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.cashier_shift_session
           (shift_session_id, tenant_id, cashier_user_id, profit_center_id, business_date, shift_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'OPEN')`,
        [shiftSessionId, tenantId, supervisorUserId, profitCenterId, day1],
      );
      await client.query(
        `INSERT INTO public.bank_pos_valor_settlement
           (pos_trx_id, tenant_id, seller_vkn_id, bank_terminal_id, gross_swipe_amt_try, mdr_commission_pct, expected_valor_date, reconciliation_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'POS-TERM-01', 4250.00, 1.85, $4::date, 'UNBATCHED')`,
        [posTrxId, tenantId, vknId, day1],
      );
      await client.query(
        `UPDATE public.hk_room_cleaning_task
            SET sleep_skip_discrepancy = 'SLEEP_OUT', discrepancy_resolved_at = NULL
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
        [tenantId, hkTaskTodayId],
      );
    });

    const blockedPre = await folioRepo.getNightAuditPreCheck(tenantKey);
    expect(blockedPre.canRollover).toBe(false);
    expect(blockedPre.canRolloverCleanly).toBe(false);
    expect(blockedPre.openCashierShiftsCount).toBe(1);
    expect(blockedPre.unbatchedEftPosCount).toBe(1);
    expect(blockedPre.unresolvedHkDiscrepanciesCount).toBe(1);
    const blockerCodes = blockedPre.blockers.map((b) => b.code);
    expect(blockerCodes).toContain('OPEN_CASHIER_SHIFTS');
    expect(blockerCodes).toContain('UNBATCHED_EFT_POS');
    expect(blockerCodes).toContain('UNRESOLVED_HK_DISCREPANCIES');

    // Rollover without override must reject with NIGHT_AUDIT_PRECHECK_FAILED
    await expect(folioRepo.executeNightAuditRollover(tenantKey)).rejects.toThrow(
      /NIGHT_AUDIT_PRECHECK_FAILED/,
    );

    // Clear all 3 blockers
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.cashier_shift_session
            SET shift_status = 'CLOSED', closed_at = NOW(), z_report_closed_at = NOW()
          WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid`,
        [tenantId, shiftSessionId],
      );
      await client.query(
        `UPDATE public.bank_pos_valor_settlement
            SET reconciliation_status = 'SETTLED'
          WHERE tenant_id = $1::uuid AND pos_trx_id = $2::uuid`,
        [tenantId, posTrxId],
      );
      await client.query(
        `UPDATE public.hk_room_cleaning_task
            SET sleep_skip_discrepancy = 'NONE', discrepancy_resolved_at = NOW()
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
        [tenantId, hkTaskTodayId],
      );
    });

    const clearedPre = await folioRepo.getNightAuditPreCheck(tenantKey);
    expect(clearedPre.openCashierShiftsCount).toBe(0);
    expect(clearedPre.unbatchedEftPosCount).toBe(0);
    expect(clearedPre.unresolvedHkDiscrepanciesCount).toBe(0);
    expect(clearedPre.blockers).toEqual([]);
    expect(clearedPre.canRollover).toBe(true);
    expect(clearedPre.canRolloverCleanly).toBe(true);
  });
});
