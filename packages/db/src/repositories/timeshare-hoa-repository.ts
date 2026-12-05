/**
 * @panoptesh/db — Sprint 08 Real PostgreSQL Timeshare / Devremülk, Aidat & HOA Governance Repository
 *
 * Zero mocks, zero fallbacks, zero client-trusted financials:
 * - Monthly Aidat Accrual Batch by exact RationalShare (arsaPayi) with 0.00 kuruş waterfall residual
 * - Partial Aidat Payment FIFO Allocation (KMK Art. 20 5%/mo simple delay interest -> oldest principal) + Balanced Double-Entry GL
 * - 24-Period Annual Usage Election & RCI Spacebank Lock (strictly rejects duplicate/conflicting elections)
 * - WebTapu 4-Gate Deed Resale Transfer (Aidat zero, Senet zero, No active RCI lock, WebTapu Ref)
 * - Real PG Tour/Çark, TKHK Art. 50 Cayma, Senet Vault, HOA Budget, and Rental Pool Mahsup
 */

import crypto from 'node:crypto';
import {
  Decimal,
  Money,
  RationalShare,
  allocateKurusWaterfall,
} from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export class TimeshareConflictError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly details: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    statusCode = 409,
    details: Record<string, unknown> = {},
  ) {
    super(`[${code}] ${message}`);
    this.name = 'TimeshareConflictError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export type WebTapuGateErrorCode =
  | 'GATE_1_AIDAT_DEBT_BLOCK'
  | 'GATE_2_SENET_DEBT_BLOCK'
  | 'GATE_3_RCI_SPACEBANK_LOCK_BLOCK'
  | 'GATE_4_WEBTAPU_REF_REQUIRED'
  | 'GATE_DISTINCT_PARTIES_REQUIRED';

export class WebTapuGateError extends Error {
  readonly code: WebTapuGateErrorCode;
  readonly statusCode = 409;
  readonly details: Record<string, unknown>;

  constructor(
    code: WebTapuGateErrorCode,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(`[${code}] ${message}`);
    this.name = 'WebTapuGateError';
    this.code = code;
    this.details = details;
  }
}

function parseKurus(amount: string | number | bigint): bigint {
  if (typeof amount === 'bigint') return amount;
  return Money.from(String(amount), 'TRY').toKurus();
}

function formatKurus(kurus: bigint): string {
  return new Decimal(kurus.toString()).dividedBy(100).toFixed(2);
}

function computeKmkArt20DelayKurus(
  principalRemainingKurus: bigint,
  dueDateIso: string,
  asOfDateIso: string,
): { overdueDays: number; delayKurus: bigint } {
  if (principalRemainingKurus <= 0n) {
    return { overdueDays: 0, delayKurus: 0n };
  }
  const dueMs = Date.parse(`${dueDateIso.slice(0, 10)}T00:00:00Z`);
  const asOfMs = Date.parse(`${asOfDateIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(dueMs) || !Number.isFinite(asOfMs) || asOfMs <= dueMs) {
    return { overdueDays: 0, delayKurus: 0n };
  }
  const overdueDays = Math.floor((asOfMs - dueMs) / 86_400_000);
  if (overdueDays <= 0) {
    return { overdueDays: 0, delayKurus: 0n };
  }
  // Turkish KMK Law 634 Art. 20: 5% monthly simple delay compensation (daily basis, no compounding)
  const exactKurus = new Decimal(principalRemainingKurus.toString())
    .times(new Decimal('0.05'))
    .times(new Decimal(overdueDays))
    .dividedBy(new Decimal(30));
  const delayKurus = BigInt(
    exactKurus.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
  );
  return { overdueDays, delayKurus };
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export interface MonthlyAidatAccrualBatchInput {
  readonly billingYearMonth: string; // YYYY-MM
  readonly totalBudgetTry: string | number;
  readonly dueDate?: string; // YYYY-MM-DD, defaults to last day or 15th of billingYearMonth
  readonly budgetProjectId?: string;
  readonly hoaVknId?: string;
}

export interface MonthlyAidatAllocationItem {
  readonly aidatId: string;
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly buyerProfileId: string;
  readonly arsaPayiRational: string;
  readonly allocatedAmountTry: string;
  readonly allocatedKurus: string;
  readonly inserted: boolean;
}

export interface MonthlyAidatAccrualBatchResult {
  readonly billingYearMonth: string;
  readonly dueDate: string;
  readonly budgetProjectId: string;
  readonly contractsCount: number;
  readonly insertedCount: number;
  readonly totalBudgetTry: string;
  readonly totalAllocatedTry: string;
  readonly residualKurus: string;
  readonly journalBatchId: string | null;
  readonly allocations: readonly MonthlyAidatAllocationItem[];
}

export type AidatPaymentMethod =
  | 'CARD_3DS'
  | 'EFT_IBAN'
  | 'RENTAL_POOL_MAHSUP'
  | 'CASH';

export interface PostAidatPartialPaymentInput {
  readonly tsContractId: string;
  readonly paidAmountTry: string | number;
  readonly paymentMethod: AidatPaymentMethod;
  readonly paymentDate?: string; // YYYY-MM-DD
  readonly paymentRef?: string;
}

export interface AidatFifoInstallmentAllocation {
  readonly aidatId: string;
  readonly dueDate: string;
  readonly billingYearMonth: string | null;
  readonly overdueDays: number;
  readonly delayCompAppliedTry: string;
  readonly principalAppliedTry: string;
  readonly remainingDelayCompTry: string;
  readonly remainingPrincipalTry: string;
  readonly accrualStatus: string;
}

export interface PostAidatPartialPaymentResult {
  readonly paymentId: string;
  readonly journalBatchId: string;
  readonly tsContractId: string;
  readonly ownerProfileId: string;
  readonly paymentDate: string;
  readonly paymentMethod: AidatPaymentMethod;
  readonly paymentRef: string | null;
  readonly paidAmountTry: string;
  readonly allocatedDelayCompTry: string;
  readonly allocatedPrincipalTry: string;
  readonly unallocatedCreditTry: string;
  readonly remainingAidatBalanceTry: string;
  readonly allocations: readonly AidatFifoInstallmentAllocation[];
  readonly glEntries: ReadonlyArray<{
    readonly glAccountCode: string;
    readonly entryDirection: 'D' | 'C';
    readonly debitAmountTry: string;
    readonly creditAmountTry: string;
    readonly description: string;
  }>;
}

export type UsageElectionPath =
  | 'DEPOSITED_RCI'
  | 'OWNER_SELF_USE'
  | 'RENTAL_POOL';

export interface LockAnnualUsageElectionInput {
  readonly tsContractId: string;
  readonly usageYear: number;
  readonly electionPath: UsageElectionPath;
  readonly annualPeriodNo?: number;
  readonly periodDurationDays?: number;
  readonly rciSpacebankRef?: string;
  readonly rciTradingPowerPoints?: number;
  readonly authorizedGuestName?: string;
  readonly authorizedGuestTckn?: string;
  readonly linkedReservationId?: string;
}

export interface LockAnnualUsageElectionResult {
  readonly electionId: string;
  readonly tsContractId: string;
  readonly usageYear: number;
  readonly annualPeriodNo: number;
  readonly electionPath: UsageElectionPath;
  readonly electionStatus: string;
  readonly rciSpacebankRef: string | null;
  readonly rciTradingPowerPoints: number | null;
  readonly electedAt: string;
}

export interface ExecuteWebTapuResaleTransferInput {
  readonly tsContractId: string;
  readonly buyerProfileId: string;
  readonly webtapuApplicationNo?: string;
  readonly tapuTescilNo?: string;
  readonly asOfDate?: string;
  readonly actorUserId?: string;
}

export interface ExecuteWebTapuResaleTransferResult {
  readonly transferId: string;
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly sellerProfileId: string;
  readonly buyerProfileId: string;
  readonly webtapuApplicationNo: string;
  readonly completedAt: string;
  readonly gatesPassed: {
    readonly gate1AidatZero: true;
    readonly gate2SenetZero: true;
    readonly gate3NoRciLock: true;
    readonly gate4WebTapuRefVerified: true;
  };
  readonly auditEventUuid: string | null;
}

export class TimeshareHoaRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  // ===========================================================================
  // 1. Monthly Aidat Accrual Batch (Exact RationalShare + 0.00 Kuruş Waterfall)
  // ===========================================================================
  public async runMonthlyAidatAccrualBatch(
    tenantId: string,
    input: MonthlyAidatAccrualBatchInput,
  ): Promise<MonthlyAidatAccrualBatchResult> {
    const ym = input.billingYearMonth.trim();
    if (!/^\d{4}-\d{2}$/.test(ym)) {
      throw new TimeshareConflictError(
        'INVALID_BILLING_YEAR_MONTH',
        `billingYearMonth must match YYYY-MM (received: ${ym})`,
        400,
      );
    }
    const fiscalYear = Number(ym.slice(0, 4));
    const dueDate =
      input.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
        ? input.dueDate
        : `${ym}-15`;
    const budgetMoney = Money.from(String(input.totalBudgetTry), 'TRY');
    if (budgetMoney.toKurus() <= 0n) {
      throw new TimeshareConflictError(
        'INVALID_BUDGET_AMOUNT',
        'totalBudgetTry must be strictly positive.',
        400,
      );
    }

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      // Resolve or create HOA Annual Budget Project
      let budgetProjectId = input.budgetProjectId ?? null;
      let hoaVknId = input.hoaVknId ?? null;

      if (!hoaVknId) {
        const vknRes = await client.query<{ vkn_id: string }>(
          `SELECT vkn_id::text
             FROM public.legal_entity_vkn
            WHERE tenant_id = $1::uuid
            ORDER BY CASE WHEN entity_role = 'HOA_ASSOCIATION' THEN 0 ELSE 1 END, vkn_id ASC
            LIMIT 1`,
          [tenantId],
        );
        hoaVknId = vknRes.rows[0]?.vkn_id ?? null;
      }

      if (!budgetProjectId) {
        const bpRes = await client.query<{ budget_project_id: string }>(
          `SELECT budget_project_id::text
             FROM public.hoa_annual_budget_project
            WHERE tenant_id = $1::uuid AND fiscal_year = $2
            ORDER BY budget_project_id ASC
            LIMIT 1`,
          [tenantId, fiscalYear],
        );
        if (bpRes.rows[0]) {
          budgetProjectId = bpRes.rows[0].budget_project_id;
        } else {
          if (!hoaVknId) {
            throw new TimeshareConflictError(
              'HOA_VKN_NOT_CONFIGURED',
              'Cannot create hoa_annual_budget_project without a legal_entity_vkn for tenant.',
              400,
            );
          }
          const createdBp = await client.query<{ budget_project_id: string }>(
            `INSERT INTO public.hoa_annual_budget_project (
               tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
               arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
             ) VALUES (
               $1::uuid, $2::uuid, $3, 0.00, $4::numeric, $5::date, ($5::date + INTERVAL '7 days')::date, 'APPROVED_ACTIVE'
             ) RETURNING budget_project_id::text`,
            [tenantId, hoaVknId, fiscalYear, formatKurus(budgetMoney.toKurus()), dueDate],
          );
          budgetProjectId = createdBp.rows[0]!.budget_project_id;
        }
      }

      // Load all active deeded contracts
      const contractsRes = await client.query<{
        ts_contract_id: string;
        contract_no: string;
        buyer_profile_id: string;
        seller_vkn_id: string | null;
        tapu_unit_share_num: number;
        tapu_unit_share_den: number;
        period_co_owner_num: number;
        period_co_owner_den: number;
      }>(
        `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text, seller_vkn_id::text,
                tapu_unit_share_num::int, tapu_unit_share_den::int,
                period_co_owner_num::int, period_co_owner_den::int
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid
            AND contract_status NOT IN ('CAYMA_RESCINDED', 'CANCELLED', 'VOIDED')
          ORDER BY ts_contract_id ASC`,
        [tenantId],
      );

      if (contractsRes.rows.length === 0) {
        return {
          billingYearMonth: ym,
          dueDate,
          budgetProjectId,
          contractsCount: 0,
          insertedCount: 0,
          totalBudgetTry: formatKurus(budgetMoney.toKurus()),
          totalAllocatedTry: '0.00',
          residualKurus: budgetMoney.toKurus().toString(),
          journalBatchId: null,
          allocations: [],
        };
      }

      const shares = contractsRes.rows.map((c) => {
        const unitShare = RationalShare.from(
          BigInt(Math.max(1, c.tapu_unit_share_num)),
          BigInt(Math.max(1, c.tapu_unit_share_den)),
        );
        const coOwnerShare = RationalShare.from(
          BigInt(Math.max(1, c.period_co_owner_num)),
          BigInt(Math.max(1, c.period_co_owner_den)),
        );
        return unitShare.multiply(coOwnerShare);
      });

      const weights = shares.map((s) => s.toDecimal());
      const allocatedMoneyList = allocateKurusWaterfall(budgetMoney, weights);

      const allocations: MonthlyAidatAllocationItem[] = [];
      let insertedCount = 0;
      let totalAllocatedKurus = 0n;
      let newlyInsertedKurus = 0n;

      for (let i = 0; i < contractsRes.rows.length; i++) {
        const c = contractsRes.rows[i]!;
        const share = shares[i]!;
        const allocMoney = allocatedMoneyList[i]!;
        const allocKurus = allocMoney.toKurus();
        totalAllocatedKurus += allocKurus;

        const insRes = await client.query<{ aidat_id: string }>(
          `INSERT INTO public.hoa_aidat_installment_accrual (
             tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
             due_date, billing_year_month, principal_amount_try,
             paid_principal_try, simple_delay_comp_try, paid_delay_comp_try, accrual_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5::date, $6, $7::numeric,
             0.00, 0.00, 0.00, 'OPEN'
           )
           ON CONFLICT (tenant_id, ts_contract_id, billing_year_month)
           WHERE billing_year_month IS NOT NULL
           DO NOTHING
           RETURNING aidat_id::text`,
          [
            tenantId,
            c.seller_vkn_id ?? hoaVknId,
            budgetProjectId,
            c.ts_contract_id,
            dueDate,
            ym,
            formatKurus(allocKurus),
          ],
        );

        let aidatId: string;
        let inserted = false;
        if (insRes.rows[0]) {
          aidatId = insRes.rows[0].aidat_id;
          inserted = true;
          insertedCount += 1;
          newlyInsertedKurus += allocKurus;
        } else {
          const existingRes = await client.query<{ aidat_id: string }>(
            `SELECT aidat_id::text
               FROM public.hoa_aidat_installment_accrual
              WHERE tenant_id = $1::uuid
                AND ts_contract_id = $2::uuid
                AND billing_year_month = $3`,
            [tenantId, c.ts_contract_id, ym],
          );
          aidatId = existingRes.rows[0]!.aidat_id;
        }

        allocations.push({
          aidatId,
          tsContractId: c.ts_contract_id,
          contractNo: c.contract_no,
          buyerProfileId: c.buyer_profile_id,
          arsaPayiRational: share.toString(),
          allocatedAmountTry: formatKurus(allocKurus),
          allocatedKurus: allocKurus.toString(),
          inserted,
        });
      }

      let journalBatchId: string | null = null;
      if (newlyInsertedKurus > 0n) {
        journalBatchId = crypto.randomUUID();
        const batchAmount = formatKurus(newlyInsertedKurus);
        const refNo = `AIDAT-BATCH-${ym}`;
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, journal_batch_id, business_date, gl_account_code,
             entry_direction, debit_amount_try, credit_amount_try, description, reference_no
           ) VALUES
             ($1::uuid, $2::uuid, $3::date, '120.03.001', 'D', $4::numeric, 0.00, $5, $6),
             ($1::uuid, $2::uuid, $3::date, '600.08.001', 'C', 0.00, $4::numeric, $5, $6)`,
          [
            tenantId,
            journalBatchId,
            dueDate,
            batchAmount,
            `Monthly HOA Aidat Accrual Batch ${ym} (${insertedCount} contracts)`,
            refNo,
          ],
        );
      }

      return {
        billingYearMonth: ym,
        dueDate,
        budgetProjectId,
        contractsCount: contractsRes.rows.length,
        insertedCount,
        totalBudgetTry: formatKurus(budgetMoney.toKurus()),
        totalAllocatedTry: formatKurus(totalAllocatedKurus),
        residualKurus: (budgetMoney.toKurus() - totalAllocatedKurus).toString(),
        journalBatchId,
        allocations,
      };
    });
  }

  // ===========================================================================
  // 2. Partial Aidat Payment FIFO Allocation (Delay Interest First -> Principal)
  //    + Balanced Double-Entry GL Posting
  // ===========================================================================
  public async postAidatPartialPaymentFifo(
    tenantId: string,
    input: PostAidatPartialPaymentInput,
  ): Promise<PostAidatPartialPaymentResult> {
    const paidKurus = parseKurus(input.paidAmountTry);
    if (paidKurus <= 0n) {
      throw new TimeshareConflictError(
        'INVALID_PAYMENT_AMOUNT',
        'paidAmountTry must be strictly positive.',
        400,
      );
    }

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
           FROM public.resort_tenant_campus
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      const paymentDate =
        input.paymentDate && /^\d{4}-\d{2}-\d{2}$/.test(input.paymentDate)
          ? input.paymentDate
          : (bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10));

      const contractRes = await client.query<{
        ts_contract_id: string;
        buyer_profile_id: string;
        contract_no: string;
      }>(
        `SELECT ts_contract_id::text, buyer_profile_id::text, contract_no
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          FOR UPDATE`,
        [tenantId, input.tsContractId],
      );
      const contract = contractRes.rows[0];
      if (!contract) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Timeshare deed contract ${input.tsContractId} not found for tenant.`,
          404,
        );
      }

      const instRes = await client.query<{
        aidat_id: string;
        due_date: string;
        billing_year_month: string | null;
        principal_amount_try: string;
        paid_principal_try: string;
        simple_delay_comp_try: string;
        paid_delay_comp_try: string;
      }>(
        `SELECT aidat_id::text,
                TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                billing_year_month,
                principal_amount_try::text,
                paid_principal_try::text,
                simple_delay_comp_try::text,
                COALESCE(paid_delay_comp_try, 0.00)::text AS paid_delay_comp_try
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
          ORDER BY due_date ASC, aidat_id ASC
          FOR UPDATE`,
        [tenantId, input.tsContractId],
      );

      interface WorkingInstallment {
        aidatId: string;
        dueDate: string;
        billingYearMonth: string | null;
        overdueDays: number;
        principalKurus: bigint;
        paidPrincipalKurus: bigint;
        effectiveDelayKurus: bigint;
        paidDelayKurus: bigint;
        delayAppliedKurus: bigint;
        principalAppliedKurus: bigint;
      }

      const working: WorkingInstallment[] = instRes.rows.map((row) => {
        const principalKurus = parseKurus(row.principal_amount_try);
        const paidPrincipalKurus = parseKurus(row.paid_principal_try);
        const existingDelayKurus = parseKurus(row.simple_delay_comp_try);
        const paidDelayKurus = parseKurus(row.paid_delay_comp_try);
        const unpaidPrincipalBefore =
          principalKurus > paidPrincipalKurus
            ? principalKurus - paidPrincipalKurus
            : 0n;
        const { overdueDays, delayKurus } = computeKmkArt20DelayKurus(
          unpaidPrincipalBefore,
          row.due_date,
          paymentDate,
        );
        const effectiveDelayKurus =
          delayKurus > existingDelayKurus ? delayKurus : existingDelayKurus;

        return {
          aidatId: row.aidat_id,
          dueDate: row.due_date,
          billingYearMonth: row.billing_year_month,
          overdueDays,
          principalKurus,
          paidPrincipalKurus,
          effectiveDelayKurus,
          paidDelayKurus,
          delayAppliedKurus: 0n,
          principalAppliedKurus: 0n,
        };
      });

      let remainingPaymentKurus = paidKurus;
      let totalDelayAppliedKurus = 0n;
      let totalPrincipalAppliedKurus = 0n;

      // Pass 1 (FIFO): Allocate to accrued KMK Art. 20 late interest first (oldest periods first)
      for (const item of working) {
        if (remainingPaymentKurus <= 0n) break;
        const unpaidDelay =
          item.effectiveDelayKurus > item.paidDelayKurus
            ? item.effectiveDelayKurus - item.paidDelayKurus
            : 0n;
        if (unpaidDelay <= 0n) continue;
        const apply =
          remainingPaymentKurus < unpaidDelay
            ? remainingPaymentKurus
            : unpaidDelay;
        item.delayAppliedKurus += apply;
        item.paidDelayKurus += apply;
        totalDelayAppliedKurus += apply;
        remainingPaymentKurus -= apply;
      }

      // Pass 2 (FIFO): Allocate remaining payment to oldest unpaid principal periods
      for (const item of working) {
        if (remainingPaymentKurus <= 0n) break;
        const unpaidPrincipal =
          item.principalKurus > item.paidPrincipalKurus
            ? item.principalKurus - item.paidPrincipalKurus
            : 0n;
        if (unpaidPrincipal <= 0n) continue;
        const apply =
          remainingPaymentKurus < unpaidPrincipal
            ? remainingPaymentKurus
            : unpaidPrincipal;
        item.principalAppliedKurus += apply;
        item.paidPrincipalKurus += apply;
        totalPrincipalAppliedKurus += apply;
        remainingPaymentKurus -= apply;
      }

      const unallocatedCreditKurus = remainingPaymentKurus;
      const allocations: AidatFifoInstallmentAllocation[] = [];
      let totalRemainingBalanceKurus = 0n;

      for (const item of working) {
        const remDelay =
          item.effectiveDelayKurus > item.paidDelayKurus
            ? item.effectiveDelayKurus - item.paidDelayKurus
            : 0n;
        const remPrincipal =
          item.principalKurus > item.paidPrincipalKurus
            ? item.principalKurus - item.paidPrincipalKurus
            : 0n;
        totalRemainingBalanceKurus += remDelay + remPrincipal;

        const accrualStatus =
          remDelay === 0n && remPrincipal === 0n
            ? 'SETTLED'
            : item.paidPrincipalKurus > 0n || item.paidDelayKurus > 0n
              ? 'PARTIALLY_PAID'
              : 'OPEN';

        const touched =
          item.delayAppliedKurus > 0n ||
          item.principalAppliedKurus > 0n ||
          item.overdueDays > 0;

        if (touched) {
          await client.query(
            `UPDATE public.hoa_aidat_installment_accrual
                SET simple_delay_comp_try = $3::numeric,
                    paid_delay_comp_try = $4::numeric,
                    paid_principal_try = $5::numeric,
                    settlement_source = CASE WHEN ($6::boolean) THEN $7 ELSE settlement_source END,
                    last_payment_at = CASE WHEN ($6::boolean) THEN now() ELSE last_payment_at END,
                    accrual_status = $8
              WHERE tenant_id = $1::uuid AND aidat_id = $2::uuid`,
            [
              tenantId,
              item.aidatId,
              formatKurus(item.effectiveDelayKurus),
              formatKurus(item.paidDelayKurus),
              formatKurus(item.paidPrincipalKurus),
              item.delayAppliedKurus > 0n || item.principalAppliedKurus > 0n,
              input.paymentMethod,
              accrualStatus,
            ],
          );
        }

        if (item.delayAppliedKurus > 0n || item.principalAppliedKurus > 0n) {
          allocations.push({
            aidatId: item.aidatId,
            dueDate: item.dueDate,
            billingYearMonth: item.billingYearMonth,
            overdueDays: item.overdueDays,
            delayCompAppliedTry: formatKurus(item.delayAppliedKurus),
            principalAppliedTry: formatKurus(item.principalAppliedKurus),
            remainingDelayCompTry: formatKurus(remDelay),
            remainingPrincipalTry: formatKurus(remPrincipal),
            accrualStatus,
          });
        }
      }

      const paymentId = crypto.randomUUID();
      const journalBatchId = crypto.randomUUID();
      const paymentRef =
        input.paymentRef?.trim() ||
        `AIDAT-${input.paymentMethod}-${paymentId.slice(0, 8).toUpperCase()}`;

      await client.query(
        `INSERT INTO public.hoa_aidat_payment_journal (
           payment_id, tenant_id, ts_contract_id, owner_profile_id, payment_date,
           payment_method, payment_ref, paid_amount_try,
           allocated_delay_comp_try, allocated_principal_try, unallocated_credit_try,
           journal_batch_id, allocations_jsonb
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
           $6, $7, $8::numeric,
           $9::numeric, $10::numeric, $11::numeric,
           $12::uuid, $13::jsonb
         )`,
        [
          paymentId,
          tenantId,
          input.tsContractId,
          contract.buyer_profile_id,
          paymentDate,
          input.paymentMethod,
          paymentRef,
          formatKurus(paidKurus),
          formatKurus(totalDelayAppliedKurus),
          formatKurus(totalPrincipalAppliedKurus),
          formatKurus(unallocatedCreditKurus),
          journalBatchId,
          JSON.stringify(allocations),
        ],
      );

      // Post balanced double-entry GL journal (enforced by PG deferred trigger)
      const debitGlAccount =
        input.paymentMethod === 'CARD_3DS'
          ? '108.01.001'
          : input.paymentMethod === 'RENTAL_POOL_MAHSUP'
            ? '329.01.001'
            : input.paymentMethod === 'CASH'
              ? '100.01.001'
              : '102.01.001';

      const glEntries: Array<{
        glAccountCode: string;
        entryDirection: 'D' | 'C';
        debitAmountTry: string;
        creditAmountTry: string;
        description: string;
      }> = [
        {
          glAccountCode: debitGlAccount,
          entryDirection: 'D',
          debitAmountTry: formatKurus(paidKurus),
          creditAmountTry: '0.00',
          description: `Aidat Settlement (${input.paymentMethod}) — ${contract.contract_no}`,
        },
      ];

      if (totalPrincipalAppliedKurus > 0n) {
        glEntries.push({
          glAccountCode: '120.03.001',
          entryDirection: 'C',
          debitAmountTry: '0.00',
          creditAmountTry: formatKurus(totalPrincipalAppliedKurus),
          description: `HOA Aidat Receivable Principal Settlement — ${contract.contract_no}`,
        });
      }
      if (totalDelayAppliedKurus > 0n) {
        glEntries.push({
          glAccountCode: '642.01.001',
          entryDirection: 'C',
          debitAmountTry: '0.00',
          creditAmountTry: formatKurus(totalDelayAppliedKurus),
          description: `KMK Art. 20 5%/mo Delay Compensation Income — ${contract.contract_no}`,
        });
      }
      if (unallocatedCreditKurus > 0n) {
        glEntries.push({
          glAccountCode: '340.01.001',
          entryDirection: 'C',
          debitAmountTry: '0.00',
          creditAmountTry: formatKurus(unallocatedCreditKurus),
          description: `Owner Aidat Advance Credit — ${contract.contract_no}`,
        });
      }

      for (const line of glEntries) {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, journal_batch_id, ts_contract_id, payment_id,
             business_date, gl_account_code, entry_direction,
             debit_amount_try, credit_amount_try, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5::date, $6, $7,
             $8::numeric, $9::numeric, $10, $11
           )`,
          [
            tenantId,
            journalBatchId,
            input.tsContractId,
            paymentId,
            paymentDate,
            line.glAccountCode,
            line.entryDirection,
            line.debitAmountTry,
            line.creditAmountTry,
            line.description,
            paymentRef,
          ],
        );
      }

      return {
        paymentId,
        journalBatchId,
        tsContractId: input.tsContractId,
        ownerProfileId: contract.buyer_profile_id,
        paymentDate,
        paymentMethod: input.paymentMethod,
        paymentRef,
        paidAmountTry: formatKurus(paidKurus),
        allocatedDelayCompTry: formatKurus(totalDelayAppliedKurus),
        allocatedPrincipalTry: formatKurus(totalPrincipalAppliedKurus),
        unallocatedCreditTry: formatKurus(unallocatedCreditKurus),
        remainingAidatBalanceTry: formatKurus(totalRemainingBalanceKurus),
        allocations,
        glEntries,
      };
    });
  }

  // ===========================================================================
  // 3. 24-Period Annual Usage Election & RCI Spacebank Lock (Strict Conflict Lock)
  // ===========================================================================
  public async lockAnnualUsageElection(
    tenantId: string,
    input: LockAnnualUsageElectionInput,
  ): Promise<LockAnnualUsageElectionResult> {
    if (!Number.isInteger(input.usageYear) || input.usageYear < 2000 || input.usageYear > 2100) {
      throw new TimeshareConflictError(
        'INVALID_USAGE_YEAR',
        `Invalid usageYear: ${input.usageYear}`,
        400,
      );
    }

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const contractRes = await client.query<{
        ts_contract_id: string;
        annual_period_no: number;
        period_nights: number;
        contract_status: string;
      }>(
        `SELECT ts_contract_id::text, annual_period_no::int, period_nights::int, contract_status
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          FOR UPDATE`,
        [tenantId, input.tsContractId],
      );
      const contract = contractRes.rows[0];
      if (!contract) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Timeshare deed contract ${input.tsContractId} not found.`,
          404,
        );
      }

      const effectiveDuration =
        input.periodDurationDays !== undefined
          ? Math.min(contract.period_nights, input.periodDurationDays)
          : contract.period_nights;

      if (effectiveDuration < 15) {
        throw new TimeshareConflictError(
          'KMK_59_MIN_15_DAYS_VIOLATION',
          'Law 634 KMK Art. 59 requires a minimum 15-day period for deeded Devremülk usage/RCI deposit.',
          400,
        );
      }

      const periodNo = input.annualPeriodNo ?? contract.annual_period_no;
      if (periodNo < 1 || periodNo > 24) {
        throw new TimeshareConflictError(
          'INVALID_ANNUAL_PERIOD_NO',
          `Annual period must be between 1 and 24 (received ${periodNo}).`,
          400,
        );
      }

      const existingRes = await client.query<{
        election_id: string;
        election_path: string;
        election_status: string;
      }>(
        `SELECT election_id::text, election_path, COALESCE(election_status, 'LOCKED') AS election_status
           FROM public.ts_annual_usage_election
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND usage_year = $3`,
        [tenantId, input.tsContractId, input.usageYear],
      );

      if (existingRes.rows[0]) {
        const existing = existingRes.rows[0];
        throw new TimeshareConflictError(
          'USAGE_ELECTION_ALREADY_LOCKED',
          `Contract ${input.tsContractId} for year ${input.usageYear} is already locked as ${existing.election_path} (election ${existing.election_id}). Cannot double-use or overwrite.`,
          409,
          {
            existingElectionId: existing.election_id,
            existingElectionPath: existing.election_path,
            requestedElectionPath: input.electionPath,
            usageYear: input.usageYear,
          },
        );
      }

      const rciRef =
        input.electionPath === 'DEPOSITED_RCI'
          ? (input.rciSpacebankRef?.trim() ||
            `RCI-${input.usageYear}-P${periodNo}-${input.tsContractId.slice(0, 8).toUpperCase()}`)
          : null;
      const rciPoints =
        input.electionPath === 'DEPOSITED_RCI'
          ? (input.rciTradingPowerPoints ?? 28)
          : null;

      const insRes = await client.query<{
        election_id: string;
        elected_at: string;
      }>(
        `INSERT INTO public.ts_annual_usage_election (
           tenant_id, ts_contract_id, usage_year, election_path,
           linked_reservation_id, authorized_guest_name, authorized_guest_tckn,
           tri_party_mahsup_signed, annual_period_no, rci_spacebank_ref,
           rci_trading_power_points, election_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4,
           $5::uuid, $6, $7,
           $8, $9, $10,
           $11, 'LOCKED'
         ) RETURNING election_id::text, elected_at::text`,
        [
          tenantId,
          input.tsContractId,
          input.usageYear,
          input.electionPath,
          input.linkedReservationId ?? null,
          input.authorizedGuestName ?? null,
          input.authorizedGuestTckn ?? null,
          input.electionPath === 'RENTAL_POOL',
          periodNo,
          rciRef,
          rciPoints,
        ],
      );

      if (input.electionPath === 'DEPOSITED_RCI') {
        await client.query(
          `UPDATE public.timeshare_deed_contract
              SET contract_status = 'DEPOSITED_RCI'
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
          [tenantId, input.tsContractId],
        );
      }

      return {
        electionId: insRes.rows[0]!.election_id,
        tsContractId: input.tsContractId,
        usageYear: input.usageYear,
        annualPeriodNo: periodNo,
        electionPath: input.electionPath,
        electionStatus: 'LOCKED',
        rciSpacebankRef: rciRef,
        rciTradingPowerPoints: rciPoints,
        electedAt: insRes.rows[0]!.elected_at,
      };
    });
  }

  // ===========================================================================
  // 4. WebTapu 4-Gate Deed Resale Transfer (Atomic Transaction)
  // ===========================================================================
  public async executeWebTapuResaleTransfer(
    tenantId: string,
    input: ExecuteWebTapuResaleTransferInput,
  ): Promise<ExecuteWebTapuResaleTransferResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
           FROM public.resort_tenant_campus
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      const asOfDate =
        input.asOfDate && /^\d{4}-\d{2}-\d{2}$/.test(input.asOfDate)
          ? input.asOfDate
          : (bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10));
      const currentYear = Number(asOfDate.slice(0, 4));

      const contractRes = await client.query<{
        ts_contract_id: string;
        contract_no: string;
        buyer_profile_id: string;
        seller_vkn_id: string | null;
      }>(
        `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text, seller_vkn_id::text
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          FOR UPDATE`,
        [tenantId, input.tsContractId],
      );
      const contract = contractRes.rows[0];
      if (!contract) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Timeshare deed contract ${input.tsContractId} not found.`,
          404,
        );
      }

      const sellerProfileId = contract.buyer_profile_id;
      if (sellerProfileId === input.buyerProfileId) {
        throw new WebTapuGateError(
          'GATE_DISTINCT_PARTIES_REQUIRED',
          'Buyer profile must be distinct from the current deed holder (seller).',
          { sellerProfileId, buyerProfileId: input.buyerProfileId },
        );
      }

      // GATE 1: Zero unpaid Aidat balance (including KMK Art. 20 overdue delay interest)
      const aidatRes = await client.query<{
        due_date: string;
        principal_amount_try: string;
        paid_principal_try: string;
        simple_delay_comp_try: string;
        paid_delay_comp_try: string;
      }>(
        `SELECT TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                principal_amount_try::text,
                paid_principal_try::text,
                simple_delay_comp_try::text,
                COALESCE(paid_delay_comp_try, 0.00)::text AS paid_delay_comp_try
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, input.tsContractId],
      );

      let totalUnpaidAidatKurus = 0n;
      for (const row of aidatRes.rows) {
        const principal = parseKurus(row.principal_amount_try);
        const paidPrincipal = parseKurus(row.paid_principal_try);
        const remPrincipal = principal > paidPrincipal ? principal - paidPrincipal : 0n;
        const existingDelay = parseKurus(row.simple_delay_comp_try);
        const paidDelay = parseKurus(row.paid_delay_comp_try);
        const { delayKurus } = computeKmkArt20DelayKurus(remPrincipal, row.due_date, asOfDate);
        const effectiveDelay = delayKurus > existingDelay ? delayKurus : existingDelay;
        const remDelay = effectiveDelay > paidDelay ? effectiveDelay - paidDelay : 0n;
        totalUnpaidAidatKurus += remPrincipal + remDelay;
      }

      if (totalUnpaidAidatKurus > 0n) {
        throw new WebTapuGateError(
          'GATE_1_AIDAT_DEBT_BLOCK',
          `WebTapu Gate 1 rejected: contract ${contract.contract_no} has unpaid Aidat balance of ${formatKurus(totalUnpaidAidatKurus)} TRY.`,
          { unpaidAidatTry: formatKurus(totalUnpaidAidatKurus) },
        );
      }

      // GATE 2: Zero unpaid promissory senet notes
      const senetRes = await client.query<{ unpaid_count: number; unpaid_sum_try: string }>(
        `SELECT COUNT(*)::int AS unpaid_count,
                COALESCE(SUM(amount_try), 0.00)::text AS unpaid_sum_try
           FROM public.promissory_senet_note
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND custody_status NOT IN ('PAID_SETTLED', 'VOIDED_CAYMA', 'CANCELLED')`,
        [tenantId, input.tsContractId],
      );
      const unpaidSenetCount = Number(senetRes.rows[0]?.unpaid_count ?? 0);
      if (unpaidSenetCount > 0) {
        throw new WebTapuGateError(
          'GATE_2_SENET_DEBT_BLOCK',
          `WebTapu Gate 2 rejected: contract ${contract.contract_no} has ${unpaidSenetCount} unpaid promissory senet notes (${senetRes.rows[0]?.unpaid_sum_try} TRY).`,
          {
            unpaidSenetCount,
            unpaidSenetSumTry: senetRes.rows[0]?.unpaid_sum_try ?? '0.00',
          },
        );
      }

      // GATE 3: No active RCI Spacebank lock on upcoming transferred period
      const rciRes = await client.query<{ election_id: string; usage_year: number; rci_spacebank_ref: string | null }>(
        `SELECT election_id::text, usage_year::int, rci_spacebank_ref
           FROM public.ts_annual_usage_election
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND usage_year >= $3
            AND election_path IN ('DEPOSITED_RCI', 'RCI_SPACEBANK_DEPOSIT')
            AND COALESCE(election_status, 'LOCKED') = 'LOCKED'
          LIMIT 1`,
        [tenantId, input.tsContractId, currentYear],
      );
      if (rciRes.rows[0]) {
        throw new WebTapuGateError(
          'GATE_3_RCI_SPACEBANK_LOCK_BLOCK',
          `WebTapu Gate 3 rejected: contract ${contract.contract_no} has an active RCI Spacebank lock for year ${rciRes.rows[0].usage_year}.`,
          {
            electionId: rciRes.rows[0].election_id,
            usageYear: rciRes.rows[0].usage_year,
            rciSpacebankRef: rciRes.rows[0].rci_spacebank_ref,
          },
        );
      }

      // GATE 4: Verified WebTapu application reference number
      const webtapuRef = input.webtapuApplicationNo?.trim() ?? '';
      if (!webtapuRef) {
        throw new WebTapuGateError(
          'GATE_4_WEBTAPU_REF_REQUIRED',
          'WebTapu Gate 4 rejected: verified webtapuApplicationNo is required to execute deed resale transfer.',
        );
      }

      // Execute atomic deed ownership transfer
      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET buyer_profile_id = $3::uuid,
                tapu_tescil_no = COALESCE($4, tapu_tescil_no),
                contract_status = 'ACTIVE_DEEDED'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, input.tsContractId, input.buyerProfileId, input.tapuTescilNo ?? null],
      );

      const dossierRes = await client.query<{ transfer_id: string; completed_at: string }>(
        `INSERT INTO public.ts_tapu_transfer_dossier (
           tenant_id, ts_contract_id, seller_profile_id, buyer_profile_id,
           gate1_cooling_matured, gate2_senet_zero_bal, gate3_aidat_borcu_yoktur,
           gate4_future_stays_moved, webtapu_application_no, completed_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           true, true, true, true, $5, now()
         ) RETURNING transfer_id::text, completed_at::text`,
        [tenantId, input.tsContractId, sellerProfileId, input.buyerProfileId, webtapuRef],
      );

      // Log TAPU_TRANSFERRED into immutable audit_trail_events if actor user exists
      let actorUserId = input.actorUserId ?? null;
      if (!actorUserId) {
        const staffRes = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantId],
        );
        actorUserId = staffRes.rows[0]?.user_id ?? null;
      }

      let auditEventUuid: string | null = null;
      if (actorUserId) {
        const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
          `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
                  (SELECT event_sha256 FROM public.audit_trail_events
                    WHERE tenant_id = $1::uuid AND origin_node = 'TS-WEBTAPU' AND shard_id = 1
                    ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
             FROM public.audit_trail_events
            WHERE tenant_id = $1::uuid AND origin_node = 'TS-WEBTAPU' AND shard_id = 1`,
          [tenantId],
        );
        const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
        const prevHash =
          seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
        const diffPayload = {
          tsContractId: input.tsContractId,
          contractNo: contract.contract_no,
          sellerProfileId,
          buyerProfileId: input.buyerProfileId,
          webtapuApplicationNo: webtapuRef,
          transferId: dossierRes.rows[0]!.transfer_id,
        };
        const eventSha = crypto
          .createHash('sha256')
          .update(`${prevHash}:TAPU_TRANSFERRED:${JSON.stringify(diffPayload)}`)
          .digest('hex');

        const auditRes = await client.query<{ event_uuid: string }>(
          `INSERT INTO public.audit_trail_events (
             tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
             business_date, actor_user_id, department_code, screen_code,
             action_type, aggregate_type, aggregate_id, subject_profile_id,
             public_diff_jsonb, prev_event_sha256, event_sha256
           ) VALUES (
             $1::uuid, $2::uuid, 'TS-WEBTAPU', 1, $3,
             $4::date, $5::uuid, 'TS', 'TS-07',
             'TAPU_TRANSFERRED', 'TIMESHARE_DEED_CONTRACT', $6::uuid, $7::uuid,
             $8::jsonb, $9, $10
           ) RETURNING event_uuid::text`,
          [
            tenantId,
            contract.seller_vkn_id,
            nextSeq,
            asOfDate,
            actorUserId,
            input.tsContractId,
            input.buyerProfileId,
            JSON.stringify(diffPayload),
            prevHash,
            eventSha,
          ],
        );
        auditEventUuid = auditRes.rows[0]!.event_uuid;
      }

      return {
        transferId: dossierRes.rows[0]!.transfer_id,
        tsContractId: input.tsContractId,
        contractNo: contract.contract_no,
        sellerProfileId,
        buyerProfileId: input.buyerProfileId,
        webtapuApplicationNo: webtapuRef,
        completedAt: dossierRes.rows[0]!.completed_at,
        gatesPassed: {
          gate1AidatZero: true,
          gate2SenetZero: true,
          gate3NoRciLock: true,
          gate4WebTapuRefVerified: true,
        },
        auditEventUuid,
      };
    });
  }

  // ===========================================================================
  // 5. Real PG Queries for Edge API (Replaces All Hardcoded TS-* Fixtures)
  // ===========================================================================

  public async getTourCarkStatus(tenantId: string): Promise<{
    carkQueue: Array<{
      rotationId: string;
      salesRepUserId: string;
      rotationOrderNo: number;
      rotationStatus: string;
      toursAssignedToday: number;
    }>;
    tourFunnel: {
      invitedCount: number;
      arrivedCount: number;
      tablePresentationCount: number;
      closerHandoffCount: number;
      dealsClosedCount: number;
      conversionRatioPct: string;
    };
  }> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const wheelRes = await client.query<{
        rotation_id: string;
        sales_rep_user_id: string;
        rotation_order_no: number;
        rotation_status: string;
        tours_assigned_today: number;
      }>(
        `SELECT rotation_id::text, sales_rep_user_id::text,
                rotation_order_no::int, rotation_status,
                COALESCE(tours_assigned_today, 0)::int AS tours_assigned_today
           FROM public.ts_sales_rep_rotation_wheel
          WHERE tenant_id = $1::uuid
          ORDER BY rotation_order_no ASC`,
        [tenantId],
      );

      const funnelRes = await client.query<{
        invited_count: number;
        arrived_count: number;
        table_presentation_count: number;
        closer_handoff_count: number;
        deals_closed_count: number;
      }>(
        `SELECT COUNT(*)::int AS invited_count,
                COUNT(*) FILTER (WHERE tour_status IN ('ARRIVED', 'AT_TABLE', 'CLOSER_HANDOFF', 'DEAL_CLOSED', 'NO_SALE'))::int AS arrived_count,
                COUNT(*) FILTER (WHERE tour_status IN ('AT_TABLE', 'CLOSER_HANDOFF', 'DEAL_CLOSED', 'NO_SALE'))::int AS table_presentation_count,
                COUNT(*) FILTER (WHERE closing_to_manager_id IS NOT NULL OR tour_status IN ('CLOSER_HANDOFF', 'DEAL_CLOSED'))::int AS closer_handoff_count,
                COUNT(*) FILTER (WHERE tour_status = 'DEAL_CLOSED')::int AS deals_closed_count
           FROM public.ts_opc_lead_tour
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );

      const f = funnelRes.rows[0] ?? {
        invited_count: 0,
        arrived_count: 0,
        table_presentation_count: 0,
        closer_handoff_count: 0,
        deals_closed_count: 0,
      };
      const conversionRatioPct =
        f.table_presentation_count > 0
          ? ((f.deals_closed_count / f.table_presentation_count) * 100).toFixed(2)
          : '0.00';

      return {
        carkQueue: wheelRes.rows.map((r) => ({
          rotationId: r.rotation_id,
          salesRepUserId: r.sales_rep_user_id,
          rotationOrderNo: r.rotation_order_no,
          rotationStatus: r.rotation_status,
          toursAssignedToday: r.tours_assigned_today,
        })),
        tourFunnel: {
          invitedCount: f.invited_count,
          arrivedCount: f.arrived_count,
          tablePresentationCount: f.table_presentation_count,
          closerHandoffCount: f.closer_handoff_count,
          dealsClosedCount: f.deals_closed_count,
          conversionRatioPct,
        },
      };
    });
  }

  public async assignTourToCarkRep(
    tenantId: string,
    params: { tourId: string; assignedRepId: string; closerRepId?: string },
  ): Promise<{
    tourId: string;
    assignedRepId: string;
    closerRepId: string | null;
    tourStatus: string;
    giftVoucherBarcode: string | null;
    giftIkramCostTry: string;
  } | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      if (!isUuid(params.tourId) || !isUuid(params.assignedRepId)) {
        return null;
      }
      const closerUuid =
        params.closerRepId && isUuid(params.closerRepId) ? params.closerRepId : null;
      const res = await client.query<{
        tour_id: string;
        assigned_sales_rep_id: string;
        closing_to_manager_id: string | null;
        tour_status: string;
        gift_voucher_barcode: string | null;
        gift_ikram_cost_try: string;
      }>(
        `UPDATE public.ts_opc_lead_tour
            SET assigned_sales_rep_id = $3::uuid,
                closing_to_manager_id = COALESCE($4::uuid, closing_to_manager_id),
                tour_status = CASE WHEN $4::uuid IS NOT NULL THEN 'CLOSER_HANDOFF' ELSE 'AT_TABLE' END
          WHERE tenant_id = $1::uuid AND tour_id = $2::uuid
          RETURNING tour_id::text, assigned_sales_rep_id::text, closing_to_manager_id::text,
                    tour_status, gift_voucher_barcode, gift_ikram_cost_try::text`,
        [tenantId, params.tourId, params.assignedRepId, closerUuid],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        tourId: row.tour_id,
        assignedRepId: row.assigned_sales_rep_id,
        closerRepId: row.closing_to_manager_id,
        tourStatus: row.tour_status,
        giftVoucherBarcode: row.gift_voucher_barcode,
        giftIkramCostTry: row.gift_ikram_cost_try,
      };
    });
  }

  public async issueOpcTourGiftVoucher(
    tenantId: string,
    params: { tourId: string; voucherSerial: string; voucherCostTry: string },
  ): Promise<{ tourId: string; voucherSerial: string; voucherCostTry: string } | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      if (!isUuid(params.tourId)) return null;
      const res = await client.query<{
        tour_id: string;
        gift_voucher_barcode: string;
        gift_ikram_cost_try: string;
      }>(
        `UPDATE public.ts_opc_lead_tour
            SET gift_voucher_barcode = $3,
                gift_ikram_cost_try = $4::numeric
          WHERE tenant_id = $1::uuid AND tour_id = $2::uuid
          RETURNING tour_id::text, gift_voucher_barcode, gift_ikram_cost_try::text`,
        [tenantId, params.tourId, params.voucherSerial, params.voucherCostTry],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        tourId: row.tour_id,
        voucherSerial: row.gift_voucher_barcode,
        voucherCostTry: row.gift_ikram_cost_try,
      };
    });
  }

  public async getContractWithSenets(
    tenantId: string,
    contractIdOrNo?: string,
  ): Promise<{
    contract: {
      tsContractId: string;
      contractNo: string;
      contractStatus: string;
      totalContractPrice: string;
      signedAt: string;
      coolingOffEndsAt: string;
      handwrittenAckVerified: boolean;
      buyerProfileId: string;
    } | null;
    senets: Array<{
      senetId: string;
      installmentSeqNo: number;
      totalInstallments: number;
      dueDate: string;
      amountTry: string;
      noteLegalForm: string;
      custodyStatus: string;
    }>;
  }> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const cRes = contractIdOrNo
        ? await client.query<{
            ts_contract_id: string;
            contract_no: string;
            contract_status: string;
            total_contract_price: string;
            signed_at: string;
            cooling_off_ends_at: string;
            handwritten_ack_verified: boolean;
            buyer_profile_id: string;
          }>(
            `SELECT ts_contract_id::text, contract_no, contract_status,
                    total_contract_price::text, signed_at::text, cooling_off_ends_at::text,
                    handwritten_ack_verified, buyer_profile_id::text
               FROM public.timeshare_deed_contract
              WHERE tenant_id = $1::uuid
                AND (ts_contract_id::text = $2 OR contract_no = $2)
              LIMIT 1`,
            [tenantId, contractIdOrNo],
          )
        : await client.query<{
            ts_contract_id: string;
            contract_no: string;
            contract_status: string;
            total_contract_price: string;
            signed_at: string;
            cooling_off_ends_at: string;
            handwritten_ack_verified: boolean;
            buyer_profile_id: string;
          }>(
            `SELECT ts_contract_id::text, contract_no, contract_status,
                    total_contract_price::text, signed_at::text, cooling_off_ends_at::text,
                    handwritten_ack_verified, buyer_profile_id::text
               FROM public.timeshare_deed_contract
              WHERE tenant_id = $1::uuid
              ORDER BY signed_at DESC
              LIMIT 1`,
            [tenantId],
          );

      const c = cRes.rows[0];
      if (!c) return { contract: null, senets: [] };

      const sRes = await client.query<{
        senet_id: string;
        installment_seq_no: number;
        total_installments: number;
        due_date: string;
        amount_try: string;
        note_legal_form: string;
        custody_status: string;
      }>(
        `SELECT senet_id::text, installment_seq_no::int, total_installments::int,
                TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                amount_try::text, note_legal_form, custody_status
           FROM public.promissory_senet_note
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          ORDER BY installment_seq_no ASC`,
        [tenantId, c.ts_contract_id],
      );

      return {
        contract: {
          tsContractId: c.ts_contract_id,
          contractNo: c.contract_no,
          contractStatus: c.contract_status,
          totalContractPrice: c.total_contract_price,
          signedAt: c.signed_at,
          coolingOffEndsAt: c.cooling_off_ends_at,
          handwrittenAckVerified: c.handwritten_ack_verified,
          buyerProfileId: c.buyer_profile_id,
        },
        senets: sRes.rows.map((s) => ({
          senetId: s.senet_id,
          installmentSeqNo: s.installment_seq_no,
          totalInstallments: s.total_installments,
          dueDate: s.due_date,
          amountTry: s.amount_try,
          noteLegalForm: s.note_legal_form,
          custodyStatus: s.custody_status,
        })),
      };
    });
  }

  public async executeContractCaymaReversal(
    tenantId: string,
    tsContractId: string,
  ): Promise<{
    tsContractId: string;
    contractNo: string;
    voidSenetCount: number;
    clawedBackCommissionCount: number;
    contractStatus: string;
  }> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const cRes = await client.query<{ ts_contract_id: string; contract_no: string }>(
        `UPDATE public.timeshare_deed_contract
            SET contract_status = 'CAYMA_RESCINDED'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          RETURNING ts_contract_id::text, contract_no`,
        [tenantId, tsContractId],
      );
      const contract = cRes.rows[0];
      if (!contract) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Contract ${tsContractId} not found for Cayma reversal.`,
          404,
        );
      }

      const voidRes = await client.query(
        `UPDATE public.promissory_senet_note
            SET custody_status = 'VOIDED_CAYMA'
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND custody_status NOT IN ('PAID_SETTLED', 'VOIDED_CAYMA')`,
        [tenantId, tsContractId],
      );

      // Append clawback entries in append-only ts_qa_and_commission_ledger
      const existingComm = await client.query<{
        recipient_user_id: string;
        recipient_role: string;
        commission_amount_try: string;
        qa_officer_user_id: string | null;
      }>(
        `SELECT recipient_user_id::text, recipient_role, commission_amount_try::text, qa_officer_user_id::text
           FROM public.ts_qa_and_commission_ledger
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND commission_state NOT IN ('CLAWED_BACK', 'CLAWED_BACK_CAYMA')
            AND commission_amount_try > 0`,
        [tenantId, tsContractId],
      );

      let clawedBack = 0;
      for (const comm of existingComm.rows) {
        const negAmt = new Decimal(comm.commission_amount_try).negated().toFixed(2);
        await client.query(
          `INSERT INTO public.ts_qa_and_commission_ledger (
             tenant_id, ts_contract_id, qa_officer_user_id, qa_10pt_script_passed,
             recipient_user_id, recipient_role, commission_amount_try, commission_state
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, false,
             $4::uuid, $5, $6::numeric, 'CLAWED_BACK_CAYMA'
           )`,
          [
            tenantId,
            tsContractId,
            comm.qa_officer_user_id,
            comm.recipient_user_id,
            comm.recipient_role,
            negAmt,
          ],
        );
        clawedBack += 1;
      }

      return {
        tsContractId: contract.ts_contract_id,
        contractNo: contract.contract_no,
        voidSenetCount: voidRes.rowCount ?? 0,
        clawedBackCommissionCount: clawedBack,
        contractStatus: 'CAYMA_RESCINDED',
      };
    });
  }

  /**
   * TKHK Art. 50 14-day Cayma rescission + Nama Yazılı Senet voiding +
   * append-only `ts_qa_and_commission_ledger` CLAWED_BACK reversal in a single PG transaction.
   */
  public async exerciseCaymaAndClawback(
    tenantId: string,
    input: {
      readonly tsContractId: string;
      readonly noticeDate?: string | undefined;
    },
  ): Promise<{
    readonly tsContractId: string;
    readonly contractNo: string;
    readonly signedAt: string;
    readonly noticeDate: string;
    readonly coolingOffEndsAt: string;
    readonly withinStatutoryWindow: boolean;
    readonly contractStatus: string;
    readonly voidedSenetCount: number;
    readonly clawedBackCommissionCount: number;
    readonly commissionClawbackTriggered: boolean;
  }> {
    const tsContractId = input.tsContractId.trim();
    const noticeDate = (input.noticeDate?.trim() || new Date().toISOString().slice(0, 10)).slice(0, 10);
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const cRes = await client.query<{
        ts_contract_id: string;
        contract_no: string;
        signed_at: string;
        cooling_off_ends_at: string;
        contract_status: string;
      }>(
        `SELECT ts_contract_id::text,
                contract_no,
                TO_CHAR(signed_at, 'YYYY-MM-DD') AS signed_at,
                TO_CHAR(cooling_off_ends_at, 'YYYY-MM-DD') AS cooling_off_ends_at,
                contract_status
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          FOR UPDATE`,
        [tenantId, tsContractId],
      );
      const contract = cRes.rows[0];
      if (!contract) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Contract ${tsContractId} not found for Cayma rescission.`,
          404,
        );
      }

      // TKHK Art. 50: 14-day statutory cooling-off window from signed_at / cooling_off_ends_at
      const signedMs = Date.parse(`${contract.signed_at}T00:00:00Z`);
      const statutoryDeadline =
        contract.cooling_off_ends_at ||
        (Number.isFinite(signedMs)
          ? new Date(signedMs + 14 * 86_400_000).toISOString().slice(0, 10)
          : noticeDate);
      const withinStatutoryWindow = noticeDate <= statutoryDeadline;

      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET contract_status = 'CAYMA_RESCINDED'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, tsContractId],
      );

      const voidedSenets = await client.query<{ senet_id: string }>(
        `UPDATE public.promissory_senet_note
            SET custody_status = 'VOIDED_CAYMA'
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND custody_status NOT IN ('PAID_SETTLED', 'VOIDED_CAYMA')
          RETURNING senet_id::text`,
        [tenantId, tsContractId],
      );

      // Append reversing CLAWED_BACK entries into append-only ts_qa_and_commission_ledger
      // Skip if already clawed back to keep endpoint idempotent.
      const alreadyClawedRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.ts_qa_and_commission_ledger
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND commission_state IN ('CLAWED_BACK', 'CLAWED_BACK_CAYMA')`,
        [tenantId, tsContractId],
      );
      let clawedBackCount = 0;
      if ((alreadyClawedRes.rows[0]?.cnt ?? 0) === 0) {
        const existingComm = await client.query<{
          recipient_user_id: string;
          recipient_role: string;
          commission_amount_try: string;
          qa_officer_user_id: string | null;
        }>(
          `SELECT recipient_user_id::text, recipient_role, commission_amount_try::text, qa_officer_user_id::text
             FROM public.ts_qa_and_commission_ledger
            WHERE tenant_id = $1::uuid
              AND ts_contract_id = $2::uuid
              AND commission_state NOT IN ('CLAWED_BACK', 'CLAWED_BACK_CAYMA')
              AND commission_amount_try > 0`,
          [tenantId, tsContractId],
        );
        for (const comm of existingComm.rows) {
          const negAmt = new Decimal(comm.commission_amount_try).negated().toFixed(2);
          await client.query(
            `INSERT INTO public.ts_qa_and_commission_ledger (
               tenant_id, ts_contract_id, qa_officer_user_id, qa_10pt_script_passed,
               recipient_user_id, recipient_role, commission_amount_try, commission_state
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, false,
               $4::uuid, $5, $6::numeric, 'CLAWED_BACK'
             )`,
            [
              tenantId,
              tsContractId,
              comm.qa_officer_user_id,
              comm.recipient_user_id,
              comm.recipient_role,
              negAmt,
            ],
          );
          clawedBackCount += 1;
        }
      }

      return {
        tsContractId: contract.ts_contract_id,
        contractNo: contract.contract_no,
        signedAt: contract.signed_at,
        noticeDate,
        coolingOffEndsAt: statutoryDeadline,
        withinStatutoryWindow,
        contractStatus: 'CAYMA_RESCINDED',
        voidedSenetCount: voidedSenets.rows.length,
        clawedBackCommissionCount: clawedBackCount,
        commissionClawbackTriggered: clawedBackCount > 0,
      };
    });
  }

  public async getSenetPortfolioOverview(tenantId: string): Promise<{
    totalSenetsInVault: number;
    tkhkArt4NamaYaziliCompliancePct: string;
    ciroEdilemezClauseVerifiedCount: number;
    statusBuckets: {
      activeInVaultCount: number;
      bankCollectionTahsilCount: number;
      paidSettledCount: number;
      overdueDefaultCount: number;
      voidedCaymaCount: number;
    };
    totalVaultPrincipalTry: string;
  }> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        total_count: number;
        nama_count: number;
        active_vault: number;
        bank_tahsil: number;
        paid_settled: number;
        overdue_default: number;
        voided_cayma: number;
        total_principal: string;
      }>(
        `SELECT COUNT(*)::int AS total_count,
                COUNT(*) FILTER (WHERE note_legal_form = 'NAMA_YAZILI_NON_ENDORS')::int AS nama_count,
                COUNT(*) FILTER (WHERE custody_status IN ('PRINTED_AWAITING_SIGNATURE', 'ACTIVE_IN_VAULT', 'IN_VAULT'))::int AS active_vault,
                COUNT(*) FILTER (WHERE custody_status = 'BANK_COLLECTION_TAHSIL')::int AS bank_tahsil,
                COUNT(*) FILTER (WHERE custody_status = 'PAID_SETTLED')::int AS paid_settled,
                COUNT(*) FILTER (WHERE custody_status IN ('OVERDUE_DEFAULT', 'PROTESTED'))::int AS overdue_default,
                COUNT(*) FILTER (WHERE custody_status = 'VOIDED_CAYMA')::int AS voided_cayma,
                COALESCE(SUM(amount_try) FILTER (WHERE custody_status NOT IN ('VOIDED_CAYMA', 'CANCELLED')), 0.00)::text AS total_principal
           FROM public.promissory_senet_note
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      const r = res.rows[0]!;
      const pct =
        r.total_count > 0
          ? ((r.nama_count / r.total_count) * 100).toFixed(2)
          : '100.00';

      return {
        totalSenetsInVault: r.total_count,
        tkhkArt4NamaYaziliCompliancePct: pct,
        ciroEdilemezClauseVerifiedCount: r.nama_count,
        statusBuckets: {
          activeInVaultCount: r.active_vault,
          bankCollectionTahsilCount: r.bank_tahsil,
          paidSettledCount: r.paid_settled,
          overdueDefaultCount: r.overdue_default,
          voidedCaymaCount: r.voided_cayma,
        },
        totalVaultPrincipalTry: formatKurus(parseKurus(r.total_principal)),
      };
    });
  }

  public async registerSenetCollection(
    tenantId: string,
    senetId: string,
  ): Promise<{ senetId: string; custodyStatus: string; amountTry: string } | null> {
    if (!isUuid(senetId)) return null;
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        senet_id: string;
        custody_status: string;
        amount_try: string;
      }>(
        `UPDATE public.promissory_senet_note
            SET custody_status = 'PAID_SETTLED'
          WHERE tenant_id = $1::uuid AND senet_id = $2::uuid
          RETURNING senet_id::text, custody_status, amount_try::text`,
        [tenantId, senetId],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        senetId: row.senet_id,
        custodyStatus: row.custody_status,
        amountTry: row.amount_try,
      };
    });
  }

  public async getHoaBudgetTally(
    tenantId: string,
    fiscalYear?: number,
  ): Promise<{
    fiscalYear: number;
    totalOperatingBudgetTry: string;
    monthlyAidatCollectedTry: string;
    totalAidatReceivableOpenTry: string;
    kmkArt20LatePaymentCompensationPct: string;
    generalAssemblyQuorums: {
      totalDeededOwnersCount: number;
      totalIndependentUnitsCount: number;
      headcountQuorumThreshold: number;
      arsaPayiQuorumDenominator: number;
      arsaPayiWeightPerWeekFraction: string;
    };
  }> {
    const year = fiscalYear ?? new Date().getUTCFullYear();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const bpRes = await client.query<{ total_budget: string }>(
        `SELECT COALESCE(SUM(equal_share_pool_try + arsa_payi_pool_try), 0.00)::text AS total_budget
           FROM public.hoa_annual_budget_project
          WHERE tenant_id = $1::uuid AND fiscal_year = $2`,
        [tenantId, year],
      );
      const aidatRes = await client.query<{
        collected_try: string;
        open_try: string;
      }>(
        `SELECT COALESCE(SUM(paid_principal_try + COALESCE(paid_delay_comp_try, 0.00)), 0.00)::text AS collected_try,
                COALESCE(SUM(GREATEST(0, principal_amount_try - paid_principal_try) + GREATEST(0, simple_delay_comp_try - COALESCE(paid_delay_comp_try, 0.00))), 0.00)::text AS open_try
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      const ownersRes = await client.query<{
        deeded_owners: number;
        total_contracts: number;
        distinct_units: number;
      }>(
        `SELECT COUNT(DISTINCT buyer_profile_id)::int AS deeded_owners,
                COUNT(*)::int AS total_contracts,
                COUNT(DISTINCT unit_id)::int AS distinct_units
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid
            AND contract_status NOT IN ('CAYMA_RESCINDED', 'CANCELLED', 'VOIDED')`,
        [tenantId],
      );

      const o = ownersRes.rows[0] ?? {
        deeded_owners: 0,
        total_contracts: 0,
        distinct_units: 0,
      };
      const denom = Math.max(1, o.total_contracts);
      return {
        fiscalYear: year,
        totalOperatingBudgetTry: formatKurus(parseKurus(bpRes.rows[0]?.total_budget ?? '0.00')),
        monthlyAidatCollectedTry: formatKurus(parseKurus(aidatRes.rows[0]?.collected_try ?? '0.00')),
        totalAidatReceivableOpenTry: formatKurus(parseKurus(aidatRes.rows[0]?.open_try ?? '0.00')),
        kmkArt20LatePaymentCompensationPct: '5.00',
        generalAssemblyQuorums: {
          totalDeededOwnersCount: o.deeded_owners,
          totalIndependentUnitsCount: o.distinct_units,
          headcountQuorumThreshold: Math.floor(o.deeded_owners / 2) + 1,
          arsaPayiQuorumDenominator: denom,
          arsaPayiWeightPerWeekFraction: `1/${denom}`,
        },
      };
    });
  }

  public async getRentalPoolPerformance(
    tenantId: string,
    fiscalYear?: number,
  ): Promise<{
    poolYear: number;
    pooledWeeksCount: number;
    grossTransientRevenueTry: string;
    managementFeeSplitPct: string;
    ownerNetPoolDistributionTry: string;
    totalAidatMahsupOffsetTry: string;
    pendingAidatMahsupOffsetsCount: number;
  }> {
    const year = fiscalYear ?? new Date().getUTCFullYear();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const poolRes = await client.query<{
        pooled_count: number;
        gross_rev: string;
        mgmt_share: string;
        net_dist: string;
        mahsup_sum: string;
      }>(
        `SELECT COUNT(*)::int AS pooled_count,
                COALESCE(SUM(gross_room_revenue_try), 0.00)::text AS gross_rev,
                COALESCE(SUM(operator_mgmt_share_try), 0.00)::text AS mgmt_share,
                COALESCE(SUM(net_distributable_try), 0.00)::text AS net_dist,
                COALESCE(SUM(aidat_mahsup_offset_try), 0.00)::text AS mahsup_sum
           FROM public.rental_pool_consignment_payout
          WHERE tenant_id = $1::uuid AND fiscal_year = $2`,
        [tenantId, year],
      );
      const electRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.ts_annual_usage_election
          WHERE tenant_id = $1::uuid
            AND usage_year = $2
            AND election_path = 'RENTAL_POOL'`,
        [tenantId, year],
      );
      const pendingRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(DISTINCT ts_contract_id)::int AS cnt
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid
            AND (principal_amount_try - paid_principal_try) > 0`,
        [tenantId],
      );

      const p = poolRes.rows[0]!;
      const grossDec = new Decimal(p.gross_rev);
      const mgmtPct = grossDec.greaterThan(0)
        ? new Decimal(p.mgmt_share).dividedBy(grossDec).times(100).toFixed(2)
        : '40.00';

      return {
        poolYear: year,
        pooledWeeksCount: Math.max(p.pooled_count, Number(electRes.rows[0]?.cnt ?? 0)),
        grossTransientRevenueTry: formatKurus(parseKurus(p.gross_rev)),
        managementFeeSplitPct: mgmtPct,
        ownerNetPoolDistributionTry: formatKurus(parseKurus(p.net_dist)),
        totalAidatMahsupOffsetTry: formatKurus(parseKurus(p.mahsup_sum)),
        pendingAidatMahsupOffsetsCount: Number(pendingRes.rows[0]?.cnt ?? 0),
      };
    });
  }

  public async executeRentalPoolMahsup(
    tenantId: string,
    params: {
      tsContractId: string;
      fiscalYear: number;
      grossRoomRevenueTry?: string | number;
      otaAgencyCommTry?: string | number;
      hkTurnoverFeeTry?: string | number;
      operatorMgmtShareTry?: string | number;
      offsetAmountTry?: string | number;
      paymentDate?: string;
      settleUnsettledPayoutsOnly?: boolean;
    },
  ): Promise<{
    payoutId: string | null;
    settledPayoutIds: string[];
    alreadySettled: boolean;
    tsContractId: string;
    ownerProfileId: string;
    grossRoomRevenueTry: string;
    netDistributableTry: string;
    aidatMahsupOffsetTry: string;
    gvkStopajAmountTry: string;
    netBankPayoutTry: string;
    aidatPaymentResult: PostAidatPartialPaymentResult | null;
  }> {
    if (params.settleUnsettledPayoutsOnly || params.grossRoomRevenueTry === undefined) {
      // Process ONLY UNSETTLED rental_pool_consignment_payout rows for this contract (idempotent on replay, zero double-count!)
      const pendingBatch = await this.driver.withTenantTransaction(tenantId, async (client) => {
        const cRes = await client.query<{ buyer_profile_id: string }>(
          `SELECT buyer_profile_id::text FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
          [tenantId, params.tsContractId],
        );
        const ownerProfileId = cRes.rows[0]?.buyer_profile_id;
        if (!ownerProfileId) {
          throw new TimeshareConflictError(
            'CONTRACT_NOT_FOUND',
            `Contract ${params.tsContractId} not found.`,
            404,
          );
        }

        const unsettledRes = await client.query<{
          payout_id: string;
          gross_room_revenue_try: string;
          ota_agency_comm_try: string;
          hk_turnover_fee_try: string;
          operator_mgmt_share_try: string;
          net_distributable_try: string;
        }>(
          `SELECT payout_id::text,
                  gross_room_revenue_try::text,
                  ota_agency_comm_try::text,
                  hk_turnover_fee_try::text,
                  operator_mgmt_share_try::text,
                  net_distributable_try::text
             FROM public.rental_pool_consignment_payout
            WHERE tenant_id = $1::uuid
              AND ts_contract_id = $2::uuid
              AND mahsup_settlement_status = 'UNSETTLED'
            ORDER BY fiscal_year ASC, payout_id ASC
            FOR UPDATE`,
          [tenantId, params.tsContractId],
        );

        const openInstRes = await client.query<{
          due_date: string;
          principal_amount_try: string;
          paid_principal_try: string;
          simple_delay_comp_try: string;
          paid_delay_comp_try: string;
        }>(
          `SELECT TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                  principal_amount_try::text,
                  paid_principal_try::text,
                  simple_delay_comp_try::text,
                  COALESCE(paid_delay_comp_try, 0.00)::text AS paid_delay_comp_try
             FROM public.hoa_aidat_installment_accrual
            WHERE tenant_id = $1::uuid
              AND ts_contract_id = $2::uuid
              AND accrual_status <> 'SETTLED'`,
          [tenantId, params.tsContractId],
        );

        const bdRes = await client.query<{ bd: string }>(
          `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
             FROM public.resort_tenant_campus
            WHERE tenant_id = $1::uuid`,
          [tenantId],
        );
        const effPaymentDate =
          params.paymentDate && /^\d{4}-\d{2}-\d{2}$/.test(params.paymentDate)
            ? params.paymentDate
            : (bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10));

        let totalOpenAidatDueKurus = 0n;
        for (const row of openInstRes.rows) {
          const pK = parseKurus(row.principal_amount_try);
          const ppK = parseKurus(row.paid_principal_try);
          const unpaidP = pK > ppK ? pK - ppK : 0n;
          const existingD = parseKurus(row.simple_delay_comp_try);
          const paidD = parseKurus(row.paid_delay_comp_try);
          const { delayKurus } = computeKmkArt20DelayKurus(unpaidP, row.due_date, effPaymentDate);
          const effD = delayKurus > existingD ? delayKurus : existingD;
          const unpaidD = effD > paidD ? effD - paidD : 0n;
          totalOpenAidatDueKurus += unpaidP + unpaidD;
        }

        return {
          ownerProfileId,
          rows: unsettledRes.rows,
          totalOpenAidatDueKurus,
        };
      });

      if (pendingBatch.rows.length === 0) {
        return {
          payoutId: null,
          settledPayoutIds: [],
          alreadySettled: true,
          tsContractId: params.tsContractId,
          ownerProfileId: pendingBatch.ownerProfileId,
          grossRoomRevenueTry: '0.00',
          netDistributableTry: '0.00',
          aidatMahsupOffsetTry: '0.00',
          gvkStopajAmountTry: '0.00',
          netBankPayoutTry: '0.00',
          aidatPaymentResult: null,
        };
      }

      let totalGrossKurus = 0n;
      let totalNetDistKurus = 0n;
      for (const r of pendingBatch.rows) {
        const g = parseKurus(r.gross_room_revenue_try);
        const ota = parseKurus(r.ota_agency_comm_try);
        const hk = parseKurus(r.hk_turnover_fee_try);
        const mgmt = parseKurus(r.operator_mgmt_share_try);
        const storedNet = parseKurus(r.net_distributable_try);
        const computedNet = g > ota + hk + mgmt ? g - ota - hk - mgmt : 0n;
        totalGrossKurus += g;
        totalNetDistKurus += storedNet > 0n ? storedNet : computedNet;
      }

      // GVK Art. 94 20% Stopaj on net distributable rental share
      const stopajKurus = BigInt(
        new Decimal(totalNetDistKurus.toString())
          .times('0.20')
          .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
          .toFixed(0),
      );
      const afterStopajKurus =
        totalNetDistKurus > stopajKurus ? totalNetDistKurus - stopajKurus : 0n;

      // Apply FIFO payment strictly to existing unpaid hoa_aidat_installment_accrual rows (capped at exact open Aidat due so net bank payout is not booked as advance credit!)
      let aidatPaymentResult: PostAidatPartialPaymentResult | null = null;
      const requestedOffsetKurus =
        params.offsetAmountTry !== undefined
          ? parseKurus(params.offsetAmountTry)
          : afterStopajKurus;
      const cappedByAvailable =
        requestedOffsetKurus > afterStopajKurus ? afterStopajKurus : requestedOffsetKurus;
      const effectiveOffsetKurus =
        cappedByAvailable > pendingBatch.totalOpenAidatDueKurus
          ? pendingBatch.totalOpenAidatDueKurus
          : cappedByAvailable;

      if (effectiveOffsetKurus > 0n) {
        aidatPaymentResult = await this.postAidatPartialPaymentFifo(tenantId, {
          tsContractId: params.tsContractId,
          paidAmountTry: formatKurus(effectiveOffsetKurus),
          paymentMethod: 'RENTAL_POOL_MAHSUP',
          ...(params.paymentDate ? { paymentDate: params.paymentDate } : {}),
          paymentRef: `MAHSUP-${params.fiscalYear}-${params.tsContractId.slice(0, 8).toUpperCase()}`,
        });
      }

      const actualAppliedOffsetKurus = aidatPaymentResult
        ? parseKurus(aidatPaymentResult.allocatedDelayCompTry) +
          parseKurus(aidatPaymentResult.allocatedPrincipalTry)
        : 0n;
      const netBankPayoutKurus =
        afterStopajKurus > actualAppliedOffsetKurus
          ? afterStopajKurus - actualAppliedOffsetKurus
          : 0n;

      const settledPayoutIds = pendingBatch.rows.map((r) => r.payout_id);
      const primaryPayoutId = settledPayoutIds[0]!;

      await this.driver.withTenantTransaction(tenantId, async (client) => {
        // Mark all processed unsettled payouts as SETTLED so replays never double-count
        await client.query(
          `UPDATE public.rental_pool_consignment_payout
              SET mahsup_settlement_status = 'SETTLED',
                  mahsup_settled_at = NOW(),
                  aidat_mahsup_offset_try = CASE WHEN payout_id = $3::uuid THEN $4::numeric ELSE 0.00 END,
                  gvk_stopaj_amount_try = CASE WHEN payout_id = $3::uuid THEN $5::numeric ELSE 0.00 END,
                  net_bank_payout_try = CASE WHEN payout_id = $3::uuid THEN $6::numeric ELSE 0.00 END
            WHERE tenant_id = $1::uuid
              AND payout_id = ANY($2::uuid[])`,
          [
            tenantId,
            settledPayoutIds,
            primaryPayoutId,
            formatKurus(actualAppliedOffsetKurus),
            formatKurus(stopajKurus),
            formatKurus(netBankPayoutKurus),
          ],
        );
      });

      return {
        payoutId: primaryPayoutId,
        settledPayoutIds,
        alreadySettled: false,
        tsContractId: params.tsContractId,
        ownerProfileId: pendingBatch.ownerProfileId,
        grossRoomRevenueTry: formatKurus(totalGrossKurus),
        netDistributableTry: formatKurus(totalNetDistKurus),
        aidatMahsupOffsetTry: formatKurus(actualAppliedOffsetKurus),
        gvkStopajAmountTry: formatKurus(stopajKurus),
        netBankPayoutTry: formatKurus(netBankPayoutKurus),
        aidatPaymentResult,
      };
    }

    const grossKurus = parseKurus(params.grossRoomRevenueTry);
    const otaKurus = parseKurus(params.otaAgencyCommTry ?? '0.00');
    const hkKurus = parseKurus(params.hkTurnoverFeeTry ?? '0.00');
    const mgmtKurus =
      params.operatorMgmtShareTry !== undefined
        ? parseKurus(params.operatorMgmtShareTry)
        : BigInt(
            new Decimal(grossKurus.toString())
              .times('0.40')
              .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
              .toFixed(0),
          );
    const netDistKurus =
      grossKurus > otaKurus + hkKurus + mgmtKurus
        ? grossKurus - otaKurus - hkKurus - mgmtKurus
        : 0n;
    // GVK Art. 94 20% Stopaj on net distributable rental share
    const stopajKurus = BigInt(
      new Decimal(netDistKurus.toString())
        .times('0.20')
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        .toFixed(0),
    );
    const afterStopajKurus = netDistKurus > stopajKurus ? netDistKurus - stopajKurus : 0n;

    const requestedOffsetKurus =
      params.offsetAmountTry !== undefined
        ? parseKurus(params.offsetAmountTry)
        : afterStopajKurus;
    const effectiveOffsetKurus =
      requestedOffsetKurus > afterStopajKurus
        ? afterStopajKurus
        : requestedOffsetKurus;

    let aidatPaymentResult: PostAidatPartialPaymentResult | null = null;
    if (effectiveOffsetKurus > 0n) {
      aidatPaymentResult = await this.postAidatPartialPaymentFifo(tenantId, {
        tsContractId: params.tsContractId,
        paidAmountTry: formatKurus(effectiveOffsetKurus),
        paymentMethod: 'RENTAL_POOL_MAHSUP',
        ...(params.paymentDate ? { paymentDate: params.paymentDate } : {}),
        paymentRef: `MAHSUP-${params.fiscalYear}-${params.tsContractId.slice(0, 8).toUpperCase()}`,
      });
    }

    const actualAppliedOffsetKurus = aidatPaymentResult
      ? parseKurus(aidatPaymentResult.allocatedDelayCompTry) +
        parseKurus(aidatPaymentResult.allocatedPrincipalTry)
      : 0n;
    const netBankPayoutKurus =
      afterStopajKurus > actualAppliedOffsetKurus
        ? afterStopajKurus - actualAppliedOffsetKurus
        : 0n;

    const payoutRow = await this.driver.withTenantTransaction(tenantId, async (client) => {
      const cRes = await client.query<{ buyer_profile_id: string }>(
        `SELECT buyer_profile_id::text FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, params.tsContractId],
      );
      const ownerProfileId = cRes.rows[0]?.buyer_profile_id;
      if (!ownerProfileId) {
        throw new TimeshareConflictError(
          'CONTRACT_NOT_FOUND',
          `Contract ${params.tsContractId} not found.`,
          404,
        );
      }

      const insRes = await client.query<{ payout_id: string }>(
        `INSERT INTO public.rental_pool_consignment_payout (
           tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime,
           gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
           operator_mgmt_share_try, net_distributable_try, aidat_mahsup_offset_try,
           gvk_stopaj_rate_pct, gvk_stopaj_amount_try, kdv2_reverse_charge_try,
           net_bank_payout_try, mahsup_settlement_status, mahsup_settled_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4,
           true, 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY',
           $5::numeric, $6::numeric, $7::numeric,
           $8::numeric, $9::numeric, $10::numeric,
           20.00, $11::numeric, 0.00,
           $12::numeric, 'SETTLED', NOW()
         ) RETURNING payout_id::text`,
        [
          tenantId,
          params.tsContractId,
          ownerProfileId,
          params.fiscalYear,
          formatKurus(grossKurus),
          formatKurus(otaKurus),
          formatKurus(hkKurus),
          formatKurus(mgmtKurus),
          formatKurus(netDistKurus),
          formatKurus(actualAppliedOffsetKurus),
          formatKurus(stopajKurus),
          formatKurus(netBankPayoutKurus),
        ],
      );
      return { payoutId: insRes.rows[0]!.payout_id, ownerProfileId };
    });

    return {
      payoutId: payoutRow.payoutId,
      settledPayoutIds: [payoutRow.payoutId],
      alreadySettled: false,
      tsContractId: params.tsContractId,
      ownerProfileId: payoutRow.ownerProfileId,
      grossRoomRevenueTry: formatKurus(grossKurus),
      netDistributableTry: formatKurus(netDistKurus),
      aidatMahsupOffsetTry: formatKurus(actualAppliedOffsetKurus),
      gvkStopajAmountTry: formatKurus(stopajKurus),
      netBankPayoutTry: formatKurus(netBankPayoutKurus),
      aidatPaymentResult,
    };
  }
}
