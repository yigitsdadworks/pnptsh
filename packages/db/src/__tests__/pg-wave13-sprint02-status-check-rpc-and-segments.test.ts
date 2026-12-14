import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
} from '../index.js';
import { UI_ACTION_RPC_REGISTRY } from '../../../ui/src/ui-action-registry.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const REPO_ROOT = path.resolve(__dirname, '../../../..');

describe('Wave-13 Sprint 02 — P0-01 Status CHECK, P0-05 UI/CRUD Hardening, P0-07 Fail-Closed RPC, P0-10 Segment Night Audit & Tape Chart', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const lifecycleRepo = new ReservationLifecycleRepository(driver);

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catStdId = crypto.randomUUID();
  const catSuiteId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit205Id = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();

  beforeAll(async () => {
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
        'wave7-gate-test-key-not-a-secret-000000000000';
    }

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-09-01'::date)`,
        [tenantId, `W13S2_${suf}`, `Wave13 Sprint02 Thermal Resort ${suf}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave13 Hotel OpCo AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `93${String(crypto.randomInt(10_000_000, 99_999_999))}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Main Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BW13_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Standard Room', 2, 1),
           ($2::uuid, $3::uuid, $5, 'Thermal Suite', 4, 2)`,
        [catStdId, catSuiteId, tenantId, `STD_${suf}`, `STE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, '101', $4::uuid, 1, 'SEC-1', $5::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, '205', $4::uuid, 2, 'SEC-2', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unit101Id, unit205Id, tenantId, blockId, catStdId, catSuiteId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
        [packageId, tenantId, `HB_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `FLX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Thermal', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `BAR_${suf}`, packageId, cancelPolicyId],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Defne', 'Yilmaz')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
         VALUES ($1::uuid, $2::uuid, $3, 'Night Auditor W13', 'NIGHT_AUDITOR', 5, 50000.00)`,
        [staffUserId, tenantId, `auditor_${suf}`],
      );

      // Seed RMS daily rate grid for Standard (3,000 TRY) and Thermal Suite (8,500 TRY) across 2026-09-01..2026-09-06
      for (const stayDate of [
        '2026-09-01',
        '2026-09-02',
        '2026-09-03',
        '2026-09-04',
        '2026-09-05',
      ]) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, stay_date, rate_plan_id, category_id, single_rate, double_rate, extra_adult_rate, bid_hurdle_price)
           VALUES
             ($1::uuid, $2::date, $3::uuid, $4::uuid, 3000.00, 3000.00, 1000.00, 2000.00),
             ($1::uuid, $2::date, $3::uuid, $5::uuid, 8500.00, 8500.00, 2000.00, 6000.00)`,
          [tenantId, stayDate, ratePlanId, catStdId, catSuiteId],
        );
      }
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('P0-01: PostgreSQL CHECK constraint rejects INSERT and UPDATE of reservation_master with IN_HOUSE (23514) while allowing CHECKED_IN', async () => {
    const badResId = crypto.randomUUID();
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id,
             booked_category_id, assigned_unit_id, rate_plan_id,
             channel_source_code, arrival_date, departure_date,
             reservation_status, agreed_total_try
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4::uuid,
             $5::uuid, $6::uuid, $7::uuid,
             'DIRECT_WEB', '2026-09-10'::date, '2026-09-12'::date,
             'IN_HOUSE', 6000.00
           )`,
          [badResId, tenantId, `PNR-B-${suf.slice(0, 6)}`, profileId, catStdId, unit101Id, ratePlanId],
        );
      }),
    ).rejects.toMatchObject({ code: '23514' });

    const validResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id,
           booked_category_id, assigned_unit_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date,
           reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid,
           $5::uuid, $6::uuid, $7::uuid,
           'DIRECT_WEB', '2026-09-10'::date, '2026-09-12'::date,
           'CONFIRMED', 6000.00
         )`,
        [validResId, tenantId, `PNR-O-${suf.slice(0, 6)}`, profileId, catStdId, unit101Id, ratePlanId],
      );
    });

    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `UPDATE public.reservation_master
              SET reservation_status = 'IN_HOUSE'
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantId, validResId],
        );
      }),
    ).rejects.toMatchObject({ code: '23514' });

    // Canonical CHECKED_IN succeeds, and reservation_stay_occupant.occupant_status = 'IN_HOUSE' remains valid
    await driver.withTenantTransaction(tenantId, async (client) => {
      const tmpWinId = crypto.randomUUID();
      await client.query(
        `UPDATE public.reservation_master
            SET reservation_status = 'CHECKED_IN'
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, validResId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id,
           window_number, window_purpose, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN')`,
        [tmpWinId, tenantId, validResId, vknId],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, reservation_id, profile_id, unit_id,
           target_folio_window_id, arrival_date, departure_date, sharer_arrival_date, sharer_departure_date,
           occupant_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
           $7::uuid, '2026-09-10'::date, '2026-09-12'::date, '2026-09-10'::date, '2026-09-12'::date,
           'IN_HOUSE'
         )`,
        [crypto.randomUUID(), tenantId, vknId, validResId, profileId, unit101Id, tmpWinId],
      );
      // Clean up temporary reservation so Room 101 stays free for P0-10 test
      await client.query(
        `DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, validResId],
      );
      await client.query(
        `DELETE FROM public.folio_window WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, validResId],
      );
      await client.query(
        `DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, validResId],
      );
    });
  });

  it('P0-05: UI_ACTION_RPC_REGISTRY fixes dangerous mis-wired buttons & portal-server blocks raw SQL CRUD on canonical workflow tables', () => {
    const issueContract = UI_ACTION_RPC_REGISTRY['dept-action-issue-statutory-contract-and-initialize-14-day-l'];
    expect(issueContract).toBeDefined();
    expect(issueContract?.procedure).not.toBe('processContractCaymaNotice');
    expect(issueContract?.blockedStatus).toBe(501);

    const verifyId = UI_ACTION_RPC_REGISTRY['dept-action-verify-id'];
    const openScanner = UI_ACTION_RPC_REGISTRY['dept-action-open-optical-scanner-camera'];
    expect(verifyId?.procedure).not.toBe('executeFrontDeskCheckIn');
    expect(openScanner?.procedure).not.toBe('executeFrontDeskCheckIn');

    for (const key of [
      'dept-action-dispatch-3d-secure-payment-link',
      'dept-action-1-click-checkout-and-e-ar-iv',
      'dept-action-settle-and-release',
      'dept-action-close-and-post-avans-al-m',
    ]) {
      const target = UI_ACTION_RPC_REGISTRY[key];
      expect(target).toBeDefined();
      expect(target?.procedure).not.toBe('postFolioCharge');
    }

    expect(UI_ACTION_RPC_REGISTRY['dept-action-dispatch-3d-secure-payment-link']?.blockedStatus).toBe(503);
    expect(UI_ACTION_RPC_REGISTRY['generate-pay-by-link']?.blockedStatus).toBe(503);
    expect(UI_ACTION_RPC_REGISTRY['dept-action-merge-into-golden-record']?.procedure).not.toBe('syncIysConsentLedger');

    // Verify portal-server blocks raw SQL CRUD writes for the 6 canonical workflow tables
    const portalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      'utf8',
    );
    expect(portalSrc).toContain('USE_DOMAIN_WORKFLOW_ENDPOINT');
    for (const table of [
      'cashier_shift_session',
      'timeshare_deed_contract',
      'promissory_senet_note',
      'hoa_aidat_installment_accrual',
      'rental_pool_consignment_payout',
      'city_ledger_ar_settlement',
    ]) {
      expect(portalSrc).toContain(`'${table}'`);
    }
  });

  it('P0-07: group-rooming-import & tape-chart-move have zero swallowed PG catches and hardware controller fails closed without guest/expiry', () => {
    const gatewaySrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      'utf8',
    );
    const groupStart = gatewaySrc.indexOf("case 'group-rooming-import':");
    const tapeStart = gatewaySrc.indexOf("case 'tape-chart-move':");
    const tapeEnd = gatewaySrc.indexOf("case '", tapeStart + 25);
    expect(groupStart).toBeGreaterThan(-1);
    expect(tapeStart).toBeGreaterThan(groupStart);
    expect(tapeEnd).toBeGreaterThan(tapeStart);

    const groupBlock = gatewaySrc.slice(groupStart, tapeStart);
    const tapeBlock = gatewaySrc.slice(tapeStart, tapeEnd);

    expect(groupBlock).not.toContain('.catch(() => {})');
    expect(groupBlock).not.toContain('Non-fatal in unit-test environments');
    expect(groupBlock).toContain('GROUP_ROOMING_PERSISTENCE_FAILED');
    expect(tapeBlock).not.toContain('.catch(() => {})');
    expect(tapeBlock).not.toContain('catch {');
    expect(tapeBlock).toContain('TAPE_CHART_MOVE_FAILED');

    // Verify hardware controller removed hardcoded 'Hotel Guest' and 7-day fallback
    const hwSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts'),
      'utf8',
    );
    expect(hwSrc).not.toContain("'Hotel Guest'");
    expect(hwSrc).not.toContain('7 * 86_400_000');
    expect(hwSrc).toContain('GUEST_NAME_REQUIRED');
    expect(hwSrc).toContain('CHECKOUT_EXPIRY_REQUIRED');
  });

  it('P0-10: After moveRoomAtomic (Room 101 -> Room 205), Night Audit bills active segment rate & unit, and Tape Chart returns BOTH segments', async () => {
    const resId = crypto.randomUUID();
    const pnrCode = `PNR-M-${suf.slice(0, 6)}`;
    const folioWinId = crypto.randomUUID();

    // 1. Seed 5-night CHECKED_IN stay in Room 101 (2026-09-01 to 2026-09-06 @ 3,000 TRY/night = 15,000 TRY)
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id,
           booked_category_id, assigned_unit_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date,
           adult_count, child_count, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid,
           $5::uuid, $6::uuid, $7::uuid,
           'DIRECT_WEB', '2026-09-01'::date, '2026-09-06'::date,
           2, 0, 'CHECKED_IN', 15000.00
         )`,
        [resId, tenantId, pnrCode, profileId, catStdId, unit101Id, ratePlanId],
      );
      await client.query(
        `UPDATE public.physical_unit
            SET fo_occupancy_status = 'OCCUPIED', hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit101Id],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id,
           window_number, window_purpose, window_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           1, 'GUEST_INCIDENTALS', 'OPEN'
         )`,
        [folioWinId, tenantId, resId, vknId],
      );
      // Set business date to 2026-09-03 (Night 3) when the guest upgrades to Thermal Suite 205
      await client.query(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = '2026-09-03'::date
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });

    // 2. Move room from Room 101 -> Thermal Suite 205 on 2026-09-03 with rate recalculation
    const moveRes = await lifecycleRepo.moveRoomAtomic(tenantId, resId, unit205Id, {
      recalculateRate: true,
      reason: 'THERMAL_SUITE_UPGRADE',
      actorUserId: staffUserId,
    });
    expect(moveRes.targetUnitId).toBe(unit205Id);
    expect(moveRes.reservation.unit_number).toBe('205');

    // Verify reservation_stay_segment has BOTH pre-move (101 @ 3000) and post-move (205 @ 8500) segments
    const segRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        unit_id: string;
        segment_start: string;
        segment_end: string;
        nightly_rate_try: string;
      }>(
        `SELECT unit_id::text,
                TO_CHAR(segment_start, 'YYYY-MM-DD') AS segment_start,
                TO_CHAR(segment_end, 'YYYY-MM-DD') AS segment_end,
                nightly_rate_try::numeric(18,2)::text AS nightly_rate_try
           FROM public.reservation_stay_segment
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
          ORDER BY segment_start ASC`,
        [tenantId, resId],
      );
      return r.rows;
    });
    expect(segRows).toHaveLength(2);
    expect(segRows[0]).toMatchObject({
      unit_id: unit101Id,
      segment_start: '2026-09-01',
      segment_end: '2026-09-03',
      nightly_rate_try: '3000.00',
    });
    expect(segRows[1]).toMatchObject({
      unit_id: unit205Id,
      segment_start: '2026-09-03',
      segment_end: '2026-09-06',
      nightly_rate_try: '8500.00',
    });

    // 3. Execute Night Audit for pre-move night (2026-09-02) -> must bill 3,000.00 TRY on Room 101
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = '2026-09-02'::date WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });
    const naPre = await folioRepo.executeNightAuditRollover(tenantId, {
      businessDateToClose: '2026-09-02',
      actorUserId: staffUserId,
    });
    expect(naPre.roomChargesPostedCount).toBe(1);
    expect(naPre.totalRoomRevenuePostedTry).toBe('3000.00');

    // 4. Execute Night Audit for post-move night (2026-09-03) -> must bill 8,500.00 TRY on Suite 205
    const naPost = await folioRepo.executeNightAuditRollover(tenantId, {
      businessDateToClose: '2026-09-03',
      actorUserId: staffUserId,
    });
    expect(naPost.roomChargesPostedCount).toBe(1);
    expect(naPost.totalRoomRevenuePostedTry).toBe('8500.00');

    // Verify folio_ledger_entry attributed unit_id accurately per night
    const naEntries = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        business_date: string;
        unit_id: string;
        gross_amount_try: string;
      }>(
        `SELECT TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                unit_id::text,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND trx_code = 'ROOM_NIGHT_AUDIT'
          ORDER BY business_date ASC`,
        [tenantId, folioWinId],
      );
      return r.rows;
    });
    expect(naEntries).toEqual([
      { business_date: '2026-09-02', unit_id: unit101Id, gross_amount_try: '3000.00' },
      { business_date: '2026-09-03', unit_id: unit205Id, gross_amount_try: '8500.00' },
    ]);

    // 5. Verify segment-aware Tape Chart SQL (matching /api/pms/tape-chart-grid & /api/core-pms/tape-chart-grid)
    // returns BOTH Room 101 (pre-move) and Room 205 (post-move) bars!
    const tapeBars = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        reservation_id: string;
        unit_number: string;
        assigned_unit_id: string;
        arrival_date: string;
        departure_date: string;
        segment_nightly_rate_try: string | null;
      }>(
        `SELECT rm.reservation_id::text,
                pu.unit_number,
                COALESCE(seg.unit_id, rm.assigned_unit_id)::text AS assigned_unit_id,
                TO_CHAR(COALESCE(seg.segment_start, rm.arrival_date), 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(COALESCE(seg.segment_end, rm.departure_date), 'YYYY-MM-DD') AS departure_date,
                seg.nightly_rate_try::numeric(18,2)::text AS segment_nightly_rate_try
           FROM public.reservation_master rm
           LEFT JOIN public.reservation_stay_segment seg
             ON seg.tenant_id = rm.tenant_id
            AND seg.reservation_id = rm.reservation_id
            AND seg.segment_end > seg.segment_start
           INNER JOIN public.physical_unit pu ON pu.unit_id = COALESCE(seg.unit_id, rm.assigned_unit_id)
          WHERE rm.tenant_id = $1::uuid
            AND COALESCE(seg.unit_id, rm.assigned_unit_id) IS NOT NULL
            AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
            AND COALESCE(seg.segment_end, rm.departure_date) > $2::date
            AND COALESCE(seg.segment_start, rm.arrival_date) < $3::date
          ORDER BY pu.unit_number ASC, COALESCE(seg.segment_start, rm.arrival_date) ASC`,
        [tenantId, '2026-09-01', '2026-09-08'],
      );
      return r.rows;
    });

    expect(tapeBars).toHaveLength(2);
    expect(tapeBars[0]).toMatchObject({
      reservation_id: resId,
      unit_number: '101',
      assigned_unit_id: unit101Id,
      arrival_date: '2026-09-01',
      departure_date: '2026-09-03',
      segment_nightly_rate_try: '3000.00',
    });
    expect(tapeBars[1]).toMatchObject({
      reservation_id: resId,
      unit_number: '205',
      assigned_unit_id: unit205Id,
      arrival_date: '2026-09-03',
      departure_date: '2026-09-06',
      segment_nightly_rate_try: '8500.00',
    });
  });
});
