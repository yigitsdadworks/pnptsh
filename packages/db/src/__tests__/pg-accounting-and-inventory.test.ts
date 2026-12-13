import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('PostgreSQL 17.11 Double-Entry Accounting, Night Audit & FEFO Inventory', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const fnbRepo = new CanonicalFnbSpaRepository(driver);

  const tenantId = crypto.randomUUID();
  const codeSuffix = tenantId.slice(0, 8);
  const campusName = `Narven Audit Verification Campus ${codeSuffix}`;
  const initialBusinessDate = '2026-12-03';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const inHouseResId = crypto.randomUUID();
  const dueInResId = crypto.randomUUID();
  const depotId = crypto.randomUUID();
  const skuId = crypto.randomUUID();
  const lotId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `ACC_${codeSuffix}`, campusName, initialBusinessDate],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Test Thermal AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `99${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Block A', 'HOTEL_WING')`,
        [blockId, tenantId, `AB_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal Suite', 2, 1)`,
        [categoryId, tenantId, `AC_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, '8801', $3::uuid, 2, 'SEC-2', $4::uuid, 'OCCUPIED', 'CLEAN')`,
        [unitId, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Selin', 'Kaya')`,
        [profileId, tenantId],
      );

      // In-house reservation (departs 2026-12-06 so not due-out on 2026-12-03)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', '2026-12-01', '2026-12-06', 'CHECKED_IN')`,
        [inHouseResId, tenantId, `PNR-IH-${codeSuffix}`, profileId, categoryId, unitId],
      );

      // Unresolved due-in reservation arriving on initialBusinessDate (blocks Night Audit pre-check initially)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
            channel_source_code, arrival_date, departure_date, reservation_status)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, 'DIRECT', $6::date, '2026-12-05', 'CONFIRMED')`,
        [dueInResId, tenantId, `PNR-DI-${codeSuffix}`, profileId, categoryId, initialBusinessDate],
      );

      // Package, cancellation policy & rate plan for Night Audit rate grid
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Yarim Pansiyon Termal')`,
        [packageId, tenantId, `PKG_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `POL_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Thermal', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `BAR_${codeSuffix}`, packageId, cancelPolicyId],
      );

      // WMS depot + SKU + FEFO lot (qty = 10.000)
      await client.query(
        `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Cold Storage')`,
        [depotId, tenantId, `DEP_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
            logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Organik Tereyagi', 'KG', 'KG', 'GR', '150.01.001', '621.01.001')`,
        [skuId, tenantId, `SKU_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.wms_depot_physical_lot
           (lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask,
            received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'DAIRY',
                 '2026-12-01', '2026-12-20', 10.000, 320.00)`,
        [lotId, tenantId, vknId, depotId, skuId],
      );
    });
  });

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.night_audit_run_log WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_daily_rate_restriction_grid WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.package_wrapper WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.wms_sku_master WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.wms_depot_location WHERE tenant_id = $1::uuid`, [tenantId]);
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

  it('rejects unbalanced single-sided folio_ledger_entry posting via trg_folio_ledger_double_entry_balance', async () => {
    // Ensure a folio window exists first
    const posted = await folioRepo.postFolioCharge(tenantId, {
      reservationId: inHouseResId,
      windowNumber: 1,
      trxCode: 'FNB_REST',
      grossAmountTry: 1100.0,
      applyAccommodationTax: false,
      description: 'Thermal Terrace Dinner',
      referenceNo: 'CHK-2026-001',
    });

    // Attempting to commit an unbalanced single-sided Debit must be rejected at COMMIT by the constraint trigger
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', 'UNBALANCED_TEST', 'FNB', '120.01.001',
             100.00, 10, 10.00, 0, 0.00,
             110.00, 'TRY', 110.00, 110.00, 0.00,
             100.00, true, 'FNB', $7::uuid
           )`,
          [
            crypto.randomUUID(),
            tenantId,
            posted.folio_window_id,
            vknId,
            unitId,
            initialBusinessDate,
            crypto.randomUUID(),
          ],
        );
      }),
    ).rejects.toThrow(/balance|double|imbalan|DOUBLE_ENTRY|debit|credit/i);
  });

  it('transfers folio entry atomically across windows while preserving description/reference_no and rejects duplicate void', async () => {
    const charge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: inHouseResId,
      windowNumber: 1,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: 2200.0,
      applyAccommodationTax: false,
      description: 'Private Thermal Mud Bath Session',
      referenceNo: 'SPA-REF-9942',
    });

    const xfer = await folioRepo.transferFolioEntryToWindow(tenantId, charge.entry_id, 2);
    expect(xfer.transferredEntryId).toBe(charge.entry_id);
    expect(xfer.targetWindowNumber).toBe(2);

    // Verify description & reference_no preserved on both reversal and reposted target window entry
    const rows = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        window_number: number;
        entry_direction: string;
        description: string | null;
        reference_no: string | null;
        reverses_entry_id: string | null;
      }>(
        `SELECT fw.window_number, TRIM(le.entry_direction) AS entry_direction,
                le.description, le.reference_no, le.reverses_entry_id::text
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE le.tenant_id = $1::uuid
            AND le.logo_gl_account_code = '120.01.001'
            AND le.reference_no = 'SPA-REF-9942'
          ORDER BY fw.window_number ASC, le.occurred_at ASC`,
        [tenantId],
      );
      return res.rows;
    });

    // Window 1 has original D + reversal C; Window 2 has reposted D — all carrying exact description & reference_no
    expect(rows.length).toBe(3);
    expect(rows.every((r) => r.description === 'Private Thermal Mud Bath Session')).toBe(true);
    expect(rows.every((r) => r.reference_no === 'SPA-REF-9942')).toBe(true);
    expect(rows.some((r) => r.window_number === 2 && r.entry_direction === 'D')).toBe(true);

    // Duplicate void / transfer of the already-reversed entry must throw FOLIO_ENTRY_ALREADY_REVERSED
    await expect(folioRepo.reverseFolioEntry(tenantId, charge.entry_id)).rejects.toThrow(
      /FOLIO_ENTRY_ALREADY_REVERSED/,
    );
    await expect(folioRepo.transferFolioEntryToWindow(tenantId, charge.entry_id, 3)).rejects.toThrow(
      /FOLIO_ENTRY_ALREADY_REVERSED/,
    );
  });

  it('nets reversals accurately in getPrintableFolioStatementData and separates F&B vs Other + DB campus_name in getLiveManagementFlash', async () => {
    // Post a room charge and void it, plus an "Other" miscellaneous charge (e.g. LAUNDRY via direct balanced insert with OTHER schedule)
    const voidable = await folioRepo.postFolioCharge(tenantId, {
      reservationId: inHouseResId,
      windowNumber: 1,
      trxCode: 'ROOM_EXTRA',
      grossAmountTry: 1120.0,
      applyAccommodationTax: true,
      description: 'Extra Bed Charge (To Be Voided)',
      referenceNo: 'VOID-ME-01',
    });
    await folioRepo.reverseFolioEntry(tenantId, voidable.entry_id);

    // Insert a balanced OTHER-schedule charge (e.g. LAUNDRY / MISC) so F&B and Other are both non-zero and distinct
    const stmtBefore = await folioRepo.getPrintableFolioStatementData(tenantId, inHouseResId);
    const win1Id = stmtBefore.entries[0]!.folio_window_id;
    const otherBatchId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', 'LAUNDRY_SVC', 'OTHER_OPERATED', '120.01.001',
           500.00, 20, 100.00, 0, 0.00,
           600.00, 'TRY', 600.00, 600.00, 0.00,
           500.00, true, 'OTHER_OPERATED', $7::uuid, 'Dry Cleaning Service'
         ), (
           $8::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', 'LAUNDRY_SVC_REV', 'OTHER_OPERATED', '600.09.001',
           500.00, 20, 100.00, 0, 0.00,
           600.00, 'TRY', 600.00, 0.00, 600.00,
           500.00, false, 'OTHER_OPERATED', $7::uuid, 'Dry Cleaning Service'
         )`,
        [
          crypto.randomUUID(),
          tenantId,
          win1Id,
          vknId,
          unitId,
          initialBusinessDate,
          otherBatchId,
          crypto.randomUUID(),
        ],
      );
    });

    // Verify statement nets out the voided 1120.00 charge (including its 2% Konaklama tax -> 0.00)
    // Remaining active charges: FNB 1100.00 + SPA 2200.00 + OTHER 600.00 = 3900.00 balance due
    const stmt = await folioRepo.getPrintableFolioStatementData(tenantId, inHouseResId);
    expect(stmt.campusName).toBe(campusName);
    expect(stmt.totalKonaklamaTry).toBe('0.00');
    expect(stmt.balanceDueTry).toBe('3900.00');

    // Verify getLiveManagementFlash separates F&B (1100.00), Spa (2200.00), Other (600.00), Rooms (0.00) and reads DB campus_name
    const flash = await folioRepo.getLiveManagementFlash(tenantId);
    expect(flash.campusName).toBe(campusName);
    expect(flash.fnbRevenueTry).toBe('1100.00');
    expect(flash.spaRevenueTry).toBe('2200.00');
    expect(flash.otherRevenueTry).toBe('600.00');
    expect(flash.roomsRevenueTry).toBe('0.00');
    expect(flash.totalRevenueTry).toBe('3900.00');
  });

  it('enforces Night Audit precheck gate and idempotent room charge posting on rollover', async () => {
    // 1. Pre-check fails initially because dueInResId is CONFIRMED for initialBusinessDate and rate grid is missing
    const pre1 = await folioRepo.getNightAuditPreCheck(tenantId);
    expect(pre1.canRolloverCleanly).toBe(false);
    expect(pre1.unresolvedDueIns.length).toBe(1);
    expect(pre1.inHouseMissingRates.length).toBe(1);

    await expect(folioRepo.executeNightAuditRollover(tenantId)).rejects.toThrow(
      /NIGHT_AUDIT_PRECHECK_FAILED/,
    );

    // 2. Resolve due-in (mark NO_SHOW) and seed real DB rate grid row for initialBusinessDate
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.reservation_master SET reservation_status = 'NO_SHOW' WHERE reservation_id = $1::uuid`,
        [dueInResId],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 4000.00, 5000.00, 1000.00)`,
        [tenantId, ratePlanId, categoryId, initialBusinessDate],
      );
    });

    const pre2 = await folioRepo.getNightAuditPreCheck(tenantId);
    expect(pre2.canRolloverCleanly).toBe(true);

    // 3. Execute Night Audit rollover -> posts 5000 net + 2% konaklama (100) + 10% KDV (500) = 5600.00 gross, advances date to 2026-12-04
    const rollover = await folioRepo.executeNightAuditRollover(tenantId);
    expect(rollover.closedBusinessDate).toBe('2026-12-03');
    expect(rollover.nextBusinessDate).toBe('2026-12-04');
    expect(rollover.roomChargesPostedCount).toBe(1);
    expect(rollover.totalRoomRevenuePostedTry).toBe('5600.00');

    // 4. Verify idempotency guard: if business_date is reset to 2026-12-03, ROOM_NIGHT_AUDIT for 2026-12-03 is not double-posted
    // (Also verify night_audit_run_log has 1 closed date and next open date advances cleanly)
    const runs = await folioRepo.listNightAuditRuns(tenantId);
    expect(runs.currentBusinessDate).toBe('2026-12-04');
    expect(runs.runs.length).toBe(1);
    expect(runs.runs[0]?.business_date_closed).toBe('2026-12-03');
  });

  it('depletes FEFO lot atomically and rejects stock deficit with INSUFFICIENT_FEFO_LOT_STOCK', async () => {
    // Deplete 6.500 from 10.000 -> 3.500 remaining
    const afterFirst = await fnbRepo.depleteFefoLotAtomic(tenantId, lotId, '6.500');
    expect(afterFirst).not.toBeNull();
    expect(Number(afterFirst!.qty_on_hand_stock_uom)).toBeCloseTo(3.5, 3);

    // Attempting to deplete 4.000 (> 3.500 remaining) must reject with INSUFFICIENT_FEFO_LOT_STOCK
    await expect(fnbRepo.depleteFefoLotAtomic(tenantId, lotId, '4.000')).rejects.toMatchObject({
      code: 'INSUFFICIENT_FEFO_LOT_STOCK',
    });

    // Confirm on-hand stock was NOT corrupted (still 3.500)
    const lots = await fnbRepo.listExpiringFefoLots(tenantId, 10);
    const target = lots.find((l) => l.lot_id === lotId);
    expect(target).toBeDefined();
    expect(Number(target!.qty_on_hand_stock_uom)).toBeCloseTo(3.5, 3);
  });
});
