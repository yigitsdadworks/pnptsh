import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  RmsRateCalendarRepository,
  hydrateLiveReportDataSource,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-9 Sprint 01 — Night Audit, Ledger Tax Integrity, City Ledger, Hydrator & Bank POS Valor (P0-01..P0-06, P0-19)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const rmsRepo = new RmsRateCalendarRepository(driver);

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const startDate = '2026-08-01';
  const vknId1 = crypto.randomUUID();
  const vknId2 = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const agencyCariId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const unit1 = crypto.randomUUID();
  const unit2 = crypto.randomUUID();
  const unit3 = crypto.randomUUID();
  const unit4 = crypto.randomUUID();
  const unit5 = crypto.randomUUID();
  const unit6 = crypto.randomUUID();

  beforeAll(async () => {
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
        'wave7-gate-test-key-not-a-secret-000000000000';
    }

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W901_${suf}`, `Wave9 Sprint01 Resort ${suf}`, startDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Wave9 Hotel Operator AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1),
           ($2::uuid, $3::uuid, $5, 'Wave9 Devremulk Entity AS', 'Bolu VD', 'TIMESHARE_DEV', 2, 1)`,
        [
          vknId1,
          vknId2,
          tenantId,
          `91${String(crypto.randomInt(10_000_000, 99_999_999))}`,
          `92${String(crypto.randomInt(10_000_000, 99_999_999))}`,
        ],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave9 Main Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BW9_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal W9', 3, 2)`,
        [categoryId, tenantId, `CW9_${suf}`],
      );
      for (const [idx, uid] of [unit1, unit2, unit3, unit4, unit5, unit6].entries()) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-9', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
          [uid, tenantId, `90${idx + 1}`, blockId, categoryId],
        );
      }
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Bed & Breakfast')`,
        [packageId, tenantId, `PKW9_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `PLW9_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Gross Inclusive W9', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `RPW9_${suf}`, packageId, cancelPolicyId],
      );
      // Seed statutory tax schedule (10% ROOM KDV, 2% ROOM KV, 20% SPA/MINIBAR KDV)
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KDV_FNB_10', 10.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KDV_SPA_20', 20.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KDV_MINIBAR_20', 20.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );
      // Seed RMS rate grid (1120.00 GROSS-inclusive for 2026-08-01..2026-08-05)
      for (const stayDate of ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04', '2026-08-05']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, bid_hurdle_price)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 1120.00, 1120.00, 300.00, 800.00)`,
          [tenantId, ratePlanId, categoryId, stayDate],
        );
      }
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', '120.02.AG_W9', '7123456789', 'Wave9 Tour Agency AS', 'TRY')`,
        [agencyCariId, tenantId],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Deniz', 'Kaya', '10000000146', 'E', '1988-05-10')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave9 GM', 'D01_GENERAL_MANAGER', 1, 50000.00)`,
        [staffUserId, tenantId, `w9_gm_${suf}`],
      );
      // Configure custom card tender 'TROY_VIP' -> 108.01.009
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES
           ($1::uuid, 'TROY_VIP', 'CARD', '108.01.009', true),
           ($1::uuid, 'CASH', 'CASH', '100.01.001', true)`,
        [tenantId],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('P0-01 + P0-02 + P0-03: Group Master bills both Rooms 1 & 2, 1000/3 kuruş exact, overstay billed, and grid rate is GROSS-inclusive', async () => {
    const groupRes1 = crypto.randomUUID();
    const groupRes2 = crypto.randomUUID();
    const sharedMasterWinId = crypto.randomUUID();

    const kurusResId = crypto.randomUUID();
    const kurusWinId = crypto.randomUUID();

    const overstayResId = crypto.randomUUID();
    const overstayWinId = crypto.randomUUID();

    const gridResId = crypto.randomUUID();
    const gridWinId = crypto.randomUUID();

    // Verify P0-03 quoteAndValidateStayPricing returns GROSS-inclusive D1 breakdown matching 1120.00
    const quote = await rmsRepo.quoteStayPricing(tenantId, {
      categoryId,
      ratePlanId,
      arrivalDate: '2026-08-01',
      departureDate: '2026-08-02',
      adultCount: 2,
    });
    expect(quote.ok).toBe(true);
    expect(quote.taxMode).toBe('GROSS_INCLUSIVE');
    expect(quote.agreedTotalTry).toBe('1120.00');
    expect(quote.netTotalTry).toBe('1000.00');
    expect(quote.kdvTotalTry).toBe('100.00');
    expect(quote.konaklamaTaxTotalTry).toBe('20.00');

    await driver.withTenantTransaction(tenantId, async (client) => {
      // 1. Group Master: 2 child reservations routed to ONE shared master_pm_folio_win_id
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
            assigned_unit_id, arrival_date, departure_date, adult_count, child_count,
            reservation_status, channel_source_code, agreed_total_try)
         VALUES
           ($1::uuid, $5::uuid, 'GRP-R1', $6::uuid, $7::uuid, $8::uuid, $9::uuid, '2026-08-01', '2026-08-04', 2, 0, 'CHECKED_IN', 'GROUP', 3360.00),
           ($2::uuid, $5::uuid, 'GRP-R2', $6::uuid, $7::uuid, $8::uuid, $10::uuid, '2026-08-01', '2026-08-04', 2, 0, 'CHECKED_IN', 'GROUP', 3360.00),
           ($3::uuid, $5::uuid, 'KURUS-3N', $6::uuid, $7::uuid, $8::uuid, $11::uuid, '2026-08-01', '2026-08-04', 2, 0, 'CHECKED_IN', 'DIRECT', 1000.00),
           ($4::uuid, $5::uuid, 'OVERSTAY-1', $6::uuid, $7::uuid, $8::uuid, $12::uuid, '2026-08-01', '2026-08-02', 2, 0, 'CHECKED_IN', 'DIRECT', 1120.00)`,
        [
          groupRes1,
          groupRes2,
          kurusResId,
          overstayResId,
          tenantId,
          profileId,
          categoryId,
          ratePlanId,
          unit1,
          unit2,
          unit3,
          unit4,
        ],
      );

      // Grid-only reservation (agreed_total_try = 0 -> Priority (c) rate-grid lookup)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
            assigned_unit_id, arrival_date, departure_date, adult_count, child_count,
            reservation_status, channel_source_code, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, 'GRID-P03', $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-08-01', '2026-08-04', 2, 0, 'CHECKED_IN', 'DIRECT', 0.00)`,
        [gridResId, tenantId, profileId, categoryId, ratePlanId, unit5],
      );

      // Shared Group Master folio window + individual windows for kurus/overstay/grid stays
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
         VALUES
           ($1::uuid, $5::uuid, $6::uuid, $10::uuid, 1, 'GROUP_MASTER', 'OPEN'),
           ($2::uuid, $5::uuid, $7::uuid, $10::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN'),
           ($3::uuid, $5::uuid, $8::uuid, $10::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN'),
           ($4::uuid, $5::uuid, $9::uuid, $10::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN')`,
        [
          sharedMasterWinId,
          kurusWinId,
          overstayWinId,
          gridWinId,
          tenantId,
          groupRes1,
          kurusResId,
          overstayResId,
          gridResId,
          vknId1,
        ],
      );

      // Route BOTH Group Room 1 and Group Room 2 to sharedMasterWinId via public.folio_routing_rule
      await client.query(
        `INSERT INTO public.folio_routing_rule
           (routing_rule_id, tenant_id, reservation_id, trx_code_pattern, target_folio_window_id, target_seller_vkn_id)
         VALUES
           (gen_random_uuid(), $1::uuid, $2::uuid, 'ROOM%', $4::uuid, $5::uuid),
           (gen_random_uuid(), $1::uuid, $3::uuid, 'ROOM%', $4::uuid, $5::uuid)`,
        [tenantId, groupRes1, groupRes2, sharedMasterWinId, vknId1],
      );
    });

    // Execute Night Audit for 3 consecutive business dates: 2026-08-01, 2026-08-02, 2026-08-03
    const na1 = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      overrideReason: 'Wave9 Night Audit day-1 overstay test',
      actorUserId: staffUserId,
    });
    expect(na1.closedBusinessDate).toBe('2026-08-01');
    const na2 = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      overrideReason: 'Wave9 Night Audit day-2 overstay test',
      actorUserId: staffUserId,
    });
    expect(na2.closedBusinessDate).toBe('2026-08-02');
    const na3 = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      overrideReason: 'Wave9 Night Audit day-3 overstay test',
      actorUserId: staffUserId,
    });
    expect(na3.closedBusinessDate).toBe('2026-08-03');

    await driver.withTenantTransaction(tenantId, async (client) => {
      // P0-01: Both Group Room 1 AND Group Room 2 were billed on sharedMasterWinId on 2026-08-01!
      const grpNight1 = await client.query<{ reference_no: string; gross_amount_try: string }>(
        `SELECT reference_no, gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND business_date = '2026-08-01'
            AND trx_code = 'ROOM_NIGHT_AUDIT'
            AND TRIM(entry_direction) = 'D'
          ORDER BY reference_no`,
        [tenantId, sharedMasterWinId],
      );
      expect(grpNight1.rows).toHaveLength(2);
      const refs = grpNight1.rows.map((r) => r.reference_no).sort();
      expect(refs).toEqual([`NA:${groupRes1}`, `NA:${groupRes2}`].sort());
      expect(grpNight1.rows[0]?.gross_amount_try).toBe('1120.00');
      expect(grpNight1.rows[1]?.gross_amount_try).toBe('1120.00');

      // P0-02 (a): 1000.00 / 3 nights reconciles to exact 1000.00 (333.33 + 333.33 + 333.34)
      const kurusRows = await client.query<{ business_date: string; gross_amount_try: string }>(
        `SELECT TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND trx_code = 'ROOM_NIGHT_AUDIT'
            AND TRIM(entry_direction) = 'D'
          ORDER BY business_date ASC`,
        [tenantId, kurusWinId],
      );
      expect(kurusRows.rows).toEqual([
        { business_date: '2026-08-01', gross_amount_try: '333.33' },
        { business_date: '2026-08-02', gross_amount_try: '333.33' },
        { business_date: '2026-08-03', gross_amount_try: '333.34' },
      ]);

      // P0-02 (b): Overstay CHECKED_IN guest (departure_date 2026-08-02) is STILL billed on 08-02 & 08-03!
      const overstayRows = await client.query<{ business_date: string; gross_amount_try: string }>(
        `SELECT TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND trx_code = 'ROOM_NIGHT_AUDIT'
            AND TRIM(entry_direction) = 'D'
          ORDER BY business_date ASC`,
        [tenantId, overstayWinId],
      );
      expect(overstayRows.rows).toHaveLength(3);
      expect(overstayRows.rows.map((r) => r.business_date)).toEqual([
        '2026-08-01',
        '2026-08-02',
        '2026-08-03',
      ]);
      expect(overstayRows.rows[1]?.gross_amount_try).toBe('1120.00');
      expect(overstayRows.rows[2]?.gross_amount_try).toBe('1120.00');

      // P0-03: Grid-only Priority (c) stay matches quoteAndValidateStayPricing (1120 gross = 1000 net + 100 KDV + 20 KV, NOT 1254.40!)
      const gridRow = await client.query<{
        net_amount_try: string;
        kdv_amount_try: string;
        konaklama_tax_amt_try: string;
        gross_amount_try: string;
      }>(
        `SELECT net_amount_try::numeric(18,2)::text AS net_amount_try,
                kdv_amount_try::numeric(18,2)::text AS kdv_amount_try,
                konaklama_tax_amt_try::numeric(18,2)::text AS konaklama_tax_amt_try,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
            AND business_date = '2026-08-01'
            AND trx_code = 'ROOM_NIGHT_AUDIT'
            AND TRIM(entry_direction) = 'D'`,
        [tenantId, gridWinId],
      );
      expect(gridRow.rows[0]).toEqual({
        net_amount_try: '1000.00',
        kdv_amount_try: '100.00',
        konaklama_tax_amt_try: '20.00',
        gross_amount_try: '1120.00',
      });
    });
  });

  it('P0-04: transferFolioEntryToWindow preserves 600/391/360 tax legs and rejects cross-seller_vkn_id transfers with 422', async () => {
    const resId = crypto.randomUUID();
    const win1Id = crypto.randomUUID();
    const win2Id = crypto.randomUUID();
    const win3OtherVknId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
            assigned_unit_id, arrival_date, departure_date, adult_count, child_count,
            reservation_status, channel_source_code, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, 'XFER-P04', $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-08-04', '2026-08-06', 2, 0, 'CHECKED_IN', 'DIRECT', 1120.00)`,
        [resId, tenantId, profileId, categoryId, ratePlanId, unit6],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN'),
           ($2::uuid, $4::uuid, $5::uuid, $6::uuid, 2, 'COMPANY_BILLING', 'OPEN'),
           ($3::uuid, $4::uuid, $5::uuid, $7::uuid, 3, 'OWNER_HOA', 'OPEN')`,
        [win1Id, win2Id, win3OtherVknId, tenantId, resId, vknId1, vknId2],
      );
    });

    const charge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: resId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: 1120,
      applyAccommodationTax: true,
    });

    // Cross-VKN transfer to Window 3 MUST fail closed with 422 CROSS_VKN_WINDOW_TRANSFER_FORBIDDEN
    await expect(
      folioRepo.transferFolioEntryToWindow(tenantId, charge.entry_id, 3),
    ).rejects.toThrow(/CROSS_VKN_WINDOW_TRANSFER_FORBIDDEN/);

    // Same-VKN 50% split to Window 2 MUST transfer 600 (500), 391 (50), 360 (10) accurately
    const split = await folioRepo.transferFolioEntryToWindow(tenantId, charge.entry_id, 2, {
      operationMode: 'SPLIT_PERCENT',
      splitPercent: 50,
      reason: '50% corporate split',
    });
    expect(split.transferredGrossTry).toBe('560.00');
    expect(split.remainingGrossTry).toBe('560.00');

    await driver.withTenantTransaction(tenantId, async (client) => {
      const targetLegs = await client.query<{
        logo_gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code, TRIM(entry_direction) AS entry_direction,
                debit_amount_try::numeric(18,2)::text AS debit_amount_try,
                credit_amount_try::numeric(18,2)::text AS credit_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
          ORDER BY logo_gl_account_code`,
        [tenantId, win2Id],
      );
      expect(targetLegs.rows).toEqual([
        { logo_gl_account_code: '120.01.001', entry_direction: 'D', debit_amount_try: '560.00', credit_amount_try: '0.00' },
        { logo_gl_account_code: '360.02.001', entry_direction: 'C', debit_amount_try: '0.00', credit_amount_try: '10.00' },
        { logo_gl_account_code: '391.01.010', entry_direction: 'C', debit_amount_try: '0.00', credit_amount_try: '50.00' },
        { logo_gl_account_code: '600.01.001', entry_direction: 'C', debit_amount_try: '0.00', credit_amount_try: '500.00' },
      ]);
    });
  });

  it('P0-05: City Ledger AR transfer and Batch Agency Invoice preserve mixed-outlet 10% Room + 20% Spa/Alcohol tax buckets', async () => {
    const resId = crypto.randomUUID();
    const clWinId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
            agency_cari_id, arrival_date, departure_date, adult_count, child_count,
            reservation_status, channel_source_code, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, 'CL-MIX-P05', $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-08-04', '2026-08-05', 2, 0, 'CHECKED_IN', 'B2B_AGENCY', 1120.00)`,
        [resId, tenantId, profileId, categoryId, ratePlanId, agencyCariId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, seller_vkn_id, payer_cari_id, window_number, window_purpose, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 1, 'AGENCY_MASTER', 'OPEN')`,
        [clWinId, tenantId, resId, vknId1, agencyCariId],
      );
    });

    // Post mixed taxes: Room 1120.00 (1000 net + 100 KDV @ 10% + 20 KV @ 2%) + Spa 1200.00 (1000 net + 200 KDV @ 20% + 0 KV)
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: resId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: 1120,
      applyAccommodationTax: true,
    });
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: resId,
      windowNumber: 1,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: 1200,
      applyAccommodationTax: false,
      kdvTaxTypeCode: 'KDV_SPA_20',
    });

    const clXfer = await folioRepo.postCityLedgerTransfer(tenantId, {
      reservationId: resId,
      windowNumber: 1,
      payerCariId: agencyCariId,
      grossAmountTry: 2320,
    });

    await driver.withTenantTransaction(tenantId, async (client) => {
      const arRow = await client.query<{
        net_amount_try: string;
        kdv_amount_try: string;
        konaklama_tax_amt_try: string;
        gross_amount_try: string;
      }>(
        `SELECT net_amount_try::numeric(18,2)::text AS net_amount_try,
                kdv_amount_try::numeric(18,2)::text AS kdv_amount_try,
                konaklama_tax_amt_try::numeric(18,2)::text AS konaklama_tax_amt_try,
                gross_amount_try::numeric(18,2)::text AS gross_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND entry_id = $2::uuid`,
        [tenantId, clXfer.entryId],
      );
      expect(arRow.rows[0]).toEqual({
        net_amount_try: '2000.00',
        kdv_amount_try: '300.00',
        konaklama_tax_amt_try: '20.00',
        gross_amount_try: '2320.00',
      });
    });

    const inv = await folioRepo.generateBatchAgencyInvoice(tenantId, {
      cariId: agencyCariId,
      agencyCode: '120.02.AG_W9',
    });
    expect(inv.totalNetTry).toBe('2000.00');
    expect(inv.kdvTotalTry).toBe('300.00');
    expect(inv.konaklamaTaxTotalTry).toBe('20.00');
    expect(inv.totalGrossTry).toBe('2320.00');
    expect(inv.taxBuckets).toEqual([
      {
        kdvRatePct: 10,
        netAmountTry: '1000.00',
        kdvAmountTry: '100.00',
        konaklamaTaxAmtTry: '20.00',
        grossAmountTry: '1120.00',
      },
      {
        kdvRatePct: 20,
        netAmountTry: '1000.00',
        kdvAmountTry: '200.00',
        konaklamaTaxAmtTry: '0.00',
        grossAmountTry: '1200.00',
      },
    ]);
  });

  it('P0-06: LiveReportSqlHydrator excludes payments from revenue, counts distinct rooms (not occupants), and filters senet & spa enums', async () => {
    const hydTenantId = crypto.randomUUID();
    const hydSuf = hydTenantId.slice(0, 8);
    const hydDate = '2026-09-10';
    const hydVknId = crypto.randomUUID();
    const hydBlockId = crypto.randomUUID();
    const hydCatId = crypto.randomUUID();
    const hydUnitId = crypto.randomUUID();
    const hydProfileId = crypto.randomUUID();
    const hydResId = crypto.randomUUID();
    const hydWinId = crypto.randomUUID();
    const hydContractId = crypto.randomUUID();
    const hydProfitCenterId = crypto.randomUUID();
    const hydCabinId = crypto.randomUUID();
    const hydSpaServiceId = crypto.randomUUID();

      await driver.withTransaction(async (client) => {
        await client.query(
          `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
           VALUES ($1::uuid, $2, $3, $4::date)`,
          [hydTenantId, `HYD_${hydSuf}`, `Hydrator Test ${hydSuf}`, hydDate],
        );
        await client.query(
          `INSERT INTO public.legal_entity_vkn
             (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
           VALUES ($1::uuid, $2::uuid, $3, 'Hydrator Hotel AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
          [hydVknId, hydTenantId, `95${String(crypto.randomInt(10_000_000, 99_999_999))}`],
        );
        await client.query(
          `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
           VALUES ($1::uuid, $2::uuid, $3, 'Block H', 'HOTEL_WING')`,
          [hydBlockId, hydTenantId, `BH_${hydSuf}`],
        );
        await client.query(
          `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
           VALUES ($1::uuid, $2::uuid, $3, 'Standard H', 4, 2)`,
          [hydCatId, hydTenantId, `CH_${hydSuf}`],
        );
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, 'H101', $3::uuid, 1, 'SEC-H', $4::uuid, 'OCCUPIED', 'INSPECTED')`,
          [hydUnitId, hydTenantId, hydBlockId, hydCatId],
        );
        await client.query(
          `INSERT INTO public.golden_profile
             (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
           VALUES ($1::uuid, $2::uuid, 'TR', 'Family', 'Guest', '10000000146', 'E', '1985-04-12')`,
          [hydProfileId, hydTenantId],
        );
        await client.query(
          `INSERT INTO public.statutory_tax_rate_schedule
             (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
           VALUES
             ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
             ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01'::date, NULL)`,
          [hydTenantId],
        );
        await client.query(
          `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
           VALUES ($1::uuid, 'CARD', 'CARD', '108.01.001', true)`,
          [hydTenantId],
        );
        await client.query(
          `INSERT INTO public.reservation_master
             (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
              arrival_date, departure_date, adult_count, child_count, reservation_status, channel_source_code, agreed_total_try)
           VALUES ($1::uuid, $2::uuid, 'FAM-4', $3::uuid, $4::uuid, $5::uuid, '2026-09-10', '2026-09-12', 2, 2, 'CHECKED_IN', 'DIRECT', 1120.00)`,
          [hydResId, hydTenantId, hydProfileId, hydCatId, hydUnitId],
        );
        await client.query(
          `INSERT INTO public.folio_window
             (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN')`,
          [hydWinId, hydTenantId, hydResId, hydVknId],
        );
        // Insert 4 distinct family occupants in the SAME single room!
        for (let i = 0; i < 4; i += 1) {
          const occProfileId = i === 0 ? hydProfileId : crypto.randomUUID();
          if (i > 0) {
            await client.query(
              `INSERT INTO public.golden_profile
                 (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
               VALUES ($1::uuid, $2::uuid, 'TR', $3, 'Guest', $4, 'K', '1992-06-15')`,
              [occProfileId, hydTenantId, `Member${i}`, `P9000000${i}`],
            );
          }
          await client.query(
            `INSERT INTO public.reservation_stay_occupant
               (stay_id, tenant_id, seller_vkn_id, unit_id, reservation_id, profile_id,
                arrival_date, departure_date, sharer_arrival_date, sharer_departure_date,
                target_folio_window_id, occupant_status, business_date)
             VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                     '2026-09-10', '2026-09-12', '2026-09-10', '2026-09-12', $6::uuid, 'CHECKED_IN', $7::date)`,
            [hydTenantId, hydVknId, hydUnitId, hydResId, occProfileId, hydWinId, hydDate],
          );
        }
        // Insert timeshare contract (past cooling-off) + 2 past-due senets: 1 PAID_SETTLED (excluded), 1 IN_PORTFOLIO (counted)
        await client.query(
          `INSERT INTO public.timeshare_deed_contract
             (ts_contract_id, tenant_id, contract_no, legal_regime, unit_id, annual_period_no, period_nights,
              period_co_owner_num, period_co_owner_den, tapu_unit_share_num, tapu_unit_share_den,
              buyer_profile_id, construction_permit_ok, contract_currency, total_contract_price,
              signed_at, handwritten_ack_verified, cooling_off_ends_at, estate_escrow_hold, contract_status)
           VALUES
             ($1::uuid, $2::uuid, $3, 'DEVREMULK_DEEDED_KMK', $4::uuid, 10, 15,
              1, 52, 1, 52,
              $5::uuid, true, 'TRY', 100000.00,
              '2026-06-01T10:00:00Z', true, '2026-06-15T10:00:00Z', false, 'ACTIVE')`,
          [hydContractId, hydTenantId, `DVR-${hydSuf}`, hydUnitId, hydProfileId],
        );
        await client.query(
          `INSERT INTO public.promissory_senet_note
             (senet_id, tenant_id, ts_contract_id, installment_seq_no, total_installments, note_legal_form, due_date, amount_try, custody_status)
           VALUES
             (gen_random_uuid(), $1::uuid, $2::uuid, 1, 12, 'NAMA_YAZILI_SENET', '2026-09-01', 5000.00, 'PAID_SETTLED'),
             (gen_random_uuid(), $1::uuid, $2::uuid, 2, 12, 'NAMA_YAZILI_SENET', '2026-09-05', 5000.00, 'IN_PORTFOLIO')`,
          [hydTenantId, hydContractId],
        );
        // Insert 3 spa bookings: 1 CONFIRMED, 1 NO_SHOW, 1 VOIDED
        await client.query(
          `INSERT INTO public.profit_center_facility
             (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Hydrator Spa', 11, 'SPA_WELLNESS', 'CC-SPA-H')`,
          [hydProfitCenterId, hydTenantId, hydVknId, `SPAH_${hydSuf}`],
        );
        await client.query(
          `INSERT INTO public.spa_cabin_resource
             (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 'CAB-H1', false, ARRAY['MASSAGE'], 'READY_INSPECTED')`,
          [hydCabinId, hydTenantId, hydVknId],
        );
        await client.query(
          `INSERT INTO public.spa_service_menu_item
             (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes,
              turnaround_buffer_mins, required_therapist_cnt, required_modality_tag, requires_thermal_refill,
              fatigue_points_score, sale_price_try, tax_type_code, requires_medical_clearance, service_classification)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 'MASSAGE-H', 'Thermal Massage', 60, 0, 1, 'MASSAGE', false, 2.00, 1500.00, 'KDV_SPA_20', false, 'AESTHETIC_WELLNESS')`,
          [hydSpaServiceId, hydTenantId, hydProfitCenterId],
        );
        await client.query(
          `INSERT INTO public.spa_appointment_booking
             (spa_booking_id, tenant_id, guest_profile_id, service_id, cabin_id, appointment_date,
              appointment_start_ts, appointment_end_ts, effective_block_end_ts,
              assigned_therapist_ids, mobile_equipment_ids,
              treatment_range, turnaround_clean_range,
              requires_thermal_refill, fatigue_points_score, health_intake_signed,
              booking_status, is_experiment, is_reconstructed, is_code_325_exempt, requires_medical_clearance)
           VALUES
             (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
              '2026-09-10T10:00:00Z', '2026-09-10T11:00:00Z', '2026-09-10T11:00:00Z',
              ARRAY[]::uuid[], ARRAY[]::uuid[],
              tstzrange('2026-09-10T10:00:00Z', '2026-09-10T11:00:00Z', '[)'),
              tstzrange('2026-09-10T11:00:00Z', '2026-09-10T11:15:00Z', '[)'),
              false, 2.0, true, 'CONFIRMED', false, false, false, false),
             (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
              '2026-09-10T12:00:00Z', '2026-09-10T13:00:00Z', '2026-09-10T13:00:00Z',
              ARRAY[]::uuid[], ARRAY[]::uuid[],
              tstzrange('2026-09-10T12:00:00Z', '2026-09-10T13:00:00Z', '[)'),
              tstzrange('2026-09-10T13:00:00Z', '2026-09-10T13:15:00Z', '[)'),
              false, 2.0, true, 'NO_SHOW', false, false, false, false),
             (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
              '2026-09-10T14:00:00Z', '2026-09-10T15:00:00Z', '2026-09-10T15:00:00Z',
              ARRAY[]::uuid[], ARRAY[]::uuid[],
              tstzrange('2026-09-10T14:00:00Z', '2026-09-10T15:00:00Z', '[)'),
              tstzrange('2026-09-10T15:00:00Z', '2026-09-10T15:15:00Z', '[)'),
              false, 2.0, true, 'VOIDED', false, false, false, false)`,
          [hydTenantId, hydProfileId, hydSpaServiceId, hydCabinId, hydDate],
        );
      });

      // Post 1120.00 Room charge (1000.00 net revenue) AND 1120.00 Card payment (NOT revenue!)
      await folioRepo.postFolioCharge(hydTenantId, {
        reservationId: hydResId,
        windowNumber: 1,
        trxCode: 'ROOM_CHARGE',
        grossAmountTry: 1120,
        applyAccommodationTax: true,
      });
      await folioRepo.postFolioPayment(hydTenantId, {
        reservationId: hydResId,
        windowNumber: 1,
        tenderCode: 'CARD',
        amountTry: 1120,
      });

      const snap = await hydrateLiveReportDataSource(driver, hydTenantId, hydDate);
      expect(snap.netRoomRevenueTry).toBe('1000.00');
      expect(snap.totalNetRevenueTry).toBe('1000.00'); // Payment was NOT counted as revenue!
      expect(snap.soldRoomNights).toBe(1); // 1 room, NOT 4 occupants!
      expect(snap.overdueSenetCount).toBe(1); // Excludes PAID_SETTLED!
      expect(snap.spaAppointmentsCount).toBe(1); // Excludes NO_SHOW & VOIDED!
  });

  it('P0-19: Bank POS Valor Settlement matches custom CARD/108 tenders, fails closed without terminal/MDR, and posts balanced 102+770=108 clearing', async () => {
    const posResId = crypto.randomUUID();
    const posWinId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
            arrival_date, departure_date, adult_count, child_count, reservation_status, channel_source_code, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, 'POS-P19', $3::uuid, $4::uuid, $5::uuid, '2026-08-04', '2026-08-05', 2, 0, 'CHECKED_IN', 'DIRECT', 1000.00)`,
        [posResId, tenantId, profileId, categoryId, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'GUEST_INCIDENTALS', 'OPEN')`,
        [posWinId, tenantId, posResId, vknId1],
      );
      // Post a custom TROY_VIP card payment (trx_code = 'TROY_VIP', NOT 'PAY_CARD%'), debiting 108.01.009
      const payBatch = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id
         ) VALUES
         (
           gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
           '2026-08-04', 'D', 'TROY_VIP', 'SETTLEMENT', '108.01.009',
           1000.00, 0.00, 0.00, 0.00, 0.00,
           1000.00, 'TRY', 1000.00, 1000.00, 0.00,
           1000.00, false, 'PAYMENT', $4::uuid
         ),
         (
           gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
           '2026-08-04', 'C', 'TROY_VIP', 'SETTLEMENT', '120.01.001',
           1000.00, 0.00, 0.00, 0.00, 0.00,
           1000.00, 'TRY', 1000.00, 0.00, 1000.00,
           1000.00, false, 'PAYMENT', $4::uuid
         )`,
        [tenantId, posWinId, vknId1, payBatch],
      );
    });

    // Fail-closed checks: no hardcoded 'POS-TERM-01' or 1.8% MDR fallback!
    await expect(folioRepo.closeBankPosValorBatch(tenantId, {})).rejects.toThrow(
      /BANK_POS_TERMINAL_ID_REQUIRED/,
    );
    await expect(
      folioRepo.closeBankPosValorBatch(tenantId, { bankTerminalId: 'GARANTI-TERM-77' }),
    ).rejects.toThrow(/BANK_POS_MDR_PCT_REQUIRED/);

    // Explicit terminal & MDR succeeds and posts balanced 102 + 770 = 108 clearing voucher
    const batch = await folioRepo.closeBankPosValorBatch(tenantId, {
      bankTerminalId: 'GARANTI-TERM-77',
      defaultMdrPct: 2.5,
      targetStatus: 'SETTLED',
    });
    expect(batch.closedCount).toBe(1);
    expect(batch.bankTerminalId).toBe('GARANTI-TERM-77');
    expect(batch.grossTotalTry).toBe('1000.00');
    expect(batch.mdrCommissionTry).toBe('25.00');
    expect(batch.netSettlementTry).toBe('975.00');
    expect(batch.clearingJournalBatchId).toBeTruthy();

    await driver.withTenantTransaction(tenantId, async (client) => {
      const legs = await client.query<{
        logo_gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code, TRIM(entry_direction) AS entry_direction,
                debit_amount_try::numeric(18,2)::text AS debit_amount_try,
                credit_amount_try::numeric(18,2)::text AS credit_amount_try
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND journal_batch_id = $2::uuid
          ORDER BY logo_gl_account_code`,
        [tenantId, batch.clearingJournalBatchId],
      );
      expect(legs.rows).toEqual([
        { logo_gl_account_code: '102.01.001', entry_direction: 'D', debit_amount_try: '975.00', credit_amount_try: '0.00' },
        { logo_gl_account_code: '108.01.009', entry_direction: 'C', debit_amount_try: '0.00', credit_amount_try: '1000.00' },
        { logo_gl_account_code: '770.01.001', entry_direction: 'D', debit_amount_try: '25.00', credit_amount_try: '0.00' },
      ]);
    });
  });
});
