/**
 * Wave-17 Sprint 02 — Fiscal & Night Audit Parity, LOGO_GIDER_PUSULASI Pipeline & Worker Packaging
 * (Zero-Mock Live PostgreSQL 17.11 Integration Suite)
 *
 * Verifies all 9 unique Sprint 02 findings against live PostgreSQL:
 *  1. O-P0-3 / N-P0-1: Bit-exact Night Audit parity between `executeNightAuditRollover` and
 *     `executeNightAuditRolloverChunked` for an AI stay with 10%/20% KDV split + child age brackets
 *     + final-night kuruş reconciliation + explicit `adult_count` fail-closed validation.
 *  2. O-P1-5: Partial unique index `uq_folio_ledger_entry_night_audit_stay_comp` rejects duplicate
 *     `NA:%` room-night receivable postings, plus `deploy/worker/` systemd & k8s units exist.
 *  3. N-P0-2 & N-P1-2: `LOGO_GIDER_PUSULASI` dispatches cleanly via OAuth2 `HttpLogoRestApiClient`
 *     to `/api/v1/purchaseInvoices` (`TYPE: 4`, zero hotel GL contamination), passes `AbortSignal.timeout`
 *     on every fetch call, transitions to `UNCERTAIN_DELIVERY` on timeout, and writes back
 *     `logo_logical_ref` + `gider_pusulasi_number` to `ts_refund_payable` & `e_document_invoice`.
 *  4. O-P1-2: `LOGO_SALES_INVOICE` & `LOGO_EADISYON` fail closed to `DEAD_LETTER` when
 *     `legal_entity_vkn.logo_company_nr` is missing/unconfigured — even when `PANOPTESH_LOGO_FIRM_NR`
 *     env var is set (zero cross-VKN env fallback).
 *  5. O-P1-1, O-P1-7, O-P2-4, O-P2-5: Portal `ROOM_SERVICE` manual charge does not receive 2% KV;
 *     `OPENING_BALANCE_FORWARD` is excluded from Night Audit mahsup & outbox GL aggregation;
 *     `importElektraOpeningBalancesTx` requires `cutoverDate < current_business_date`;
 *     `computeThreeDateFxSplit` defaults kur farkı gain GL to `'646.01.001'`;
 *     `computeGrossInclusiveTaxBreakdown` satisfies `net + kdv + kv === gross` across 10,000 kuruş values.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  HttpLogoRestApiClient,
  type HttpLogoRestApiClientConfig,
} from '@panoptesh/connector-logo-rest';
import {
  computeGrossInclusiveTaxBreakdown,
  computeThreeDateFxSplit,
  Decimal,
  Money,
} from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  postNightAuditStayChargesTx,
} from '../index.js';
import { importElektraOpeningBalancesTx } from '../../../../tools/elektra-cutover-cli/src/index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');

interface SeededResortFixture {
  readonly tenantId: string;
  readonly hotelVknId: string;
  readonly blockId: string;
  readonly categoryId: string;
  readonly ratePlanId: string;
  readonly unit1Id: string;
  readonly unit2Id: string;
  readonly actorUserId: string;
  readonly aiResId: string;
  readonly aiFolioWinId: string;
  readonly finalNightResId: string;
  readonly finalNightFolioWinId: string;
}

async function seedParityResort(
  driver: PostgresPoolSqlDriver,
  tag: string,
  businessDate: string,
): Promise<SeededResortFixture> {
  const tenantId = crypto.randomUUID();
  const hotelVknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const unit1Id = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();
  const actorUserId = crypto.randomUUID();
  const profile1Id = crypto.randomUUID();
  const profile2Id = crypto.randomUUID();
  const aiResId = crypto.randomUUID();
  const aiFolioWinId = crypto.randomUUID();
  const finalNightResId = crypto.randomUUID();
  const finalNightFolioWinId = crypto.randomUUID();

  await driver.withTransaction(async (client) => {
    await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);

    await client.query(
      `INSERT INTO public.resort_tenant_campus (
         tenant_id, campus_code, campus_name, current_business_date, default_currency
       ) VALUES ($1::uuid, $2, $3, $4::date, 'TRY')`,
      [tenantId, `W17S02-${tag}-${tenantId.slice(0, 5).toUpperCase()}`, `Wave17 S02 ${tag}`, businessDate],
    );

    const vknDigits = String(Math.floor(1000000000 + Math.random() * 8999999999));
    await client.query(
      `INSERT INTO public.legal_entity_vkn (
         vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
         logo_company_nr, logo_period_nr
       ) VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', 'W17 Hotel A.S.', $3, 'Afyon VD', 12, 3)`,
      [hotelVknId, tenantId, vknDigits],
    );

    await client.query(
      `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
      [tenantId, hotelVknId],
    );

    await client.query(
      `INSERT INTO public.statutory_tax_rate_schedule (
         tenant_id, tax_type_code, rate_percent, effective_from
       ) VALUES
         ($1::uuid, 'KDV_10', 10.0000, DATE '2024-01-01'),
         ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, DATE '2024-01-01'),
         ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, DATE '2024-01-01'),
         ($1::uuid, 'KDV_SPA', 20.0000, DATE '2024-01-01')`,
      [tenantId],
    );

    await client.query(
      `INSERT INTO public.board_basis_tax_component (
         tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct,
         konaklama_tax_rate_pct, usali_schedule_code, logo_gl_account_code, trx_code,
         effective_from, is_active
       ) VALUES
         ($1::uuid, 'AI', 'ROOM', 65.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'AI_ROOM_REV', DATE '2025-01-01', true),
         ($1::uuid, 'AI', 'FOOD', 20.00, 10.00, 2.00, 'FNB', '600.02.001', 'AI_FOOD_REV', DATE '2025-01-01', true),
         ($1::uuid, 'AI', 'ALCOHOL', 15.00, 20.00, 2.00, 'FNB', '600.02.002', 'AI_ALCOHOL_REV', DATE '2025-01-01', true)`,
      [tenantId],
    );

    await client.query(
      `INSERT INTO public.iam_staff_user (
         user_id, tenant_id, username, full_name, role_code, department_no, is_active, privilege_tier
       ) VALUES ($1::uuid, $2::uuid, $3, 'W17 Auditor', 'GENERAL_MANAGER', 1, true, 30)`,
      [actorUserId, tenantId, `w17_aud_${tag}_${tenantId.slice(0, 5)}`],
    );

    await client.query(
      `INSERT INTO public.campus_building_block (
         block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
       ) VALUES ($1::uuid, $2::uuid, 'BLK-W17', 'Wave17 Block', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W17')`,
      [blockId, tenantId],
    );

    await client.query(
      `INSERT INTO public.unit_category (
         category_id, tenant_id, category_code, category_name_tr,
         base_occupancy_adults, max_adults, max_children, max_infants
       ) VALUES ($1::uuid, $2::uuid, 'DLX-W17', 'Deluxe Thermal', 2, 4, 2, 1)`,
      [categoryId, tenantId],
    );

    const packageId = crypto.randomUUID();
    const cancelPolicyId = crypto.randomUUID();
    await client.query(
      `INSERT INTO public.package_wrapper (
         package_id, tenant_id, package_code, package_name_tr
       ) VALUES ($1::uuid, $2::uuid, 'PKG-AI-W17', 'Her Sey Dahil')`,
      [packageId, tenantId],
    );
    await client.query(
      `INSERT INTO public.cancellation_deposit_policy (
         policy_id, tenant_id, policy_code, late_cancel_penalty_type
       ) VALUES ($1::uuid, $2::uuid, 'POL-STD-W17', 'FIRST_NIGHT')`,
      [cancelPolicyId, tenantId],
    );
    await client.query(
      `INSERT INTO public.rms_rate_plan (
         rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr,
         package_id, cancel_policy_id
       ) VALUES ($1::uuid, $2::uuid, 'RP-AI-W17', 'All Inclusive Standard', $3::uuid, $4::uuid)`,
      [ratePlanId, tenantId, packageId, cancelPolicyId],
    );

    // Daily rate grid + child age brackets for AI stay (no agreed_total_try -> forces grid + child bracket pricing)
    await client.query(
      `INSERT INTO public.rms_daily_rate_restriction_grid (
         tenant_id, stay_date, category_id, rate_plan_id,
         single_rate, double_rate, extra_adult_rate, bid_hurdle_price, min_los_nights
       ) VALUES (
         $1::uuid, $2::date, $3::uuid, $4::uuid,
         3200.00, 4000.00, 1200.00, 1000.00, 1
       )`,
      [tenantId, businessDate, categoryId, ratePlanId],
    );

    await client.query(
      `INSERT INTO public.rms_child_age_bracket (
         tenant_id, rate_plan_id, bracket_code, min_months, max_months, discount_percent, first_child_free, is_active
       ) VALUES
         ($1::uuid, $2::uuid, 'INFANT_0_2', 0, 35, 100.00, true, true),
         ($1::uuid, $2::uuid, 'CHILD_3_11', 36, 143, 50.00, false, true)`,
      [tenantId, ratePlanId],
    );

    await client.query(
      `INSERT INTO public.physical_unit (
         unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
         hk_section_code, fo_occupancy_status, hk_condition_status
       ) VALUES
         ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '701', 7, 'S1', 'OCCUPIED', 'CLEAN'),
         ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '702', 7, 'S1', 'OCCUPIED', 'CLEAN')`,
      [unit1Id, tenantId, blockId, categoryId, hotelVknId, unit2Id],
    );

    await client.query(
      `INSERT INTO public.logo_service_card_map (
         tenant_id, trx_code, logo_service_code, is_active
       ) VALUES
         ($1::uuid, 'ROOM_NIGHT_AUDIT', 'HIZ.KONAKLAMA.10', true),
         ($1::uuid, 'ROOM_NIGHT_AUDIT_REV', 'HIZ.KONAKLAMA.10', true),
         ($1::uuid, 'AI_ROOM_REV', 'HIZ.KONAKLAMA.10', true),
         ($1::uuid, 'AI_FOOD_REV', 'HIZ.YEMEK.10', true),
         ($1::uuid, 'AI_ALCOHOL_REV', 'HIZ.ALKOL.20', true)
       ON CONFLICT DO NOTHING`,
      [tenantId],
    );

    await client.query(
      `INSERT INTO public.golden_profile (
         profile_id, tenant_id, first_name, last_name, citizenship_country
       ) VALUES
         ($1::uuid, $2::uuid, 'Ayse', 'Yilmaz', 'TR'),
         ($3::uuid, $2::uuid, 'Mehmet', 'Kaya', 'TR')`,
      [profile1Id, tenantId, profile2Id],
    );

    // Stay 1: AI stay priced from rate grid + child age bracket (1 child age 72 months -> 50% of 1200 = +600 -> 4600.00 TRY gross)
    await client.query(
      `INSERT INTO public.reservation_master (
         reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code,
         booked_category_id, assigned_unit_id, rate_plan_id, arrival_date, departure_date,
         adult_count, child_count, child_ages_months, agreed_total_try,
         board_basis_code, reservation_status
       ) VALUES (
         $1::uuid, $2::uuid, 'PNR-AI-PARITY', $3::uuid, 'DIRECT',
         $4::uuid, $5::uuid, $6::uuid, $7::date, ($7::date + INTERVAL '2 days')::date,
         2, 1, ARRAY[72]::smallint[], 0.00,
         'AI', 'CHECKED_IN'
       )`,
      [aiResId, tenantId, profile1Id, categoryId, unit1Id, ratePlanId, businessDate],
    );

    await client.query(
      `INSERT INTO public.folio_window (
         folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status
       ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
      [aiFolioWinId, tenantId, aiResId, hotelVknId],
    );

    // Stay 2: 3-night RO stay on final contracted night (1000.00 / 3 = 333.33 + 333.33 already posted -> final night MUST reconcile to 333.34)
    await client.query(
      `INSERT INTO public.reservation_master (
         reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code,
         booked_category_id, assigned_unit_id, rate_plan_id, arrival_date, departure_date,
         adult_count, child_count, agreed_total_try,
         board_basis_code, reservation_status
       ) VALUES (
         $1::uuid, $2::uuid, 'PNR-FINAL-KURUS', $3::uuid, 'DIRECT',
         $4::uuid, $5::uuid, $6::uuid, ($7::date - INTERVAL '2 days')::date, ($7::date + INTERVAL '1 day')::date,
         2, 0, 1000.00,
         'RO', 'CHECKED_IN'
       )`,
      [finalNightResId, tenantId, profile2Id, categoryId, unit2Id, ratePlanId, businessDate],
    );

    await client.query(
      `INSERT INTO public.folio_window (
         folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status
       ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
      [finalNightFolioWinId, tenantId, finalNightResId, hotelVknId],
    );

    // Seed prior 2 nights (333.33 + 333.33 = 666.66) for Stay 2 with balanced double-entry legs
    for (const dayOffset of [2, 1]) {
      const priorDate = await client.query<{ d: string }>(
        `SELECT TO_CHAR($1::date - ($2::int * INTERVAL '1 day'), 'YYYY-MM-DD') AS d`,
        [businessDate, dayOffset],
      );
      const pDate = priorDate.rows[0]!.d;
      const priorBatchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001',
            297.62, 10.00, 29.76, 2.00, 5.95,
            333.33, 'TRY', 333.33, 333.33, 0.00,
            297.62, false, 'RECEIVABLE', $7::uuid, 'Prior night', $8),
           ($9::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'C', 'ROOM_NIGHT_AUDIT_REV', 'ROOMS', '600.01.001',
            333.33, 0.00, 0.00, 0.00, 0.00,
            333.33, 'TRY', 333.33, 0.00, 333.33,
            333.33, true, 'ROOMS', $7::uuid, 'Prior night rev', $8)`,
        [
          crypto.randomUUID(),
          tenantId,
          finalNightFolioWinId,
          hotelVknId,
          unit2Id,
          pDate,
          priorBatchId,
          `NA:${finalNightResId}`,
          crypto.randomUUID(),
        ],
      );
    }

    // Seed folio_revenue_gl_account for ROOM_SERVICE (apply_accommodation_tax = false)
    await client.query(
      `INSERT INTO public.folio_revenue_gl_account (
         tenant_id, mapping_scope, mapping_key, logo_gl_account_code, usali_schedule_code,
         tax_category_hint, apply_accommodation_tax, is_active
       ) VALUES
         ($1::uuid, 'TRX_CODE', 'ROOM_SERVICE', '600.02.003', 'FNB', 'FNB', false, true),
         ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', '600.01.001', 'ROOMS', 'ACCOMMODATION', true, true)
       ON CONFLICT DO NOTHING`,
      [tenantId],
    );
  });

  return {
    tenantId,
    hotelVknId,
    blockId,
    categoryId,
    ratePlanId,
    unit1Id,
    unit2Id,
    actorUserId,
    aiResId,
    aiFolioWinId,
    finalNightResId,
    finalNightFolioWinId,
  };
}

describe('Wave-17 Sprint 02 — Fiscal & Night Audit Parity, LOGO_GIDER_PUSULASI & Worker Packaging (Live PG)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);

  const createdTenantIds: string[] = [];
  const businessDate = '2026-08-15';

  let monoFixture!: SeededResortFixture;
  let chunkFixture!: SeededResortFixture;

  beforeAll(async () => {
    monoFixture = await seedParityResort(driver, 'MONO', businessDate);
    chunkFixture = await seedParityResort(driver, 'CHUNK', businessDate);
    createdTenantIds.push(monoFixture.tenantId, chunkFixture.tenantId);
  });

  afterAll(async () => {
    for (const tId of createdTenantIds) {
      await driver
        .withTransaction(async (client) => {
          await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tId]);
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tId]);
        })
        .catch(() => {});
    }
    await driver.close();
  });

  it('1. O-P0-3 / N-P0-1: executeNightAuditRolloverChunked and executeNightAuditRollover produce bit-identical folio_ledger_entry rows (AI 10%/20% split + child bracket + final-night kuruş reconciliation + adult_count guard)', async () => {
    await folioRepo.executeNightAuditRollover(monoFixture.tenantId, {
      actorUserId: monoFixture.actorUserId,
      actorRoleCode: 'GENERAL_MANAGER',
    });

    const chunkedResult = await folioRepo.executeNightAuditRolloverChunked(chunkFixture.tenantId, {
      chunkSize: 1,
      actorUserId: chunkFixture.actorUserId,
      actorRoleCode: 'GENERAL_MANAGER',
    });
    expect(chunkedResult.completed).toBe(true);
    expect(chunkedResult.newlyPostedInChunks).toBe(2);

    const fetchNormalizedEntries = async (tenantId: string) =>
      driver.withTenantTransaction(tenantId, async (client) => {
        const res = await client.query<{
          entry_direction: string;
          trx_code: string;
          usali_schedule_code: string;
          logo_gl_account_code: string;
          net_amount_try: string;
          kdv_rate_pct: string;
          kdv_amount_try: string;
          konaklama_tax_rate_pct: string;
          konaklama_tax_amt_try: string;
          gross_amount_try: string;
          debit_amount_try: string;
          credit_amount_try: string;
          is_revenue: boolean;
          transaction_group: string;
          description: string;
        }>(
          `SELECT TRIM(entry_direction) AS entry_direction,
                  trx_code,
                  usali_schedule_code,
                  logo_gl_account_code,
                  net_amount_try::text,
                  kdv_rate_pct::text,
                  kdv_amount_try::text,
                  konaklama_tax_rate_pct::text,
                  konaklama_tax_amt_try::text,
                  gross_amount_try::text,
                  debit_amount_try::text,
                  credit_amount_try::text,
                  is_revenue,
                  transaction_group,
                  description
             FROM public.folio_ledger_entry
            WHERE tenant_id = $1::uuid
              AND business_date = $2::date
            ORDER BY description ASC, entry_direction ASC, trx_code ASC, logo_gl_account_code ASC, gross_amount_try ASC`,
          [tenantId, businessDate],
        );
        return res.rows;
      });

    const monoRows = await fetchNormalizedEntries(monoFixture.tenantId);
    const chunkRows = await fetchNormalizedEntries(chunkFixture.tenantId);

    expect(monoRows.length).toBeGreaterThan(0);
    // Exact bit-for-bit equality between monolithic and chunked Night Audit ledger rows!
    expect(chunkRows).toEqual(monoRows);

    // Verify AI stay charged 4000.00 (double) + 600.00 (child 3-11 @ 50% of 1200) = 4600.00 TRY split 65/20/15
    const aiReceivables = chunkRows.filter(
      (r) => r.entry_direction === 'D' && r.transaction_group === 'RECEIVABLE' && r.description.includes('PNR-AI-PARITY'),
    );
    expect(aiReceivables.length).toBe(3);
    const aiTotalGross = aiReceivables.reduce((sum, r) => sum.plus(new Decimal(r.gross_amount_try)), new Decimal(0));
    expect(aiTotalGross.toFixed(2)).toBe('4600.00');
    expect(aiReceivables.some((r) => r.trx_code === 'AI_ALCOHOL_REV' && Number(r.kdv_rate_pct) === 20)).toBe(true);
    expect(aiReceivables.some((r) => r.trx_code === 'AI_ROOM_REV' && Number(r.kdv_rate_pct) === 10)).toBe(true);

    // Verify Final-Night kuruş reconciliation posted exact 333.34 TRY with canonical ROOM_NIGHT_AUDIT_REV / ROOMS
    const finalNightRev = chunkRows.find(
      (r) => r.entry_direction === 'C' && r.description.includes('PNR-FINAL-KURUS') && r.is_revenue,
    );
    expect(finalNightRev?.trx_code).toBe('ROOM_NIGHT_AUDIT_REV');
    expect(finalNightRev?.usali_schedule_code).toBe('ROOMS');
    const finalNightDr = chunkRows.find(
      (r) => r.entry_direction === 'D' && r.description.includes('PNR-FINAL-KURUS') && r.transaction_group === 'RECEIVABLE',
    );
    expect(finalNightDr?.gross_amount_try).toBe('333.34');

    // Verify explicit adult_count validation fails closed when adult_count is 0 or null
    await expect(
      driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
        await postNightAuditStayChargesTx(
          client,
          monoFixture.tenantId,
          businessDate,
          [
            {
              reservation_id: crypto.randomUUID(),
              pnr_code: 'PNR-BAD-ADULTS',
              booked_category_id: monoFixture.categoryId,
              rate_plan_id: monoFixture.ratePlanId,
              arrival_date: businessDate,
              departure_date: '2026-08-17',
              adult_count: 0,
              child_count: 0,
              child_ages_months: null,
              agreed_total_try: '0.00',
              agreed_nightly_breakdown_jsonb: null,
              segment_unit_id: monoFixture.unit1Id,
              segment_nightly_rate_try: null,
              board_basis_code: 'RO',
            },
          ],
          { kdvPct: 10, konaklamaPct: 2 },
        );
      }),
    ).rejects.toThrow(/NIGHT_AUDIT_INVALID_ADULT_COUNT/);
  });

  it('2. O-P1-5: NA:% partial unique index rejects duplicate room-night posting and deploy/worker units exist', async () => {
    const openBusinessDate = '2026-08-16';
    const dupTestRef = `NA:${crypto.randomUUID()}`;
    const firstBatchId = crypto.randomUUID();
    await driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001',
            297.62, 10.00, 29.77, 2.00, 5.95,
            333.34, 'TRY', 333.34, 333.34, 0.00,
            297.62, false, 'RECEIVABLE', $7::uuid, 'First NA test', $8),
           ($9::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'C', 'ROOM_NIGHT_AUDIT_REV', 'ROOMS', '600.01.001',
            333.34, 0.00, 0.00, 0.00, 0.00,
            333.34, 'TRY', 333.34, 0.00, 333.34,
            333.34, true, 'ROOMS', $7::uuid, 'First NA test rev', $8)`,
        [
          crypto.randomUUID(),
          monoFixture.tenantId,
          monoFixture.finalNightFolioWinId,
          monoFixture.hotelVknId,
          monoFixture.unit2Id,
          openBusinessDate,
          firstBatchId,
          dupTestRef,
          crypto.randomUUID(),
        ],
      );
    });

    await expect(
      driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001',
             297.62, 10.00, 29.77, 2.00, 5.95,
             333.34, 'TRY', 333.34, 333.34, 0.00,
             297.62, false, 'RECEIVABLE', $7::uuid, 'Duplicate NA test', $8
           )`,
          [
            crypto.randomUUID(),
            monoFixture.tenantId,
            monoFixture.finalNightFolioWinId,
            monoFixture.hotelVknId,
            monoFixture.unit2Id,
            openBusinessDate,
            crypto.randomUUID(),
            dupTestRef,
          ],
        );
      }),
    ).rejects.toThrow(/uq_folio_ledger_entry_night_audit_stay_comp|duplicate key/i);

    const systemdPath = path.join(REPO_ROOT, 'deploy/worker/panoptesh-worker.service');
    const k8sPath = path.join(REPO_ROOT, 'deploy/worker/k8s-deployment.yaml');
    expect(fs.existsSync(systemdPath)).toBe(true);
    expect(fs.existsSync(k8sPath)).toBe(true);
    expect(fs.readFileSync(systemdPath, 'utf8')).toContain('scripts/run-background-worker.mjs');
    expect(fs.readFileSync(k8sPath, 'utf8')).toContain('livenessProbe:');
  });

  it('3. N-P0-2 & N-P1-2: LOGO_GIDER_PUSULASI dispatches via OAuth2 HttpLogoRestApiClient (zero hotel GL contamination), enforces AbortSignal.timeout, and writes back logicalRef & gider_pusulasi_number', async () => {
    const gpTenantId = monoFixture.tenantId;
    const contractId = crypto.randomUUID();
    const refundPayableId = crypto.randomUUID();
    const gpInvoiceId = crypto.randomUUID();
    const buyerProfileId = crypto.randomUUID();
    const gpOutboxCaymaId = crypto.randomUUID();
    const gpOutbox041Id = crypto.randomUUID();
    const gpTimeoutOutboxId = crypto.randomUUID();

    await driver.withTenantTransaction(gpTenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
         VALUES ($1::uuid, $2::uuid, 'Ali', 'Veli', 'TR')`,
        [buyerProfileId, gpTenantId],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, buyer_profile_id, contract_no,
           legal_regime, unit_id, annual_period_no, period_nights,
           period_co_owner_num, period_co_owner_den, tapu_unit_share_num, tapu_unit_share_den,
           construction_permit_ok, contract_currency, total_contract_price, signed_at,
           handwritten_ack_verified, cooling_off_ends_at, estate_escrow_hold, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'TS-W17-001',
           'KMK_634_DEED_MIN_15D', $5::uuid, 32, 15,
           1, 24, 1, 24,
           true, 'TRY', 250000.00, NOW() - INTERVAL '5 days',
           true, NOW() + INTERVAL '9 days', false, 'TERMINATED'
         )`,
        [contractId, gpTenantId, monoFixture.hotelVknId, buyerProfileId, monoFixture.unit1Id],
      );
      await client.query(
        `INSERT INTO public.ts_refund_payable (
           refund_payable_id, tenant_id, ts_contract_id, buyer_profile_id,
           refund_amount_try, penalty_amount_try, termination_mode, penalty_free,
           statutory_window_verified, payable_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           50000.00, 0.00, 'STATUTORY_14D_PENALTY_FREE', true, true, 'ACCRUED'
         )`,
        [refundPayableId, gpTenantId, contractId, buyerProfileId],
      );
      await client.query(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, folio_window_id, seller_vkn_id,
           document_type, fiscal_document_ts, business_date, already_sent_to_gib, logo_sync_status
         ) VALUES (
           $1::uuid, $2::uuid, NULL, $3::uuid,
           'GIDER_PUSULASI_041', NOW(), $4::date, false, 'QUEUED'
         )`,
        [gpInvoiceId, gpTenantId, monoFixture.hotelVknId, businessDate],
      );

      // Enqueue Cayma Gider Pusulası + Rental Pool 041 Gider Pusulası (same businessDate as hotel ledger rows!)
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI', $4, $5::jsonb, 'PENDING'),
           ($6::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI', $7, $8::jsonb, 'PENDING')`,
        [
          gpOutboxCaymaId,
          gpTenantId,
          monoFixture.hotelVknId,
          `LOGO_GP_CAYMA:${refundPayableId}`,
          JSON.stringify({
            eventType: 'TIMESHARE_CAYMA_GIDER_PUSULASI',
            statutoryBasis: '213_VUK_ART_234_6502_TKHK_ART_50',
            refundPayableId,
            tsContractId: contractId,
            contractNo: 'TS-W17-001',
            DOC_TRACK_NR: 'GPTRK-CAYMA-001',
            businessDate,
            grossRefundBaseTry: '50000.00',
            withholdingTaxTry: '0.00',
            netRefundPayableTry: '50000.00',
          }),
          gpOutbox041Id,
          `LOGO_GP_041:${gpInvoiceId}`,
          JSON.stringify({
            invoiceId: gpInvoiceId,
            documentType: 'GIDER_PUSULASI_041',
            muhtasarCode: '041',
            tsContractId: contractId,
            DOC_TRACK_NR: 'GPTRK-RENTAL-041',
            businessDate,
            grossRentalShareTry: '10000.00',
            stopajWithholding20PctTry: '2000.00',
            netAfterTaxTry: '8000.00',
          }),
        ],
      );
    });

    const recordedCalls: Array<{ url: string; method: string; hasSignal: boolean; body?: string }> = [];
    let nextLogicalRef = 77001;

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const bodyStr = typeof init?.body === 'string' ? init.body : undefined;
      recordedCalls.push({
        url,
        method,
        hasSignal: init?.signal instanceof AbortSignal,
        ...(bodyStr !== undefined ? { body: bodyStr } : {}),
      });

      if (url.endsWith('/api/v1/token')) {
        return new Response(JSON.stringify({ access_token: 'oauth-token-w17', expires_in: 3600 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (method === 'GET' && url.includes('/api/v1/purchaseInvoices?q=')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (method === 'POST' && url.endsWith('/api/v1/purchaseInvoices')) {
        const ref = nextLogicalRef++;
        const parsed = JSON.parse(bodyStr ?? '{}') as Record<string, unknown>;
        expect(parsed['TYPE']).toBe(4);
        // Must NOT contain hotel GL lines!
        expect(parsed['GL_CODE']).toBeUndefined();
        return new Response(
          JSON.stringify({
            INTERNAL_REFERENCE: ref,
            DOC_NUMBER: `GP2026${String(ref).padStart(9, '0')}`,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const dispatchRes = await hubRepo.dispatchStatutoryOutboxBatch(gpTenantId, {
      targetSystems: ['LOGO_GIDER_PUSULASI'],
      ignoreNextRetryAt: true,
      requestTimeoutMs: 5000,
      logoClientFactory: (cfg: HttpLogoRestApiClientConfig) =>
        new HttpLogoRestApiClient({
          ...cfg,
          baseUrl: 'https://logo-test.internal',
          username: 'logo_user',
          password: 'logo_password',
          fetchImpl: fakeFetch,
        }),
    });

    expect(dispatchRes.ackConfirmed).toBe(2);
    expect(recordedCalls.length).toBeGreaterThanOrEqual(5);
    expect(recordedCalls.every((c) => c.hasSignal)).toBe(true);
    expect(recordedCalls.some((c) => c.url.includes('/api/v1/token') && c.body?.includes('firmno=012') && c.body?.includes('periodno=03'))).toBe(true);
    expect(recordedCalls.filter((c) => c.method === 'POST' && c.url.endsWith('/api/v1/purchaseInvoices')).length).toBe(2);

    // Verify DB write-back on ts_refund_payable & e_document_invoice
    const writeBack = await driver.withTenantTransaction(gpTenantId, async (client) => {
      const rp = await client.query<{ logo_logical_ref: number | null; gider_pusulasi_number: string | null }>(
        `SELECT logo_logical_ref, gider_pusulasi_number
           FROM public.ts_refund_payable
          WHERE tenant_id = $1::uuid AND refund_payable_id = $2::uuid`,
        [gpTenantId, refundPayableId],
      );
      const inv = await client.query<{
        logo_sync_status: string;
        logo_logical_ref: number | null;
        gib_invoice_number: string | null;
      }>(
        `SELECT logo_sync_status, logo_logical_ref, gib_invoice_number
           FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [gpTenantId, gpInvoiceId],
      );
      return { rp: rp.rows[0], inv: inv.rows[0] };
    });

    expect([77001, 77002]).toContain(writeBack.rp?.logo_logical_ref);
    expect([77001, 77002]).toContain(writeBack.inv?.logo_logical_ref);
    expect(writeBack.rp?.logo_logical_ref).not.toBe(writeBack.inv?.logo_logical_ref);
    expect(writeBack.rp?.gider_pusulasi_number).toBe(
      `GP2026${String(writeBack.rp?.logo_logical_ref).padStart(9, '0')}`,
    );
    expect(writeBack.inv?.logo_sync_status).toBe('SENT_TO_LOGO');
    expect(writeBack.inv?.gib_invoice_number).toBe(
      `GP2026${String(writeBack.inv?.logo_logical_ref).padStart(9, '0')}`,
    );

    // Verify timeoutMs / AbortSignal.timeout transitions LOGO_GIDER_PUSULASI to UNCERTAIN_DELIVERY
    await driver.withTenantTransaction(gpTenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI', $4, $5::jsonb, 'PENDING')`,
        [
          gpTimeoutOutboxId,
          gpTenantId,
          monoFixture.hotelVknId,
          `LOGO_GP_TIMEOUT:${gpTimeoutOutboxId}`,
          JSON.stringify({
            DOC_TRACK_NR: 'GPTRK-TIMEOUT-001',
            businessDate,
            grossRefundBaseTry: '1500.00',
            withholdingTaxTry: '0.00',
            netRefundPayableTry: '1500.00',
          }),
        ],
      );
    });

    const slowFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/token')) {
        return new Response(JSON.stringify({ access_token: 'oauth-token-slow', expires_in: 3600 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (init?.method === 'GET') {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      // Hang until AbortSignal.timeout fires
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason ?? new DOMException('The operation timed out.', 'TimeoutError'));
        });
      });
    };

    await hubRepo.dispatchStatutoryOutboxBatch(gpTenantId, {
      targetSystems: ['LOGO_GIDER_PUSULASI'],
      ignoreNextRetryAt: true,
      requestTimeoutMs: 500,
      logoClientFactory: (cfg: HttpLogoRestApiClientConfig) =>
        new HttpLogoRestApiClient({
          ...cfg,
          baseUrl: 'https://logo-slow.internal',
          username: 'logo_user',
          password: 'logo_password',
          fetchImpl: slowFetch,
        }),
    });

    const timeoutRow = await driver.withTenantTransaction(gpTenantId, async (client) => {
      const r = await client.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [gpTenantId, gpTimeoutOutboxId],
      );
      return r.rows[0];
    });
    expect(timeoutRow?.delivery_status).toBe('UNCERTAIN_DELIVERY');
  });

  it('4. O-P1-2: LOGO_SALES_INVOICE & LOGO_EADISYON fail closed when legal_entity_vkn.logo_company_nr is missing (zero cross-VKN env fallback)', async () => {
    const prevFirmEnv = process.env['PANOPTESH_LOGO_FIRM_NR'];
    const prevPeriodEnv = process.env['PANOPTESH_LOGO_PERIOD_NR'];
    const prevEAdisyonPath = process.env['PANOPTESH_LOGO_EADISYON_PATH'];
    const prevRetailArp = process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'];
    process.env['PANOPTESH_LOGO_FIRM_NR'] = '999';
    process.env['PANOPTESH_LOGO_PERIOD_NR'] = '99';
    process.env['PANOPTESH_LOGO_EADISYON_PATH'] = '/api/v1/eAdisyon';
    process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = '120.01.RETAIL';

    const salesOutboxId = crypto.randomUUID();
    const eAdisyonOutboxId = crypto.randomUUID();
    const salesInvoiceId = crypto.randomUUID();
    const unconfiguredVknId = crypto.randomUUID();

    try {
      await driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
        const unconfVknDigits = String(Math.floor(1000000000 + Math.random() * 8999999999));
        await client.query(
          `INSERT INTO public.legal_entity_vkn (
             vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
             logo_company_nr, logo_period_nr
           ) VALUES ($1::uuid, $2::uuid, 'CLINIC_SPA', 'Unconfigured Logo VKN A.S.', $3, 'Afyon VD', 0, 0)`,
          [unconfiguredVknId, monoFixture.tenantId, unconfVknDigits],
        );

        await client.query(
          `INSERT INTO public.e_document_invoice (
             invoice_id, tenant_id, folio_window_id, seller_vkn_id,
             document_type, fiscal_document_ts, business_date, already_sent_to_gib, logo_sync_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             'E_ARSIV', NOW(), $5::date, false, 'QUEUED'
           )`,
          [salesInvoiceId, monoFixture.tenantId, monoFixture.finalNightFolioWinId, unconfiguredVknId, businessDate],
        );

        // Insert LOGO_SALES_INVOICE and LOGO_EADISYON outbox rows pointing to a VKN whose
        // logo_company_nr = 0 (unconfigured) — must NOT fall back to PANOPTESH_LOGO_FIRM_NR='999'!
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES
             ($1::uuid, $2::uuid, $8::uuid, 'LOGO_SALES_INVOICE', $3, $4::jsonb, 'PENDING'),
             ($5::uuid, $2::uuid, $8::uuid, 'LOGO_EADISYON', $6, $7::jsonb, 'PENDING')`,
          [
            salesOutboxId,
            monoFixture.tenantId,
            `LOGO_SI_NOVKN:${salesInvoiceId}`,
            JSON.stringify({ invoiceId: salesInvoiceId }),
            eAdisyonOutboxId,
            `LOGO_EA_NOVKN:${eAdisyonOutboxId}`,
            JSON.stringify({
              checkId: 'CHK-NOVKN-01',
              businessDate,
              tableNumber: 'T-05',
              lines: [
                {
                  itemName: 'Turkish Coffee',
                  quantity: 1,
                  unitPriceTry: '100.00',
                  kdvRatePct: '10',
                  netAmountTry: '90.91',
                  kdvAmountTry: '9.09',
                },
              ],
            }),
            unconfiguredVknId,
          ],
        );
      });

      let factoryInvoked = false;
      const res = await hubRepo.dispatchStatutoryOutboxBatch(monoFixture.tenantId, {
        targetSystems: ['LOGO_SALES_INVOICE', 'LOGO_EADISYON'],
        ignoreNextRetryAt: true,
        logoClientFactory: () => {
          factoryInvoked = true;
          throw new Error('SHOULD_NOT_BE_CALLED_WITHOUT_VKN_FIRM_NR');
        },
      });

      expect(factoryInvoked).toBe(false);
      expect(res.deadLetter).toBe(2);

      const statuses = await driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
        const rows = await client.query<{ target_system: string; delivery_status: string; last_error_detail: string }>(
          `SELECT target_system, delivery_status, last_error_detail
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid AND outbox_id = ANY($2::uuid[])`,
          [monoFixture.tenantId, [salesOutboxId, eAdisyonOutboxId]],
        );
        return rows.rows;
      });
      expect(statuses).toHaveLength(2);
      for (const s of statuses) {
        expect(s.delivery_status).toBe('DEAD_LETTER');
        expect(s.last_error_detail).toContain('LOGO_FIRM_NR_NOT_CONFIGURED');
      }
    } finally {
      if (prevFirmEnv === undefined) delete process.env['PANOPTESH_LOGO_FIRM_NR'];
      else process.env['PANOPTESH_LOGO_FIRM_NR'] = prevFirmEnv;
      if (prevPeriodEnv === undefined) delete process.env['PANOPTESH_LOGO_PERIOD_NR'];
      else process.env['PANOPTESH_LOGO_PERIOD_NR'] = prevPeriodEnv;
      if (prevEAdisyonPath === undefined) delete process.env['PANOPTESH_LOGO_EADISYON_PATH'];
      else process.env['PANOPTESH_LOGO_EADISYON_PATH'] = prevEAdisyonPath;
      if (prevRetailArp === undefined) delete process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'];
      else process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = prevRetailArp;
    }
  });

  it('5. O-P1-1, O-P1-7, O-P2-4, O-P2-5: Portal ROOM_SERVICE has 0% KV, OPENING_BALANCE_FORWARD excluded from mahsup & cutoverDate < current_business_date, Kur Farkı defaults to 646.01.001, D1 kuruş invariant holds over 10,000 values', async () => {
    // 5a. Portal server no longer uses /ROOM|ACCOM/i.test(trxCode) regex
    const portalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      'utf8',
    );
    expect(portalSrc).not.toMatch(/\/ROOM\|ACCOM\/i\.test\(trxCode\)/);

    // 5b. Posting ROOM_SERVICE without explicit applyAccommodationTax override produces 0.00 TRY Konaklama Vergisi
    const rsEntry = await folioRepo.postFolioCharge(monoFixture.tenantId, {
      reservationId: monoFixture.aiResId,
      trxCode: 'ROOM_SERVICE',
      grossAmountTry: 220.0,
      description: 'Room service dinner',
    });
    expect(Number(rsEntry.konaklama_tax_rate_pct)).toBe(0);
    expect(Number(rsEntry.konaklama_tax_amt_try)).toBe(0);

    // 5c. Elektra cutover CLI requires cutoverDate < current_business_date
    await expect(
      driver.withTenantTransaction(monoFixture.tenantId, async (client) => {
        await importElektraOpeningBalancesTx(client, {
          tenantId: monoFixture.tenantId,
          cutoverDate: '2026-08-16', // == current_business_date after rollover!
          records: [
            {
              sourceRecordId: 'OB-TEST-1',
              category: 'IN_HOUSE_FOLIO',
              sellerVknId: monoFixture.hotelVknId,
              folioWindowId: monoFixture.aiFolioWinId,
              balanceTry: '1000.00',
            },
          ],
        });
      }),
    ).rejects.toThrow(/ELEKTRA_CUTOVER_DATE_NOT_PRIOR_TO_BUSINESS_DATE/);

    // 5d. OPENING_BALANCE_FORWARD rows are excluded from Night Audit mahsup aggregation
    const obTenant = await seedParityResort(driver, 'OB', '2026-09-01');
    createdTenantIds.push(obTenant.tenantId);

    await driver.withTenantTransaction(obTenant.tenantId, async (client) => {
      const obBatch = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            DATE '2026-09-01', 'D', 'OPENING_BALANCE_FORWARD', 'SCH-OPENING', '120.01.001',
            99999.00, 0.00, 0.00, 0.00, 0.00,
            99999.00, 'TRY', 99999.00, 99999.00, 0.00,
            99999.00, false, 'OPENING_BALANCE', $6::uuid, 'Elektra OB Debit', 'ELEKTRA-OB:1'),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            DATE '2026-09-01', 'C', 'OPENING_BALANCE_FORWARD', 'SCH-OPENING', '599.01.001',
            99999.00, 0.00, 0.00, 0.00, 0.00,
            99999.00, 'TRY', 99999.00, 0.00, 99999.00,
            99999.00, false, 'OPENING_BALANCE', $6::uuid, 'Elektra OB Credit', 'ELEKTRA-OB:1')`,
        [
          crypto.randomUUID(),
          obTenant.tenantId,
          obTenant.aiFolioWinId,
          obTenant.hotelVknId,
          obTenant.unit1Id,
          obBatch,
          crypto.randomUUID(),
        ],
      );
    });

    await folioRepo.executeNightAuditRollover(obTenant.tenantId, {
      actorUserId: obTenant.actorUserId,
      actorRoleCode: 'GENERAL_MANAGER',
    });

    const mahsupOutbox = await driver.withTenantTransaction(obTenant.tenantId, async (client) => {
      const r = await client.query<{ payload_jsonb: { lines?: Array<{ GL_ACCOUNT?: string; DEBIT?: string; CREDIT?: string }> } }>(
        `SELECT payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_REST'
          ORDER BY created_at DESC LIMIT 1`,
        [obTenant.tenantId],
      );
      return r.rows[0]?.payload_jsonb;
    });
    const mahsupLines = mahsupOutbox?.lines ?? [];
    expect(mahsupLines.length).toBeGreaterThan(0);
    // 599.01.001 / 99999.00 opening balance MUST NOT appear in Night Audit mahsup!
    expect(mahsupLines.some((l) => l.GL_ACCOUNT === '599.01.001')).toBe(false);
    const totalDebit = mahsupLines.reduce((acc, l) => acc.plus(new Decimal(l.DEBIT ?? '0')), new Decimal(0));
    expect(totalDebit.toFixed(2)).toBe('4933.34'); // 4600.00 (AI) + 333.34 (final night)

    // 5e. Kur Farkı gain GL defaults to '646.01.001' and honors explicit '601.01.001'
    const defaultGain = computeThreeDateFxSplit({
      netAmountFx: Money.from('100.00', 'EUR'),
      fxQuoted: '35.00',
      fxInvoiced: '36.00',
      fxSettledOrTcmbMark: '37.20',
      kdvRate: new Decimal('0.20'),
    });
    expect(defaultGain.logoGlAccountCode).toBe('646.01.001');

    const explicit601Gain = computeThreeDateFxSplit({
      netAmountFx: Money.from('100.00', 'EUR'),
      fxQuoted: '35.00',
      fxInvoiced: '36.00',
      fxSettledOrTcmbMark: '37.20',
      kdvRate: new Decimal('0.20'),
      gainGlAccountCode: '601.01.001',
    });
    expect(explicit601Gain.logoGlAccountCode).toBe('601.01.001');

    // 5f. D1 kuruş rounding invariant across 10,000 consecutive kuruş values (0.01 .. 100.00 TRY)
    for (let kurus = 1n; kurus <= 10000n; kurus++) {
      const gross = Money.fromKurus(kurus, 'TRY');
      const b10 = computeGrossInclusiveTaxBreakdown(gross, 10, 2);
      expect(b10.netMoney.toKurus() + b10.kdvMoney.toKurus() + b10.konaklamaMoney.toKurus()).toBe(kurus);

      const b20 = computeGrossInclusiveTaxBreakdown(gross, 20, 2);
      expect(b20.netMoney.toKurus() + b20.kdvMoney.toKurus() + b20.konaklamaMoney.toKurus()).toBe(kurus);
    }
  });
});
