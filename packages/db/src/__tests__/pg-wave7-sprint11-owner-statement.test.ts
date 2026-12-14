/**
 * Wave-7 Sprint 11 (W7-11.5) — Live PostgreSQL 17.11 Tests for Timeshare Owner Account Statement
 *
 * Covers:
 * 1. Worked example (dated opening, period charges, period principal paid, closing, delay comp paid,
 *    merged chronological lines with running principal balance).
 * 2. Control check (applicable when toDate >= businessDate with difference 0.00; direct corruption
 *    of paid_principal_try by +1.00 surfaces non-zero difference and is restored; not applicable when toDate < businessDate).
 * 3. Senet buckets (PAID, VOID, OPEN including BANK_COLLECTION_TAHSIL, OVERDUE_DEFAULT, and past-due OPEN).
 * 4. Rental pool de-duplication (linked by owner_profile_id only, contract only, and both -> each appears once).
 * 5. Tenant & owner isolation (owner B excluded from owner A; app_user with tenant 2 context -> OWNER_CONTRACT_NOT_FOUND).
 * 6. Period validation (inverted period & > 1,096 days -> OWNER_STATEMENT_PERIOD_INVALID 422).
 * 7. HTML renderer (escapes <script> in campus_name, no <script> tags, @media print, zero TCKN leakage).
 */

