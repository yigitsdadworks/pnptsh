import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  checkDatabaseSchemaParityAsync,
  EXPECTED_MIGRATION_STEP,
} from '../index.js';
import { toCents, centsToFixed } from '../repositories/rms-rate-calendar-repository.js';
import { resolveBusinessDateTx as resolveStaffBusinessDateTx } from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';
import { resolveBusinessDateTx as resolveGuestBusinessDateTx } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-16 Sprint 04 — Inventory GiST, Room-Move Guard, Multi-KDV POS, Chunked NA & Decimal/TZ (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let resRepo: ReservationLifecycleRepository;
  let folioRepo: CoreFolioAndNightAuditRepository;
  let hubRepo: ExternalIntegrationHubRepository;

  const tenantUuid = crypto.randomUUID();
  const naTenantUuid = crypto.randomUUID();
  const suf = crypto.randomBytes(4).toString('hex');

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitAId = crypto.randomUUID();
  const unitBId = crypto.randomUUID();
  const unitCId = crypto.randomUUID();
  const unitANumber = `4101-${suf.slice(0, 4)}`;
  const unitBNumber = `4102-${suf.slice(0, 4)}`;
  const unitCNumber = `4103-${suf.slice(0, 4)}`;
  const staffUuid = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const profileAId = crypto.randomUUID();
  const profileBId = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const defaultCancelPolId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();

  // Dedicated tenant for clean chunked Night Audit rollover test
  const naVknId = crypto.randomUUID();
  const naBlockId = crypto.randomUUID();
  const naCatId = crypto.randomUUID();
  const naStaffUuid = crypto.randomUUID();
  const naProfileIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const naUnitIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const naResIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

  const businessDate = '2026-08-10';

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
    resRepo = new ReservationLifecycleRepository(driver);
    folioRepo = new CoreFolioAndNightAuditRepository(driver);
    hubRepo = new ExternalIntegrationHubRepository(driver);

    // Seed campuses
    await driver.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, 'Wave16 S04 Primary Campus', $5::date),
              ($3::uuid, $4, 'Wave16 S04 Chunked NA Campus', $5::date)`,
      [tenantUuid, `W16S04_${suf}`, naTenantUuid, `W16NA_${suf}`, businessDate],
    );

    // Seed primary test tenant
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role,
           logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Wave16 S04 Otel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', '001', '01'
         )`,
        [vknId, tenantUuid, `40${suf.replace(/[^0-9]/g, '').padEnd(8, '7').slice(0, 8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Block S04', 'HOTEL', 'JANDARMA', 'KBS-S04'
         )`,
        [blockId, tenantUuid, `BLK_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Deluxe S04', 2, 4, 2, 1, 1.0, 2.0
         )`,
        [catId, tenantUuid, `DLX_${suf}`],
      );
      for (const [uid, num] of [
        [unitAId, unitANumber],
        [unitBId, unitBNumber],
        [unitCId, unitCNumber],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, seller_vkn_id, block_id, category_id, unit_number, floor_number, hk_section_code,
             fo_occupancy_status, hk_condition_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'SEC-S4', 'VACANT', 'INSPECTED'
           )`,
          [uid, tenantUuid, vknId, blockId, catId, num],
        );
      }
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           password_argon2_hash, allowed_vkn_ids, is_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'S04 Night Auditor', 'D01_GENERAL_MANAGER', 1,
           'argon2id$test', ARRAY[$4::uuid], true
         )`,
        [staffUuid, tenantUuid, `w16s4_${suf}`, vknId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility (
           profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr,
           department_no, usali_schedule_code, logo_cost_center_code, revenue_gl_account_code
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'S04 Restoran & Bar',
           2, 'SCH-02-FNB', 'CC-FNB-01', '600.02.001'
         )`,
        [profitCenterId, tenantUuid, vknId, `POS_${suf}`],
      );
      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, logo_gl_account_code, usali_schedule_code,
           tax_category_hint, apply_accommodation_tax, is_active
         ) VALUES ($1::uuid, 'TRX_CODE', '*', '600.02.001', 'FNB', 'FNB', false, true)
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ROOM', 10.00, '2024-01-01'),
           ($1::uuid, 'KONAKLAMA', 2.00, '2024-01-01'),
           ($1::uuid, 'KDV_FNB', 10.00, '2024-01-01'),
           ($1::uuid, 'KDV_10', 10.00, '2024-01-01'),
           ($1::uuid, 'KDV_20', 20.00, '2024-01-01')`,
        [tenantUuid],
      );
      for (const [pid, first, last] of [
        [profileAId, 'Ahmet', 'Yilmaz'],
        [profileBId, 'Elif', 'Demir'],
      ] as const) {
        await client.query(
          `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
           VALUES ($1::uuid, $2::uuid, $3, $4, 'TR')`,
          [pid, tenantUuid, first, last],
        );
      }
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB Package S04')`,
        [pkgId, tenantUuid, `BB_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES ($1::uuid, $2::uuid, $3, 7, 'FIRST_NIGHT', 1.00)`,
        [defaultCancelPolId, tenantUuid, `STD_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, $3, 'BAR Standard', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantUuid, `BAR_${suf}`, pkgId, defaultCancelPolId],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid (
           tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, bid_hurdle_price, stop_sell
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 4500.00, 5000.00, 1000.00, 3000.00, false)`,
        [tenantUuid, ratePlanId, catId, businessDate],
      );
    });

    // Seed dedicated Night Audit chunked rollover tenant
    await driver.withTenantTransaction(naTenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role,
           logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Wave16 NA Otel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', '002', '01'
         )`,
        [naVknId, naTenantUuid, `50${suf.replace(/[^0-9]/g, '').padEnd(8, '8').slice(0, 8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Block NA', 'HOTEL', 'JANDARMA', 'KBS-NA'
         )`,
        [naBlockId, naTenantUuid, `BLKNA_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Standard NA', 2, 3, 1, 1, 1.0, 2.0
         )`,
        [naCatId, naTenantUuid, `STDNA_${suf}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           password_argon2_hash, allowed_vkn_ids, is_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'NA Runner', 'D01_GENERAL_MANAGER', 1,
           'argon2id$test', ARRAY[$4::uuid], true
         )`,
        [naStaffUuid, naTenantUuid, `w16na_${suf}`, naVknId],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ROOM', 10.00, '2024-01-01'),
           ($1::uuid, 'KONAKLAMA', 2.00, '2024-01-01')`,
        [naTenantUuid],
      );
      for (let i = 0; i < 3; i += 1) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, seller_vkn_id, block_id, category_id, unit_number, floor_number, hk_section_code,
             fo_occupancy_status, hk_condition_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'SEC-NA', 'OCCUPIED', 'CLEAN'
           )`,
          [naUnitIds[i], naTenantUuid, naVknId, naBlockId, naCatId, `NA${i + 1}-${suf.slice(0, 4)}`],
        );
        await client.query(
          `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
           VALUES ($1::uuid, $2::uuid, $3, 'Guest', 'TR')`,
          [naProfileIds[i], naTenantUuid, `Chunk${i + 1}`],
        );
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
             channel_source_code, arrival_date, departure_date, reservation_status, adult_count, agreed_total_try
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
             'DIRECT_WEB', $7::date, '2026-08-13'::date, 'CHECKED_IN', 2, 3360.00
           )`,
          [naResIds[i], naTenantUuid, `NA${i + 1}${suf.slice(0, 6).toUpperCase()}`, naProfileIds[i], naCatId, naUnitIds[i], businessDate],
        );
        await client.query(
          `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
          [crypto.randomUUID(), naTenantUuid, naResIds[i], naVknId],
        );
      }
    });
  });

  afterAll(async () => {
    for (const tid of [tenantUuid, naTenantUuid]) {
      try {
        await driver.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tid]);
      } catch {
        // Ignore cleanup errors
      }
    }
    await driver.close();
  });

  it('0. Migration step 53 & Force-RLS night_audit_batch_checkpoint parity', async () => {
    expect(EXPECTED_MIGRATION_STEP).toBeGreaterThanOrEqual(53);
    const parity = await checkDatabaseSchemaParityAsync(driver);
    expect(parity.ok).toBe(true);
    expect(parity.appliedStep).toBeGreaterThanOrEqual(53);

    const rlsRes = await driver.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relrowsecurity, relforcerowsecurity
         FROM pg_class
        WHERE relname = 'night_audit_batch_checkpoint'
          AND relnamespace = 'public'::regnamespace`,
    );
    expect(rlsRes.rows[0]?.relrowsecurity).toBe(true);
    expect(rlsRes.rows[0]?.relforcerowsecurity).toBe(true);
  });

  it('1. O-P1-3: GiST exclusion rejects overlapping GUARANTEED/ASSIGNED/RESERVED/QUEUE_ROOM_HELD reservations on the same unit', async () => {
    const baseResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
           'DIRECT_WEB', '2026-08-15'::date, '2026-08-18'::date, 'GUARANTEED', 6000.00
         )`,
        [baseResId, tenantUuid, `GISTBASE${suf.slice(0, 4)}`, profileAId, catId, unitCId],
      );
    });

    for (const conflictStatus of ['ASSIGNED', 'RESERVED', 'QUEUE_ROOM_HELD', 'OPTION', 'TENTATIVE_OPTION'] as const) {
      let pgCode: string | undefined;
      try {
        await driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `INSERT INTO public.reservation_master (
               reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
               channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
             ) VALUES (
               $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
               'DIRECT_WEB', '2026-08-16'::date, '2026-08-19'::date, $7, 6000.00
             )`,
            [crypto.randomUUID(), tenantUuid, `GIST${conflictStatus.slice(0, 4)}${suf.slice(0, 3)}`, profileBId, catId, unitCId, conflictStatus],
          );
        });
      } catch (err: unknown) {
        pgCode = (err as { code?: string })?.code;
      }
      expect(pgCode).toBe('23P01');
    }

    // Cancelled reservation on same unit/dates must NOT violate GiST
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
           'DIRECT_WEB', '2026-08-16'::date, '2026-08-19'::date, 'CANCELLED', 0.00
         )`,
        [crypto.randomUUID(), tenantUuid, `GISTCXL${suf.slice(0, 4)}`, profileBId, catId, unitCId],
      );
    });
  });

  it('2. N-P1-2: modifyReservation rejects mid-stay room change on CHECKED_IN stay with USE_MOVE_ROOM_ATOMIC_FOR_INHOUSE_ROOM_MOVE', async () => {
    const inHouseResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
           'DIRECT_WEB', $7::date, '2026-08-13'::date, 'CHECKED_IN', 1000.00
         )`,
        [inHouseResId, tenantUuid, `INH${suf.slice(0, 6)}`, profileAId, catId, unitAId, businessDate],
      );
      await client.query(
        `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
        [crypto.randomUUID(), tenantUuid, inHouseResId, vknId],
      );
    });

    await expect(
      resRepo.modifyReservation(tenantUuid, inHouseResId, { assignedUnitId: unitBId }),
    ).rejects.toThrow(/USE_MOVE_ROOM_ATOMIC_FOR_INHOUSE_ROOM_MOVE/);

    // Date-only modification on a stay without grid rows uses exact Decimal proration (3 nights 1000 -> 4 nights 1333.33)
    const prorateResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           'DIRECT_WEB', '2026-09-10'::date, '2026-09-13'::date, 'CONFIRMED', 1000.00
         )`,
        [prorateResId, tenantUuid, `PRO${suf.slice(0, 6)}`, profileAId, catId],
      );
    });
    const extended = await resRepo.modifyReservation(tenantUuid, prorateResId, {
      departureDate: '2026-09-14',
    });
    expect(extended.agreed_total_try).toBe('1333.33');
  });

  it('3. O-P1-4: Mixed 10% food + 20% alcohol POS check posts two distinct KDV folio lines summing to exact check gross', async () => {
    const foodPluId = crypto.randomUUID();
    const alcPluId = crypto.randomUUID();
    const posCheckId = crypto.randomUUID();
    const checkCode = `CHK-S04-${suf}`;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, alcohol_regulatory_class, is_alcoholic_beverage
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, 'Izgara Levrek', 'HOT_KITCHEN', 330.00, 'KDV_10', 'NONE', false),
           ($2::uuid, $3::uuid, $4::uuid, $6, 'Single Malt Viski', 'BAR', 240.00, 'KDV_20', 'DISTILLED_SPIRITS', true)`,
        [foodPluId, alcPluId, tenantUuid, profitCenterId, `FD-${suf}`, `ALC-${suf}`],
      );
      await client.query(
        `INSERT INTO public.pos_check_header (
           pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id,
           business_date, check_code, check_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, $7, 'OPEN'
         )`,
        [posCheckId, tenantUuid, profitCenterId, vknId, staffUuid, businessDate, checkCode],
      );
      await client.query(
        `INSERT INTO public.pos_check_line (
           check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
           quantity, unit_price_try, net_payable_try
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, 1, 330.00, 330.00),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $7::uuid, 1, 240.00, 240.00)`,
        [crypto.randomUUID(), crypto.randomUUID(), tenantUuid, vknId, posCheckId, foodPluId, alcPluId],
      );
    });

    const posted = await folioRepo.postPosRoomChargeByUnit(tenantUuid, {
      unitNumber: unitANumber,
      trxCode: 'FNB_POS',
      grossAmountTry: '570.00',
      description: `POS Room Charge (${checkCode})`,
      referenceNo: checkCode,
      posCheckId,
    });

    expect(posted.entries).toHaveLength(2);
    const kdv10 = posted.entries.find((e) => e.trx_code === 'FNB_POS_10');
    const kdv20 = posted.entries.find((e) => e.trx_code === 'FNB_POS_20');
    expect(kdv10).toBeDefined();
    expect(kdv20).toBeDefined();
    expect(Number(kdv10!.kdv_rate_pct)).toBe(10);
    expect(kdv10!.gross_amount_try).toBe('330.00');
    expect(kdv10!.kdv_amount_try).toBe('30.00');
    expect(kdv10!.reference_no).toBe(`${checkCode}-KDV10`);

    expect(Number(kdv20!.kdv_rate_pct)).toBe(20);
    expect(kdv20!.gross_amount_try).toBe('240.00');
    expect(kdv20!.kdv_amount_try).toBe('40.00');
    expect(kdv20!.reference_no).toBe(`${checkCode}-KDV20`);

    // Exact kurus sum matches check gross 570.00
    const sumKurus = toCents(kdv10!.gross_amount_try) + toCents(kdv20!.gross_amount_try);
    expect(centsToFixed(sumKurus)).toBe('570.00');
  });

  it('4. O-P1-13: Stay with rate_plan_id IS NULL and no agreed rate is blocked at Night Audit pre-check (never borrows another plan)', async () => {
    const unpricedResId = crypto.randomUUID();
    const unpricedPnr = `UNPR${suf.slice(0, 6).toUpperCase()}`;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
           NULL, 'DIRECT_WEB', $7::date, '2026-08-13'::date, 'CHECKED_IN', 0.00
         )`,
        [unpricedResId, tenantUuid, unpricedPnr, profileBId, catId, unitBId, businessDate],
      );
      await client.query(
        `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
        [crypto.randomUUID(), tenantUuid, unpricedResId, vknId],
      );
    });

    const preCheck = await folioRepo.getNightAuditPreCheck(tenantUuid);
    expect(preCheck.canRollover).toBe(false);
    expect(preCheck.inHouseMissingRates.some((r) => r.reservation_id === unpricedResId)).toBe(true);
    expect(preCheck.blockers.some((b) => b.code === 'IN_HOUSE_MISSING_RATES')).toBe(true);

    await expect(folioRepo.executeNightAuditRollover(tenantUuid)).rejects.toThrow(
      /NIGHT_AUDIT_PRECHECK_FAILED.*inHouseMissingRates=1/,
    );
  });

  it('5. O-P1-11: Chunked Night Audit resumes cleanly from night_audit_batch_checkpoint with zero duplicate postings', async () => {
    // Enqueue job first (simulating Vercel 202 QUEUED path)
    const queued = await folioRepo.enqueueNightAuditRolloverJob(naTenantUuid);
    expect(queued.status).toBe('QUEUED');
    expect(queued.total_stays).toBe(3);
    expect(queued.processed_stays).toBe(0);

    const polledQueued = await folioRepo.getNightAuditBatchCheckpoint(naTenantUuid, businessDate);
    expect(polledQueued?.job_id).toBe(queued.job_id);
    expect(polledQueued?.status).toBe('QUEUED');

    // Run Chunk 1 (2 of 3 stays) and simulate worker interruption (`maxChunks: 1`)
    const part1 = await folioRepo.executeNightAuditRolloverChunked(naTenantUuid, {
      chunkSize: 2,
      maxChunks: 1,
    });
    expect(part1.completed).toBe(false);
    expect(part1.jobId).toBe(queued.job_id);
    expect(part1.processedStays).toBe(2);
    expect(part1.totalStays).toBe(3);
    expect(part1.checkpoint.status).toBe('RUNNING');
    expect(part1.checkpoint.last_reservation_id).toBeTruthy();
    expect(part1.rolloverResult).toBeNull();

    // Resume worker: processes remaining 1 stay + finalizes rollover
    const part2 = await folioRepo.executeNightAuditRolloverChunked(naTenantUuid, {
      chunkSize: 2,
    });
    expect(part2.completed).toBe(true);
    expect(part2.jobId).toBe(queued.job_id);
    expect(part2.processedStays).toBe(3);
    expect(part2.totalStays).toBe(3);
    expect(part2.checkpoint.status).toBe('COMPLETED');
    expect(part2.rolloverResult?.closedBusinessDate).toBe(businessDate);
    expect(part2.rolloverResult?.nextBusinessDate).toBe('2026-08-11');

    // Verify ZERO duplicate postings across all 3 stays
    const counts = await driver.withTenantTransaction(naTenantUuid, async (client) => {
      const res = await client.query<{ reference_no: string; cnt: number }>(
        `SELECT reference_no, COUNT(*)::int AS cnt
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND business_date = $2::date
            AND transaction_group = 'RECEIVABLE'
            AND TRIM(entry_direction) = 'D'
            AND reference_no LIKE 'NA:%'
          GROUP BY reference_no`,
        [naTenantUuid, businessDate],
      );
      return res.rows;
    });
    expect(counts).toHaveLength(3);
    for (const row of counts) {
      expect(row.cnt).toBe(1);
    }
  });

  it('6. N-P2-1: Zero float rounding drift in RMS toCents/centsToFixed and cancellation policy penalty', async () => {
    // Classic JS float traps: Math.round(1.015 * 100) === 101 and Math.round(35.855 * 100) === 3585 in IEEE-754,
    // whereas Decimal/Money banker's rounding (ROUND_HALF_EVEN) computes exact 102n and 3586n!
    expect(toCents('1.015')).toBe(102n);
    expect(centsToFixed(102n)).toBe('1.02');
    expect(toCents('35.855')).toBe(3586n);
    expect(centsToFixed(3586n)).toBe('35.86');

    // Evaluate late cancellation penalty via Decimal/Money in live PostgreSQL (bound via rate_plan_id)
    const polId = crypto.randomUUID();
    const cancelPlanId = crypto.randomUUID();
    const cancelResId = crypto.randomUUID();
    const polCode = `POL_${suf}`;
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, free_cancel_days_before,
           late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES (
           $1::uuid, $2::uuid, $3, 30,
           'PERCENT', 33.34
         )`,
        [polId, tenantUuid, polCode],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, $3, 'Non-Ref Strict', $4::uuid, $5::uuid)`,
        [cancelPlanId, tenantUuid, `NRF_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
           'DIRECT_WEB', '2026-08-12'::date, '2026-08-15'::date, 'CONFIRMED', 1000.00
         )`,
        [cancelResId, tenantUuid, `CXL${suf.slice(0, 6).toUpperCase()}`, profileAId, catId, cancelPlanId],
      );
    });

    const evalRes = await hubRepo.evaluateCancellationPolicyPenalty(tenantUuid, cancelResId);
    expect(evalRes.isFreeCancel).toBe(false);
    // 1000.00 * 33.34 / 100 = 333.40 (exact Decimal)
    expect(evalRes.computedPenaltyTry).toBe('333.40');
  });

  it('7. N-P2-3: resolveBusinessDateTx fails closed without UTC fallback; sql/050 spa trigger uses Europe/Istanbul', async () => {
    const missingTenantUuid = crypto.randomUUID();
    await expect(
      driver.withTenantTransaction(missingTenantUuid, (client) =>
        resolveStaffBusinessDateTx(client, missingTenantUuid),
      ),
    ).rejects.toThrow(/MISSING_PROPERTY_BUSINESS_DATE/);

    await expect(
      driver.withTenantTransaction(missingTenantUuid, (client) =>
        resolveGuestBusinessDateTx(client, missingTenantUuid),
      ),
    ).rejects.toThrow(/MISSING_PROPERTY_BUSINESS_DATE/);

    // Verify sql/050 spa trigger computes fallback appointment_date in Europe/Istanbul (UTC+3):
    // 2026-08-10T22:30:00Z is 2026-08-11 01:30:00+03 in Europe/Istanbul!
    const cabinId = crypto.randomUUID();
    const spaBookingId = crypto.randomUUID();
    const derivedDate = await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.spa_cabin_resource (cabin_id, tenant_id, cabin_code, is_private_family_bath)
         VALUES ($1::uuid, $2::uuid, $3, true)`,
        [cabinId, tenantUuid, `CAB_${suf}`],
      );
      const ins = await client.query<{ appt_date: string }>(
        `INSERT INTO public.spa_appointment_booking (
           spa_booking_id, tenant_id, cabin_id, guest_profile_id,
           appointment_date, appointment_start_ts, appointment_end_ts,
           treatment_range, turnaround_clean_range,
           requires_thermal_refill, booking_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           NULL, '2026-08-10T22:30:00Z'::timestamptz, '2026-08-10T23:30:00Z'::timestamptz,
           '[2026-08-10T22:30:00Z,2026-08-10T23:30:00Z)', '[2026-08-10T23:30:00Z,2026-08-10T23:55:00Z)',
           true, 'BOOKED'
         )
         RETURNING TO_CHAR(appointment_date, 'YYYY-MM-DD') AS appt_date`,
        [spaBookingId, tenantUuid, cabinId, profileAId],
      );
      return ins.rows[0]?.appt_date;
    });
    expect(derivedDate).toBe('2026-08-11');
  });
});
