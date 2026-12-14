import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 01 — Live PostgreSQL 17.11 Folio Accounting, Night Audit, Cashier & 340 Avanslar', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const initialBusinessDate = '2026-12-03';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitAId = crypto.randomUUID();
  const unitBId = crypto.randomUUID();
  const unitCId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();

  const resAId = crypto.randomUUID(); // agreed_nightly_breakdown_jsonb
  const resBId = crypto.randomUUID(); // agreed_total_try
  const resCId = crypto.randomUUID(); // rms grid + child_ages_months

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S01_${suf}`, `Sprint01 Thermal Resort ${suf}`, initialBusinessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint01 Hospitality AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `88${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, usali_schedule_code,
           logo_gl_account_code, tax_category_hint, apply_accommodation_tax, is_active
         ) VALUES
           ($1::uuid, 'TRX_CODE', 'ROOM_STD', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
           ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
           ($1::uuid, 'TRX_CODE', 'FNB_DINNER', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'SPA_THERMAL', 'SPA_WELLNESS', '600.03.001', 'SPA', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', '*', 'FNB', '600.02.001', 'FNB', FALSE, TRUE)
         ON CONFLICT (tenant_id, mapping_scope, mapping_key) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing S01', 'HOTEL_WING')`,
        [blockId, tenantId, `B01_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'King Thermal Suite', 3, 2)`,
        [categoryId, tenantId, `C01_${suf}`],
      );
      for (const [uId, uNo] of [
        [unitAId, '1001'],
        [unitBId, '1002'],
        [unitCId, '1003'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
          [uId, tenantId, uNo, blockId, categoryId],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Kerem', 'Demir')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', $3, '1234567890', 'Anatolia Tour Operator AS', 'EUR')`,
        [cariId, tenantId, `AG_${suf}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
         VALUES ($1::uuid, $2::uuid, $3, 'Front Office Cashier', 'FO_AGENT', 10, 500.00)`,
        [staffUserId, tenantId, `cashier_${suf}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Front Desk Cashier', 10, 'ROOMS', 'CC-FO-01')`,
        [profitCenterId, tenantId, vknId, `PC_${suf}`],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Half Board')`,
        [packageId, tenantId, `PK01_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `PL01_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Thermal 01', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `RP01_${suf}`, packageId, cancelPolicyId],
      );

      // Statutory tax schedule: 10% KDV + 2% Konaklama active on 2026-12-03
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOM', 10.0000, '2026-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01')`,
        [tenantId],
      );

      // Stay A: agreed_nightly_breakdown_jsonb (Priority a) -> 2240.00 gross for 2026-12-03
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, agency_cari_id, channel_source_code, arrival_date, departure_date, reservation_status,
            agreed_total_try, agreed_nightly_breakdown_jsonb)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
                 $7::uuid, $8::uuid, 'DIRECT', '2026-12-01', '2026-12-06', 'CHECKED_IN',
                 11200.00, '{"2026-12-03": 2240.00}'::jsonb)`,
        [resAId, tenantId, `S01-A-${suf}`, profileId, categoryId, unitAId, ratePlanId, cariId],
      );

      // Stay B: agreed_total_try (Priority b) -> 6720.00 / 3 nights = 2240.00 gross/night
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
            agreed_total_try)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
                 $7::uuid, 'DIRECT', '2026-12-02', '2026-12-05', 'CHECKED_IN',
                 6720.00)`,
        [resBId, tenantId, `S01-B-${suf}`, profileId, categoryId, unitBId, ratePlanId],
      );

      // Stay C: RMS daily rate grid + child-age brackets (Priority c)
      // 2 adults (double_rate = 3000.00) + 2 children [18 months -> 100% free, 96 months -> 50% of 1000 = 500.00]
      // => 3500.00 net + 70.00 KV (2%) + 350.00 KDV (10%) = 3920.00 gross
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 2500.00, 3000.00, 1000.00)`,
        [tenantId, ratePlanId, categoryId, initialBusinessDate],
      );
      await client.query(
        `INSERT INTO public.rms_child_age_bracket (tenant_id, rate_plan_id, bracket_code, min_months, max_months, discount_percent, first_child_free)
         VALUES ($1::uuid, $2::uuid, $3, 0, 23, 100.00, true),
                ($1::uuid, $2::uuid, $4, 24, 143, 50.00, false)`,
        [tenantId, ratePlanId, `INF_${suf}`, `CHD_${suf}`],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
            adult_count, child_count, child_ages_months, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
                 $7::uuid, 'DIRECT', '2026-12-01', '2026-12-06', 'CHECKED_IN',
                 2, 2, ARRAY[18, 96]::smallint[], 0.00)`,
        [resCId, tenantId, `S01-C-${suf}`, profileId, categoryId, unitCId, ratePlanId],
      );
    });
  });

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.city_ledger_ar_settlement WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.e_document_invoice WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.cashier_shift_session WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.night_audit_run_log WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_child_age_bracket WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_daily_rate_restriction_grid WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.statutory_tax_rate_schedule WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.package_wrapper WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.profit_center_facility WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.b2b_cari_account WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
      });
    } finally {
      await driver.close();
    }
  });

  let activeShiftId = '';

  it('1.1 & 1.2: computes exact 120.01.001 receivable balance, preserves original F&B/Spa GL on reversal & partial allowance', async () => {
    // 1. Post 1,120.00 TRY gross room charge (1,000.00 net + 20.00 KV + 100.00 KDV)
    const roomCharge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      trxCode: 'ROOM_STD',
      grossAmountTry: 1120.0,
      applyAccommodationTax: true,
      description: 'Room Charge Night 1',
      referenceNo: 'RM-S01-01',
    });
    expect(roomCharge.net_amount_try).toBe('1000.00');
    expect(roomCharge.konaklama_tax_amt_try).toBe('20.00');
    expect(roomCharge.kdv_amount_try).toBe('100.00');
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('1120.00');

    // Open cashier shift before posting CASH payment (Wave-7 Sprint 10 shift attribution)
    const openedShift = await folioRepo.openCashierShift(tenantId, {
      cashierUserId: staffUserId,
      profitCenterId,
      openingFloatTry: '1000.00',
    });
    expect(openedShift.shift_status).toBe('OPEN');
    expect(openedShift.closed_at).toBeNull();
    activeShiftId = openedShift.shift_session_id;

    // 2. Post 500.00 TRY payment -> balance must be 620.00
    await folioRepo.postFolioPayment(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      tenderCode: 'CASH',
      amountTry: 500.0,
      postedByUserId: staffUserId,
      description: 'Cash Partial Settlement',
      referenceNo: 'PAY-S01-01',
    });
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('620.00');

    // 3. Post F&B charge (600.02.001) and reverse it -> debit reversal leg must use 600.02.001
    const fnbCharge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      trxCode: 'FNB_DINNER',
      grossAmountTry: 440.0,
      applyAccommodationTax: false,
      description: 'Thermal Restaurant Dinner',
      referenceNo: 'FNB-S01-01',
    });
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('1060.00');

    const revFnb = await folioRepo.reverseFolioEntry(tenantId, fnbCharge.entry_id, {
      reasonCode: 'GUEST_DISPUTE',
    });
    expect(revFnb.revenueGlAccountCode).toBe('600.02.001');
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('620.00');

    const revDebitRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ logo_gl_account_code: string; debit_amount_try: string }>(
        `SELECT logo_gl_account_code, debit_amount_try::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid AND TRIM(entry_direction) = 'D'`,
        [tenantId, revFnb.reversalBatchId],
      );
      return r.rows[0];
    });
    expect(revDebitRow?.logo_gl_account_code).toBe('600.02.001');
    expect(revDebitRow?.debit_amount_try).toBe('440.00');

    // 4. Post Spa charge (600.03.001) and apply partial allowance of 300.00 TRY -> balance = 620 + 1100 - 300 = 1420.00
    const spaCharge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      trxCode: 'SPA_MUD',
      grossAmountTry: 1100.0,
      applyAccommodationTax: false,
      description: 'Thermal Mud Therapy',
      referenceNo: 'SPA-S01-01',
    });
    const alwSpa = await folioRepo.reverseFolioEntry(tenantId, spaCharge.entry_id, {
      reasonCode: 'VIP_ALLOWANCE',
      allowanceAmountTry: '300.00',
    });
    expect(alwSpa.revenueGlAccountCode).toBe('600.03.001');
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('1420.00');
  });

  it('1.4 (340 Avanslar): posts advance deposit, applies to stay folio, and supports partial refund with guard', async () => {
    // Post 2,000.00 TRY advance deposit -> DR 102.01.001 / CR 340.01.001
    const dep = await folioRepo.postAdvanceDeposit(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      amountTry: '2000.00',
      tenderCode: 'BANK',
      postedByUserId: staffUserId,
      referenceNo: 'DEP-S01-01',
    });
    expect(dep.remainingDepositBalanceTry).toBe('2000.00');
    expect(await folioRepo.getReservationDepositBalanceTry(tenantId, resAId)).toBe('2000.00');
    // Guest Ledger 120.01.001 must remain 1420.00 until deposit is applied
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('1420.00');

    // Apply 1,200.00 TRY deposit to stay folio -> DR 340.01.001 / CR 120.01.001
    const applied = await folioRepo.applyDepositToStayFolio(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      amountTry: '1200.00',
      postedByUserId: staffUserId,
      referenceNo: 'DEP-APP-01',
    });
    expect(applied.remainingDepositBalanceTry).toBe('800.00');
    expect(await folioRepo.getReservationBalanceTry(tenantId, resAId)).toBe('220.00');

    // Partial refund 300.00 TRY -> DR 340.01.001 / CR 102.01.001 -> 500.00 remaining in 340
    const refunded = await folioRepo.refundAdvanceDeposit(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      amountTry: '300.00',
      tenderCode: 'BANK',
      postedByUserId: staffUserId,
      reasonCode: 'PARTIAL_CANCEL_REFUND',
    });
    expect(refunded.remainingDepositBalanceTry).toBe('500.00');
    expect(await folioRepo.getReservationDepositBalanceTry(tenantId, resAId)).toBe('500.00');

    // Over-refund must be rejected
    await expect(
      folioRepo.refundAdvanceDeposit(tenantId, {
        reservationId: resAId,
        amountTry: '500.01',
        tenderCode: 'BANK',
        postedByUserId: staffUserId,
      }),
    ).rejects.toThrow(/INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE/);
  });

  it('1.4 (Cashier Shift): open shift blocks readiness, blind close computes exact variance and clears blocker', async () => {
    const readinessOpen = await folioRepo.getNightAuditOperationalReadiness(tenantId, initialBusinessDate);
    expect(readinessOpen.openCashierShiftsCount).toBe(1);

    // Earlier in test 1 we posted a 500.00 CASH payment attributed to this shift, so expected cash = 1000.00 + 500.00 = 1500.00
    const closed = await folioRepo.closeCashierShiftBlind(tenantId, {
      shiftSessionId: activeShiftId,
      blindDeclaredCashTry: '1480.00',
      closedByUserId: staffUserId,
    });
    expect(closed.shift_status).toBe('CLOSED');
    expect(closed.closed_at).not.toBeNull();
    expect(closed.system_expected_cash).toBe('1500.00');
    expect(closed.blind_declared_cash).toBe('1480.00');
    expect(closed.over_short_variance_try).toBe('-20.00');
    expect(closed.variance_reason_code).toBe('SHORTAGE');

    const readinessClosed = await folioRepo.getNightAuditOperationalReadiness(tenantId, initialBusinessDate);
    expect(readinessClosed.openCashierShiftsCount).toBe(0);
  });

  it('1.3 & 1.1: Night Audit posts agreed/child-bracket rates, computes real 120.01/120.02/340 balances, auto-dirties rooms, creates STAYOVER_REFRESH tasks & enqueues LOGO_REST mahsup', async () => {
    // Transfer 220.00 TRY of resA balance to City Ledger AR (120.02.001) so all 3 ledgers (120.01, 120.02, 340) are non-zero
    await folioRepo.postCityLedgerTransfer(tenantId, {
      reservationId: resAId,
      windowNumber: 1,
      payerCariId: cariId,
      grossAmountTry: '220.00',
      description: 'Agency AR Transfer',
      referenceNo: 'CL-S01-01',
    });

    const rollover = await folioRepo.executeNightAuditRollover(tenantId);
    expect(rollover.closedBusinessDate).toBe('2026-12-03');
    expect(rollover.nextBusinessDate).toBe('2026-12-04');
    expect(rollover.roomChargesPostedCount).toBe(3);

    // Stay A (2240.00) + Stay B (2240.00) + Stay C (3500 net + 70 KV + 350 KDV = 3920.00) = 8400.00
    expect(rollover.totalRoomRevenuePostedTry).toBe('8400.00');

    // Verify true control account balances recorded in night_audit_run_log
    expect(rollover.auditRun.guest_ledger_balance).toBe('8400.00');
    expect(rollover.auditRun.city_ledger_balance).toBe('220.00');
    expect(rollover.auditRun.deposit_ledger_balance).toBe('500.00');
    expect(rollover.auditRun.logo_mahsup_pushed).toBe(false);

    // Verify occupied physical_unit rows transitioned INSPECTED -> DIRTY
    expect(rollover.occupiedUnitsDirtiedCount).toBe(3);
    expect(rollover.stayoverTasksCreatedCount).toBe(3);

    const verifyPg = await driver.withTenantTransaction(tenantId, async (client) => {
      const [unitsRes, tasksRes, outboxRes] = await Promise.all([
        client.query<{ unit_number: string; hk_condition_status: string }>(
          `SELECT unit_number, hk_condition_status FROM public.physical_unit
           WHERE tenant_id = $1::uuid ORDER BY unit_number ASC`,
          [tenantId],
        ),
        client.query<{ task_type: string; business_date: string; task_status: string }>(
          `SELECT task_type, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date, task_status
           FROM public.hk_room_cleaning_task
           WHERE tenant_id = $1::uuid AND task_type = 'STAYOVER_REFRESH'`,
          [tenantId],
        ),
        client.query<{ target_system: string; delivery_status: string }>(
          `SELECT target_system, delivery_status
           FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, rollover.logoMahsupOutboxId],
        ),
      ]);
      return { units: unitsRes.rows, tasks: tasksRes.rows, outbox: outboxRes.rows[0] };
    });

    expect(verifyPg.units.every((u) => u.hk_condition_status === 'DIRTY')).toBe(true);
    expect(verifyPg.tasks.length).toBe(3);
    expect(verifyPg.tasks.every((t) => t.business_date === '2026-12-04' && t.task_status === 'QUEUED')).toBe(true);
    expect(verifyPg.outbox?.target_system).toBe('LOGO_REST');
    expect(verifyPg.outbox?.delivery_status).toBe('PENDING');
  });

  it('1.4 (City Ledger AR & Kur Farki): computes real aging buckets, persists batch agency invoice & Kur Farki GL/invoice/outbox', async () => {
    const aging = await folioRepo.getCityLedgerAging(tenantId);
    expect(aging.current0To30DaysTry).toBe('220.00');
    expect(aging.totalArBalanceTry).toBe('220.00');
    expect(aging.agencies.length).toBe(1);
    expect(aging.agencies[0]?.agencyCode).toBe(`AG_${suf}`);

    const batchInv = await folioRepo.generateBatchAgencyInvoice(tenantId, {
      agencyCode: `AG_${suf}`,
    });
    expect(batchInv.settledStaysCount).toBe(1);
    expect(batchInv.totalGrossTry).toBe('220.00');
    expect(batchInv.kdvTotalTry).not.toBe('6428.57');
    expect(batchInv.konaklamaTaxTotalTry).not.toBe('1285.71');
    expect(batchInv.eFaturaOutboxStaged).toBe(true);

    // Post real Kur Farki FX variance (646.01.001)
    const kf = await folioRepo.postKurFarkiInvoice(tenantId, {
      reservationId: resAId,
      cariId,
      routedGlAccount: '646.01.001',
      grossKurFarkiTry: '1200.00',
      kdvInternalTry: '200.00',
      netKurFarkiTry: '1000.00',
      fxCurrencyCode: 'EUR',
      fxAmount: '1000.00',
    });
    expect(kf.postingStatus).toBe('POSTED_TO_GL');
    expect(kf.routedGlAccount).toBe('646.01.001');

    // Verify Kur Farki journal entries + e_document_invoice + outbox exist in PG
    const kfCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const [ledRes, invRes, outRes] = await Promise.all([
        client.query<{ logo_gl_account_code: string; entry_direction: string; gross_amount_try: string }>(
          `SELECT logo_gl_account_code, TRIM(entry_direction) AS entry_direction, gross_amount_try::text
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
          [tenantId, kf.journalBatchId],
        ),
        client.query<{ document_type: string }>(
          `SELECT document_type FROM public.e_document_invoice
           WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
          [tenantId, kf.invoiceId],
        ),
        client.query<{ target_system: string }>(
          `SELECT target_system FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
          [tenantId, kf.outboxId],
        ),
      ]);
      return { ledger: ledRes.rows, invoice: invRes.rows[0], outbox: outRes.rows[0] };
    });

    expect(kfCheck.ledger.length).toBe(2);
    expect(kfCheck.ledger.some((l) => l.logo_gl_account_code === '646.01.001' && l.entry_direction === 'C')).toBe(true);
    expect(kfCheck.ledger.some((l) => l.logo_gl_account_code === '120.02.001' && l.entry_direction === 'D')).toBe(true);
    expect(kfCheck.invoice?.document_type).toBe('KUR_FARKI_EFATURA');
    expect(kfCheck.outbox?.target_system).toBe('LOGO_SALES_INVOICE');
  });
});