import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  TimeshareConflictError,
  TimeshareHoaRepository,
  renderOwnerStatementHtml,
  toDeterministicUuid,
  type SqlQueryDriver,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-7 Sprint 11 — Timeshare Owner Account Statement (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });
  const repo = new TimeshareHoaRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenant1Slug = `w7s11_t1_${suf}`;
  const tenant2Slug = `w7s11_t2_${suf}`;
  const tenant1Uuid = toDeterministicUuid('tenant', tenant1Slug);
  const tenant2Uuid = toDeterministicUuid('tenant', tenant2Slug);
  const businessDate = '2026-06-30';

  const ownerAProfileId = crypto.randomUUID();
  const ownerBProfileId = crypto.randomUUID();
  const ownerATckn = '38492017462';

  const contractAId = crypto.randomUUID();
  const contractANo = `TS-S11A-${suf.toUpperCase()}`;
  const contractBId = crypto.randomUUID();
  const contractBNo = `TS-S11B-${suf.toUpperCase()}`;

  const aidat1Id = crypto.randomUUID();
  const aidat2Id = crypto.randomUUID();
  const aidat3Id = crypto.randomUUID();

  let unitId = '';

  beforeAll(async () => {
    // Seed Tenant 1 + baseline
    await driver.withTenantTransaction(tenant1Uuid, async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenant1Slug, businessDate);
      unitId = base.unitUuid;

      // Insert Owner A (with a real TCKN fixture value to prove it NEVER leaks into statement/HTML)
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           holds_tr_ykn_residence, first_name, last_name, mobile_phone_e164
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', $3, 'TR', false, 'Ahmet', 'Yilmaz', '+905551112233'
         )`,
        [ownerAProfileId, tenant1Uuid, ownerATckn],
      );

      // Insert Owner B
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           holds_tr_ykn_residence, first_name, last_name
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', '91827364550', 'TR', false, 'Mehmet', 'Kaya'
         )`,
        [ownerBProfileId, tenant1Uuid],
      );

      // Insert Contract A (Owner A) — signed well in the past (outside cooling-off)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           buyer_profile_id, contract_currency, total_contract_price, signed_at,
           cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D', $5::uuid,
           12, 15, 1, 24,
           $6::uuid, 'TRY', 480000.00, '2025-01-10T10:00:00Z',
           '2025-01-24T10:00:00Z', 'ACTIVE'
         )`,
        [contractAId, tenant1Uuid, base.vknUuid, contractANo, unitId, ownerAProfileId],
      );

      // Insert Contract B (Owner B)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           buyer_profile_id, contract_currency, total_contract_price, signed_at,
           cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D', $5::uuid,
           14, 15, 1, 24,
           $6::uuid, 'TRY', 500000.00, '2025-02-10T10:00:00Z',
           '2025-02-24T10:00:00Z', 'ACTIVE'
         )`,
        [contractBId, tenant1Uuid, base.vknUuid, contractBNo, unitId, ownerBProfileId],
      );

      // Worked example accruals for Contract A:
      // 2026-01-15: 1,000.00 (paid 1,000.00)
      // 2026-04-15: 1,000.00 (paid 400.00, delay comp 35.00)
      // 2026-07-15: 1,000.00 (paid 0.00)
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try,
           paid_delay_comp_try, accrual_status
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, '2026-01-15', 1000.00, 1000.00, 0.00, 0.00, 'PAID'),
           ($2::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, '2026-04-15', 1000.00, 400.00, 35.00, 20.00, 'PARTIALLY_PAID'),
           ($3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, '2026-07-15', 1000.00, 0.00, 0.00, 0.00, 'OPEN')`,
        [aidat1Id, aidat2Id, aidat3Id, tenant1Uuid, base.vknUuid, base.hoaBudgetUuid, contractAId],
      );

      // Worked example payments in hoa_aidat_payment_journal for Contract A:
      // 2026-02-01: allocated principal 1,000.00
      // 2026-05-10: allocated principal 400.00, allocated delay comp 20.00, unallocated credit 15.00
      await client.query(
        `INSERT INTO public.hoa_aidat_payment_journal (
           payment_id, tenant_id, ts_contract_id, owner_profile_id, payment_date,
           payment_method, payment_ref, paid_amount_try, allocated_delay_comp_try,
           allocated_principal_try, unallocated_credit_try, journal_batch_id, allocations_jsonb
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-02-01', 'EFT_IBAN', 'EFT-2026-001', 1000.00, 0.00, 1000.00, 0.00, $6::uuid, '[]'::jsonb),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-05-10', 'EFT_IBAN', 'EFT-2026-002', 435.00, 20.00, 400.00, 15.00, $7::uuid, '[]'::jsonb)`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenant1Uuid,
          contractAId,
          ownerAProfileId,
          crypto.randomUUID(),
          crypto.randomUUID(),
        ],
      );

      // Accrual for Owner B (must NEVER appear in Owner A's statement)
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try,
           paid_delay_comp_try, accrual_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-04-15', 9999.00, 0.00, 0.00, 0.00, 'OPEN'
         )`,
        [crypto.randomUUID(), tenant1Uuid, base.vknUuid, base.hoaBudgetUuid, contractBId],
      );

      // Senet notes for Contract A across all buckets (businessDate = 2026-06-30):
      // 1. PAID_SETTLED (2026-02-15, 5000.00) -> PAID
      // 2. ACTIVE_IN_VAULT past-due (2026-05-15, 6000.00) -> OPEN + isPastDue
      // 3. BANK_COLLECTION_TAHSIL future (2026-08-15, 7000.00) -> OPEN ("At bank for collection")
      // 4. OVERDUE_DEFAULT past-due (2026-04-15, 8000.00) -> OPEN ("Overdue / protested") + isPastDue
      // 5. VOIDED_CAYMA (2026-09-15, 9000.00) -> VOID
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           senet_id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no,
           total_installments, note_legal_form, due_date, amount_try, custody_status
         ) VALUES
           ($1::uuid, $6::uuid, $7::uuid, $8::uuid, 1, 5, 'NAMA_YAZILI_NON_ENDORS', '2026-02-15', 5000.00, 'PAID_SETTLED'),
           ($2::uuid, $6::uuid, $7::uuid, $8::uuid, 2, 5, 'NAMA_YAZILI_NON_ENDORS', '2026-05-15', 6000.00, 'ACTIVE_IN_VAULT'),
           ($3::uuid, $6::uuid, $7::uuid, $8::uuid, 3, 5, 'NAMA_YAZILI_NON_ENDORS', '2026-08-15', 7000.00, 'BANK_COLLECTION_TAHSIL'),
           ($4::uuid, $6::uuid, $7::uuid, $8::uuid, 4, 5, 'NAMA_YAZILI_NON_ENDORS', '2026-04-15', 8000.00, 'OVERDUE_DEFAULT'),
           ($5::uuid, $6::uuid, $7::uuid, $8::uuid, 5, 5, 'NAMA_YAZILI_NON_ENDORS', '2026-09-15', 9000.00, 'VOIDED_CAYMA')`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenant1Uuid,
          base.vknUuid,
          contractAId,
        ],
      );

      // Rental pool payouts (3 rows to verify OR + DISTINCT ON payout_id):
      // 1. Matches BOTH ts_contract_id=contractAId AND owner_profile_id=ownerAProfileId
      // 2. Matches ONLY owner_profile_id=ownerAProfileId (linked to contractBId)
      // 3. Matches ONLY ts_contract_id=contractAId (linked to ownerBProfileId)
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout (
           payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime,
           gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
           operator_mgmt_share_try, net_distributable_try, aidat_mahsup_offset_try,
           gvk_stopaj_rate_pct, gvk_stopaj_amount_try, kdv2_reverse_charge_try,
           net_bank_payout_try, logo_ext_ref_uid, mahsup_settlement_status
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, $7::uuid, 2026, true, 'INDIVIDUAL_GVK94', 10000.00, 1500.00, 500.00, 2000.00, 6000.00, 1000.00, 20.00, 1000.00, 0.00, 4000.00, $9::uuid, 'SETTLED'),
           ($2::uuid, $4::uuid, $6::uuid, $7::uuid, 2026, true, 'INDIVIDUAL_GVK94', 5000.00, 750.00, 250.00, 1000.00, 3000.00, 500.00, 20.00, 500.00, 0.00, 2000.00, $10::uuid, 'SETTLED'),
           ($3::uuid, $4::uuid, $5::uuid, $8::uuid, 2026, true, 'INDIVIDUAL_GVK94', 2000.00, 300.00, 100.00, 400.00, 1200.00, 200.00, 20.00, 200.00, 0.00, 800.00, $11::uuid, 'SETTLED')`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenant1Uuid,
          contractAId,
          contractBId,
          ownerAProfileId,
          ownerBProfileId,
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
        ],
      );

      // Club points: +1200 valid (expires 2026-12-31), -200 redeemed (expires 2026-12-31), +500 expired (2026-01-01)
      await client.query(
        `INSERT INTO public.ts_club_points_ledger (
           points_entry_id, tenant_id, owner_profile_id, ts_contract_id,
           points_delta, expires_on_date, transaction_type
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6::uuid, 1200, '2026-12-31', 'ANNUAL_ALLOCATION'),
           ($2::uuid, $4::uuid, $5::uuid, $6::uuid, -200, '2026-12-31', 'REDEMPTION'),
           ($3::uuid, $4::uuid, $5::uuid, $6::uuid, 500, '2026-01-01', 'EXPIRED_BONUS')`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenant1Uuid,
          ownerAProfileId,
          contractAId,
        ],
      );
    });

    // Seed Tenant 2 (empty campus for cross-tenant isolation test)
    await driver.withTenantTransaction(tenant2Uuid, async (client) => {
      await seedSisterAppBaselineFixtureTx(client, tenant2Slug, businessDate);
    });
  });

  afterAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(`SET LOCAL session_replication_role = 'replica'`);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = ANY($1::uuid[])`, [
        [tenant1Uuid, tenant2Uuid],
      ]);
    });
    await driver.close();
  });

  it('1. computes exact worked example balances, delay comp, unallocated credit, points, and chronological running lines', async () => {
    const resolvedOwnerId = await repo.findOwnerProfileIdByContractNo(tenant1Uuid, contractANo);
    expect(resolvedOwnerId).toBe(ownerAProfileId);

    const stmt = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });

    expect(stmt.header.ownerFirstName).toBe('Ahmet');
    expect(stmt.header.ownerLastName).toBe('Yilmaz');
    expect(stmt.header.businessDate).toBe(businessDate);
    expect(stmt.contracts).toHaveLength(1);
    expect(stmt.contracts[0]!.contractNo).toBe(contractANo);

    // Worked example aidat principal
    expect(stmt.aidatPrincipal.openingPrincipalTry).toBe('0.00');
    expect(stmt.aidatPrincipal.periodChargesTry).toBe('1000.00');
    expect(stmt.aidatPrincipal.periodPrincipalPaidTry).toBe('400.00');
    expect(stmt.aidatPrincipal.closingPrincipalTry).toBe('600.00');

    // Lines in date order: 04-15 CHARGE (1000.00), then 05-10 PAYMENT (600.00)
    expect(stmt.aidatPrincipal.lines).toHaveLength(2);
    expect(stmt.aidatPrincipal.lines[0]!.date).toBe('2026-04-15');
    expect(stmt.aidatPrincipal.lines[0]!.kind).toBe('CHARGE');
    expect(stmt.aidatPrincipal.lines[0]!.chargeTry).toBe('1000.00');
    expect(stmt.aidatPrincipal.lines[0]!.runningPrincipalBalanceTry).toBe('1000.00');

    expect(stmt.aidatPrincipal.lines[1]!.date).toBe('2026-05-10');
    expect(stmt.aidatPrincipal.lines[1]!.kind).toBe('PAYMENT');
    expect(stmt.aidatPrincipal.lines[1]!.principalPaidTry).toBe('400.00');
    expect(stmt.aidatPrincipal.lines[1]!.delayCompPaidTry).toBe('20.00');
    expect(stmt.aidatPrincipal.lines[1]!.runningPrincipalBalanceTry).toBe('600.00');

    // Delay compensation & unallocated credit
    expect(stmt.delayCompensation.delayCompAccruedCurrentTry).toBe('35.00');
    expect(stmt.delayCompensation.delayCompPaidInPeriodTry).toBe('20.00');
    expect(stmt.delayCompensation.accruedLabel).toBe('current accrued value (not dated)');
    expect(stmt.unallocatedCreditTry).toBe('15.00');

    // Points (1200 - 200 = 1000; expired 500 excluded)
    expect(stmt.points.currentPointsBalance).toBe(1000);
    expect(stmt.points.label).toBe('current (as of generation)');
  });

  it('2. computes control check when toDate >= businessDate, reports non-zero difference on corruption, and omits when toDate < businessDate', async () => {
    // toDate < businessDate -> not applicable
    const historical = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-29',
    });
    expect(historical.controlCheck).toEqual({ applicable: false, differenceTry: null });

    // toDate >= businessDate -> applicable with difference 0.00
    const clean = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });
    expect(clean.controlCheck).toEqual({ applicable: true, differenceTry: '0.00' });

    // Corrupt paid_principal_try by +1.00 directly, verify non-zero difference is surfaced, then restore
    try {
      await driver.withTenantTransaction(tenant1Uuid, async (client) => {
        await client.query(
          `UPDATE public.hoa_aidat_installment_accrual
              SET paid_principal_try = paid_principal_try + 1.00
            WHERE tenant_id = $1::uuid AND aidat_id = $2::uuid`,
          [tenant1Uuid, aidat2Id],
        );
      });

      const corrupted = await repo.getOwnerAccountStatement(tenant1Uuid, {
        ownerProfileId: ownerAProfileId,
        fromDate: '2026-03-01',
        toDate: '2026-06-30',
      });
      // closingPrincipalTry (600.00) - SUM(principal - paid_principal) (599.00) = 1.00
      expect(corrupted.controlCheck.applicable).toBe(true);
      expect(corrupted.controlCheck.differenceTry).toBe('1.00');
    } finally {
      await driver.withTenantTransaction(tenant1Uuid, async (client) => {
        await client.query(
          `UPDATE public.hoa_aidat_installment_accrual
              SET paid_principal_try = 400.00
            WHERE tenant_id = $1::uuid AND aidat_id = $2::uuid`,
          [tenant1Uuid, aidat2Id],
        );
      });
    }
  });

  it('3. classifies senet notes into PAID, VOID, and OPEN buckets with labels and past-due totals', async () => {
    const stmt = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });

    expect(stmt.senet.items).toHaveLength(5);
    const byStatus = new Map(stmt.senet.items.map((s) => [s.custodyStatus, s]));

    expect(byStatus.get('PAID_SETTLED')!.statusBucket).toBe('PAID');
    expect(byStatus.get('PAID_SETTLED')!.isPastDue).toBe(false);

    expect(byStatus.get('VOIDED_CAYMA')!.statusBucket).toBe('VOID');
    expect(byStatus.get('VOIDED_CAYMA')!.isPastDue).toBe(false);

    expect(byStatus.get('BANK_COLLECTION_TAHSIL')!.statusBucket).toBe('OPEN');
    expect(byStatus.get('BANK_COLLECTION_TAHSIL')!.statusLabel).toBe('At bank for collection');
    expect(byStatus.get('BANK_COLLECTION_TAHSIL')!.isPastDue).toBe(false);

    expect(byStatus.get('OVERDUE_DEFAULT')!.statusBucket).toBe('OPEN');
    expect(byStatus.get('OVERDUE_DEFAULT')!.statusLabel).toBe('Overdue / protested');
    expect(byStatus.get('OVERDUE_DEFAULT')!.isPastDue).toBe(true);

    expect(byStatus.get('ACTIVE_IN_VAULT')!.statusBucket).toBe('OPEN');
    expect(byStatus.get('ACTIVE_IN_VAULT')!.isPastDue).toBe(true);

    // Totals: OPEN = 6000 + 7000 + 8000 = 21000; past-due OPEN = 6000 + 8000 = 14000; PAID = 5000; VOID = 9000
    expect(stmt.senet.totals.openTry).toBe('21000.00');
    expect(stmt.senet.totals.openPastDueTry).toBe('14000.00');
    expect(stmt.senet.totals.paidTry).toBe('5000.00');
    expect(stmt.senet.totals.voidTry).toBe('9000.00');
  });

  it('4. de-duplicates rental pool payouts matched by contract, owner_profile_id, or both', async () => {
    const stmt = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });

    expect(stmt.rentalPool.items).toHaveLength(3);
    const uniqueIds = new Set(stmt.rentalPool.items.map((r) => r.payoutId));
    expect(uniqueIds.size).toBe(3);

    expect(stmt.rentalPool.totals.grossRoomRevenueTry).toBe('17000.00');
    expect(stmt.rentalPool.totals.otaAgencyCommTry).toBe('2550.00');
    expect(stmt.rentalPool.totals.hkTurnoverFeeTry).toBe('850.00');
    expect(stmt.rentalPool.totals.operatorMgmtShareTry).toBe('3400.00');
    expect(stmt.rentalPool.totals.netDistributableTry).toBe('10200.00');
    expect(stmt.rentalPool.totals.aidatMahsupOffsetTry).toBe('1700.00');
    expect(stmt.rentalPool.totals.gvkStopajAmountTry).toBe('1700.00');
    expect(stmt.rentalPool.totals.kdv2ReverseChargeTry).toBe('0.00');
    expect(stmt.rentalPool.totals.netBankPayoutTry).toBe('6800.00');
  });

  it('5. isolates owners within a tenant and isolates tenants under app_user RLS', async () => {
    const stmtA = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });
    expect(stmtA.contracts.map((c) => c.tsContractId)).toEqual([contractAId]);
    expect(stmtA.contracts.map((c) => c.tsContractId)).not.toContain(contractBId);

    // Run under app_user role with Tenant 2 context against Tenant 1's ownerAProfileId -> OWNER_CONTRACT_NOT_FOUND
    const appUserDriver: SqlQueryDriver = {
      withTenantTransaction: async (tId, fn) =>
        driver.withTenantTransaction(tId, async (client) => {
          await client.query(`SET LOCAL ROLE app_user`);
          return fn(client);
        }),
    };
    const appUserRepo = new TimeshareHoaRepository(appUserDriver);

    let caughtErr: unknown = null;
    try {
      await appUserRepo.getOwnerAccountStatement(tenant2Uuid, {
        ownerProfileId: ownerAProfileId,
        fromDate: '2026-03-01',
        toDate: '2026-06-30',
      });
    } catch (e) {
      caughtErr = e;
    }
    expect(caughtErr).toBeInstanceOf(TimeshareConflictError);
    expect((caughtErr as TimeshareConflictError).code).toBe('OWNER_CONTRACT_NOT_FOUND');
    expect((caughtErr as TimeshareConflictError).statusCode).toBe(404);
  });

  it('6. rejects inverted periods and periods exceeding 1,096 days with OWNER_STATEMENT_PERIOD_INVALID (422)', async () => {
    for (const bad of [
      { fromDate: '2026-06-30', toDate: '2026-03-01' },
      { fromDate: '2023-01-01', toDate: '2026-01-03' }, // 1098 days > 1096
      { fromDate: '2026-02-30', toDate: '2026-03-10' }, // invalid calendar date
    ]) {
      let err: unknown = null;
      try {
        await repo.getOwnerAccountStatement(tenant1Uuid, {
          ownerProfileId: ownerAProfileId,
          ...bad,
        });
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(TimeshareConflictError);
      expect((err as TimeshareConflictError).code).toBe('OWNER_STATEMENT_PERIOD_INVALID');
      expect((err as TimeshareConflictError).statusCode).toBe(422);
    }
  });

  it('7. renders printable HTML with full XSS escaping, print CSS, zero script tags, and zero TCKN/phone leakage', async () => {
    const stmt = await repo.getOwnerAccountStatement(tenant1Uuid, {
      ownerProfileId: ownerAProfileId,
      fromDate: '2026-03-01',
      toDate: '2026-06-30',
    });

    const xssStmt = {
      ...stmt,
      header: {
        ...stmt.header,
        campusName: `<script>alert("xss")</script> & 'Resort'`,
      },
    };

    const htmlTr = renderOwnerStatementHtml(xssStmt, { lang: 'tr' });
    const htmlEn = renderOwnerStatementHtml(stmt, { lang: 'en' });

    // Escaped script payload, no raw <script> anywhere
    expect(htmlTr).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;Resort&#39;');
    expect(htmlTr.toLowerCase()).not.toContain('<script');
    expect(htmlEn.toLowerCase()).not.toContain('<script');

    // Print CSS & disclaimer footer
    expect(htmlTr).toContain('@media print');
    expect(htmlTr).toContain('.no-print { display: none; }');
    expect(htmlEn).toContain("This statement is generated from the operator&#39;s ledger at the time shown. It is not a tax document.");

    // Strict KVKK privacy: NO TCKN and NO phone number anywhere in JSON or HTML
    expect(JSON.stringify(stmt)).not.toContain(ownerATckn);
    expect(JSON.stringify(stmt)).not.toContain('+905551112233');
    expect(htmlTr).not.toContain(ownerATckn);
    expect(htmlTr).not.toContain('+905551112233');
    expect(htmlEn).not.toContain(ownerATckn);
  });
});
