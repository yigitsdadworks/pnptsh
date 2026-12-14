import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresPoolSqlDriver } from '../pg-pool-driver.js';
import { CoreFolioAndNightAuditRepository } from '../repositories/core-folio-night-audit-repository.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-7 Sprint 10a: Cashier Shift Attribution (N12), Tender GL Map (N16) & Closed-Period/Append-Only Guard (N18)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 4 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const tenantSlug = `w7-s10a-${randomUUID().slice(0, 8)}`;
  const initialBusinessDate = '2026-12-10';

  let tenantUuid = '';
  let profitCenterId = '';
  let reservationId = '';
  let folioWindowId = '';
  let sellerVknId = '';
  let cashierAId = '';
  let cashierBId = '';
  let cashierNoShiftId = '';

  async function countLedgerRows(): Promise<number> {
    return driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return r.rows[0]?.cnt ?? 0;
    });
  }

  beforeAll(async () => {
    const fx = await driver.withTransaction(async (client) =>
      seedSisterAppBaselineFixtureTx(client, tenantSlug, initialBusinessDate),
    );
    tenantUuid = fx.tenantUuid;
    profitCenterId = fx.profitCenterUuid;
    reservationId = fx.resUuid;
    folioWindowId = fx.folioWindowUuid;
    sellerVknId = fx.vknUuid;
    cashierAId = fx.staffUserUuid;
    cashierBId = randomUUID();
    cashierNoShiftId = randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no)
         VALUES
           ($1::uuid, $3::uuid, 'cashier_b', 'Cashier Beta', 'FRONT_OFFICE_AGENT', 1),
           ($2::uuid, $3::uuid, 'cashier_c', 'Cashier Gamma', 'FRONT_OFFICE_AGENT', 1)`,
        [cashierBId, cashierNoShiftId, tenantUuid],
      );
      await client.query(
        `UPDATE public.reservation_master
            SET arrival_date = '2026-12-12'::date, departure_date = '2026-12-15'::date
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );
    });
  });

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.night_audit_run_log WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.cashier_shift_session WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.folio_tender_gl_account WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantUuid]);
      });
    } finally {
      await driver.close();
    }
  });

  it('1. N12 regression: two open cashiers on the same business date get isolated expected cash on blind close', async () => {
    const shiftA = await folioRepo.openCashierShift(tenantUuid, {
      cashierUserId: cashierAId,
      profitCenterId,
      openingFloatTry: 500.0,
    });
    const shiftB = await folioRepo.openCashierShift(tenantUuid, {
      cashierUserId: cashierBId,
      profitCenterId,
      openingFloatTry: 500.0,
    });

    await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CASH',
      amountTry: 1000.0,
      postedByUserId: cashierAId,
      description: 'Cashier A cash payment',
    });
    await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CASH',
      amountTry: 300.0,
      postedByUserId: cashierBId,
      description: 'Cashier B cash payment',
    });

    const closedA = await folioRepo.closeCashierShiftBlind(tenantUuid, {
      shiftSessionId: shiftA.shift_session_id,
      blindDeclaredCashTry: 1500.0,
      closedByUserId: cashierAId,
    });
    expect(closedA.system_expected_cash).toBe('1500.00');
    expect(closedA.over_short_variance_try).toBe('0.00');

    const closedB = await folioRepo.closeCashierShiftBlind(tenantUuid, {
      shiftSessionId: shiftB.shift_session_id,
      blindDeclaredCashTry: 800.0,
      closedByUserId: cashierBId,
    });
    expect(closedB.system_expected_cash).toBe('800.00');
    expect(closedB.over_short_variance_try).toBe('0.00');
  });

  it('2, 3, 4. Cash requires open shift & staff actor; card payment succeeds without open shift', async () => {
    const beforeCount = await countLedgerRows();

    // 2. Cash payment by user with no open shift -> CASHIER_SHIFT_NOT_OPEN, 0 rows inserted
    await expect(
      folioRepo.postFolioPayment(tenantUuid, {
        reservationId,
        windowNumber: 1,
        tenderCode: 'CASH',
        amountTry: 100.0,
        postedByUserId: cashierNoShiftId,
      }),
    ).rejects.toThrow(/CASHIER_SHIFT_NOT_OPEN/);
    expect(await countLedgerRows()).toBe(beforeCount);

    // 4. Cash payment with postedByUserId: null -> CASH_TENDER_REQUIRES_STAFF_ACTOR, 0 rows inserted
    await expect(
      folioRepo.postFolioPayment(tenantUuid, {
        reservationId,
        windowNumber: 1,
        tenderCode: 'CASH',
        amountTry: 100.0,
        postedByUserId: null,
      }),
    ).rejects.toThrow(/CASH_TENDER_REQUIRES_STAFF_ACTOR/);
    expect(await countLedgerRows()).toBe(beforeCount);

    // 3. Card payment by user with no open shift succeeds with cashier_shift_session_id IS NULL and posted_by_user_id set
    const cardEntry = await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: 250.0,
      postedByUserId: cashierNoShiftId,
      description: 'Card without shift',
    });

    const cardRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        entry_direction: string;
        logo_gl_account_code: string;
        posted_by_user_id: string | null;
        cashier_shift_session_id: string | null;
      }>(
        `SELECT TRIM(entry_direction) AS entry_direction,
                logo_gl_account_code,
                posted_by_user_id::text,
                cashier_shift_session_id::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND journal_batch_id = (
              SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $2::uuid
            )`,
        [tenantUuid, cardEntry.entry_id],
      );
      return r.rows;
    });
    expect(cardRows.length).toBe(2);
    for (const row of cardRows) {
      expect(row.posted_by_user_id).toBe(cashierNoShiftId);
      expect(row.cashier_shift_session_id).toBeNull();
    }
    expect(cardRows.find((r) => r.entry_direction === 'D')?.logo_gl_account_code).toBe('108.01.001');
  });

  it('5 & 6. One OPEN shift per cashier unique constraint + listCashierShifts hides expected cash on OPEN rows', async () => {
    const openShift = await folioRepo.openCashierShift(tenantUuid, {
      cashierUserId: cashierAId,
      profitCenterId,
      openingFloatTry: 200.0,
    });

    // 5. Second open for same cashier -> PG unique violation 23505 on uq_cashier_shift_one_open_per_cashier
    let pgErrCode: string | undefined;
    let pgConstraint: string | undefined;
    try {
      await folioRepo.openCashierShift(tenantUuid, {
        cashierUserId: cashierAId,
        profitCenterId,
        openingFloatTry: 100.0,
      });
    } catch (err) {
      pgErrCode = (err as { code?: string }).code;
      pgConstraint = (err as { constraint?: string }).constraint;
    }
    expect(pgErrCode).toBe('23505');
    expect(pgConstraint).toBe('uq_cashier_shift_one_open_per_cashier');

    // 6. listCashierShifts returns system_expected_cash = null for OPEN rows, non-null for CLOSED rows
    const shifts = await folioRepo.listCashierShifts(tenantUuid, { limit: 20 });
    const listedOpen = shifts.find((s) => s.shift_session_id === openShift.shift_session_id);
    expect(listedOpen).toBeDefined();
    expect(listedOpen?.shift_status).toBe('OPEN');
    expect(listedOpen?.system_expected_cash).toBeNull();
    expect(listedOpen?.cashier_full_name).toBe('System Operational Actor');
    expect(listedOpen?.facility_name_tr).toBe('Ana Restoran & Termal Tesis');

    const closedListed = shifts.find((s) => s.shift_status === 'CLOSED');
    expect(closedListed?.system_expected_cash).not.toBeNull();

    const pcs = await folioRepo.listActiveProfitCenters(tenantUuid);
    expect(pcs.some((p) => p.profit_center_id === profitCenterId)).toBe(true);

    const tenders = await folioRepo.listActiveTenders(tenantUuid);
    expect(tenders.map((t) => t.tenderCode)).toEqual(expect.arrayContaining(['BANK', 'CASH', 'CREDIT_CARD']));

    // Close openShift to leave clean state for subsequent tests
    await folioRepo.closeCashierShiftBlind(tenantUuid, {
      shiftSessionId: openShift.shift_session_id,
      blindDeclaredCashTry: 200.0,
      closedByUserId: cashierAId,
    });
  });

  it('7 & 8. Deposit cash in -> apply -> refund cash: shift/actor attribution & listAdvanceDepositBalances parity', async () => {
    const shift = await folioRepo.openCashierShift(tenantUuid, {
      cashierUserId: cashierAId,
      profitCenterId,
      openingFloatTry: 100.0,
    });

    const depIn = await folioRepo.postAdvanceDeposit(tenantUuid, {
      reservationId,
      windowNumber: 1,
      amountTry: 1000.0,
      tenderCode: 'CASH',
      postedByUserId: cashierAId,
      referenceNo: 'DEP-CASH-IN',
    });

    // 8. listAdvanceDepositBalances matches available deposit balance
    const balances = await folioRepo.listAdvanceDepositBalances(tenantUuid);
    const resBal = balances.find((b) => b.reservation_id === reservationId);
    expect(resBal).toBeDefined();
    expect(resBal?.deposit_balance_try).toBe('1000.00');

    const applied = await folioRepo.applyDepositToStayFolio(tenantUuid, {
      reservationId,
      windowNumber: 1,
      amountTry: 600.0,
      postedByUserId: cashierAId,
      referenceNo: 'DEP-APPLY-1',
    });
    expect(applied.remainingDepositBalanceTry).toBe('400.00');

    const balancesAfterApply = await folioRepo.listAdvanceDepositBalances(tenantUuid);
    expect(balancesAfterApply.find((b) => b.reservation_id === reservationId)?.deposit_balance_try).toBe('400.00');

    const refunded = await folioRepo.refundAdvanceDeposit(tenantUuid, {
      reservationId,
      windowNumber: 1,
      amountTry: 150.0,
      tenderCode: 'CASH',
      postedByUserId: cashierAId,
      reasonCode: 'GUEST_REQ',
    });
    expect(refunded.remainingDepositBalanceTry).toBe('250.00');

    // Verify posted_by_user_id and cashier_shift_session_id across all 3 batches
    const batchRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        journal_batch_id: string;
        entry_direction: string;
        logo_gl_account_code: string;
        posted_by_user_id: string | null;
        cashier_shift_session_id: string | null;
      }>(
        `SELECT journal_batch_id::text, TRIM(entry_direction) AS entry_direction,
                logo_gl_account_code, posted_by_user_id::text, cashier_shift_session_id::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND journal_batch_id = ANY($2::uuid[])`,
        [tenantUuid, [depIn.journalBatchId, applied.journalBatchId, refunded.journalBatchId]],
      );
      return r.rows;
    });

    const inRows = batchRows.filter((r) => r.journal_batch_id === depIn.journalBatchId);
    const applyRows = batchRows.filter((r) => r.journal_batch_id === applied.journalBatchId);
    const refRows = batchRows.filter((r) => r.journal_batch_id === refunded.journalBatchId);

    expect(inRows.length).toBe(2);
    expect(inRows.every((r) => r.posted_by_user_id === cashierAId && r.cashier_shift_session_id === shift.shift_session_id)).toBe(true);
    expect(inRows.find((r) => r.entry_direction === 'D')?.logo_gl_account_code).toBe('100.01.001');

    expect(applyRows.length).toBe(2);
    expect(applyRows.every((r) => r.posted_by_user_id === cashierAId && r.cashier_shift_session_id === null)).toBe(true);

    expect(refRows.length).toBe(2);
    expect(refRows.every((r) => r.posted_by_user_id === cashierAId && r.cashier_shift_session_id === shift.shift_session_id)).toBe(true);
    expect(refRows.find((r) => r.entry_direction === 'C')?.logo_gl_account_code).toBe('100.01.001');

    // Close shift: float 100 + cash deposit in 1000 - cash deposit refund 150 = 950.00
    const closed = await folioRepo.closeCashierShiftBlind(tenantUuid, {
      shiftSessionId: shift.shift_session_id,
      blindDeclaredCashTry: 950.0,
      closedByUserId: cashierAId,
    });
    expect(closed.system_expected_cash).toBe('950.00');
    expect(closed.over_short_variance_try).toBe('0.00');
  });

  it('9 & 10. N16 Tender GL accounts (100/108/102), unmapped tender fail-closed, and card excluded from blind close', async () => {
    const shift = await folioRepo.openCashierShift(tenantUuid, {
      cashierUserId: cashierAId,
      profitCenterId,
      openingFloatTry: 500.0,
    });

    // Cash payment -> DR 100.01.001
    const cashPay = await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CASH',
      amountTry: 1000.0,
      postedByUserId: cashierAId,
    });
    // Card payment -> DR 108.01.001
    const cardPay = await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: 400.0,
      postedByUserId: cashierAId,
    });
    // Bank deposit -> DR 102.01.001
    const bankDep = await folioRepo.postAdvanceDeposit(tenantUuid, {
      reservationId,
      windowNumber: 1,
      amountTry: 350.0,
      tenderCode: 'BANK',
      postedByUserId: cashierAId,
    });

    const glCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ trx_code: string; logo_gl_account_code: string }>(
        `SELECT trx_code, logo_gl_account_code
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND entry_direction = 'D'
            AND journal_batch_id IN (
              (SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $2::uuid),
              (SELECT journal_batch_id FROM public.folio_ledger_entry WHERE entry_id = $3::uuid),
              $4::uuid
            )`,
        [tenantUuid, cashPay.entry_id, cardPay.entry_id, bankDep.journalBatchId],
      );
      return r.rows;
    });
    expect(glCheck.find((r) => r.trx_code.startsWith('PAY_CASH'))?.logo_gl_account_code).toBe('100.01.001');
    expect(glCheck.find((r) => r.trx_code.startsWith('PAY_CREDIT_CARD'))?.logo_gl_account_code).toBe('108.01.001');
    expect(glCheck.find((r) => r.trx_code.startsWith('DEP_ADV_BANK'))?.logo_gl_account_code).toBe('102.01.001');

    // Unmapped tender 'XYZ' -> FOLIO_TENDER_GL_NOT_MAPPED, ledger row count unchanged
    const countBefore = await countLedgerRows();
    await expect(
      folioRepo.postFolioPayment(tenantUuid, {
        reservationId,
        windowNumber: 1,
        tenderCode: 'XYZ',
        amountTry: 50.0,
        postedByUserId: cashierAId,
      }),
    ).rejects.toThrow(/FOLIO_TENDER_GL_NOT_MAPPED/);
    expect(await countLedgerRows()).toBe(countBefore);

    // 10. Blind close: cash 1000 + float 500 = 1500.00; card 400 is NOT counted
    const closed = await folioRepo.closeCashierShiftBlind(tenantUuid, {
      shiftSessionId: shift.shift_session_id,
      blindDeclaredCashTry: 1500.0,
      closedByUserId: cashierAId,
    });
    expect(closed.system_expected_cash).toBe('1500.00');
    expect(closed.over_short_variance_try).toBe('0.00');
  });

  it('11. N18 Closed-period lock & append-only guard on folio_ledger_entry', async () => {
    // Close initialBusinessDate (2026-12-10) via night audit rollover -> opens 2026-12-11
    const rollover = await folioRepo.executeNightAuditRollover(tenantUuid);
    expect(rollover.closedBusinessDate).toBe(initialBusinessDate);
    expect(rollover.nextBusinessDate).toBe('2026-12-11');

    // Direct INSERT with closed business_date -> P0001 FOLIO_BUSINESS_DATE_CLOSED
    let closedErr: { code?: string; message?: string } = {};
    try {
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
             $4::date, 'D', 'BACKDATE_TEST', 'SETTLEMENT', '108.01.001',
             10.00, 0, 0.00, 0, 0.00,
             10.00, 'TRY', 10.00, 10.00, 0.00,
             10.00, false, 'PAYMENT', gen_random_uuid()
           )`,
          [tenantUuid, folioWindowId, sellerVknId, initialBusinessDate],
        );
      });
    } catch (err) {
      closedErr = err as { code?: string; message?: string };
    }
    expect(closedErr.code).toBe('P0001');
    expect(closedErr.message).toContain('FOLIO_BUSINESS_DATE_CLOSED');

    // Pick any existing ledger entry for UPDATE / DELETE tests
    const existingEntryId = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ entry_id: string }>(
        `SELECT entry_id::text FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantUuid],
      );
      return r.rows[0]!.entry_id;
    });

    // UPDATE -> P0001 FOLIO_LEDGER_APPEND_ONLY
    let updErr: { code?: string; message?: string } = {};
    try {
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.folio_ledger_entry SET description = 'tampered' WHERE tenant_id = $1::uuid AND entry_id = $2::uuid`,
          [tenantUuid, existingEntryId],
        );
      });
    } catch (err) {
      updErr = err as { code?: string; message?: string };
    }
    expect(updErr.code).toBe('P0001');
    expect(updErr.message).toContain('FOLIO_LEDGER_APPEND_ONLY');

    // DELETE -> P0001 FOLIO_LEDGER_APPEND_ONLY
    let delErr: { code?: string; message?: string } = {};
    try {
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid AND entry_id = $2::uuid`,
          [tenantUuid, existingEntryId],
        );
      });
    } catch (err) {
      delErr = err as { code?: string; message?: string };
    }
    expect(delErr.code).toBe('P0001');
    expect(delErr.message).toContain('FOLIO_LEDGER_APPEND_ONLY');

    // Subsequent payment via postFolioPayment succeeds on the new open business date (2026-12-11)
    const afterRolloverPay = await folioRepo.postFolioPayment(tenantUuid, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: 75.0,
      postedByUserId: cashierAId,
      description: 'Post-rollover payment',
    });
    expect(afterRolloverPay.business_date).toBe('2026-12-11');
  });

  it('12. W7-10.8 provisioning: example JSON fails validation; valid tenderGlAccounts passes --dry-run', () => {
    const repoRoot = path.resolve(import.meta.dirname, '../../../..');
    const provisionScript = path.join(repoRoot, 'scripts/provision-tenant.mjs');
    const exampleJson = path.join(repoRoot, 'scripts/fixtures/provision-tenant.example.json');

    // Example JSON must fail validation (placeholders)
    let exampleFailed = false;
    try {
      execFileSync(process.execPath, [provisionScript, `--input=${exampleJson}`, '--dry-run'], {
        env: { ...process.env, DATABASE_URL },
        stdio: 'pipe',
      });
    } catch {
      exampleFailed = true;
    }
    expect(exampleFailed).toBe(true);

    // Valid JSON with tenderGlAccounts passes --dry-run
    const tmpFile = path.join(os.tmpdir(), `provision-s10a-${randomUUID().slice(0, 8)}.json`);
    const validPayload = {
      tenantSlug: `prov-s10a-${randomUUID().slice(0, 8)}`,
      campus: { code: 'CMP-S10A', name: 'Sprint 10a Test Resort' },
      operatorLegalEntity: { vkn: '1234567890', title: 'Test Hospitality A.S.', taxOffice: 'Bolu VD' },
      profitCenters: [
        { code: 'PC-FO', name: 'Front Office', departmentNo: 1, scheduleCode: 'SCH-01-ROOMS', costCenterCode: 'CC-FO-01' },
      ],
      blocks: [{ code: 'BLK-A', name: 'Block A', blockType: 'HOTEL_BLOCK' }],
      unitCategories: [{ code: 'STD', name: 'Standard', maxAdults: 2, maxChildren: 1 }],
      units: [{ blockCode: 'BLK-A', categoryCode: 'STD', unitNumber: '101', floorNo: 1, sectionCode: 'SEC-A' }],
      adminUser: { username: 'gm_test', displayName: 'GM Test', roleCode: 'GENERAL_MANAGER' },
      logoServiceCards: [{ trxCode: 'ROOM_STD', logoServiceCode: 'HZM-ROOM-01' }],
      tenderGlAccounts: [
        { tenderCode: 'CASH', tenderKind: 'CASH', logoGlAccountCode: '100.01.001' },
        { tenderCode: 'CREDIT_CARD', tenderKind: 'CARD', logoGlAccountCode: '108.01.001' },
        { tenderCode: 'BANK', tenderKind: 'BANK_TRANSFER', logoGlAccountCode: '102.01.001' },
      ],
    };
    fs.writeFileSync(tmpFile, JSON.stringify(validPayload), 'utf8');
    try {
      const out = execFileSync(process.execPath, [provisionScript, `--input=${tmpFile}`, '--dry-run'], {
        env: { ...process.env, DATABASE_URL },
        encoding: 'utf8',
      });
      const parsed = JSON.parse(out);
      expect(parsed.ok).toBe(true);
      expect(parsed.rolledBack).toBe(true);
      expect(parsed.planned.tenderGlAccounts).toHaveLength(3);
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  });
});
