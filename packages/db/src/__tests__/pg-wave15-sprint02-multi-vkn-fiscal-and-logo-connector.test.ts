import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Decimal, Money } from '@panoptesh/kernel';
import {
  pushForeignOtaKdv2ReverseChargeAsync,
  pushSalesInvoiceWithKonaklamaTaxAsync,
  type HttpLogoRestApiClientConfig,
  type LogoApiClient,
} from '@panoptesh/connector-logo-rest';
import {
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  TimeshareHoaRepository,
  resolveHotelOperatorVknIdTx,
  resolvePosOutletRevenueGlAccountTx,
  resolveRevenueGlAccountTx,
} from '../index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-15 Sprint 02 — Multi-VKN Fiscal Separation, HOA Entity & Logo ERP Connector (Live PG)', () => {
  let driver: PostgresPoolSqlDriver;
  let folioRepo: CoreFolioAndNightAuditRepository;
  let resRepo: ReservationLifecycleRepository;
  let spaRepo: CanonicalFnbSpaRepository;
  let hoaRepo: TimeshareHoaRepository;
  let hubRepo: ExternalIntegrationHubRepository;

  const tenantId = crypto.randomUUID();
  const hotelVknId = crypto.randomUUID();
  const clinicVknId = crypto.randomUUID();
  const hoaVknId = crypto.randomUUID();
  const actorUserId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId1 = crypto.randomUUID();
  const unitId2 = crypto.randomUUID();
  const unitId3 = crypto.randomUUID();
  let profileId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const spaProfitCenterId = crypto.randomUUID();
  const spaCabinId = crypto.randomUUID();
  const posOutletPcId = crypto.randomUUID();
  const unmappedPcId = crypto.randomUUID();
  const businessDate = '2026-10-15';

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave15-sprint02-blind-index-key-32b!';
    process.env['PANOPTES_PII_MASTER_KEK_BASE64'] =
      process.env['PANOPTES_PII_MASTER_KEK_BASE64'] || Buffer.alloc(32, 9).toString('base64');

    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 5 });
    folioRepo = new CoreFolioAndNightAuditRepository(driver);
    resRepo = new ReservationLifecycleRepository(driver);
    spaRepo = new CanonicalFnbSpaRepository(driver);
    hoaRepo = new TimeshareHoaRepository(driver);
    hubRepo = new ExternalIntegrationHubRepository(driver);

    const suffix = tenantId.replace(/-/g, '').slice(0, 8).toUpperCase();
    const numSuffix = String(parseInt(suffix.slice(0, 6), 16) % 900000 + 100000);

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           timezone, default_currency
         ) VALUES ($1::uuid, $2, 'Wave15 Sprint02 Multi-VKN Resort', $3::date, 'Europe/Istanbul', 'TRY')`,
        [tenantId, `W15S02_${suffix}`, businessDate],
      );

      // Intentionally insert HEALTH_CLINIC BEFORE HOTEL_OPERATOR to prove deterministic HOTEL_OPERATOR lookup
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr, created_at
         ) VALUES
           ($1::uuid, $4::uuid, $5, 'Wave15 Thermal Clinic A.S.', 'Bolu VD', 'HEALTH_CLINIC', 2, 3, NOW() - INTERVAL '2 minutes'),
           ($2::uuid, $4::uuid, $6, 'Wave15 Hotel Operator A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1, NOW() - INTERVAL '1 minute'),
           ($3::uuid, $4::uuid, $7, 'Wave15 Site Yonetimi HOA', 'Bolu VD', 'HOA', 3, 1, NOW())`,
        [
          clinicVknId,
          hotelVknId,
          hoaVknId,
          tenantId,
          `200${numSuffix}1`,
          `100${numSuffix}2`,
          `300${numSuffix}3`,
        ],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, is_active
         ) VALUES ($1::uuid, $2::uuid, $3, 'Wave15 Finance Admin', 'D01_GENERAL_MANAGER', 1, true)`,
        [actorUserId, tenantId, `w15s02_fin_${suffix.toLowerCase()}`],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (
           tax_schedule_id, tenant_id, tax_type_code, rate_percent, effective_from
         ) VALUES
           (gen_random_uuid(), $1::uuid, 'KDV_ACCOMMODATION', 10.00, '2026-01-01'::date),
           (gen_random_uuid(), $1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2026-01-01'::date),
           (gen_random_uuid(), $1::uuid, 'KDV_FNB', 10.00, '2026-01-01'::date),
           (gen_random_uuid(), $1::uuid, 'KDV_SPA', 20.00, '2026-01-01'::date),
           (gen_random_uuid(), $1::uuid, 'KDV_GENERAL', 20.00, '2026-01-01'::date)`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, usali_schedule_code,
           logo_gl_account_code, tax_category_hint, apply_accommodation_tax, is_active
         ) VALUES
           ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
           ($1::uuid, 'TRX_CODE', 'SPA_THERMAL', 'SPA_WELLNESS', '600.03.001', 'SPA', FALSE, TRUE),
           ($1::uuid, 'TRX_CODE', 'FNB_DINNER', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
           ($1::uuid, 'POS_OUTLET', $2, 'SCH-02-FNB', '600.02.055', 'FNB', FALSE, TRUE)`,
        [tenantId, posOutletPcId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W15', 'Wave15 Block', 'HOTEL_WING', 'POLICE_EGM')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'DLX-W15', 'Deluxe Thermal', 2, 3, 2, 1)`,
        [categoryId, tenantId],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, 'W15-101', $6::uuid, 1, 'S1', $7::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $4::uuid, $5::uuid, 'W15-102', $6::uuid, 1, 'S1', $7::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $4::uuid, $5::uuid, 'W15-103', $6::uuid, 1, 'S1', $7::uuid, 'VACANT', 'INSPECTED')`,
        [unitId1, unitId2, unitId3, tenantId, hotelVknId, blockId, categoryId],
      );

      // Guest profile created via resRepo.upsertProfile below so tckn_encrypted is properly populated for KBS checkout

      await client.query(
        `INSERT INTO public.b2b_cari_account (
           cari_id, tenant_id, account_type, logo_arp_code, legal_title, vkn_tax_number,
           contract_currency, city_ledger_credit_limit, is_active
         ) VALUES ($1::uuid, $2::uuid, 'CORPORATE', '120.02.W15', 'Wave15 Corporate Agency', $3, 'TRY', 500000.00, true)`,
        [cariId, tenantId, `400${numSuffix}4`],
      );

      await client.query(
        `INSERT INTO public.profit_center_facility (
           profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr,
           department_no, usali_schedule_code, logo_cost_center_code, scheduling_engine_mode,
           revenue_gl_account_code, is_active
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, 'SPA_CLINIC_W15', 'Wave15 Thermal Clinic', 3, 'SPA_WELLNESS', 'CC-SPA', 'CABIN_SLOTS', '600.03.001', true),
           ($2::uuid, $4::uuid, $6::uuid, 'POS_REST_W15', 'Wave15 Main Restaurant', 2, 'SCH-02-FNB', 'CC-FNB', 'NONE', '600.02.055', true),
           ($3::uuid, $4::uuid, $6::uuid, 'POS_UNMAPPED_W15', 'Unmapped Outlet', 2, 'SCH-02-FNB', 'CC-FNB2', 'NONE', NULL, true)`,
        [spaProfitCenterId, posOutletPcId, unmappedPcId, tenantId, clinicVknId, hotelVknId],
      );

      await client.query(
        `INSERT INTO public.spa_cabin_resource (
           cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath,
           aile_banyosu_state, pull_cord_tested_ok
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'CAB-W15-01', false, 'READY', true)`,
        [spaCabinId, tenantId, clinicVknId],
      );
    });

    const createdProfile = await resRepo.upsertProfile(tenantId, {
      firstName: 'Ahmet',
      lastName: 'Kaya',
      identityDocType: 'TCKN',
      tcknOrPassport: '12345678901',
      citizenshipCountry: 'TR',
      birthDate: '1985-06-15',
      gender: 'M',
    });
    profileId = createdProfile.profile_id;
  });

  afterAll(async () => {
    await driver.close();
  });

  it('1. Migration 043 DB guards: unique HOTEL_OPERATOR, non-null Logo outbox VKN, canonical window_purpose', async () => {
    await driver.withTenantTransaction(tenantId, async (client) => {
      // Deterministic HOTEL_OPERATOR lookup ignores earlier-created HEALTH_CLINIC
      const resolvedOp = await resolveHotelOperatorVknIdTx(client, tenantId);
      expect(resolvedOp).toBe(hotelVknId);

      // Duplicate HOTEL_OPERATOR rejected by partial unique index (23505)
      await client.query('SAVEPOINT sp_dup_op');
      await expect(
        client.query(
          `INSERT INTO public.legal_entity_vkn (
             vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
             entity_role, logo_company_nr, logo_period_nr
           ) VALUES (gen_random_uuid(), $1::uuid, '9988776655', 'Dup Op', 'Bolu VD', 'HOTEL_OPERATOR', 9, 1)`,
          [tenantId],
        ),
      ).rejects.toMatchObject({ code: '23505' });
      await client.query('ROLLBACK TO SAVEPOINT sp_dup_op');

      // LOGO_REST outbox with NULL seller_vkn_id rejected by CHECK constraint (23514)
      await client.query('SAVEPOINT sp_null_vkn');
      await expect(
        client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (gen_random_uuid(), $1::uuid, NULL, 'LOGO_REST', $2, '{}'::jsonb, 'PENDING')`,
          [tenantId, `null_vkn_test_${crypto.randomUUID()}`],
        ),
      ).rejects.toMatchObject({ code: '23514' });
      await client.query('ROLLBACK TO SAVEPOINT sp_null_vkn');

      // Non-canonical window_purpose rejected by CHECK constraint (23514)
      await client.query('SAVEPOINT sp_bad_purpose');
      await expect(
        client.query(
          `INSERT INTO public.folio_window (
             folio_window_id, tenant_id, window_number, window_purpose, seller_vkn_id, window_status
           ) VALUES (gen_random_uuid(), $1::uuid, 1, 'W1_LEGACY_BOGUS', $2::uuid, 'OPEN')`,
          [tenantId, hotelVknId],
        ),
      ).rejects.toMatchObject({ code: '23514' });
      await client.query('ROLLBACK TO SAVEPOINT sp_bad_purpose');
    });
  });

  it('2. Spa clinic posting isolates VKN onto a separate window 2-8 (never overwrites Window 1) & fails closed when all 8 windows belong to another VKN', async () => {
    const resId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, '2026-10-18'::date, 'CHECKED_IN', 2, 0)`,
        [resId, tenantId, `PNR-SPA-${resId.slice(0, 6)}`, profileId, unitId1, categoryId, businessDate],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 1, 'ACCOMMODATION', $3::uuid, $4::uuid, 'OPEN')`,
        [tenantId, resId, hotelVknId, profileId],
      );
    });

    // Request posting to Window 1 with Clinic VKN -> must auto-route to Window 2..8 under Clinic VKN
    const booked = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
      cabinId: spaCabinId,
      guestProfileId: profileId,
      reservationId: resId,
      appointmentStartTs: `${businessDate}T10:00:00Z`,
      durationMinutes: 60,
      treatmentName: 'Balneotherapy Cure',
      grossAmountTry: '600.00',
      folioWindowNumber: 1,
      healthTourism13lContext: {
        clinicVknId,
        folioWindowNumber: 1,
        isForeignHealthTourist: false,
      },
    });
    expect(booked.folioPosting).not.toBeNull();
    expect(booked.folioPosting!.windowNumber).toBeGreaterThanOrEqual(2);

    // Verify Window 1 still belongs to HOTEL_OPERATOR and has 0 clinic entries
    await driver.withTenantTransaction(tenantId, async (client) => {
      const wins = await client.query<{
        window_number: number;
        window_purpose: string;
        seller_vkn_id: string;
      }>(
        `SELECT window_number, window_purpose, seller_vkn_id::text
           FROM public.folio_window
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
          ORDER BY window_number ASC`,
        [tenantId, resId],
      );
      expect(wins.rows[0]!.window_number).toBe(1);
      expect(wins.rows[0]!.seller_vkn_id).toBe(hotelVknId);
      const clinicWin = wins.rows.find((w) => w.seller_vkn_id === clinicVknId);
      expect(clinicWin).toBeDefined();
      expect(clinicWin!.window_purpose).toBe('SPA_CLINIC');
    });

    // Now test CROSS_VKN_WINDOW_MISMATCH when windows 1..8 are ALL occupied by HOTEL_OPERATOR
    const fullResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, '2026-10-18'::date, 'CHECKED_IN', 1, 0)`,
        [fullResId, tenantId, `PNR-FULL-${fullResId.slice(0, 6)}`, profileId, unitId2, categoryId, businessDate],
      );
      for (let wn = 1; wn <= 8; wn++) {
        await client.query(
          `INSERT INTO public.folio_window (
             folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
             seller_vkn_id, payer_profile_id, window_status
           ) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [tenantId, fullResId, wn, hotelVknId, profileId],
        );
      }
    });

    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        cabinId: spaCabinId,
        guestProfileId: profileId,
        reservationId: fullResId,
        appointmentStartTs: `${businessDate}T14:00:00Z`,
        durationMinutes: 60,
        treatmentName: 'Blocked Cross VKN',
        grossAmountTry: '400.00',
        folioWindowNumber: 1,
        healthTourism13lContext: {
          clinicVknId,
          folioWindowNumber: 1,
          isForeignHealthTourist: false,
        },
      }),
    ).rejects.toThrow(/CROSS_VKN_WINDOW_MISMATCH/);
  });

  it('3. Pre-arrival routing honors priority ASC and stamps target window seller_vkn_id (not Window 1)', async () => {
    const preResId = crypto.randomUUID();
    const w1Id = crypto.randomUUID();
    const w2Id = crypto.randomUUID();
    const w3Id = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, NULL, $5::uuid, 'DIRECT', '2026-10-20'::date, '2026-10-22'::date, 'CONFIRMED', 2, 0)`,
        [preResId, tenantId, `PNR-PRE-${preResId.slice(0, 6)}`, profileId, categoryId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, 1, 'ACCOMMODATION', $6::uuid, $8::uuid, 'OPEN'),
           ($2::uuid, $4::uuid, $5::uuid, 2, 'INCIDENTALS',   $6::uuid, $8::uuid, 'OPEN'),
           ($3::uuid, $4::uuid, $5::uuid, 3, 'SPA_CLINIC',    $7::uuid, $8::uuid, 'OPEN')`,
        [w1Id, w2Id, w3Id, tenantId, preResId, hotelVknId, clinicVknId, profileId],
      );
      // Lower priority (20) inserted first, higher priority (10) inserted second -> priority=10 must win
      await client.query(
        `INSERT INTO public.folio_routing_rule (
           routing_rule_id, tenant_id, reservation_id, trx_code_pattern,
           target_folio_window_id, target_seller_vkn_id, split_percentage, priority
         ) VALUES
           (gen_random_uuid(), $1::uuid, $2::uuid, 'SPA_%', $3::uuid, $5::uuid, 100.00, 20),
           (gen_random_uuid(), $1::uuid, $2::uuid, 'SPA_%', $4::uuid, $6::uuid, 100.00, 10)`,
        [tenantId, preResId, w2Id, w3Id, hotelVknId, clinicVknId],
      );
    });

    const posted = await folioRepo.postFolioCharge(tenantId, {
      reservationId: preResId,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: 240,
      description: 'Pre-arrival thermal cure deposit',
    });

    expect(posted.folio_window_id).toBe(w3Id);
    expect(posted.logo_gl_account_code).toBe('120.01.001');
    await driver.withTenantTransaction(tenantId, async (client) => {
      const leRes = await client.query<{ seller_vkn_id: string }>(
        `SELECT seller_vkn_id::text FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid AND entry_id = $2::uuid`,
        [tenantId, posted.entry_id],
      );
      expect(leRes.rows[0]!.seller_vkn_id).toBe(clinicVknId);
    });
  });

  it('4. Checkout transfers city-ledger balances per window / per VKN without collapsing into Window 1', async () => {
    const coResId = crypto.randomUUID();
    const w1Id = crypto.randomUUID();
    const w3Id = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, '2026-10-16'::date, 'CHECKED_IN', 2, 0)`,
        [coResId, tenantId, `PNR-CO-${coResId.slice(0, 6)}`, profileId, unitId3, categoryId, businessDate],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', $5::uuid, $7::uuid, 'OPEN'),
           ($2::uuid, $3::uuid, $4::uuid, 3, 'SPA_CLINIC',    $6::uuid, $7::uuid, 'OPEN')`,
        [w1Id, w3Id, tenantId, coResId, hotelVknId, clinicVknId, profileId],
      );
    });

    await folioRepo.postFolioCharge(tenantId, {
      reservationId: coResId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: 1120,
    });
    await folioRepo.postFolioCharge(tenantId, {
      reservationId: coResId,
      windowNumber: 3,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: 360,
    });

    // Checkout without city ledger transfer must fail closed showing both windows
    await expect(
      resRepo.transitionReservationStatus(tenantId, coResId, 'CHECKED_OUT'),
    ).rejects.toThrow(/FOLIO_BALANCE_OPEN.*W1=1120\.00.*W3=360\.00/);

    // Checkout WITH city ledger transfer must post separate 120.02.001 transfers per window/VKN
    await resRepo.transitionReservationStatus(tenantId, coResId, 'CHECKED_OUT', {
      allowCityLedgerTransfer: true,
      targetCariId: cariId,
    });

    await driver.withTenantTransaction(tenantId, async (client) => {
      const clRows = await client.query<{
        folio_window_id: string;
        seller_vkn_id: string;
        gross_amount_try: string;
      }>(
        `SELECT folio_window_id::text, seller_vkn_id::text, gross_amount_try::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id IN ($2::uuid, $3::uuid)
            AND logo_gl_account_code = '120.02.001'
            AND TRIM(entry_direction) = 'D'
          ORDER BY gross_amount_try::numeric DESC`,
        [tenantId, w1Id, w3Id],
      );
      expect(clRows.rows).toHaveLength(2);
      expect(clRows.rows[0]).toEqual({
        folio_window_id: w1Id,
        seller_vkn_id: hotelVknId,
        gross_amount_try: '1120.00',
      });
      expect(clRows.rows[1]).toEqual({
        folio_window_id: w3Id,
        seller_vkn_id: clinicVknId,
        gross_amount_try: '360.00',
      });
    });
  });

  it('5. HOA dues require dedicated HOA VKN, support Exempt vs Taxable KDV policy, and never commingle into hotel mahsup', async () => {
    // Tenant without HOA VKN must fail closed
    const noHoaTenant = crypto.randomUUID();
    await driver.withTenantTransaction(noHoaTenant, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, timezone, default_currency
         ) VALUES ($1::uuid, $2, 'No HOA Tenant', $3::date, 'Europe/Istanbul', 'TRY')`,
        [noHoaTenant, `NOHOA_${noHoaTenant.slice(0, 6)}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES (gen_random_uuid(), $1::uuid, '5511223344', 'Only Hotel', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [noHoaTenant],
      );
    });
    await expect(
      hoaRepo.runMonthlyAidatAccrualBatch(noHoaTenant, {
        billingYearMonth: '2026-10',
        totalBudgetTry: '12000.00',
      }),
    ).rejects.toThrow(/HOA_LEGAL_ENTITY_VKN_MISSING/);

    // Provision a deeded timeshare contract on our multi-VKN tenant
    const tsContractId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, buyer_profile_id,
           unit_id, annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, contract_currency, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D', $5::uuid,
           $6::uuid, 10, 15, 1, 1,
           1, 1, 'TRY', 500000.00,
           'ACTIVE', NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days'
         )`,
        [tsContractId, tenantId, hotelVknId, `TS-W15-${tsContractId.slice(0, 6)}`, profileId, unitId1],
      );
    });

    // Exempt own-fund accrual (2026-10)
    const exemptBatch = await hoaRepo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-10',
      totalBudgetTry: '1200.00',
      dueDate: businessDate,
      kdvTreatment: 'EXEMPT_OWN_FUND',
    });
    expect(exemptBatch.insertedCount).toBe(1);

    // Taxable management fee accrual (2026-11)
    const taxableBatch = await hoaRepo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-11',
      totalBudgetTry: '1200.00',
      dueDate: '2026-11-15',
      kdvTreatment: 'TAXABLE_MANAGEMENT_FEE',
      kdvRatePct: 20,
    });
    expect(taxableBatch.insertedCount).toBe(1);

    await driver.withTenantTransaction(tenantId, async (client) => {
      // Verify exempt batch has DR 120.03.001 + CR 336.01.001 under hoaVknId
      const exemptLines = await client.query<{
        gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
        seller_vkn_id: string;
      }>(
        `SELECT gl_account_code, TRIM(entry_direction) AS entry_direction,
                debit_amount_try::text, credit_amount_try::text, seller_vkn_id::text
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid
          ORDER BY gl_account_code ASC`,
        [tenantId, exemptBatch.journalBatchId],
      );
      expect(exemptLines.rows).toHaveLength(2);
      expect(exemptLines.rows.every((r) => r.seller_vkn_id === hoaVknId)).toBe(true);
      expect(exemptLines.rows.map((r) => r.gl_account_code)).toEqual(['120.03.001', '336.01.001']);

      // Verify taxable batch has DR 120.03.001 (1200) + CR 600.08.001 (1000) + CR 391.01.020 (200)
      const taxableLines = await client.query<{
        gl_account_code: string;
        credit_amount_try: string;
        seller_vkn_id: string;
      }>(
        `SELECT gl_account_code, credit_amount_try::text, seller_vkn_id::text
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid
          ORDER BY gl_account_code ASC`,
        [tenantId, taxableBatch.journalBatchId],
      );
      expect(taxableLines.rows.map((r) => r.gl_account_code)).toEqual(['120.03.001', '391.01.020', '600.08.001']);
      expect(taxableLines.rows.find((r) => r.gl_account_code === '391.01.020')?.credit_amount_try).toBe('200.00');
      expect(taxableLines.rows.find((r) => r.gl_account_code === '600.08.001')?.credit_amount_try).toBe('1000.00');

      // Verify HOA outbox rows carry non-null hoaVknId and logoCompanyNr='003'
      const hoaOutbox = await client.query<{
        seller_vkn_id: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT seller_vkn_id::text, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND idempotency_key LIKE 'HOA_AIDAT_ACCRUAL:%'`,
        [tenantId],
      );
      expect(hoaOutbox.rows.length).toBeGreaterThanOrEqual(2);
      for (const ob of hoaOutbox.rows) {
        expect(ob.seller_vkn_id).toBe(hoaVknId);
        expect(ob.payload_jsonb['logoCompanyNr']).toBe('003');
      }
    });
  });

  it('6. Multi-VKN Night Audit emits separate balanced mahsup outbox rows per seller_vkn_id with distinct logo_company_nr and zero HOA commingling', async () => {
    const naRes = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      actorUserId,
      overrideReason: 'Wave-15 Sprint 02 Multi-VKN Night Audit Verification',
    });
    expect(naRes.logoMahsupOutboxIds?.length).toBeGreaterThanOrEqual(2);

    await driver.withTenantTransaction(tenantId, async (client) => {
      const mahsupRows = await client.query<{
        seller_vkn_id: string;
        idempotency_key: string;
        payload_jsonb: {
          sellerVknId: string;
          logoCompanyNr: string;
          logoPeriodNr: string;
          totalDebitTry: string;
          totalCreditTry: string;
          lines: Array<{ GL_ACCOUNT: string }>;
        };
      }>(
        `SELECT seller_vkn_id::text, idempotency_key, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_REST'
            AND idempotency_key LIKE $2
          ORDER BY payload_jsonb->>'logoCompanyNr' ASC`,
        [tenantId, `logo_mahsup:${tenantId}:%:${businessDate}`],
      );

      expect(mahsupRows.rows).toHaveLength(2);
      const hotelRow = mahsupRows.rows.find((r) => r.seller_vkn_id === hotelVknId)!;
      const clinicRow = mahsupRows.rows.find((r) => r.seller_vkn_id === clinicVknId)!;

      expect(hotelRow).toBeDefined();
      expect(hotelRow.idempotency_key).toBe(`logo_mahsup:${tenantId}:${hotelVknId}:${businessDate}`);
      expect(hotelRow.payload_jsonb.logoCompanyNr).toBe('001');
      expect(hotelRow.payload_jsonb.logoPeriodNr).toBe('01');
      expect(hotelRow.payload_jsonb.totalDebitTry).toBe(hotelRow.payload_jsonb.totalCreditTry);
      expect(Number(hotelRow.payload_jsonb.totalDebitTry)).toBeGreaterThan(0);
      // Zero HOA GL accounts in hotel mahsup
      expect(hotelRow.payload_jsonb.lines.some((l) => l.GL_ACCOUNT === '120.03.001' || l.GL_ACCOUNT === '336.01.001')).toBe(false);

      expect(clinicRow).toBeDefined();
      expect(clinicRow.idempotency_key).toBe(`logo_mahsup:${tenantId}:${clinicVknId}:${businessDate}`);
      expect(clinicRow.payload_jsonb.logoCompanyNr).toBe('002');
      expect(clinicRow.payload_jsonb.logoPeriodNr).toBe('03');
      expect(clinicRow.payload_jsonb.totalDebitTry).toBe(clinicRow.payload_jsonb.totalCreditTry);
      expect(Number(clinicRow.payload_jsonb.totalDebitTry)).toBeGreaterThan(0);
    });
  });

  it('7. Logo REST connector: salesInvoices/purchaseInvoices pre-retry, 360.02.001 Konaklama GL, strict UUID actor & automated ETTN reconciliation', async () => {
    // 7a. pushSalesInvoiceWithKonaklamaTaxAsync queries salesInvoices and uses 360.02.001
    const queriedResources: string[] = [];
    const mockSalesClient: LogoApiClient = {
      async getVoucherByDocNumber() {
        queriedResources.push('glVouchers');
        return null;
      },
      async getSalesInvoiceByDocNumber(docNo) {
        queriedResources.push('salesInvoices');
        return { logicalRef: 77001, docNumber: docNo, status: 'FOUND_EXISTING' };
      },
      async postVoucher() {
        throw new Error('Should not POST when salesInvoices pre-retry finds existing');
      },
    };
    const salesRes = await pushSalesInvoiceWithKonaklamaTaxAsync(
      {
        invoiceId: 'INV-W15-001',
        invoiceDate: new Date('2026-10-15T00:00:00Z'),
        arpCode: '120.01.0001',
        accommodationBaseMoney: Money.from('1000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.02'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        invoiceDescription: 'Wave15 Room Stay',
      },
      mockSalesClient,
    );
    expect(queriedResources).toEqual(['salesInvoices']);
    expect(salesRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(salesRes.logicalRef).toBe(77001);
    const txItems = (salesRes.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items;
    expect(txItems[0]!['ADD_TAX_GL_CODE']).toBe('360.02.001');

    // 7b. pushForeignOtaKdv2ReverseChargeAsync queries purchaseInvoices
    const purchaseResources: string[] = [];
    const mockPurchaseClient: LogoApiClient = {
      async getVoucherByDocNumber() {
        purchaseResources.push('glVouchers');
        return null;
      },
      async getPurchaseInvoiceByDocNumber(docNo) {
        purchaseResources.push('purchaseInvoices');
        return { logicalRef: 88002, docNumber: docNo, status: 'FOUND_EXISTING' };
      },
      async postVoucher() {
        throw new Error('Should not POST when purchaseInvoices pre-retry finds existing');
      },
    };
    const purchRes = await pushForeignOtaKdv2ReverseChargeAsync(
      {
        commissionReference: 'OTA-W15-001',
        invoiceDate: new Date('2026-10-15T00:00:00Z'),
        otaPartner: 'BOOKING_COM',
        commissionBaseMoney: Money.from('500.00', 'TRY'),
        statutoryKdv2RateDecimal: new Decimal('0.20'),
      },
      mockPurchaseClient,
    );
    expect(purchaseResources).toEqual(['purchaseInvoices']);
    expect(purchRes.status).toBe('ACK_LOGICALREF_LINKED');
    expect(purchRes.logicalRef).toBe(88002);

    // 7c. recordLogoDocumentStatus rejects non-UUID actor; reconcilePendingLogoDocuments polls per-VKN firmNr
    const invoiceId = crypto.randomUUID();
    const expectedEttn = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, seller_vkn_id, document_type,
           fiscal_document_ts, business_date, already_sent_to_gib, logo_sync_status, logo_logical_ref
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'E_ARSIV',
           NOW(), $4::date, false, 'SENT_TO_LOGO', 554433
         )`,
        [invoiceId, tenantId, clinicVknId, businessDate],
      );
    });

    await expect(
      hubRepo.recordLogoDocumentStatus(tenantId, invoiceId, {
        status: 'ISSUED',
        gibInvoiceNumber: 'PAN2026000001234',
        gibEttnUuid: expectedEttn,
        evidenceRef: 'MANUAL-REF-1',
        actorId: 'not-a-uuid',
      }),
    ).rejects.toThrow(/LOGO_STATUS_ACTOR_UUID_REQUIRED/);

    const observedConfigs: HttpLogoRestApiClientConfig[] = [];
    const recon = await hubRepo.reconcilePendingLogoDocuments(tenantId, {
      actorId: actorUserId,
      logoClientFactory: (cfg) => {
        observedConfigs.push(cfg);
        return {
          async getVoucherByDocNumber() {
            return null;
          },
          async postVoucher() {
            throw new Error('unexpected');
          },
          async getSalesInvoiceStatusByLogicalRef(ref) {
            return {
              logicalRef: ref,
              status: 'ISSUED',
              gibInvoiceNumber: 'CLN2026000009999',
              gibEttnUuid: expectedEttn,
              evidenceRef: `LOGO_POLL:${ref}`,
            };
          },
        };
      },
    });

    expect(recon.polledCount).toBe(1);
    expect(recon.issuedCount).toBe(1);
    expect(observedConfigs[0]!.firmNr).toBe('002');
    expect(observedConfigs[0]!.periodNr).toBe('03');

    await driver.withTenantTransaction(tenantId, async (client) => {
      const invRes = await client.query<{
        logo_sync_status: string;
        gib_invoice_number: string;
        gib_ettn_uuid: string;
        logo_status_updated_by: string;
      }>(
        `SELECT logo_sync_status, gib_invoice_number, gib_ettn_uuid::text, logo_status_updated_by::text
           FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [tenantId, invoiceId],
      );
      expect(invRes.rows[0]).toEqual({
        logo_sync_status: 'ISSUED',
        gib_invoice_number: 'CLN2026000009999',
        gib_ettn_uuid: expectedEttn,
        logo_status_updated_by: actorUserId,
      });
    });
  });

  it('8. DB-backed revenue & POS outlet GL resolution succeeds for mapped entries and fails closed when unmapped', async () => {
    await driver.withTenantTransaction(tenantId, async (client) => {
      const roomGl = await resolveRevenueGlAccountTx(client, tenantId, 'ROOM_CHARGE');
      expect(roomGl.glAccountCode).toBe('600.01.001');
      expect(roomGl.applyAccommodationTax).toBe(true);

      await expect(
        resolveRevenueGlAccountTx(client, tenantId, 'UNMAPPED_TRX_XYZ'),
      ).rejects.toThrow(/FOLIO_REVENUE_GL_NOT_MAPPED/);

      const outletGl = await resolvePosOutletRevenueGlAccountTx(client, tenantId, posOutletPcId);
      expect(outletGl.glAccountCode).toBe('600.02.055');

      await expect(
        resolvePosOutletRevenueGlAccountTx(client, tenantId, unmappedPcId),
      ).rejects.toThrow(/POS_OUTLET_REVENUE_GL_NOT_MAPPED/);
    });
  });
});
