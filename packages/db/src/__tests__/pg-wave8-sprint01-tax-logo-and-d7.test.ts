import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Decimal, Money, computeEightStepHospitalityWaterfall } from '@panoptesh/kernel';
import {
  buildLogoSalesInvoicePayload,
  pushForeignOtaKdv2ReverseCharge,
  type LogoApiClient,
  type LogoRestVoucherResponse,
} from '@panoptesh/connector-logo-rest';
import {
  CoreFolioAndNightAuditRepository,
  CorePmsOperationsRepository,
  DynamicDomainTableRepository,
  ExternalIntegrationHubRepository,
  CanonicalFnbSpaRepository,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function createRecordingLogoClient(initialRef = 8100): {
  readonly client: LogoApiClient;
  readonly postCalls: Array<{ endpoint: string; payload: Record<string, unknown> }>;
} {
  let nextRef = initialRef;
  const postCalls: Array<{ endpoint: string; payload: Record<string, unknown> }> = [];
  const client: LogoApiClient = {
    async getVoucherByDocNumber(): Promise<LogoRestVoucherResponse | null> {
      return null;
    },
    async getSalesInvoiceByDocNumber(): Promise<LogoRestVoucherResponse | null> {
      return null;
    },
    async queryByDocTrackNr(): Promise<LogoRestVoucherResponse | null> {
      return null;
    },
    async postVoucher(
      endpoint: string,
      payload: Record<string, unknown>,
    ): Promise<LogoRestVoucherResponse> {
      postCalls.push({ endpoint, payload });
      const ref = nextRef++;
      return {
        logicalRef: ref,
        docNumber: String(payload['DOC_NUMBER'] ?? ''),
        status: 'CREATED',
      };
    },
  };
  return { client, postCalls };
}

describe('Wave-8 Sprint 01 — Statutory Tax Split (P0-01/P1-18/P1-05), Logo Invoice Integrity (P0-02), D7 & Logo Connector (P0-12/P0-16)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const opsRepo = new CorePmsOperationsRepository(driver);
  const spaRepo = new CanonicalFnbSpaRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);
  const dynRepo = new DynamicDomainTableRepository(driver);

  const envSnapshot: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'PANOPTESH_LOGO_RETAIL_ARP_CODE',
    'PANOPTESH_LOGO_USERNAME',
    'PANOPTESH_LOGO_PASSWORD',
    'PANOPTESH_LOGO_FIRM_NR',
    'PANOPTES_LOGO_REST_URL',
  ];

  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-15';
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId1 = crypto.randomUUID();
  const unitId2 = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const therapistId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const cabinId = crypto.randomUUID();
  const spaServiceId = crypto.randomUUID();
  const agencyCariId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const reservationId1 = crypto.randomUUID();
  const reservationId2 = crypto.randomUUID();
  const window1Id = crypto.randomUUID();
  const window2Id = crypto.randomUUID();
  const cityLedgerWindowId = crypto.randomUUID();

  beforeAll(async () => {
    for (const k of ENV_KEYS) envSnapshot[k] = process.env[k];
    process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = '120.01.RETAIL';
    process.env['PANOPTESH_LOGO_USERNAME'] = 'logo_w8_user';
    process.env['PANOPTESH_LOGO_PASSWORD'] = 'logo_w8_pass';
    process.env['PANOPTESH_LOGO_FIRM_NR'] = '001';
    process.env['PANOPTES_LOGO_REST_URL'] = 'https://logo-erp.example.test';
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = 'wave7-gate-test-key-not-a-secret-000000000000';
    }

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W801_${suf}`, `Wave8 Sprint01 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave8 Sprint01 Hospitality AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `81${String(crypto.randomInt(10_000_000, 99_999_999))}`],
      );
      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, usali_schedule_code,
           logo_gl_account_code, tax_category_hint, apply_accommodation_tax, is_active
         ) VALUES
           ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
           ($1::uuid, 'TRX_CODE', 'ROOM_STD', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
           ($1::uuid, 'TRX_CODE', 'FNB_RESTAURANT', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'FNB_DINNER', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'MINIBAR', 'FNB', '600.02.001', 'MINIBAR', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'MINIBAR_BAR', 'FNB', '600.02.001', 'MINIBAR', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'MINIBAR_ALCOHOL', 'FNB', '600.02.001', 'MINIBAR', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'SPA_THERMAL', 'SPA_WELLNESS', '600.03.001', 'SPA', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', '*', 'FNB', '600.02.001', 'FNB', FALSE, TRUE)
         ON CONFLICT (tenant_id, mapping_scope, mapping_key) DO NOTHING`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'W801 Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `B81_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 3, 2)`,
        [categoryId, tenantId, `C81_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $3::uuid, '801', $4::uuid, 8, 'SEC-8', $5::uuid, 'OCCUPIED', 'INSPECTED'),
                ($2::uuid, $3::uuid, '802', $4::uuid, 8, 'SEC-8', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitId1, unitId2, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Aylin', 'Demir', '10000000146', 'K', '1990-02-20')`,
        [profileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
         VALUES ($1::uuid, $3::uuid, $4, 'Finance Controller', 'FINANCE_CONTROLLER', 10, 50000.00),
                ($2::uuid, $3::uuid, $5, 'Spa Therapist', 'D11_SPA_THERAPIST', 11, 0.00)`,
        [staffUserId, therapistId, tenantId, `fin_${suf}`, `therapist_${suf}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Thermal Spa Center', 11, 'SPA_WELLNESS', 'CC-SPA-81')`,
        [profitCenterId, tenantId, vknId, `SPA_${suf}`],
      );
      await client.query(
        `INSERT INTO public.spa_therapist_roster
           (therapist_user_id, tenant_id, therapist_gender, certified_modalities, daily_fatigue_cap_pts, commission_rate_pct, shift_start_time, shift_end_time, is_active)
         VALUES ($1::uuid, $2::uuid, 'F', ARRAY['THERMAL_BATH', 'MASSAGE'], 12.00, 15.00, '08:00:00', '22:00:00', true)`,
        [therapistId, tenantId],
      );
      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'CAB-W81', false, ARRAY['MASSAGE'], 'READY_INSPECTED')`,
        [cabinId, tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes,
            turnaround_buffer_mins, required_therapist_cnt, required_modality_tag, requires_thermal_refill,
            fatigue_points_score, sale_price_try, tax_type_code, requires_medical_clearance, service_classification)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'SPA-MASSAGE-60', 'Termal Masaj 60dk', 60, 0, 1, 'MASSAGE', false, 2.00, 2400.00, 'KDV_SPA_20', false, 'AESTHETIC_WELLNESS')`,
        [spaServiceId, tenantId, profitCenterId],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', '120.02.TUI_W81', '6123456789', 'TUI Turkey Turizm AS', 'TRY')`,
        [agencyCariId, tenantId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
        [packageId, tenantId, `PK81_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `PL81_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR 81', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `RP81_${suf}`, packageId, cancelPolicyId],
      );
      // Statutory tax schedule with distinct rates per category effective on 2026-07-15
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2026-05-01'::date, '2027-12-31'::date),
                ($1::uuid, 'KDV_FNB_10', 10.0000, '2026-01-01'::date, NULL),
                ($1::uuid, 'KDV_SPA_20', 20.0000, '2026-01-01'::date, NULL),
                ($1::uuid, 'KDV_MINIBAR_20', 20.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, agency_cari_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
            agreed_total_try, agreed_nightly_breakdown_jsonb)
         VALUES ($1::uuid, $3::uuid, $4, $5::uuid, NULL, $6::uuid, $7::uuid, $8::uuid, 'DIRECT', $9::date, '2026-07-18'::date, 'CHECKED_IN', 5550.00, '{}'::jsonb),
                ($2::uuid, $3::uuid, $10, $5::uuid, $11::uuid, $6::uuid, $12::uuid, $8::uuid, 'TOUR_OPERATOR', $9::date, '2026-07-18'::date, 'CHECKED_IN', 5550.00, '{}'::jsonb)`,
        [
          reservationId1,
          reservationId2,
          tenantId,
          `W801-1-${suf}`,
          profileId,
          categoryId,
          unitId1,
          ratePlanId,
          businessDate,
          `W801-2-${suf}`,
          agencyCariId,
          unitId2,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, payer_profile_id, payer_cari_id, seller_vkn_id, window_status)
         VALUES ($1::uuid, $4::uuid, $5::uuid, 1, 'ACCOMMODATION', $7::uuid, NULL, $8::uuid, 'OPEN'),
                ($2::uuid, $4::uuid, $5::uuid, 2, 'CORPORATE', $7::uuid, NULL, $8::uuid, 'OPEN'),
                ($3::uuid, $4::uuid, $6::uuid, 2, 'AGENCY', NULL, $9::uuid, $8::uuid, 'OPEN')`,
        [window1Id, window2Id, cityLedgerWindowId, tenantId, reservationId1, reservationId2, profileId, vknId, agencyCariId],
      );
      await client.query(
        `INSERT INTO public.logo_service_card_map (tenant_id, trx_code, logo_service_code, is_active)
         VALUES ($1::uuid, 'ROOM_CHARGE', 'SRV_ROOM_ACCOM', TRUE),
                ($1::uuid, 'FNB_RESTAURANT', 'SRV_FNB_DINING', TRUE),
                ($1::uuid, 'MINIBAR', 'SRV_MINIBAR', TRUE),
                ($1::uuid, 'SPA_TREATMENT', 'SRV_THERMAL_SPA', TRUE)`,
        [tenantId],
      );
    });
  });

  afterAll(async () => {
    for (const k of ENV_KEYS) {
      if (envSnapshot[k] === undefined) delete process.env[k];
      else process.env[k] = envSnapshot[k];
    }
    await driver.close();
  });

  it('P0-01: F&B (10% KDV) and Minibar (20% KDV) folio postings credit net to 600.02.001 and Output KDV to 391.01.010 / 391.01.020 with 0.00 Konaklama', async () => {
    const fnbEntry = await folioRepo.postFolioCharge(tenantId, {
      reservationId: reservationId1,
      windowNumber: 1,
      trxCode: 'FNB_RESTAURANT',
      grossAmountTry: '1100.00',
      description: 'Lobby Restaurant Dinner',
    });
    const minibarEntry = await folioRepo.postFolioCharge(tenantId, {
      reservationId: reservationId1,
      windowNumber: 1,
      trxCode: 'MINIBAR',
      grossAmountTry: '1200.00',
      description: 'Room Minibar Spirits',
    });

    const fnbRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code, TRIM(entry_direction) AS entry_direction,
                debit_amount_try::numeric(18,2)::text, credit_amount_try::numeric(18,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid
           AND journal_batch_id = (SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $2::uuid)`,
        [tenantId, fnbEntry.entry_id],
      );
      return r.rows;
    });
    const fnbByGl = new Map(fnbRows.map((r) => [r.logo_gl_account_code, r]));
    expect(fnbByGl.get('120.01.001')?.debit_amount_try).toBe('1100.00');
    expect(fnbByGl.get('600.02.001')?.credit_amount_try).toBe('1000.00');
    expect(fnbByGl.get('391.01.010')?.credit_amount_try).toBe('100.00');
    expect(fnbByGl.has('360.02.001')).toBe(false);

    const mbRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code,
                debit_amount_try::numeric(18,2)::text, credit_amount_try::numeric(18,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid
           AND journal_batch_id = (SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $2::uuid)`,
        [tenantId, minibarEntry.entry_id],
      );
      return r.rows;
    });
    const mbByGl = new Map(mbRows.map((r) => [r.logo_gl_account_code, r]));
    expect(mbByGl.get('120.01.001')?.debit_amount_try).toBe('1200.00');
    expect(mbByGl.get('600.02.001')?.credit_amount_try).toBe('1000.00');
    expect(mbByGl.get('391.01.020')?.credit_amount_try).toBe('200.00');
    expect(mbByGl.has('360.02.001')).toBe(false);
  });

  it('P0-01 & P1-18: Spa folio posting uses hotel business_date (not CURRENT_DATE) and credits 600.03.001 net + 391.01.020 Output KDV', async () => {
    const booked = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: profileId,
      cabinId,
      serviceId: spaServiceId,
      therapistUserId: therapistId,
      appointmentStartTs: `${businessDate}T14:00:00.000Z`,
      durationMinutes: 60,
      requiresThermalRefill: false,
      postToFolio: true,
      reservationId: reservationId1,
      folioWindowNumber: 1,
    });

    expect(booked.booking.folio_entry_id).toBeTruthy();

    const spaRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        business_date: string;
        transaction_group: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                transaction_group, debit_amount_try::numeric(18,2)::text, credit_amount_try::numeric(18,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid
           AND journal_batch_id = (SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $2::uuid)`,
        [tenantId, booked.booking.folio_entry_id],
      );
      return r.rows;
    });

    const spaByGl = new Map(spaRows.map((r) => [r.logo_gl_account_code, r]));
    expect(spaByGl.get('120.01.001')?.business_date).toBe(businessDate);
    expect(spaByGl.get('120.01.001')?.transaction_group).toBe('RECEIVABLE');
    expect(spaByGl.get('120.01.001')?.debit_amount_try).toBe('2400.00');
    expect(spaByGl.get('600.03.001')?.credit_amount_try).toBe('2000.00');
    expect(spaByGl.get('391.01.020')?.credit_amount_try).toBe('400.00');
  });

  it('P1-05: computeEightStepHospitalityWaterfall fails closed when kdvRate is omitted on positive base', () => {
    expect(() =>
      computeEightStepHospitalityWaterfall({
        baseContractRate: Money.from('1000.00', 'TRY'),
        stayDate: businessDate,
        kvRateOverride: new Decimal('0.01'),
      }),
    ).toThrow(/KDV_RATE_REQUIRED/);
  });

  it('P0-02: Split-window transfer keeps RECEIVABLE, partial rebate nets cleanly in Logo invoice, and City Ledger batch collects routed windows', async () => {
    // 1. Post Room charge (5550 TRY = 5000 net + 500 KDV + 50 KV) and F&B charge (1100 TRY) on Res 1 Window 1
    const roomEntry = await folioRepo.postFolioCharge(tenantId, {
      reservationId: reservationId1,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: '5550.00',
      description: 'Thermal Suite Night 1',
    });
    const fnbToSplit = await folioRepo.postFolioCharge(tenantId, {
      reservationId: reservationId1,
      windowNumber: 1,
      trxCode: 'FNB_RESTAURANT',
      grossAmountTry: '1100.00',
      description: 'Split Dinner to Window 2',
    });

    // 2. Transfer F&B charge from Window 1 to Window 2
    await folioRepo.transferFolioEntryToWindow(tenantId, fnbToSplit.entry_id, 2, {
      operationMode: 'FULL_TRANSFER',
      reason: 'Corporate expense split',
    });

    // Verify Window 2 debit entry retains transaction_group = 'RECEIVABLE'
    const win2Debit = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ transaction_group: string; gross_amount_try: string }>(
        `SELECT transaction_group, gross_amount_try::numeric(18,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid AND TRIM(entry_direction) = 'D'`,
        [tenantId, window2Id],
      );
      return r.rows;
    });
    expect(win2Debit.length).toBe(1);
    expect(win2Debit[0]!.transaction_group).toBe('RECEIVABLE');
    expect(win2Debit[0]!.gross_amount_try).toBe('1100.00');

    // 3. Apply a partial rebate of 555.00 TRY on the 5550.00 TRY Room charge (remaining = 4995.00 TRY)
    await folioRepo.reverseFolioEntry(tenantId, roomEntry.entry_id, {
      reasonCode: '10% guest satisfaction allowance',
      allowanceAmountTry: '555.00',
    });

    // 4. Issue invoice on Window 1 (contains partial-rebated room charge + earlier F&B/Minibar/Spa) and Window 2 (contains transferred F&B)
    const inv1 = await opsRepo.issueFolioInvoice(tenantId, {
      reservationId: reservationId1,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });
    const inv2 = await opsRepo.issueFolioInvoice(tenantId, {
      reservationId: reservationId1,
      windowNumber: 2,
      documentType: 'E_ARSIV',
    });

    const recording = createRecordingLogoClient(8500);
    await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      logoClientFactory: () => recording.client,
      ignoreNextRetryAt: true,
    });

    expect(recording.postCalls.length).toBe(2);
    const inv1Call = recording.postCalls.find((c) => {
      const items = (c.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items;
      return items.some((i) => i['MASTER_CODE'] === 'SRV_ROOM_ACCOM');
    });
    const inv2Call = recording.postCalls.find((c) => c !== inv1Call);
    expect(inv1Call).toBeTruthy();
    expect(inv2Call).toBeTruthy();

    const inv1Items = ((inv1Call!.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items);
    const roomLine = inv1Items.find((i) => i['MASTER_CODE'] === 'SRV_ROOM_ACCOM');
    expect(roomLine).toBeTruthy();
    expect(roomLine!['TOTAL']).toBe('4500.00');
    expect(roomLine!['VAT_AMOUNT']).toBe('450.00');
    expect(roomLine!['ADD_TAX_AMOUNT']).toBe('45.00');
    expect(roomLine!['GROSS_TOTAL']).toBe('4995.00');

    const inv2Items = ((inv2Call!.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items);
    expect(inv2Items.length).toBe(1);
    expect(inv2Items[0]!['MASTER_CODE']).toBe('SRV_FNB_DINING');
    expect(inv2Items[0]!['TOTAL']).toBe('1000.00');
    expect(inv2Items[0]!['VAT_AMOUNT']).toBe('100.00');

    // 5. City Ledger batch agency invoice on Res 2: post room charge on Window 1, transfer to Window 2 (CITY_LEDGER), then run generateBatchAgencyInvoice
    const clRoomEntry = await folioRepo.postFolioCharge(tenantId, {
      reservationId: reservationId2,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: '5550.00',
      description: 'TUI Group Room Charge',
    });
    await folioRepo.transferFolioEntryToWindow(tenantId, clRoomEntry.entry_id, 2, {
      operationMode: 'FULL_TRANSFER',
      reason: 'Route to TUI City Ledger',
    });

    const batchRes = await folioRepo.generateBatchAgencyInvoice(tenantId, {
      cariId: agencyCariId,
    });
    expect(batchRes.totalGrossTry).toBe('5550.00');
    expect(batchRes.totalNetTry).toBe('5000.00');
    expect(batchRes.kdvTotalTry).toBe('500.00');
    expect(batchRes.konaklamaTaxTotalTry).toBe('50.00');

    const clRecording = createRecordingLogoClient(8600);
    await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      logoClientFactory: () => clRecording.client,
      ignoreNextRetryAt: true,
    });
    expect(clRecording.postCalls.length).toBe(1);
    const clItems = ((clRecording.postCalls[0]!.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items);
    expect(clItems.length).toBe(1);
    expect(clItems[0]!['MASTER_CODE']).toBe('SRV_ROOM_ACCOM');
    expect(clItems[0]!['GROSS_TOTAL']).toBe('5550.00');
  });

  it('P0-12: e_document_invoice is readOnly in DynamicDomainTableRepository and cannot fabricate gib_ettn_uuid', async () => {
    await expect(
      dynRepo.insertRow(tenantId, 'e_document_invoice', {
        document_type: 'E_ARSIV',
        business_date: businessDate,
      }),
    ).rejects.toThrow(/READ_ONLY|read-only|E_DOCUMENT_INVOICE/i);
  });

  it('P0-16: Logo connector supports explicit line quantity without .toNumber() and fails closed without statutoryKdv2RateDecimal', () => {
    const payload = buildLogoSalesInvoicePayload({
      docNumber: 'INV-W801-QTY',
      invoiceDate: businessDate,
      documentType: 'E_FATURA',
      buyer: { arpCode: '120.02.TUI_W81', taxIdOrTckn: '6123456789', displayName: 'TUI Turkey' },
      lines: [
        {
          logoServiceCode: 'SRV_ROOM_ACCOM',
          description: '3 Nights Thermal Suite',
          quantity: 3,
          netTry: '3000.00',
          kdvRatePct: 10,
          kdvTry: '300.00',
          kvRatePct: 1,
          kvTry: '30.00',
          grossTry: '3330.00',
        },
      ],
    });
    const items = (payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items;
    expect(items[0]!['QUANTITY']).toBe(3);
    expect(items[0]!['PRICE']).toBe('1000.00');
    expect(items[0]!['TOTAL']).toBe('3000.00');
    expect(items[0]!['VAT_RATE']).toBe(10);
    expect(items[0]!['ADD_TAX_RATE']).toBe(1);

    expect(() =>
      pushForeignOtaKdv2ReverseCharge({
        commissionReference: 'OTA-COMM-W801',
        invoiceDate: new Date(`${businessDate}T00:00:00Z`),
        otaPartner: 'BOOKING_COM',
        commissionBaseMoney: Money.from('1000.00', 'TRY'),
        statutoryKdv2RateDecimal: undefined as unknown as Decimal,
      }),
    ).toThrow(/LOGO_KDV2_RATE_REQUIRED/);
  });
});
