import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  TimeshareHoaRepository,
  TimeshareConflictError,
  WebTapuGateError,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 08 — Live PostgreSQL 17.11 Devremülk / Timeshare, Aidat FIFO, RCI Lock & WebTapu 4-Gate Transfer', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const repo = new TimeshareHoaRepository(driver);

  const tenantKey = `s08_ts_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-08-14';

  const hoaVknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit1Id = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();
  const unit3Id = crypto.randomUUID();

  const owner1Id = crypto.randomUUID();
  const owner2Id = crypto.randomUUID();
  const owner3Id = crypto.randomUUID();
  const buyerNewId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();

  const contract1Id = crypto.randomUUID();
  const contract2Id = crypto.randomUUID();
  const contract3Id = crypto.randomUUID();

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S08_${suf}`, `Sprint08 Devremulk Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Sprint08 Site Yonetimi HOA', 'Bolu VD', 'HOA_ASSOCIATION', 1, 1)`,
        [hoaVknId, tenantId, `81${String(Date.now()).slice(-8)}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 Thermal Block', 'TIMESHARE_BLOCK')`,
        [blockId, tenantId, `B08_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, '1+1 Thermal Suite', 4, 2)`,
        [catId, tenantId, `C08_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $4::uuid, $7, $5::uuid, 1, 'SEC-8', $6::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $4::uuid, $8, $5::uuid, 1, 'SEC-8', $6::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $4::uuid, $9, $5::uuid, 2, 'SEC-8', $6::uuid, 'VACANT', 'INSPECTED')`,
        [
          unit1Id,
          unit2Id,
          unit3Id,
          tenantId,
          blockId,
          catId,
          `T1-${suf.slice(0, 4)}`,
          `T2-${suf.slice(0, 4)}`,
          `T3-${suf.slice(0, 4)}`,
        ],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 TS Manager', 'TIMESHARE_MGR', 15, 30, true)`,
        [staffUserId, tenantId, `tsmgr_${suf}`],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, first_name, last_name, citizenship_country, email_address, mobile_phone_e164)
         VALUES
           ($1::uuid, $5::uuid, 'Ahmet', 'Yilmaz', 'TR', $6, '+905551000001'),
           ($2::uuid, $5::uuid, 'Ayse', 'Kaya', 'TR', $7, '+905551000002'),
           ($3::uuid, $5::uuid, 'Mehmet', 'Demir', 'TR', $8, '+905551000003'),
           ($4::uuid, $5::uuid, 'Zeynep', 'Aydin', 'TR', $9, '+905551000004')`,
        [
          owner1Id,
          owner2Id,
          owner3Id,
          buyerNewId,
          tenantId,
          `o1_${suf}@panoptes.test`,
          `o2_${suf}@panoptes.test`,
          `o3_${suf}@panoptes.test`,
          `b1_${suf}@panoptes.test`,
        ],
      );

      // 3 equal 1/24 deeded contracts so 1000.00 TRY tests exact largest-remainder kuruş balancing (333.34 + 333.33 + 333.33 = 1000.00)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id,
           total_contract_price, signed_at, handwritten_ack_verified, cooling_off_ends_at, contract_status
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6, 'KMK_634_DEED_MIN_15D', $9::uuid, 10, 15, 1, 1, 1, 24, $12::uuid, 450000.00, '2026-01-10T10:00:00Z', true, '2026-01-24T10:00:00Z', 'ACTIVE_DEEDED'),
           ($2::uuid, $4::uuid, $5::uuid, $7, 'KMK_634_DEED_MIN_15D', $10::uuid, 11, 15, 1, 1, 1, 24, $13::uuid, 450000.00, '2026-01-10T10:00:00Z', true, '2026-01-24T10:00:00Z', 'ACTIVE_DEEDED'),
           ($3::uuid, $4::uuid, $5::uuid, $8, 'KMK_634_DEED_MIN_15D', $11::uuid, 12, 15, 1, 1, 1, 24, $14::uuid, 450000.00, NOW() - INTERVAL '5 days', true, NOW() + INTERVAL '9 days', 'COOLING_OFF_LOCKED')`,
        [
          contract1Id,
          contract2Id,
          contract3Id,
          tenantId,
          hoaVknId,
          `DVR-${suf}-01`,
          `DVR-${suf}-02`,
          `DVR-${suf}-03`,
          unit1Id,
          unit2Id,
          unit3Id,
          owner1Id,
          owner2Id,
          owner3Id,
        ],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('runs Monthly Aidat Accrual Batch across 3 contracts with 0.00 kuruş residual and strict idempotency', async () => {
    const juneBatch = await repo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-06',
      totalBudgetTry: '1000.00',
      dueDate: '2026-06-15',
      hoaVknId,
    });

    expect(juneBatch.contractsCount).toBe(3);
    expect(juneBatch.insertedCount).toBe(3);
    expect(juneBatch.totalBudgetTry).toBe('1000.00');
    expect(juneBatch.totalAllocatedTry).toBe('1000.00');
    expect(juneBatch.residualKurus).toBe('0');
    expect(juneBatch.journalBatchId).toBeTruthy();

    // Verify largest-remainder balancing sum in PG
    const pgSum = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ sum_principal: string }>(
        `SELECT SUM(principal_amount_try)::text AS sum_principal
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND billing_year_month = '2026-06'`,
        [tenantId],
      );
      return r.rows[0]!.sum_principal;
    });
    expect(pgSum).toBe('1000.00');

    // Re-running the same month is 100% idempotent
    const juneRetry = await repo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-06',
      totalBudgetTry: '1000.00',
      dueDate: '2026-06-15',
      hoaVknId,
    });
    expect(juneRetry.insertedCount).toBe(0);

    // Accrue July 2026 as well
    const julyBatch = await repo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-07',
      totalBudgetTry: '1000.00',
      dueDate: '2026-07-15',
      hoaVknId,
    });
    expect(julyBatch.insertedCount).toBe(3);
    expect(julyBatch.residualKurus).toBe('0');
  });

  it('allocates partial Aidat payment FIFO (KMK Art. 20 5%/mo delay interest first -> oldest principal) + balanced GL', async () => {
    // On 2026-08-14:
    // June (due 2026-06-15) is 60 days overdue -> 10% simple delay comp
    // July (due 2026-07-15) is 30 days overdue -> 5% simple delay comp
    const partialRes = await repo.postAidatPartialPaymentFifo(tenantId, {
      tsContractId: contract1Id,
      paidAmountTry: '200.00',
      paymentMethod: 'CARD_3DS',
      paymentDate: '2026-08-14',
      paymentRef: '3DS-TOK-TEST-001',
    });

    expect(partialRes.paidAmountTry).toBe('200.00');
    expect(Number(partialRes.allocatedDelayCompTry)).toBeGreaterThan(0);
    expect(Number(partialRes.allocatedPrincipalTry)).toBeGreaterThan(0);
    expect(
      (Number(partialRes.allocatedDelayCompTry) + Number(partialRes.allocatedPrincipalTry)).toFixed(2),
    ).toBe('200.00');
    expect(partialRes.allocations[0]!.billingYearMonth).toBe('2026-06');

    // Verify balanced double-entry GL in PostgreSQL
    const glCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ sum_d: string; sum_c: string; cnt: number }>(
        `SELECT SUM(debit_amount_try)::text AS sum_d,
                SUM(credit_amount_try)::text AS sum_c,
                COUNT(*)::int AS cnt
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
        [tenantId, partialRes.journalBatchId],
      );
      return r.rows[0]!;
    });
    expect(glCheck.sum_d).toBe('200.00');
    expect(glCheck.sum_c).toBe('200.00');
    expect(glCheck.cnt).toBe(3); // Debit 108.01.001, Credit 120.03.001, Credit 642.01.001

    // Verify PG deferred double-entry trigger rejects an unbalanced HOA GL batch
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, journal_batch_id, business_date, gl_account_code,
             entry_direction, debit_amount_try, credit_amount_try, description
           ) VALUES ($1::uuid, $2::uuid, '2026-08-14', '102.01.001', 'D', 100.00, 0.00, 'Unbalanced test')`,
          [tenantId, crypto.randomUUID()],
        );
      }),
    ).rejects.toThrow(/HOA_GL_UNBALANCED_JOURNAL_BATCH/);
  });

  it('locks ts_annual_usage_election on RCI deposit and rejects duplicate or conflicting elections', async () => {
    // Reject < 15 days (KMK Art. 59)
    await expect(
      repo.lockAnnualUsageElection(tenantId, {
        tsContractId: contract2Id,
        usageYear: 2026,
        electionPath: 'DEPOSITED_RCI',
        periodDurationDays: 7,
      }),
    ).rejects.toMatchObject({ code: 'KMK_59_MIN_15_DAYS_VIOLATION', statusCode: 400 });

    // Lock 2026 as DEPOSITED_RCI
    const locked = await repo.lockAnnualUsageElection(tenantId, {
      tsContractId: contract2Id,
      usageYear: 2026,
      electionPath: 'DEPOSITED_RCI',
      annualPeriodNo: 11,
      periodDurationDays: 15,
      rciSpacebankRef: 'RCI-2026-SB-001',
      rciTradingPowerPoints: 30,
    });
    expect(locked.electionPath).toBe('DEPOSITED_RCI');
    expect(locked.electionStatus).toBe('LOCKED');

    // Conflicting OWNER_SELF_USE for same contract + year MUST be rejected (409)
    await expect(
      repo.lockAnnualUsageElection(tenantId, {
        tsContractId: contract2Id,
        usageYear: 2026,
        electionPath: 'OWNER_SELF_USE',
      }),
    ).rejects.toBeInstanceOf(TimeshareConflictError);

    await expect(
      repo.lockAnnualUsageElection(tenantId, {
        tsContractId: contract2Id,
        usageYear: 2026,
        electionPath: 'RENTAL_POOL',
      }),
    ).rejects.toMatchObject({ code: 'USAGE_ELECTION_ALREADY_LOCKED', statusCode: 409 });
  });

  it('enforces all 4 WebTapu resale transfer gates atomically (Aidat, Senet, RCI Lock, WebTapu Ref)', async () => {
    // Gate 1: Contract 1 still has unpaid Aidat -> REJECTED
    await expect(
      repo.executeWebTapuResaleTransfer(tenantId, {
        tsContractId: contract1Id,
        buyerProfileId: buyerNewId,
        webtapuApplicationNo: 'WT-2026-0814-01',
        asOfDate: '2026-08-14',
      }),
    ).rejects.toMatchObject({ code: 'GATE_1_AIDAT_DEBT_BLOCK' });

    // Settle remaining Aidat on Contract 1
    const settleC1 = await repo.postAidatPartialPaymentFifo(tenantId, {
      tsContractId: contract1Id,
      paidAmountTry: '600.00',
      paymentMethod: 'EFT_IBAN',
      paymentDate: '2026-08-14',
      paymentRef: 'EFT-FULL-SETTLE-C1',
    });
    expect(settleC1.remainingAidatBalanceTry).toBe('0.00');

    // Gate 2: Insert unpaid promissory senet on Contract 1 -> REJECTED
    const senetId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           senet_id, tenant_id, seller_vkn_id, ts_contract_id,
           installment_seq_no, total_installments, due_date, amount_try, custody_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 1, '2026-09-01', 15000.00, 'ACTIVE_IN_VAULT')`,
        [senetId, tenantId, hoaVknId, contract1Id],
      );
    });

    await expect(
      repo.executeWebTapuResaleTransfer(tenantId, {
        tsContractId: contract1Id,
        buyerProfileId: buyerNewId,
        webtapuApplicationNo: 'WT-2026-0814-01',
        asOfDate: '2026-08-14',
      }),
    ).rejects.toMatchObject({ code: 'GATE_2_SENET_DEBT_BLOCK' });

    // Settle senet
    const collected = await repo.registerSenetCollection(tenantId, senetId);
    expect(collected?.custodyStatus).toBe('PAID_SETTLED');

    // Gate 3: Contract 2 has active RCI lock for 2026 -> settle its Aidat first so Gate 1 passes, then Gate 3 blocks
    await repo.postAidatPartialPaymentFifo(tenantId, {
      tsContractId: contract2Id,
      paidAmountTry: '800.00',
      paymentMethod: 'EFT_IBAN',
      paymentDate: '2026-08-14',
    });
    await expect(
      repo.executeWebTapuResaleTransfer(tenantId, {
        tsContractId: contract2Id,
        buyerProfileId: buyerNewId,
        webtapuApplicationNo: 'WT-2026-0814-02',
        asOfDate: '2026-08-14',
      }),
    ).rejects.toMatchObject({ code: 'GATE_3_RCI_SPACEBANK_LOCK_BLOCK' });

    // Gate 4: Missing WebTapu application ref -> REJECTED
    await expect(
      repo.executeWebTapuResaleTransfer(tenantId, {
        tsContractId: contract1Id,
        buyerProfileId: buyerNewId,
        asOfDate: '2026-08-14',
      }),
    ).rejects.toBeInstanceOf(WebTapuGateError);

    // All 4 gates satisfied -> PASSES and updates buyer_profile_id + logs TAPU_TRANSFERRED
    const transfer = await repo.executeWebTapuResaleTransfer(tenantId, {
      tsContractId: contract1Id,
      buyerProfileId: buyerNewId,
      webtapuApplicationNo: 'WT-2026-0814-99',
      tapuTescilNo: 'TESCIL-2026-888',
      asOfDate: '2026-08-14',
      actorUserId: staffUserId,
    });
    expect(transfer.sellerProfileId).toBe(owner1Id);
    expect(transfer.buyerProfileId).toBe(buyerNewId);
    expect(transfer.gatesPassed.gate1AidatZero).toBe(true);
    expect(transfer.gatesPassed.gate2SenetZero).toBe(true);
    expect(transfer.gatesPassed.gate3NoRciLock).toBe(true);
    expect(transfer.gatesPassed.gate4WebTapuRefVerified).toBe(true);
    expect(transfer.auditEventUuid).toBeTruthy();

    // Verify buyer_profile_id persisted in PG
    const updatedOwner = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ buyer_profile_id: string }>(
        `SELECT buyer_profile_id::text FROM public.timeshare_deed_contract WHERE ts_contract_id = $1::uuid`,
        [contract1Id],
      );
      return r.rows[0]!.buyer_profile_id;
    });
    expect(updatedOwner).toBe(buyerNewId);
  });

  it('executes real PG Rental Pool Mahsup (20% GVK 94 Stopaj + FIFO Aidat offset) and TKHK Art. 50 Cayma reversal', async () => {
    // Rental Pool Mahsup on Contract 3 (which still has open June + July Aidat)
    const mahsup = await repo.executeRentalPoolMahsup(tenantId, {
      tsContractId: contract3Id,
      fiscalYear: 2026,
      grossRoomRevenueTry: '10000.00',
      paymentDate: '2026-08-14',
    });
    // 10000 gross - 4000 (40% mgmt) = 6000 net distributable; 20% Stopaj = 1200; 4800 after stopaj
    expect(mahsup.netDistributableTry).toBe('6000.00');
    expect(mahsup.gvkStopajAmountTry).toBe('1200.00');
    expect(Number(mahsup.aidatMahsupOffsetTry)).toBeGreaterThan(0);
    expect(mahsup.aidatPaymentResult?.remainingAidatBalanceTry).toBe('0.00');

    const poolPerf = await repo.getRentalPoolPerformance(tenantId, 2026);
    expect(poolPerf.grossTransientRevenueTry).toBe('10000.00');
    expect(poolPerf.pooledWeeksCount).toBe(1);

    // Seed senet & commission on Contract 3 then execute Cayma reversal
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           tenant_id, seller_vkn_id, ts_contract_id,
           installment_seq_no, total_installments, due_date, amount_try, custody_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 2, '2026-09-10', 5000.00, 'ACTIVE_IN_VAULT'),
           ($1::uuid, $2::uuid, $3::uuid, 2, 2, '2026-10-10', 5000.00, 'ACTIVE_IN_VAULT')`,
        [tenantId, hoaVknId, contract3Id],
      );
      await client.query(
        `INSERT INTO public.ts_qa_and_commission_ledger (
           tenant_id, ts_contract_id, recipient_user_id, recipient_role,
           commission_amount_try, commission_state
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'SALES_REP', 2500.00, 'LOCKED_IN_COOLING_OFF')`,
        [tenantId, contract3Id, staffUserId],
      );
    });

    const cayma = await repo.executeContractCaymaReversal(tenantId, contract3Id);
    expect(cayma.contractStatus).toBe('CAYMA_RESCINDED');
    expect(cayma.voidSenetCount).toBe(2);
    expect(cayma.clawedBackCommissionCount).toBe(1);

    const senetOverview = await repo.getSenetPortfolioOverview(tenantId);
    expect(senetOverview.statusBuckets.voidedCaymaCount).toBe(2);
    expect(senetOverview.statusBuckets.paidSettledCount).toBe(1);
  });
});
