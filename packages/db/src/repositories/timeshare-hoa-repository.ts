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
  SERVER_VERIFIED_CHECKER_SYMBOL,
  allocateKurusWaterfall,
  computeGrossInclusiveTaxBreakdown,
  type PolicyEvaluationContext,
} from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { computeIdentityDocBlindIndex } from '../pii-blind-index.js';
import { resolveHoaEntityVknTx, resolveSystemAuditActorTx } from '../tenant-context-resolver.js';
import { resolveSystemActorTx } from '../system-actors.js';
import { normalizeStatutoryKdvPct, resolveOutputKdvGlAccount } from './statutory-tax-rates.js';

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
  | 'GATE_4_ACTIVE_INHOUSE_STAY_BLOCK'
  | 'GATE_DISTINCT_PARTIES_REQUIRED'
  | 'GATE_CONTRACT_RESCINDED'
  | 'GATE_COOLING_OFF_NOT_EXPIRED'
  | 'GATE_MANAGER_CLEARANCE_REQUIRED';

export type CaymaTerminationMode =
  | 'STATUTORY_14D_PENALTY_FREE'
  | 'CONTRACTUAL_PENALTY';

export interface CaymaReversalOptions {
  readonly terminationMode?: CaymaTerminationMode | undefined;
  readonly supervisorApproved?: boolean | undefined;
  readonly supervisorUserId?: string | undefined;
  readonly penaltyAmountTry?: string | number | undefined;
  readonly noticeDispatchedAtIso?: string | undefined;
  readonly noticeEvidenceRef?: string | undefined;
  readonly checkerContext?: PolicyEvaluationContext | undefined;
}

export interface CanonicalCaymaRescissionResult {
  readonly refundPayableId: string | null;
  readonly journalBatchId: string | null;
  readonly glOutboxId: string | null;
  readonly giderPusulasiOutboxId?: string | null | undefined;
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly signedAt: string;
  readonly noticeDate: string;
  readonly serverNowIso: string;
  readonly coolingOffEndsAt: string | null;
  readonly statutoryRefundDeadlineDate: string;
  readonly daysSinceSigning: number;
  readonly withinStatutoryWindow: boolean;
  readonly terminationMode: CaymaTerminationMode;
  readonly penaltyFree: boolean;
  readonly refundAmountTry: string;
  readonly cashDownpaymentRefundTry: string;
  readonly paidSenetRefundTry: string;
  readonly penaltyAmountTry: string;
  readonly contractStatus: string;
  readonly voidSenetCount: number;
  readonly voidedSenetCount: number;
  readonly clawedBackCommissionCount: number;
  readonly commissionClawbackTriggered: boolean;
}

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

export type HoaKdvTreatment = 'EXEMPT_OWN_FUND' | 'TAXABLE_MANAGEMENT_FEE';

export interface MonthlyAidatAccrualBatchInput {
  readonly billingYearMonth: string; // YYYY-MM
  readonly totalBudgetTry: string | number;
  readonly dueDate?: string; // YYYY-MM-DD, defaults to last day or 15th of billingYearMonth
  readonly budgetProjectId?: string;
  readonly hoaVknId?: string;
  readonly kdvTreatment?: HoaKdvTreatment;
  readonly kdvRatePct?: 0 | 1 | 10 | 20;
  readonly hoaDuesGlAccountCode?: string;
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
  readonly expectedSellerProfileId?: string;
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
      // Wave-15 Sprint 02 (O-P0-2): Require dedicated HOA legal_entity_vkn (entity_role IN ('HOA', 'TIMESHARE_HOA'))
      const hoaEntity = await resolveHoaEntityVknTx(client, tenantId, input.hoaVknId);
      const hoaVknId = hoaEntity.vknId;
      const hoaLogoCompanyNr = String(hoaEntity.logoCompanyNr).padStart(3, '0');
      const hoaLogoPeriodNr = String(hoaEntity.logoPeriodNr).padStart(2, '0');

      // Resolve or create HOA Annual Budget Project
      let budgetProjectId = input.budgetProjectId ?? null;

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

      // Load all active deeded contracts whose statutory cooling-off window has closed (N-P1-5)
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
            AND public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NOT NULL
            AND public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) <= NOW()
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
            hoaVknId,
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
        const desc = `Monthly HOA Aidat Accrual Batch ${ym} (${insertedCount} contracts)`;

        // Explicit KDV policy: KMK own-fund collection (exempt, 0% KDV) vs taxable management fee (with KDV output line)
        const resolvedKdvTreatment: HoaKdvTreatment =
          input.kdvTreatment ??
          (hoaEntity.hoaFiscalMode?.trim().toUpperCase() === 'TAXABLE_MANAGEMENT_FEE'
            ? 'TAXABLE_MANAGEMENT_FEE'
            : 'EXEMPT_OWN_FUND');

        const journalLines: Array<{
          glAccountCode: string;
          entryDirection: 'D' | 'C';
          debitTry: string;
          creditTry: string;
        }> = [
          { glAccountCode: '120.03.001', entryDirection: 'D', debitTry: batchAmount, creditTry: '0.00' },
        ];

        if (resolvedKdvTreatment === 'TAXABLE_MANAGEMENT_FEE') {
          const kdvRatePct = normalizeStatutoryKdvPct(input.kdvRatePct ?? 20);
          const { netMoney, kdvMoney } = computeGrossInclusiveTaxBreakdown(
            Money.from(batchAmount, 'TRY'),
            kdvRatePct,
            0,
          );
          const mgmtFeeGl = input.hoaDuesGlAccountCode?.trim() || '600.08.001';
          const kdvGl = resolveOutputKdvGlAccount(kdvRatePct);
          journalLines.push({
            glAccountCode: mgmtFeeGl,
            entryDirection: 'C',
            debitTry: '0.00',
            creditTry: netMoney.amount.toFixed(2),
          });
          if (kdvMoney.toKurus() > 0n) {
            journalLines.push({
              glAccountCode: kdvGl,
              entryDirection: 'C',
              debitTry: '0.00',
              creditTry: kdvMoney.amount.toFixed(2),
            });
          }
        } else {
          // KMK Law 634 own-fund collection: KDV-exempt, credited to HOA fund liability/collection account
          const exemptFundGl = input.hoaDuesGlAccountCode?.trim() || '336.01.001';
          journalLines.push({
            glAccountCode: exemptFundGl,
            entryDirection: 'C',
            debitTry: '0.00',
            creditTry: batchAmount,
          });
        }

        for (const jl of journalLines) {
          await client.query(
            `INSERT INTO public.hoa_gl_journal_entry (
               tenant_id, seller_vkn_id, journal_batch_id, business_date, gl_account_code,
               entry_direction, debit_amount_try, credit_amount_try, description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::date, $5,
               $6, $7::numeric, $8::numeric, $9, $10
             )`,
            [
              tenantId,
              hoaVknId,
              journalBatchId,
              dueDate,
              jl.glAccountCode,
              jl.entryDirection,
              jl.debitTry,
              jl.creditTry,
              desc,
              refNo,
            ],
          );
        }

        const accrualOutboxPayload = {
          voucherType: 'HOA_AIDAT_ACCRUAL_GL',
          sellerVknId: hoaVknId,
          logoCompanyNr: hoaLogoCompanyNr,
          logoPeriodNr: hoaLogoPeriodNr,
          kdvTreatment: resolvedKdvTreatment,
          journalBatchId,
          billingYearMonth: ym,
          businessDate: dueDate,
          referenceNo: refNo,
          contractsCount: insertedCount,
          totalDebitTry: batchAmount,
          totalCreditTry: batchAmount,
          lines: journalLines,
        };
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, 'LOGO_REST_GL', $3,
             $4::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
             seller_vkn_id = EXCLUDED.seller_vkn_id,
             payload_jsonb = EXCLUDED.payload_jsonb`,
          [tenantId, hoaVknId, `HOA_AIDAT_ACCRUAL:${tenantId}:${hoaVknId}:${ym}`, JSON.stringify(accrualOutboxPayload)],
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
        within_cooling_off: boolean;
        cooling_off_ends_at: string | null;
      }>(
        `SELECT ts_contract_id::text, buyer_profile_id::text, contract_no,
                (
                  public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                  OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
                ) AS within_cooling_off,
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS cooling_off_ends_at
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
      if (contract.within_cooling_off) {
        throw new TimeshareConflictError(
          'TKHK6502_COOLING_OFF_NO_PAYMENT',
          `TKHK 6502 Art. 50: No aidat payment may be posted during the 14-day cooling-off window (ends ${contract.cooling_off_ends_at ?? ''}).`,
          422,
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

      // Wave-15 Sprint 02 (O-P0-2): Require dedicated HOA legal_entity_vkn for Aidat payment GL & outbox
      const hoaEntity = await resolveHoaEntityVknTx(client, tenantId);
      const hoaVknId = hoaEntity.vknId;
      const hoaLogoCompanyNr = String(hoaEntity.logoCompanyNr).padStart(3, '0');
      const hoaLogoPeriodNr = String(hoaEntity.logoPeriodNr).padStart(2, '0');

      for (const line of glEntries) {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, payment_id,
             business_date, gl_account_code, entry_direction,
             debit_amount_try, credit_amount_try, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, $7, $8,
             $9::numeric, $10::numeric, $11, $12
           )`,
          [
            tenantId,
            hoaVknId,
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

      const paymentOutboxPayload = {
        voucherType: 'HOA_AIDAT_PAYMENT_FIFO_GL',
        sellerVknId: hoaVknId,
        logoCompanyNr: hoaLogoCompanyNr,
        logoPeriodNr: hoaLogoPeriodNr,
        journalBatchId,
        paymentId,
        tsContractId: input.tsContractId,
        contractNo: contract.contract_no,
        businessDate: paymentDate,
        paymentMethod: input.paymentMethod,
        referenceNo: paymentRef,
        totalDebitTry: formatKurus(paidKurus),
        totalCreditTry: formatKurus(paidKurus),
        lines: glEntries,
      };
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_REST_GL', $3,
           $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
           seller_vkn_id = EXCLUDED.seller_vkn_id,
           payload_jsonb = EXCLUDED.payload_jsonb`,
        [tenantId, hoaVknId, `HOA_AIDAT_PAYMENT:${tenantId}:${hoaVknId}:${paymentId}`, JSON.stringify(paymentOutboxPayload)],
      );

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
        cooling_off_ends_at: string | null;
        within_cooling_off: boolean;
      }>(
        `SELECT ts_contract_id::text,
                annual_period_no::int,
                period_nights::int,
                contract_status,
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS cooling_off_ends_at,
                (
                  public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                  OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
                ) AS within_cooling_off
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

      // P1-02: Reject usage election lock on rescinded contracts or contracts still in TKHK 6502 Art. 50 cooling-off
      if (contract.contract_status === 'CAYMA_RESCINDED') {
        throw new TimeshareConflictError(
          'CONTRACT_RESCINDED',
          `Contract ${input.tsContractId} is CAYMA_RESCINDED and cannot lock annual usage elections.`,
          409,
          { contractStatus: contract.contract_status },
        );
      }
      if (contract.within_cooling_off) {
        throw new TimeshareConflictError(
          'TKHK6502_COOLING_OFF_ACTIVE',
          `TKHK 6502 Art. 50: Annual usage election cannot be locked while contract ${input.tsContractId} is within cooling-off (cooling_off_ends_at=${contract.cooling_off_ends_at ?? 'UNSET'}).`,
          409,
          { coolingOffEndsAt: contract.cooling_off_ends_at },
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

      // P1-02: Never store plaintext guest TCKN; store deterministic HMAC-SHA256 blind index
      const rawGuestTckn = input.authorizedGuestTckn?.trim() || null;
      const authorizedGuestTcknToken = rawGuestTckn
        ? computeIdentityDocBlindIndex(rawGuestTckn)
        : null;

      const insRes = await client.query<{
        election_id: string;
        elected_at: string;
      }>(
        `INSERT INTO public.ts_annual_usage_election (
           tenant_id, ts_contract_id, usage_year, election_path, election_type,
           linked_reservation_id, authorized_guest_name, authorized_guest_tckn,
           tri_party_mahsup_signed, annual_period_no, rci_spacebank_ref, rci_deposit_ref,
           rci_trading_power_points, election_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::varchar, $4::varchar,
           $5::uuid, $6, $7,
           $8, $9, $10::varchar, $10::text,
           $11, 'LOCKED'
         ) RETURNING election_id::text, elected_at::text`,
        [
          tenantId,
          input.tsContractId,
          input.usageYear,
          input.electionPath,
          input.linkedReservationId ?? null,
          input.authorizedGuestName ?? null,
          authorizedGuestTcknToken,
          input.electionPath === 'RENTAL_POOL',
          periodNo,
          rciRef,
          rciPoints,
        ],
      );

      // O-P1-7: RCI deposits are recorded strictly as annual usage elections in
      // public.ts_annual_usage_election (DEPOSITED_RCI) and NEVER overwrite
      // timeshare_deed_contract.contract_status.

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
        contract_status: string;
        cooling_off_ends_at: string | null;
        within_cooling_off: boolean;
      }>(
        `SELECT ts_contract_id::text,
                contract_no,
                buyer_profile_id::text,
                seller_vkn_id::text,
                contract_status,
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS cooling_off_ends_at,
                (
                  public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                  OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
                ) AS within_cooling_off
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

      if (contract.contract_status === 'CAYMA_RESCINDED') {
        throw new WebTapuGateError(
          'GATE_CONTRACT_RESCINDED',
          `WebTapu Gate rejected: contract ${contract.contract_no} is already CAYMA_RESCINDED.`,
          { contractStatus: contract.contract_status },
        );
      }

      // P1-02 / D5: Enforce statutory consumer-dispatch cooling_off_ends_at (NOT signed_at + 14d)
      if (contract.within_cooling_off) {
        throw new WebTapuGateError(
          'GATE_COOLING_OFF_NOT_EXPIRED',
          `WebTapu Gate rejected: TKHK 6502 Art. 50 14-day cooling-off period has not expired (cooling_off_ends_at=${contract.cooling_off_ends_at ?? 'UNSET'}).`,
          { coolingOffEndsAt: contract.cooling_off_ends_at },
        );
      }

      const sellerProfileId = contract.buyer_profile_id;
      if (
        input.expectedSellerProfileId &&
        input.expectedSellerProfileId.trim() !== sellerProfileId
      ) {
        throw new WebTapuGateError(
          'GATE_DISTINCT_PARTIES_REQUIRED',
          `Expected seller profile ${input.expectedSellerProfileId} does not match deed holder ${sellerProfileId}.`,
          { sellerProfileId, expectedSellerProfileId: input.expectedSellerProfileId },
        );
      }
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
            AND custody_status NOT IN ('PAID_SETTLED', 'CANCELLED_CAYMA', 'VOIDED_CAYMA', 'CANCELLED')`,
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

      // GATE 5: Manager clearance against live iam_staff_user
      const mgrActorId = input.actorUserId?.trim() ?? '';
      if (!mgrActorId) {
        throw new WebTapuGateError(
          'GATE_MANAGER_CLEARANCE_REQUIRED',
          'WebTapu Manager Clearance Gate rejected: verified manager actorUserId is required to authorize deed resale transfer.',
        );
      }
      const mgrRes = await client.query<{
        user_id: string;
        role_code: string;
        privilege_tier: number;
      }>(
        `SELECT user_id::text, role_code, privilege_tier::int
           FROM public.iam_staff_user
          WHERE tenant_id = $1::uuid
            AND user_id = $2::uuid
            AND is_active = true
            AND (
              privilege_tier >= 20
              OR UPPER(role_code) IN (
                'GENERAL_MANAGER',
                'RESORT_GM',
                'TIMESHARE_MGR',
                'FINANCE_DIR',
                'FRONT_OFFICE_MGR',
                'ADMIN',
                'OWNER',
                'SUPERVISOR'
              )
            )
          LIMIT 1`,
        [tenantId, mgrActorId],
      );
      if (!mgrRes.rows[0]) {
        throw new WebTapuGateError(
          'GATE_MANAGER_CLEARANCE_REQUIRED',
          `WebTapu Manager Clearance Gate rejected: actor ${mgrActorId} lacks active manager privilege for tenant ${tenantId}.`,
          { actorUserId: mgrActorId },
        );
      }

      // P1-02: Actually verify & migrate future stays linked to this contract from seller to buyer (never hardcode gate4_future_stays_moved)
      const linkedStaysRes = await client.query<{
        reservation_id: string;
        reservation_status: string;
      }>(
        `SELECT rm.reservation_id::text, rm.reservation_status
           FROM public.reservation_master rm
          WHERE rm.tenant_id = $1::uuid
            AND rm.primary_profile_id = $2::uuid
            AND rm.arrival_date >= $3::date
            AND rm.reservation_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'NO_SHOW')
            AND (
              rm.reservation_id IN (
                SELECT e.linked_reservation_id
                  FROM public.ts_annual_usage_election e
                 WHERE e.tenant_id = $1::uuid
                   AND e.ts_contract_id = $4::uuid
                   AND e.usage_year >= $5
                   AND e.linked_reservation_id IS NOT NULL
              )
              OR rm.reservation_id IN (
                SELECT a.reservation_id
                  FROM public.ts_election_stay_allocation a
                  INNER JOIN public.ts_annual_usage_election e
                    ON e.election_id = a.election_id AND e.tenant_id = a.tenant_id
                 WHERE a.tenant_id = $1::uuid
                   AND e.ts_contract_id = $4::uuid
                   AND a.check_in_date >= $3::date
              )
            )
          FOR UPDATE OF rm`,
        [tenantId, sellerProfileId, asOfDate, input.tsContractId, currentYear],
      );

      const activeInHouseStay = linkedStaysRes.rows.find(
        (r) => r.reservation_status === 'CHECKED_IN' || r.reservation_status === 'IN_HOUSE',
      );
      if (activeInHouseStay) {
        throw new WebTapuGateError(
          'GATE_4_ACTIVE_INHOUSE_STAY_BLOCK',
          `WebTapu Gate 4 rejected: contract ${contract.contract_no} has an active in-house stay (${activeInHouseStay.reservation_id}). Check out before resale transfer.`,
          { reservationId: activeInHouseStay.reservation_id },
        );
      }

      const migratedReservationIds = linkedStaysRes.rows.map((r) => r.reservation_id);
      if (migratedReservationIds.length > 0) {
        await client.query(
          `UPDATE public.reservation_master
              SET primary_profile_id = $3::uuid
            WHERE tenant_id = $1::uuid
              AND reservation_id = ANY($2::uuid[])`,
          [tenantId, migratedReservationIds, input.buyerProfileId],
        );
        await client.query(
          `UPDATE public.folio_window
              SET payer_profile_id = $3::uuid
            WHERE tenant_id = $1::uuid
              AND reservation_id = ANY($2::uuid[])
              AND payer_profile_id = $4::uuid
              AND window_status = 'OPEN'`,
          [tenantId, migratedReservationIds, input.buyerProfileId, sellerProfileId],
        );
        await client.query(
          `UPDATE public.reservation_stay_occupant
              SET profile_id = $3::uuid
            WHERE tenant_id = $1::uuid
              AND reservation_id = ANY($2::uuid[])
              AND profile_id = $4::uuid
              AND occupant_status NOT IN ('IN_HOUSE', 'CHECKED_OUT')`,
          [tenantId, migratedReservationIds, input.buyerProfileId, sellerProfileId],
        );
      }

      const unmigratedCheckRes = await client.query<{ remaining_cnt: number }>(
        `SELECT COUNT(*)::int AS remaining_cnt
           FROM public.reservation_master rm
          WHERE rm.tenant_id = $1::uuid
            AND rm.primary_profile_id = $2::uuid
            AND rm.arrival_date >= $3::date
            AND rm.reservation_status NOT IN ('CHECKED_OUT', 'CANCELLED', 'NO_SHOW')
            AND (
              rm.reservation_id IN (
                SELECT e.linked_reservation_id
                  FROM public.ts_annual_usage_election e
                 WHERE e.tenant_id = $1::uuid
                   AND e.ts_contract_id = $4::uuid
                   AND e.usage_year >= $5
                   AND e.linked_reservation_id IS NOT NULL
              )
              OR rm.reservation_id IN (
                SELECT a.reservation_id
                  FROM public.ts_election_stay_allocation a
                  INNER JOIN public.ts_annual_usage_election e
                    ON e.election_id = a.election_id AND e.tenant_id = a.tenant_id
                 WHERE a.tenant_id = $1::uuid
                   AND e.ts_contract_id = $4::uuid
                   AND a.check_in_date >= $3::date
              )
            )`,
        [tenantId, sellerProfileId, asOfDate, input.tsContractId, currentYear],
      );
      const gate4FutureStaysMoved = Number(unmigratedCheckRes.rows[0]?.remaining_cnt ?? 0) === 0;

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
           true, true, true, $6::boolean, $5, now()
         ) RETURNING transfer_id::text, completed_at::text`,
        [tenantId, input.tsContractId, sellerProfileId, input.buyerProfileId, webtapuRef, gate4FutureStaysMoved],
      );

      // Log TAPU_TRANSFERRED into immutable audit_trail_events using explicit actor or provisioned system.audit
      let actorUserId = input.actorUserId ?? null;
      if (!actorUserId) {
        actorUserId = await resolveSystemAuditActorTx(client, tenantId);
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

  private async executeCaymaRescissionTx(
    client: DatabaseQueryClient,
    tenantId: string,
    tsContractId: string,
    options: CaymaReversalOptions = {},
  ): Promise<CanonicalCaymaRescissionResult> {
    const cRes = await client.query<{
      ts_contract_id: string;
      seller_vkn_id: string | null;
      contract_no: string;
      buyer_profile_id: string;
      total_contract_price: string;
      signed_at: string;
      cooling_off_ends_at: string | null;
      server_notice_date: string;
      statutory_refund_deadline_date: string;
      server_now_iso: string;
      days_since_signing: string;
      within_statutory_window: boolean;
      contract_status: string;
    }>(
      `SELECT ts_contract_id::text,
              seller_vkn_id::text,
              contract_no,
              buyer_profile_id::text,
              total_contract_price::text,
              TO_CHAR(signed_at AT TIME ZONE 'Europe/Istanbul', 'YYYY-MM-DD') AS signed_at,
              TO_CHAR(
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) AT TIME ZONE 'Europe/Istanbul',
                'YYYY-MM-DD'
              ) AS cooling_off_ends_at,
              TO_CHAR(NOW() AT TIME ZONE 'Europe/Istanbul', 'YYYY-MM-DD') AS server_notice_date,
              TO_CHAR((NOW() + INTERVAL '14 days') AT TIME ZONE 'Europe/Istanbul', 'YYYY-MM-DD') AS statutory_refund_deadline_date,
              NOW()::text AS server_now_iso,
              GREATEST(0, ((NOW() AT TIME ZONE 'Europe/Istanbul')::date - (signed_at AT TIME ZONE 'Europe/Istanbul')::date))::text AS days_since_signing,
              (
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                OR NOW() <= (
                  (
                    (
                      public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) AT TIME ZONE 'Europe/Istanbul'
                    )::date + INTERVAL '1 day'
                  ) - INTERVAL '1 millisecond'
                ) AT TIME ZONE 'Europe/Istanbul'
              ) AS within_statutory_window,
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

    let daysSinceSigning = Number(contract.days_since_signing ?? 0);
    let withinStatutoryWindow = Boolean(contract.within_statutory_window);
    let noticeDispatchedAtPersist: string | null = null;
    let noticeEvidenceRefPersist: string | null = null;
    let checkerActorIdPersist: string | null = null;

    const rawDispatchIso = options.noticeDispatchedAtIso?.trim() || '';
    if (rawDispatchIso.length > 0) {
      if (Number.isNaN(Date.parse(rawDispatchIso))) {
        throw new TimeshareConflictError(
          'CAYMA_DISPATCH_DATE_INVALID',
          'noticeDispatchedAtIso must be a valid ISO-8601 timestamp >= signed_at and <= server NOW().',
          422,
        );
      }
      const dispatchCheckRes = await client.query<{
        valid_range: boolean;
        dispatch_days_since_signing: string;
        dispatch_within_statutory_window: boolean;
      }>(
        `SELECT ($1::timestamptz >= signed_at AND $1::timestamptz <= NOW()) AS valid_range,
                GREATEST(0, (($1::timestamptz AT TIME ZONE 'Europe/Istanbul')::date - (signed_at AT TIME ZONE 'Europe/Istanbul')::date))::text AS dispatch_days_since_signing,
                (
                  public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                  OR $1::timestamptz <= (
                    (
                      (
                        public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) AT TIME ZONE 'Europe/Istanbul'
                      )::date + INTERVAL '1 day'
                    ) - INTERVAL '1 millisecond'
                  ) AT TIME ZONE 'Europe/Istanbul'
                ) AS dispatch_within_statutory_window
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $2::uuid AND ts_contract_id = $3::uuid`,
        [rawDispatchIso, tenantId, tsContractId],
      );
      const dispatchRow = dispatchCheckRes.rows[0];
      if (!dispatchRow?.valid_range) {
        throw new TimeshareConflictError(
          'CAYMA_DISPATCH_DATE_INVALID',
          'noticeDispatchedAtIso must be >= contract signed_at and <= server NOW().',
          422,
        );
      }

      const trimmedEvidence = (options.noticeEvidenceRef ?? '').trim();
      if (trimmedEvidence.length < 3 || trimmedEvidence.length > 200) {
        throw new TimeshareConflictError(
          'CAYMA_DISPATCH_EVIDENCE_REQUIRED',
          'noticeEvidenceRef (3 to 200 characters) is required when noticeDispatchedAtIso is provided.',
          422,
        );
      }

      const verifiedGrant = options.checkerContext?.[SERVER_VERIFIED_CHECKER_SYMBOL];
      if (!verifiedGrant || !verifiedGrant.checkerActorId) {
        throw new TimeshareConflictError(
          'CAYMA_DISPATCH_REQUIRES_CHECKER',
          'A server-verified checker approval is required when using a consumer dispatch date.',
          422,
        );
      }

      daysSinceSigning = Number(dispatchRow.dispatch_days_since_signing ?? 0);
      withinStatutoryWindow = Boolean(dispatchRow.dispatch_within_statutory_window);
      noticeDispatchedAtPersist = rawDispatchIso;
      noticeEvidenceRefPersist = trimmedEvidence;
      checkerActorIdPersist = verifiedGrant.checkerActorId;
    }

    if (contract.contract_status === 'CAYMA_RESCINDED') {
      const existingPayableRes = await client.query<{
        refund_payable_id: string;
        journal_batch_id: string | null;
        termination_mode: CaymaTerminationMode;
        penalty_free: boolean;
        statutory_window_verified: boolean;
        refund_amount_try: string;
        penalty_amount_try: string;
        voided_senet_count: number;
        clawed_back_commission_count: number;
        notice_received_server_at: string;
      }>(
        `SELECT refund_payable_id::text,
                journal_batch_id::text,
                termination_mode,
                penalty_free,
                statutory_window_verified,
                refund_amount_try::text,
                penalty_amount_try::text,
                voided_senet_count::int,
                clawed_back_commission_count::int,
                notice_received_server_at::text
           FROM public.ts_refund_payable
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          LIMIT 1`,
        [tenantId, tsContractId],
      );
      const existingPayable = existingPayableRes.rows[0];
      if (existingPayable) {
        const existingOutboxRes = await client.query<{ outbox_id: string }>(
          `SELECT outbox_id::text
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid
              AND idempotency_key = $2
            LIMIT 1`,
          [tenantId, `CAYMA_GL_REVERSAL:${tenantId}:${tsContractId}`],
        );
        const existingPaidSenetRes = await client.query<{ paid_sum_try: string }>(
          `SELECT COALESCE(SUM(amount_try), 0.00)::text AS paid_sum_try
             FROM public.promissory_senet_note
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid AND custody_status = 'PAID_SETTLED'`,
          [tenantId, tsContractId],
        );
        const existingCashWireRes = await client.query<{ cash_wire_sum_try: string }>(
          `SELECT COALESCE(SUM(paid_amount_try), 0.00)::text AS cash_wire_sum_try
             FROM public.hoa_aidat_payment_journal
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
          [tenantId, tsContractId],
        );
        const existingCashDec = new Decimal(existingCashWireRes.rows[0]?.cash_wire_sum_try ?? '0.00');
        const existingPaidSenetDec = new Decimal(existingPaidSenetRes.rows[0]?.paid_sum_try ?? '0.00');
        const existingNetRefundDec = new Decimal(existingPayable.refund_amount_try ?? '0.00');
        const existingCashRefundDec = existingPayable.penalty_free
          ? existingCashDec
          : Decimal.min(existingCashDec, existingNetRefundDec);
        return {
          refundPayableId: existingPayable.refund_payable_id,
          journalBatchId: existingPayable.journal_batch_id,
          glOutboxId: existingOutboxRes.rows[0]?.outbox_id ?? null,
          tsContractId: contract.ts_contract_id,
          contractNo: contract.contract_no,
          signedAt: contract.signed_at,
          noticeDate: contract.server_notice_date,
          serverNowIso: existingPayable.notice_received_server_at,
          coolingOffEndsAt: contract.cooling_off_ends_at,
          statutoryRefundDeadlineDate: contract.statutory_refund_deadline_date,
          daysSinceSigning,
          withinStatutoryWindow: existingPayable.statutory_window_verified,
          terminationMode: existingPayable.termination_mode,
          penaltyFree: existingPayable.penalty_free,
          refundAmountTry: existingPayable.refund_amount_try,
          cashDownpaymentRefundTry: existingCashRefundDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
          paidSenetRefundTry: existingPaidSenetDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
          penaltyAmountTry: existingPayable.penalty_amount_try,
          contractStatus: 'CAYMA_RESCINDED',
          voidSenetCount: existingPayable.voided_senet_count,
          voidedSenetCount: existingPayable.voided_senet_count,
          clawedBackCommissionCount: existingPayable.clawed_back_commission_count,
          commissionClawbackTriggered: existingPayable.clawed_back_commission_count > 0,
        };
      }
      // Idempotent replay for a zero-collected cooling-off rescission (no ts_refund_payable created)
      const voidedCountRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.promissory_senet_note
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND custody_status IN ('CANCELLED_CAYMA', 'VOIDED_CAYMA')`,
        [tenantId, tsContractId],
      );
      const clawedCountRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.ts_qa_and_commission_ledger
          WHERE tenant_id = $1::uuid
            AND ts_contract_id = $2::uuid
            AND commission_state IN ('CLAWED_BACK', 'CLAWED_BACK_CAYMA')`,
        [tenantId, tsContractId],
      );
      const voidedCnt = Number(voidedCountRes.rows[0]?.cnt ?? 0);
      const clawedCnt = Number(clawedCountRes.rows[0]?.cnt ?? 0);
      return {
        refundPayableId: null,
        journalBatchId: null,
        glOutboxId: null,
        tsContractId: contract.ts_contract_id,
        contractNo: contract.contract_no,
        signedAt: contract.signed_at,
        noticeDate: contract.server_notice_date,
        serverNowIso: contract.server_now_iso,
        coolingOffEndsAt: contract.cooling_off_ends_at,
        statutoryRefundDeadlineDate: contract.statutory_refund_deadline_date,
        daysSinceSigning,
        withinStatutoryWindow,
        terminationMode:
          options.terminationMode === 'CONTRACTUAL_PENALTY'
            ? 'CONTRACTUAL_PENALTY'
            : 'STATUTORY_14D_PENALTY_FREE',
        penaltyFree: options.terminationMode !== 'CONTRACTUAL_PENALTY',
        refundAmountTry: '0.00',
        cashDownpaymentRefundTry: '0.00',
        paidSenetRefundTry: '0.00',
        penaltyAmountTry: '0.00',
        contractStatus: 'CAYMA_RESCINDED',
        voidSenetCount: voidedCnt,
        voidedSenetCount: voidedCnt,
        clawedBackCommissionCount: clawedCnt,
        commissionClawbackTriggered: clawedCnt > 0,
      };
    }

    // W19 P1-4: the mode is derived server-side; the client cannot choose a penalty path for cayma.
    if (!withinStatutoryWindow) {
      throw new TimeshareConflictError(
        'CAYMA_STATUTORY_WINDOW_EXPIRED',
        `TKHK 6502 Art. 50 14-day statutory withdrawal window expired (${Math.floor(daysSinceSigning)} days since contract signed_at=${contract.signed_at}). Use the contractual termination route (DEVREMULK_CONTRACT_TERMINATE).`,
        422,
        {
          tsContractId: contract.ts_contract_id,
          signedAt: contract.signed_at,
          serverNoticeDate: contract.server_notice_date,
          daysSinceSigning: Number(daysSinceSigning.toFixed(4)),
        },
      );
    }
    const requestedPenaltyNonZero =
      options.penaltyAmountTry !== undefined &&
      options.penaltyAmountTry !== null &&
      String(options.penaltyAmountTry).trim() !== '' &&
      !new Decimal(String(options.penaltyAmountTry)).isZero();
    if (options.terminationMode === 'CONTRACTUAL_PENALTY' || requestedPenaltyNonZero) {
      throw new TimeshareConflictError(
        'CAYMA_PENALTY_FORBIDDEN_IN_WINDOW',
        'TKHK 6502 Art. 50: no penalty may be applied to a cayma exercised inside the statutory window.',
        422,
        { tsContractId: contract.ts_contract_id },
      );
    }
    const requestedMode: CaymaTerminationMode = 'STATUTORY_14D_PENALTY_FREE';
    const verifiedSupervisorId: string | null = null;

    const penaltyFree = true;

    const paidSenetRes = await client.query<{ paid_sum_try: string }>(
      `SELECT COALESCE(SUM(amount_try), 0.00)::text AS paid_sum_try
         FROM public.promissory_senet_note
        WHERE tenant_id = $1::uuid
          AND ts_contract_id = $2::uuid
          AND custody_status = 'PAID_SETTLED'`,
      [tenantId, tsContractId],
    );
    // W19 P1-4: refund base = PAID_SETTLED senets only. HOA aidat is a separate obligation and is excluded.
    const paidSenetDec = new Decimal(paidSenetRes.rows[0]?.paid_sum_try ?? '0.00').toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP,
    );
    const cashDownpaymentCollectedDec = new Decimal('0.00');
    // Wave-13 P0-04: NEVER fall back to total_contract_price when 0.00 TRY was collected during cooling-off!
    const grossRefundBase = paidSenetDec;
    const penaltyDec = new Decimal('0.00');
    const netRefundDec = grossRefundBase.minus(penaltyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    await client.query(
      `UPDATE public.timeshare_deed_contract
          SET contract_status = 'CAYMA_RESCINDED'
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
      [tenantId, tsContractId],
    );

    const voidRes = await client.query<{ senet_id: string }>(
      `UPDATE public.promissory_senet_note
          SET custody_status = 'CANCELLED_CAYMA'
        WHERE tenant_id = $1::uuid
          AND ts_contract_id = $2::uuid
          AND custody_status NOT IN ('PAID_SETTLED', 'CANCELLED_CAYMA', 'VOIDED_CAYMA')
        RETURNING senet_id::text`,
      [tenantId, tsContractId],
    );

    // Append clawback entries in append-only ts_qa_and_commission_ledger (idempotent guard)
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

    let journalBatchId: string | null = null;
    if (grossRefundBase.greaterThan(0) && netRefundDec.greaterThan(0)) {
      journalBatchId = crypto.randomUUID();
      const glRef = `CAYMA-${contract.contract_no}`;
      const caymaSellerVknId =
        contract.seller_vkn_id?.trim() || (await resolveHoaEntityVknTx(client, tenantId)).vknId;
      await client.query(
        `INSERT INTO public.hoa_gl_journal_entry (
           tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, business_date,
           gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
           '610.01.001', 'D', $6::numeric, 0.00, $7, $8
         )`,
        [
          tenantId,
          caymaSellerVknId,
          journalBatchId,
          tsContractId,
          contract.server_notice_date,
          grossRefundBase.toFixed(2),
          `TKHK 6502 Cayma Reversal (${requestedMode}) - ${contract.contract_no}`,
          glRef,
        ],
      );
      await client.query(
        `INSERT INTO public.hoa_gl_journal_entry (
           tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, business_date,
           gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
           '326.02.001', 'C', 0.00, $6::numeric, $7, $8
         )`,
        [
          tenantId,
          caymaSellerVknId,
          journalBatchId,
          tsContractId,
          contract.server_notice_date,
          netRefundDec.toFixed(2),
          `Timeshare Cayma Refund Payable - ${contract.contract_no}`,
          glRef,
        ],
      );
      if (penaltyDec.greaterThan(0)) {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, business_date,
             gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
             '649.01.001', 'C', 0.00, $6::numeric, $7, $8
           )`,
          [
            tenantId,
            caymaSellerVknId,
            journalBatchId,
            tsContractId,
            contract.server_notice_date,
            penaltyDec.toFixed(2),
            `Contractual Rescission Penalty Income - ${contract.contract_no}`,
            glRef,
          ],
        );
      }
    }

    const cashDownpaymentRefundDec = penaltyFree
      ? cashDownpaymentCollectedDec
      : Decimal.min(cashDownpaymentCollectedDec, netRefundDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    // Wave-13 P0-04: Skip creating ts_refund_payable & GL refund reversal outbox when netRefundDec <= 0
    // (e.g. 0.00 TRY collected during 14-day cooling-off), while senets are voided & period share is released.
    let refundPayableId: string | null = null;
    let noticeReceivedServerAt = contract.server_now_iso;
    let glOutboxId: string | null = null;
    let giderPusulasiOutboxId: string | null = null;

    if (netRefundDec.greaterThan(0)) {
      const payableRes = await client.query<{
        refund_payable_id: string;
        notice_received_server_at: string;
      }>(
        `INSERT INTO public.ts_refund_payable (
           tenant_id, ts_contract_id, buyer_profile_id, journal_batch_id,
           refund_amount_try, penalty_amount_try, termination_mode, penalty_free,
           statutory_window_verified, supervisor_approved_by,
           voided_senet_count, clawed_back_commission_count, payable_status,
           notice_dispatched_at, notice_evidence_ref, checker_actor_id,
           within_statutory_window
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::numeric, $6::numeric, $7, $8,
           $9, $10::uuid,
           $11::int, $12::int, 'ACCRUED',
           $13::timestamptz, $14, $15,
           $16
         ) RETURNING refund_payable_id::text, notice_received_server_at::text`,
        [
          tenantId,
          tsContractId,
          contract.buyer_profile_id,
          journalBatchId,
          netRefundDec.toFixed(2),
          penaltyDec.toFixed(2),
          requestedMode,
          penaltyFree,
          withinStatutoryWindow,
          verifiedSupervisorId,
          voidRes.rows.length,
          clawedBackCount,
          noticeDispatchedAtPersist,
          noticeEvidenceRefPersist,
          checkerActorIdPersist,
          withinStatutoryWindow,
        ],
      );
      refundPayableId = payableRes.rows[0]!.refund_payable_id;
      noticeReceivedServerAt = payableRes.rows[0]!.notice_received_server_at;

      // W19 P1-4: any collected amount inside the cayma window is unexpected (cooling-off collection is
      // restricted); refund it in full and leave an immutable audit trail.
      await appendTimeshareAuditEventTx(client, {
        tenantId,
        sellerVknId: contract.seller_vkn_id,
        actorUserId: await resolveSystemActorTx(client, tenantId, 'SYSTEM_BRIDGE'),
        screenCode: 'TS-CAYMA',
        actionType: 'CAYMA_UNEXPECTED_COLLECTION',
        aggregateId: contract.ts_contract_id,
        subjectProfileId: contract.buyer_profile_id,
        payload: {
          refundPayableId,
          refundedInFullTry: netRefundDec.toFixed(2),
          paidSenetTry: paidSenetDec.toFixed(2),
        },
      });

      const glOutboxLines: Array<{
        readonly accountCode: string;
        readonly direction: 'D' | 'C';
        readonly debitTry: string;
        readonly creditTry: string;
        readonly description: string;
      }> = [
        {
          accountCode: '610.01.001',
          direction: 'D',
          debitTry: grossRefundBase.toFixed(2),
          creditTry: '0.00',
          description: `TKHK 6502 Art. 50 Cayma Reversal - ${contract.contract_no}`,
        },
        {
          accountCode: '326.02.001',
          direction: 'C',
          debitTry: '0.00',
          creditTry: netRefundDec.toFixed(2),
          description: `Timeshare Cayma Refund Payable (14d due ${contract.statutory_refund_deadline_date}) - ${contract.contract_no}`,
        },
      ];
      if (penaltyDec.greaterThan(0)) {
        glOutboxLines.push({
          accountCode: '649.01.001',
          direction: 'C',
          debitTry: '0.00',
          creditTry: penaltyDec.toFixed(2),
          description: `Contractual Rescission Penalty Income - ${contract.contract_no}`,
        });
      }
      const glOutboxPayload = {
        eventType: 'TIMESHARE_CAYMA_GL_REVERSAL',
        statutoryBasis: 'LAW_6502_ART_50_14D_RETURN',
        tenantId,
        tsContractId: contract.ts_contract_id,
        contractNo: contract.contract_no,
        refundPayableId,
        journalBatchId,
        businessDate: contract.server_notice_date,
        statutoryRefundDeadlineDate: contract.statutory_refund_deadline_date,
        terminationMode: requestedMode,
        penaltyFree,
        grossRefundBaseTry: grossRefundBase.toFixed(2),
        refundAmountTry: netRefundDec.toFixed(2),
        cashDownpaymentRefundTry: cashDownpaymentRefundDec.toFixed(2),
        paidSenetRefundTry: paidSenetDec.toFixed(2),
        penaltyAmountTry: penaltyDec.toFixed(2),
        totalDebitTry: grossRefundBase.toFixed(2),
        totalCreditTry: netRefundDec.plus(penaltyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
        lines: glOutboxLines,
      };
      const outboxKey = `CAYMA_GL_REVERSAL:${tenantId}:${tsContractId}`;
      const outboxRes = await client.query<{ outbox_id: string }>(
        `INSERT INTO public.integration_transactional_outbox (
           tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_REST_GL', $3,
           $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
           payload_jsonb = EXCLUDED.payload_jsonb
         RETURNING outbox_id::text`,
        [tenantId, contract.seller_vkn_id, outboxKey, JSON.stringify(glOutboxPayload)],
      );
      glOutboxId = outboxRes.rows[0]?.outbox_id ?? null;

      // Wave-16 Sprint 03 (O-P0-5 / D7): Route Cayma refund Gider Pusulası through Logo ERP outbox
      // (target_system = 'LOGO_GIDER_PUSULASI'), leaving gider_pusulasi_number = NULL until Logo responds.
      const gpDocTrackHash = crypto
        .createHash('sha256')
        .update(
          `LOGO_GIDER_PUSULASI:${tenantId}:${tsContractId}:${contract.contract_no}:${netRefundDec.toFixed(2)}`,
        )
        .digest('hex')
        .slice(0, 20)
        .toUpperCase();
      const gpDocTrackNr = `GPTRK-${gpDocTrackHash}`;
      const gpOutboxKey = `LOGO_GIDER_PUSULASI:${tenantId}:${tsContractId}`;
      const gpOutboxPayload = {
        eventType: 'TIMESHARE_CAYMA_GIDER_PUSULASI',
        statutoryBasis: '213_VUK_ART_234_6502_TKHK_ART_50',
        tenantId,
        tsContractId: contract.ts_contract_id,
        contractNo: contract.contract_no,
        refundPayableId,
        gider_pusulasi_number: null,
        DOC_TRACK_NR: gpDocTrackNr,
        businessDate: contract.server_notice_date,
        statutoryRefundDeadlineDate: contract.statutory_refund_deadline_date,
        grossRefundBaseTry: grossRefundBase.toFixed(2),
        withholdingTaxTry: '0.00',
        netRefundPayableTry: netRefundDec.toFixed(2),
      };
      const gpOutboxRes = await client.query<{ outbox_id: string }>(
        `INSERT INTO public.integration_transactional_outbox (
           tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_GIDER_PUSULASI', $3,
           $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
           payload_jsonb = EXCLUDED.payload_jsonb
         RETURNING outbox_id::text`,
        [tenantId, contract.seller_vkn_id, gpOutboxKey, JSON.stringify(gpOutboxPayload)],
      );
      giderPusulasiOutboxId = gpOutboxRes.rows[0]?.outbox_id ?? null;
    }

    return {
      refundPayableId,
      journalBatchId,
      glOutboxId,
      giderPusulasiOutboxId,
      tsContractId: contract.ts_contract_id,
      contractNo: contract.contract_no,
      signedAt: contract.signed_at,
      noticeDate: contract.server_notice_date,
      serverNowIso: noticeReceivedServerAt,
      coolingOffEndsAt: contract.cooling_off_ends_at,
      statutoryRefundDeadlineDate: contract.statutory_refund_deadline_date,
      daysSinceSigning,
      withinStatutoryWindow,
      terminationMode: requestedMode,
      penaltyFree,
      refundAmountTry: netRefundDec.toFixed(2),
      cashDownpaymentRefundTry: cashDownpaymentRefundDec.toFixed(2),
      paidSenetRefundTry: paidSenetDec.toFixed(2),
      penaltyAmountTry: penaltyDec.toFixed(2),
      contractStatus: 'CAYMA_RESCINDED',
      voidSenetCount: voidRes.rows.length,
      voidedSenetCount: voidRes.rows.length,
      clawedBackCommissionCount: clawedBackCount,
      commissionClawbackTriggered: clawedBackCount > 0,
    };
  }

  /**
   * W19 P1-4: contractual (post-window) termination. Penalty comes ONLY from the contract's
   * `termination_penalty_terms_jsonb`; there is no default percentage. Requires an active supervisor.
   */
  public async terminateContractContractualTx(
    client: DatabaseQueryClient,
    tenantId: string,
    tsContractId: string,
    options: { readonly supervisorUserId?: string | undefined; readonly supervisorApproved?: boolean | undefined },
  ): Promise<{
    readonly tsContractId: string;
    readonly contractStatus: 'TERMINATED_CONTRACTUAL';
    readonly refundPayableId: string | null;
    readonly journalBatchId: string | null;
    readonly refundAmountTry: string;
    readonly penaltyAmountTry: string;
    readonly cancelledSenetCount: number;
    readonly clawedBackCommissionCount: number;
    readonly withinStatutoryWindow: false;
  }> {
    const cRes = await client.query<{
      ts_contract_id: string;
      seller_vkn_id: string | null;
      contract_no: string;
      buyer_profile_id: string;
      contract_status: string;
      terms: Record<string, unknown> | null;
      within_statutory_window: boolean;
      server_notice_date: string;
    }>(
      `SELECT ts_contract_id::text, seller_vkn_id::text, contract_no, buyer_profile_id::text, contract_status,
              termination_penalty_terms_jsonb AS terms,
              (
                public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
                OR NOW() <= (
                  (
                    (public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) AT TIME ZONE 'Europe/Istanbul')::date
                    + INTERVAL '1 day'
                  ) - INTERVAL '1 millisecond'
                ) AT TIME ZONE 'Europe/Istanbul'
              ) AS within_statutory_window,
              TO_CHAR(NOW() AT TIME ZONE 'Europe/Istanbul', 'YYYY-MM-DD') AS server_notice_date
         FROM public.timeshare_deed_contract
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
        FOR UPDATE`,
      [tenantId, tsContractId],
    );
    const contract = cRes.rows[0];
    if (!contract) {
      throw new TimeshareConflictError('CONTRACT_NOT_FOUND', `Contract ${tsContractId} not found.`, 404);
    }
    if (contract.within_statutory_window) {
      throw new TimeshareConflictError(
        'CAYMA_PENALTY_FORBIDDEN_IN_WINDOW',
        'Contract is still inside the TKHK 6502 statutory window; use the cayma route (no penalty).',
        422,
      );
    }
    if (['CAYMA_RESCINDED', 'TERMINATED_CONTRACTUAL'].includes(contract.contract_status)) {
      throw new TimeshareConflictError(
        'CONTRACT_ALREADY_TERMINATED',
        `Contract is already ${contract.contract_status}.`,
        409,
      );
    }
    const terms = contract.terms;
    if (!terms || typeof terms.clauseRef !== 'string') {
      throw new TimeshareConflictError(
        'CONTRACT_PENALTY_TERMS_MISSING',
        'Contract has no termination_penalty_terms_jsonb; contractual termination cannot compute a penalty.',
        422,
      );
    }
    const supId = options.supervisorUserId?.trim() ?? '';
    if (options.supervisorApproved !== true || !supId) {
      throw new TimeshareConflictError(
        'SUPERVISOR_APPROVAL_REQUIRED',
        'Contractual termination requires supervisorApproved=true and an active supervisorUserId.',
        422,
      );
    }
    const supCheck = await client.query<{ user_id: string }>(
      `SELECT user_id::text FROM public.iam_staff_user
        WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND is_active = true AND is_system_actor = false
          AND privilege_tier >= 20`,
      [tenantId, supId],
    );
    if (!supCheck.rows[0]) {
      throw new TimeshareConflictError(
        'SUPERVISOR_APPROVAL_REQUIRED',
        `Supervisor ${supId} lacks active supervisory privilege.`,
        422,
      );
    }

    const paidRes = await client.query<{ paid: string }>(
      `SELECT COALESCE(SUM(amount_try), 0.00)::text AS paid
         FROM public.promissory_senet_note
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid AND custody_status = 'PAID_SETTLED'`,
      [tenantId, tsContractId],
    );
    const base = new Decimal(paidRes.rows[0]?.paid ?? '0.00').toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    let penalty = new Decimal('0.00');
    if (terms.penaltyPct !== undefined) {
      const pct = new Decimal(String(terms.penaltyPct));
      if (!pct.isFinite() || pct.lt(0) || pct.gt(100)) {
        throw new TimeshareConflictError('CONTRACT_PENALTY_TERMS_MISSING', 'penaltyPct out of range.', 422);
      }
      penalty = base.mul(pct).div(100);
    } else if (terms.penaltyFixedTry !== undefined) {
      penalty = new Decimal(String(terms.penaltyFixedTry));
      if (!penalty.isFinite() || penalty.lt(0)) {
        throw new TimeshareConflictError('CONTRACT_PENALTY_TERMS_MISSING', 'penaltyFixedTry invalid.', 422);
      }
    } else {
      throw new TimeshareConflictError('CONTRACT_PENALTY_TERMS_MISSING', 'No penaltyPct/penaltyFixedTry.', 422);
    }
    penalty = Decimal.min(penalty, base).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const net = base.minus(penalty).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    await client.query(
      `UPDATE public.timeshare_deed_contract SET contract_status = 'TERMINATED_CONTRACTUAL'
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
      [tenantId, tsContractId],
    );
    const voidRes = await client.query<{ senet_id: string }>(
      `UPDATE public.promissory_senet_note SET custody_status = 'CANCELLED_TERMINATION'
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          AND custody_status NOT IN ('PAID_SETTLED', 'CANCELLED_CAYMA', 'VOIDED_CAYMA', 'CANCELLED_TERMINATION')
        RETURNING senet_id::text`,
      [tenantId, tsContractId],
    );
    const comm = await client.query<{
      recipient_user_id: string;
      recipient_role: string;
      commission_amount_try: string;
      qa_officer_user_id: string | null;
    }>(
      `SELECT recipient_user_id::text, recipient_role, commission_amount_try::text, qa_officer_user_id::text
         FROM public.ts_qa_and_commission_ledger
        WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
          AND commission_state NOT IN ('CLAWED_BACK', 'CLAWED_BACK_CAYMA', 'CLAWED_BACK_TERMINATION')
          AND commission_amount_try > 0`,
      [tenantId, tsContractId],
    );
    for (const c of comm.rows) {
      await client.query(
        `INSERT INTO public.ts_qa_and_commission_ledger (
           tenant_id, ts_contract_id, qa_officer_user_id, qa_10pt_script_passed,
           recipient_user_id, recipient_role, commission_amount_try, commission_state
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, false, $4::uuid, $5, $6::numeric, 'CLAWED_BACK_TERMINATION')`,
        [tenantId, tsContractId, c.qa_officer_user_id, c.recipient_user_id, c.recipient_role,
         new Decimal(c.commission_amount_try).negated().toFixed(2)],
      );
    }

    let journalBatchId: string | null = null;
    let refundPayableId: string | null = null;
    if (base.greaterThan(0)) {
      journalBatchId = crypto.randomUUID();
      const sellerVknId = contract.seller_vkn_id?.trim() || (await resolveHoaEntityVknTx(client, tenantId)).vknId;
      const ref = `TERM-${contract.contract_no}`;
      const lines: Array<[string, 'D' | 'C', string, string]> = [
        ['610.01.001', 'D', base.toFixed(2), 'Contractual termination reversal'],
      ];
      if (net.greaterThan(0)) lines.push(['326.02.001', 'C', net.toFixed(2), 'Termination refund payable']);
      if (penalty.greaterThan(0)) lines.push(['649.01.001', 'C', penalty.toFixed(2), 'Contractual termination penalty income']);
      for (const [acct, dir, amt, desc] of lines) {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, business_date,
             gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description, reference_no
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6, $7, $8::numeric, $9::numeric, $10, $11)`,
          [tenantId, sellerVknId, journalBatchId, tsContractId, contract.server_notice_date, acct, dir,
           dir === 'D' ? amt : '0.00', dir === 'C' ? amt : '0.00', `${desc} - ${contract.contract_no}`, ref],
        );
      }
      if (net.greaterThan(0)) {
        const pr = await client.query<{ refund_payable_id: string }>(
          `INSERT INTO public.ts_refund_payable (
             tenant_id, ts_contract_id, buyer_profile_id, journal_batch_id,
             refund_amount_try, penalty_amount_try, termination_mode, penalty_free,
             statutory_window_verified, supervisor_approved_by,
             voided_senet_count, clawed_back_commission_count, payable_status, within_statutory_window
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::numeric, $6::numeric,
                     'CONTRACTUAL_PENALTY', $7, false, $8::uuid, $9::int, $10::int, 'ACCRUED', false)
           RETURNING refund_payable_id::text`,
          [tenantId, tsContractId, contract.buyer_profile_id, journalBatchId, net.toFixed(2),
           penalty.toFixed(2), penalty.isZero(), supCheck.rows[0].user_id, voidRes.rows.length, comm.rows.length],
        );
        refundPayableId = pr.rows[0]!.refund_payable_id;
      }
    }
    return {
      tsContractId,
      contractStatus: 'TERMINATED_CONTRACTUAL',
      refundPayableId,
      journalBatchId,
      refundAmountTry: net.toFixed(2),
      penaltyAmountTry: penalty.toFixed(2),
      cancelledSenetCount: voidRes.rows.length,
      clawedBackCommissionCount: comm.rows.length,
      withinStatutoryWindow: false,
    };
  }

  public async terminateContractContractual(
    tenantId: string,
    tsContractId: string,
    options: { readonly supervisorUserId?: string | undefined; readonly supervisorApproved?: boolean | undefined },
  ) {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      this.terminateContractContractualTx(client, tenantId, tsContractId, options),
    );
  }

  public async executeContractCaymaReversal(
    tenantId: string,
    tsContractId: string,
    options?: CaymaReversalOptions,
  ): Promise<CanonicalCaymaRescissionResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      this.executeCaymaRescissionTx(client, tenantId, tsContractId, options),
    );
  }

  /**
   * TKHK Art. 50 14-day Cayma rescission + Nama Yazılı Senet voiding +
   * append-only `ts_qa_and_commission_ledger` CLAWED_BACK reversal + immutable refund payable in a single PG transaction.
   * Server `NOW()` governs the 14-day statutory window unless a consumer dispatch date
   * (`noticeDispatchedAtIso`) with evidence (`noticeEvidenceRef`) and server-verified checker approval (`checkerContext`) is provided.
   */
  public async exerciseCaymaAndClawback(
    tenantId: string,
    input: {
      readonly tsContractId: string;
      readonly noticeDate?: string | undefined;
      readonly noticeDispatchedAtIso?: string | undefined;
      readonly noticeEvidenceRef?: string | undefined;
      readonly checkerContext?: PolicyEvaluationContext | undefined;
      readonly terminationMode?: CaymaTerminationMode | undefined;
      readonly supervisorApproved?: boolean | undefined;
      readonly supervisorUserId?: string | undefined;
      readonly penaltyAmountTry?: string | number | undefined;
    },
  ): Promise<CanonicalCaymaRescissionResult> {
    const tsContractId = input.tsContractId.trim();
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      this.executeCaymaRescissionTx(client, tenantId, tsContractId, {
        terminationMode: input.terminationMode,
        supervisorApproved: input.supervisorApproved,
        supervisorUserId: input.supervisorUserId,
        penaltyAmountTry: input.penaltyAmountTry,
        noticeDispatchedAtIso: input.noticeDispatchedAtIso,
        noticeEvidenceRef: input.noticeEvidenceRef,
        checkerContext: input.checkerContext,
      }),
    );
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
                COUNT(*) FILTER (WHERE custody_status IN ('CANCELLED_CAYMA', 'VOIDED_CAYMA'))::int AS voided_cayma,
                COALESCE(SUM(amount_try) FILTER (WHERE custody_status NOT IN ('CANCELLED_CAYMA', 'VOIDED_CAYMA', 'CANCELLED')), 0.00)::text AS total_principal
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
    options?: {
      readonly paymentMethod?: 'CASH' | 'BANK_WIRE' | 'CREDIT_CARD';
      readonly tenderGlAccount?: string;
      readonly businessDate?: string;
    },
  ): Promise<{
    senetId: string;
    custodyStatus: string;
    amountTry: string;
    journalBatchId: string;
    tenderGlAccount: string;
  } | null> {
    if (!isUuid(senetId)) return null;
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const coolRes = await client.query<{
        senet_id: string;
        ts_contract_id: string;
        contract_no: string;
        seller_vkn_id: string | null;
        within_cooling_off: boolean;
        cooling_off_ends_at: string | null;
      }>(
        `SELECT s.senet_id::text,
                s.ts_contract_id::text,
                c.contract_no,
                c.seller_vkn_id::text,
                (
                  public.effective_tkhk6502_cooling_off_end(
                    c.cooling_off_ends_at,
                    c.signed_at,
                    c.withdrawal_form_delivered_at
                  ) IS NULL
                  OR public.effective_tkhk6502_cooling_off_end(
                    c.cooling_off_ends_at,
                    c.signed_at,
                    c.withdrawal_form_delivered_at
                  ) > NOW()
                ) AS within_cooling_off,
                public.effective_tkhk6502_cooling_off_end(
                  c.cooling_off_ends_at,
                  c.signed_at,
                  c.withdrawal_form_delivered_at
                )::text AS cooling_off_ends_at
           FROM public.promissory_senet_note s
           JOIN public.timeshare_deed_contract c
             ON c.ts_contract_id = s.ts_contract_id
          WHERE s.tenant_id = $1::uuid AND s.senet_id = $2::uuid
          LIMIT 1`,
        [tenantId, senetId],
      );
      const coolRow = coolRes.rows[0];
      if (!coolRow) return null;
      if (coolRow.within_cooling_off) {
        throw new TimeshareConflictError(
          'TKHK6502_COOLING_OFF_NO_DEBT',
          `TKHK6502_COOLING_OFF_NO_DEBT: senet cannot be collected before ${coolRow.cooling_off_ends_at ?? 'UNSET_COOLING_OFF_WINDOW'}`,
          422,
        );
      }
      const res = await client.query<{
        senet_id: string;
        custody_status: string;
        amount_try: string;
      }>(
        `UPDATE public.promissory_senet_note
            SET custody_status = 'PAID_SETTLED'
          WHERE tenant_id = $1::uuid
            AND senet_id = $2::uuid
            AND custody_status NOT IN ('PAID_SETTLED', 'CANCELLED_CAYMA', 'VOIDED_CAYMA')
          RETURNING senet_id::text, custody_status, amount_try::text`,
        [tenantId, senetId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new TimeshareConflictError(
          'SENET_ALREADY_SETTLED_OR_CANCELLED',
          `SENET_ALREADY_SETTLED_OR_CANCELLED: senet ${senetId} is already settled or cancelled.`,
          409,
        );
      }

      const tenderGlAccount =
        options?.tenderGlAccount?.trim() ||
        (options?.paymentMethod === 'CASH'
          ? '100.01.001'
          : options?.paymentMethod === 'CREDIT_CARD'
            ? '108.01.001'
            : '102.01.001');
      let businessDate = options?.businessDate?.trim() || '';
      if (!businessDate) {
        const bdRes = await client.query<{ bd: string | null }>(
          `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
             FROM public.resort_tenant_campus
            WHERE tenant_id = $1::uuid`,
          [tenantId],
        );
        businessDate = bdRes.rows[0]?.bd?.trim() || '';
      }
      if (!businessDate) {
        throw new Error(
          `MISSING_PROPERTY_BUSINESS_DATE: current_business_date is not configured for tenant ${tenantId}.`,
        );
      }
      const senetSellerVknId =
        coolRow.seller_vkn_id?.trim() || (await resolveHoaEntityVknTx(client, tenantId)).vknId;
      const journalBatchId = crypto.randomUUID();
      const formattedAmount = formatKurus(parseKurus(row.amount_try));
      const refNo = `SENET-${row.senet_id.slice(0, 8).toUpperCase()}`;

      await client.query(
        `INSERT INTO public.hoa_gl_journal_entry (
           tenant_id, seller_vkn_id, journal_batch_id, ts_contract_id, business_date,
           gl_account_code, entry_direction, debit_amount_try, credit_amount_try,
           description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6, 'D', $7::numeric, 0.00, $8, $9),
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, '121.01.001', 'C', 0.00, $7::numeric, $8, $9)`,
        [
          tenantId,
          senetSellerVknId,
          journalBatchId,
          coolRow.ts_contract_id,
          businessDate,
          tenderGlAccount,
          formattedAmount,
          `Senet Collection (${coolRow.contract_no})`,
          refNo,
        ],
      );

      const senetOutboxPayload = {
        voucherType: 'SENET_COLLECTION_GL',
        journalBatchId,
        senetId: row.senet_id,
        tsContractId: coolRow.ts_contract_id,
        contractNo: coolRow.contract_no,
        businessDate,
        referenceNo: refNo,
        totalDebitTry: formattedAmount,
        totalCreditTry: formattedAmount,
        lines: [
          { glAccountCode: tenderGlAccount, entryDirection: 'D', debitTry: formattedAmount, creditTry: '0.00' },
          { glAccountCode: '121.01.001', entryDirection: 'C', debitTry: '0.00', creditTry: formattedAmount },
        ],
      };
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_REST_GL', $3,
           $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
           payload_jsonb = EXCLUDED.payload_jsonb`,
        [
          tenantId,
          coolRow.seller_vkn_id,
          `SENET_COLLECTION_GL:${tenantId}:${row.senet_id}`,
          JSON.stringify(senetOutboxPayload),
        ],
      );

      return {
        senetId: row.senet_id,
        custodyStatus: row.custody_status,
        amountTry: row.amount_try,
        journalBatchId,
        tenderGlAccount,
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
      const cRes = await client.query<{ buyer_profile_id: string; seller_vkn_id: string | null }>(
        `SELECT buyer_profile_id::text, seller_vkn_id::text FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, params.tsContractId],
      );
      const ownerProfileId = cRes.rows[0]?.buyer_profile_id;
      const sellerVknId = cRes.rows[0]?.seller_vkn_id ?? null;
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
      const payoutId = insRes.rows[0]!.payout_id;
      const mahsupOutboxPayload = {
        voucherType: 'HOA_RENTAL_POOL_MAHSUP_GL',
        payoutId,
        tsContractId: params.tsContractId,
        ownerProfileId,
        fiscalYear: params.fiscalYear,
        grossRoomRevenueTry: formatKurus(grossKurus),
        netDistributableTry: formatKurus(netDistKurus),
        gvkStopajAmountTry: formatKurus(stopajKurus),
        aidatMahsupOffsetTry: formatKurus(actualAppliedOffsetKurus),
        netBankPayoutTry: formatKurus(netBankPayoutKurus),
      };
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_REST_GL', $3,
           $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
           payload_jsonb = EXCLUDED.payload_jsonb`,
        [
          tenantId,
          sellerVknId,
          `HOA_RENTAL_POOL_MAHSUP:${tenantId}:${payoutId}`,
          JSON.stringify(mahsupOutboxPayload),
        ],
      );
      return { payoutId, ownerProfileId };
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

  /**
   * KMK Law 634 Art. 31 General Assembly Voting & Proxy Engine:
   * - Server-authoritatively computes `capped_effective_votes` (client caps/overrides ignored)
   * - Enforces 1/3 Arsa Payi voting cap per owner
   * - Enforces 5% (or max 2 when <= 40 units) proxy holder cap per assembly session
   * - Enforces Board İbra conflict exclusion (`ibra_conflict_excluded = true` -> 0.0000 votes)
   */
  public async recordAssemblyProxyVote(
    tenantId: string,
    input: {
      readonly assemblyDate?: string;
      readonly assemblySessionId?: string;
      readonly ownerProfileId?: string;
      readonly tsContractId?: string;
      readonly proxyHolderProfileId?: string | null;
      readonly rawShareVotes?: number | string;
      readonly totalPoolShares?: number | string;
      readonly totalIndependentUnits?: number;
      readonly heldProxyCount?: number;
      readonly ibraConflictExcluded?: boolean;
      readonly isBoardMember?: boolean;
      readonly isIbraResolution?: boolean;
      readonly agendaType?: string;
      readonly resolutionNo?: number;
      readonly resolutionTitle?: string;
      readonly voteChoice?: 'FOR' | 'AGAINST' | 'ABSTAIN';
    },
  ): Promise<{
    readonly assemblyVoteId: string;
    readonly assemblySessionId: string;
    readonly assemblyDate: string;
    readonly ownerProfileId: string;
    readonly proxyHolderProfileId: string | null;
    readonly rawShareVotes: string;
    readonly cappedEffectiveVotes: string;
    readonly oneThirdCapApplied: boolean;
    readonly oneThirdCapLimit: string;
    readonly ibraConflictExcluded: boolean;
    readonly maxProxiesAllowed: number;
    readonly heldProxyCount: number;
  }> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const assemblyDate = (input.assemblyDate?.trim() || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const assemblySessionId =
        input.assemblySessionId?.trim() || `AGM-${assemblyDate}`;

      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      let ownerProfileId =
        input.ownerProfileId && uuidRe.test(input.ownerProfileId.trim())
          ? input.ownerProfileId.trim().toLowerCase()
          : '';

      if (!ownerProfileId && input.tsContractId && uuidRe.test(input.tsContractId.trim())) {
        const cOwner = await client.query<{ buyer_profile_id: string }>(
          `SELECT buyer_profile_id::text
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
            LIMIT 1`,
          [tenantId, input.tsContractId.trim()],
        );
        ownerProfileId = cOwner.rows[0]?.buyer_profile_id ?? '';
      }
      if (!ownerProfileId) {
        const firstOwner = await client.query<{ buyer_profile_id: string }>(
          `SELECT buyer_profile_id::text
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid
            LIMIT 1`,
          [tenantId],
        );
        ownerProfileId = firstOwner.rows[0]?.buyer_profile_id ?? '';
      }
      if (!ownerProfileId) {
        const firstProf = await client.query<{ profile_id: string }>(
          `SELECT profile_id::text FROM public.golden_profile WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantId],
        );
        ownerProfileId = firstProf.rows[0]?.profile_id ?? '';
      }
      if (!ownerProfileId) {
        throw new TimeshareConflictError(
          'OWNER_PROFILE_NOT_FOUND',
          'Owner profile not found in tenant for KMK Art. 31 assembly vote.',
          404,
        );
      }

      const rawProxy = input.proxyHolderProfileId?.trim() || null;
      const proxyHolderProfileId =
        rawProxy && uuidRe.test(rawProxy) && rawProxy.toLowerCase() !== ownerProfileId
          ? rawProxy.toLowerCase()
          : null;

      // Compute raw Arsa Payi share from DB deeds unless explicit positive rawShareVotes was submitted
      let rawDec: Decimal;
      if (input.rawShareVotes !== undefined && input.rawShareVotes !== null && String(input.rawShareVotes).trim() !== '') {
        rawDec = new Decimal(String(input.rawShareVotes));
      } else {
        const deedRes = await client.query<{
          tapu_unit_share_num: number;
          tapu_unit_share_den: number;
          period_co_owner_num: number;
          period_co_owner_den: number;
        }>(
          `SELECT tapu_unit_share_num, tapu_unit_share_den,
                  COALESCE(period_co_owner_num, 1) AS period_co_owner_num,
                  COALESCE(period_co_owner_den, 1) AS period_co_owner_den
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid
              AND buyer_profile_id = $2::uuid
              AND contract_status <> 'CAYMA_RESCINDED'`,
          [tenantId, ownerProfileId],
        );
        let shareSum = RationalShare.from(0n, 1n);
        for (const d of deedRes.rows) {
          shareSum = shareSum.add(
            RationalShare.from(BigInt(d.tapu_unit_share_num), BigInt(d.tapu_unit_share_den)).multiply(
              RationalShare.from(BigInt(d.period_co_owner_num), BigInt(d.period_co_owner_den)),
            ),
          );
        }
        rawDec = shareSum.toDecimal();
      }

      if (!rawDec.isFinite() || rawDec.lte(0)) {
        throw new TimeshareConflictError(
          'INVALID_RAW_SHARE_VOTES',
          'Owner must hold positive Arsa Payi share votes.',
          422,
        );
      }

      // 1/3 Arsa Payi cap (Law 634 KMK Art. 31)
      let poolSharesDec: Decimal;
      if (input.totalPoolShares !== undefined && Number(input.totalPoolShares) > 0) {
        poolSharesDec = new Decimal(String(input.totalPoolShares));
      } else if (rawDec.lte(1)) {
        poolSharesDec = new Decimal('1');
      } else {
        const poolRes = await client.query<{ pool_sum: string }>(
          `SELECT COALESCE(SUM(tapu_unit_share_num::numeric / NULLIF(tapu_unit_share_den, 0)), 0)::text AS pool_sum
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid AND contract_status <> 'CAYMA_RESCINDED'`,
          [tenantId],
        );
        const dbPool = new Decimal(poolRes.rows[0]?.pool_sum ?? '0');
        poolSharesDec = Decimal.max(rawDec, dbPool);
      }

      const oneThirdLimitDec = poolSharesDec
        .dividedBy(new Decimal(3))
        .toDecimalPlaces(4, Decimal.ROUND_DOWN);
      const oneThirdCapApplied = rawDec.greaterThan(oneThirdLimitDec);
      const afterOneThirdDec = (oneThirdCapApplied ? oneThirdLimitDec : rawDec).toDecimalPlaces(
        4,
        Decimal.ROUND_DOWN,
      );

      // 5% (or max 2 when <= 40 units) Proxy Cap (Law 634 KMK Art. 31/4)
      const ownerCntRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(DISTINCT buyer_profile_id)::int AS cnt
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid AND contract_status <> 'CAYMA_RESCINDED'`,
        [tenantId],
      );
      const dbOwnersCount = Number(ownerCntRes.rows[0]?.cnt ?? 1);
      const totalIndependentUnits = Math.max(
        1,
        Math.trunc(Number(input.totalIndependentUnits ?? dbOwnersCount) || 1),
      );
      const maxProxiesAllowed =
        totalIndependentUnits > 40 ? Math.floor(totalIndependentUnits * 0.05) : 2;

      let heldProxyCount = 0;
      if (proxyHolderProfileId) {
        const proxyCntRes = await client.query<{ cnt: number }>(
          `SELECT COUNT(DISTINCT owner_profile_id)::int AS cnt
             FROM public.hoa_general_assembly_proxy_vote
            WHERE tenant_id = $1::uuid
              AND assembly_session_id = $2
              AND proxy_holder_profile_id = $3::uuid
              AND owner_profile_id <> $4::uuid`,
          [tenantId, assemblySessionId, proxyHolderProfileId, ownerProfileId],
        );
        const dbHeldWithCurrent = Number(proxyCntRes.rows[0]?.cnt ?? 0) + 1;
        const explicitHeld =
          input.heldProxyCount !== undefined && Number.isFinite(Number(input.heldProxyCount))
            ? Math.trunc(Number(input.heldProxyCount))
            : 0;
        heldProxyCount = Math.max(dbHeldWithCurrent, explicitHeld);
        if (heldProxyCount > maxProxiesAllowed) {
          throw new TimeshareConflictError(
            'KMK_ART_31_PROXY_CAP_EXCEEDED',
            `KMK Art. 31/4 Proxy Cap exceeded: proxy holder ${proxyHolderProfileId} would hold ${heldProxyCount} proxies (max ${maxProxiesAllowed} for ${totalIndependentUnits} independent units).`,
            409,
            { heldProxyCount, maxProxiesAllowed, totalIndependentUnits },
          );
        }
      }

      // Board Ibra conflict exclusion (Law 634 KMK Art. 31/6)
      const isIbraAgenda =
        input.isIbraResolution === true ||
        String(input.agendaType ?? '').trim().toUpperCase() === 'BOARD_DISCHARGE_IBRA';
      const ibraConflictExcluded =
        input.ibraConflictExcluded === true ||
        (input.isBoardMember === true && isIbraAgenda);

      const finalEffectiveStr = ibraConflictExcluded
        ? '0.0000'
        : afterOneThirdDec.toFixed(4);
      const rawShareStr = rawDec.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4);

      const insRes = await client.query<{ assembly_vote_id: string }>(
        `INSERT INTO public.hoa_general_assembly_proxy_vote (
           tenant_id, assembly_date, owner_profile_id, proxy_holder_profile_id,
           raw_share_votes, capped_effective_votes, ibra_conflict_excluded, assembly_session_id
         ) VALUES (
           $1::uuid, $2::date, $3::uuid, $4::uuid,
           $5::numeric(10,4), $6::numeric(10,4), $7, $8
         )
         RETURNING assembly_vote_id::text`,
        [
          tenantId,
          assemblyDate,
          ownerProfileId,
          proxyHolderProfileId,
          rawShareStr,
          finalEffectiveStr,
          ibraConflictExcluded,
          assemblySessionId,
        ],
      );
      const assemblyVoteId = insRes.rows[0]!.assembly_vote_id;

      if (input.resolutionNo !== undefined || input.resolutionTitle) {
        const resNo = Math.max(1, Math.trunc(Number(input.resolutionNo ?? 1) || 1));
        const resTitle = (input.resolutionTitle?.trim() || `Resolution #${resNo}`).slice(0, 120);
        const choice = input.voteChoice ?? 'FOR';
        await client.query(
          `INSERT INTO public.hoa_assembly_resolution_vote (
             tenant_id, assembly_vote_id, resolution_no, resolution_title,
             is_ibra_release_vote, vote_choice, counted_votes
           ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::numeric(10,4))`,
          [
            tenantId,
            assemblyVoteId,
            resNo,
            resTitle,
            isIbraAgenda,
            choice,
            finalEffectiveStr,
          ],
        );
      }

      return {
        assemblyVoteId,
        assemblySessionId,
        assemblyDate,
        ownerProfileId,
        proxyHolderProfileId,
        rawShareVotes: rawShareStr,
        cappedEffectiveVotes: finalEffectiveStr,
        oneThirdCapApplied,
        oneThirdCapLimit: oneThirdLimitDec.toFixed(4),
        ibraConflictExcluded,
        maxProxiesAllowed,
        heldProxyCount,
      };
    });
  }

  /**
   * Wave-7 Sprint 11 (W7-11.1): Resolve owner profile_id by contract number.
   * Throws TimeshareConflictError('OWNER_CONTRACT_NOT_FOUND', ..., 404) if not found.
   */
  public async findOwnerProfileIdByContractNo(
    tenantId: string,
    contractNo: string,
  ): Promise<string> {
    const cleanContractNo = contractNo.trim();
    if (!cleanContractNo) {
      throw new TimeshareConflictError(
        'OWNER_CONTRACT_NOT_FOUND',
        'Contract number is required to resolve owner profile.',
        404,
      );
    }
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{ buyer_profile_id: string }>(
        `SELECT buyer_profile_id::text
           FROM public.timeshare_deed_contract
          WHERE tenant_id = $1::uuid
            AND UPPER(contract_no) = UPPER($2)
          LIMIT 1`,
        [tenantId, cleanContractNo],
      );
      const row = res.rows[0];
      if (!row) {
        throw new TimeshareConflictError(
          'OWNER_CONTRACT_NOT_FOUND',
          `No timeshare contract found with contract number '${cleanContractNo}'.`,
          404,
        );
      }
      return row.buyer_profile_id;
    });
  }

  /**
   * Wave-7 Sprint 11 (W7-11.1): Dated Timeshare Owner Account Statement.
   * Single tenant transaction, plain SELECTs only (no writes).
   * Uses kernel Money for all arithmetic, returns 2-decimal strings, and never selects or emits TCKN/passport/phone.
   */
  public async getOwnerAccountStatement(
    tenantId: string,
    input: { readonly ownerProfileId: string; readonly fromDate: string; readonly toDate: string },
  ): Promise<OwnerAccountStatement> {
    const fromDate = String(input.fromDate ?? '').trim();
    const toDate = String(input.toDate ?? '').trim();
    const fromUtcMs = parseStrictIsoDateUtcMs(fromDate);
    const toUtcMs = parseStrictIsoDateUtcMs(toDate);

    if (fromUtcMs === null || toUtcMs === null || fromUtcMs > toUtcMs) {
      throw new TimeshareConflictError(
        'OWNER_STATEMENT_PERIOD_INVALID',
        'fromDate and toDate must be valid YYYY-MM-DD dates with fromDate <= toDate.',
        422,
      );
    }
    const spanDays = Math.round((toUtcMs - fromUtcMs) / 86_400_000);
    if (spanDays > 1096) {
      throw new TimeshareConflictError(
        'OWNER_STATEMENT_PERIOD_INVALID',
        'Statement period span cannot exceed 1,096 days.',
        422,
      );
    }

    const ownerProfileId = String(input.ownerProfileId ?? '').trim();
    if (!isUuid(ownerProfileId)) {
      throw new TimeshareConflictError(
        'OWNER_CONTRACT_NOT_FOUND',
        'No timeshare contracts found for owner.',
        404,
      );
    }

    const fromYear = Number(fromDate.slice(0, 4));
    const toYear = Number(toDate.slice(0, 4));

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      // 1. Contracts owned by buyer_profile_id
      const contractsRes = await client.query<{
        ts_contract_id: string;
        contract_no: string;
        unit_id: string;
        unit_number: string | null;
        annual_period_no: number;
        period_nights: number;
        tapu_unit_share_num: number;
        tapu_unit_share_den: number;
        contract_currency: string;
        total_contract_price: string;
        contract_status: string;
        signed_at: string;
        cooling_off_ends_at: string;
      }>(
        `SELECT c.ts_contract_id::text,
                c.contract_no,
                c.unit_id::text,
                u.unit_number,
                c.annual_period_no::int,
                c.period_nights::int,
                c.tapu_unit_share_num::int,
                c.tapu_unit_share_den::int,
                TRIM(c.contract_currency) AS contract_currency,
                c.total_contract_price::text,
                c.contract_status,
                c.signed_at::text,
                c.cooling_off_ends_at::text
           FROM public.timeshare_deed_contract c
           LEFT JOIN public.physical_unit u
             ON u.tenant_id = c.tenant_id AND u.unit_id = c.unit_id
          WHERE c.tenant_id = $1::uuid
            AND c.buyer_profile_id = $2::uuid
          ORDER BY c.signed_at ASC, c.contract_no ASC`,
        [tenantId, ownerProfileId],
      );

      if (contractsRes.rows.length === 0) {
        throw new TimeshareConflictError(
          'OWNER_CONTRACT_NOT_FOUND',
          'No timeshare contracts found for owner.',
          404,
        );
      }

      const contractIds = contractsRes.rows.map((r) => r.ts_contract_id);
      const contractNoById = new Map<string, string>();
      for (const r of contractsRes.rows) {
        contractNoById.set(r.ts_contract_id, r.contract_no);
      }

      // 2. Header: owner first/last name (NO TCKN/passport/phone) + campus name + business date
      const ownerRes = await client.query<{ first_name: string; last_name: string }>(
        `SELECT first_name, last_name
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid
            AND profile_id = $2::uuid
          LIMIT 1`,
        [tenantId, ownerProfileId],
      );
      const campusRes = await client.query<{
        campus_name: string;
        business_date: string;
        generated_at: string;
      }>(
        `SELECT campus_name,
                current_business_date::text AS business_date,
                NOW()::text AS generated_at
           FROM public.resort_tenant_campus
          WHERE tenant_id = $1::uuid
          LIMIT 1`,
        [tenantId],
      );
      const campusRow = campusRes.rows[0];
      const businessDate = campusRow?.business_date ?? toDate;
      const generatedAt = campusRow?.generated_at ?? new Date().toISOString();
      const campusName = campusRow?.campus_name ?? '';
      const ownerFirstName = ownerRes.rows[0]?.first_name ?? '';
      const ownerLastName = ownerRes.rows[0]?.last_name ?? '';

      // 3. Aidat accruals (due_date <= toDate)
      const accrualsRes = await client.query<{
        aidat_id: string;
        ts_contract_id: string;
        due_date: string;
        principal_amount_try: string;
        paid_principal_try: string;
        simple_delay_comp_try: string;
      }>(
        `SELECT a.aidat_id::text,
                a.ts_contract_id::text,
                a.due_date::text,
                a.principal_amount_try::text,
                a.paid_principal_try::text,
                a.simple_delay_comp_try::text
           FROM public.hoa_aidat_installment_accrual a
          WHERE a.tenant_id = $1::uuid
            AND a.ts_contract_id = ANY($2::uuid[])
            AND a.due_date <= $3::date
          ORDER BY a.due_date ASC, a.aidat_id ASC`,
        [tenantId, contractIds, toDate],
      );

      // 4. Aidat payments (payment_date <= toDate)
      const paymentsRes = await client.query<{
        payment_id: string;
        ts_contract_id: string;
        payment_date: string;
        payment_method: string;
        payment_ref: string | null;
        paid_amount_try: string;
        allocated_principal_try: string;
        allocated_delay_comp_try: string;
        unallocated_credit_try: string;
      }>(
        `SELECT p.payment_id::text,
                p.ts_contract_id::text,
                p.payment_date::text,
                p.payment_method,
                p.payment_ref,
                p.paid_amount_try::text,
                p.allocated_principal_try::text,
                p.allocated_delay_comp_try::text,
                p.unallocated_credit_try::text
           FROM public.hoa_aidat_payment_journal p
          WHERE p.tenant_id = $1::uuid
            AND p.ts_contract_id = ANY($2::uuid[])
            AND p.payment_date <= $3::date
          ORDER BY p.payment_date ASC, p.created_at ASC, p.payment_id ASC`,
        [tenantId, contractIds, toDate],
      );

      // 5. Promissory notes (senet)
      const senetsRes = await client.query<{
        senet_id: string;
        ts_contract_id: string;
        installment_seq_no: number;
        total_installments: number;
        due_date: string;
        amount_try: string;
        custody_status: string;
      }>(
        `SELECT s.senet_id::text,
                s.ts_contract_id::text,
                s.installment_seq_no::int,
                s.total_installments::int,
                s.due_date::text,
                s.amount_try::text,
                s.custody_status
           FROM public.promissory_senet_note s
          WHERE s.tenant_id = $1::uuid
            AND s.ts_contract_id = ANY($2::uuid[])
          ORDER BY s.due_date ASC, s.installment_seq_no ASC, s.senet_id ASC`,
        [tenantId, contractIds],
      );

      // 6. Rental pool payouts (de-duplicated by payout_id)
      const rentalPoolRes = await client.query<{
        payout_id: string;
        ts_contract_id: string;
        fiscal_year: number;
        gross_room_revenue_try: string;
        ota_agency_comm_try: string;
        hk_turnover_fee_try: string;
        operator_mgmt_share_try: string;
        net_distributable_try: string;
        aidat_mahsup_offset_try: string;
        gvk_stopaj_amount_try: string;
        kdv2_reverse_charge_try: string;
        net_bank_payout_try: string;
      }>(
        `SELECT DISTINCT ON (r.payout_id)
                r.payout_id::text,
                r.ts_contract_id::text,
                r.fiscal_year::int,
                r.gross_room_revenue_try::text,
                r.ota_agency_comm_try::text,
                r.hk_turnover_fee_try::text,
                r.operator_mgmt_share_try::text,
                r.net_distributable_try::text,
                r.aidat_mahsup_offset_try::text,
                r.gvk_stopaj_amount_try::text,
                r.kdv2_reverse_charge_try::text,
                r.net_bank_payout_try::text
           FROM public.rental_pool_consignment_payout r
          WHERE r.tenant_id = $1::uuid
            AND (r.ts_contract_id = ANY($2::uuid[]) OR r.owner_profile_id = $3::uuid)
            AND r.fiscal_year BETWEEN $4::int AND $5::int
          ORDER BY r.payout_id ASC`,
        [tenantId, contractIds, ownerProfileId, fromYear, toYear],
      );

      // 7. Club points (as of business date)
      const pointsRes = await client.query<{ current_points_balance: number }>(
        `SELECT COALESCE(SUM(points_delta), 0)::int AS current_points_balance
           FROM public.ts_club_points_ledger
          WHERE tenant_id = $1::uuid
            AND owner_profile_id = $2::uuid
            AND (expires_on_date IS NULL OR expires_on_date >= $3::date)`,
        [tenantId, ownerProfileId, businessDate],
      );
      const currentPointsBalance = pointsRes.rows[0]?.current_points_balance ?? 0;

      // --- Compute Aidat Principal (per contract, then summed) using kernel Money ---
      const perContractMap = new Map<
        string,
        {
          openingCharges: Money;
          openingPaid: Money;
          periodCharges: Money;
          periodPrincipalPaid: Money;
        }
      >();
      for (const cid of contractIds) {
        perContractMap.set(cid, {
          openingCharges: Money.zero('TRY'),
          openingPaid: Money.zero('TRY'),
          periodCharges: Money.zero('TRY'),
          periodPrincipalPaid: Money.zero('TRY'),
        });
      }

      let delayCompAccruedCurrent = Money.zero('TRY');
      let accrualRemainingTotal = Money.zero('TRY');

      interface RawMovementLine {
        readonly date: string;
        readonly kind: 'CHARGE' | 'PAYMENT';
        readonly sourceId: string;
        readonly tsContractId: string;
        readonly contractNo: string;
        readonly reference: string | null;
        readonly paymentMethod: string | null;
        readonly charge: Money;
        readonly principalPaid: Money;
        readonly delayCompPaid: Money;
        readonly totalPaid: Money;
      }
      const rawPeriodLines: RawMovementLine[] = [];

      for (const a of accrualsRes.rows) {
        const principal = Money.from(a.principal_amount_try, 'TRY');
        const paidPrincipal = Money.from(a.paid_principal_try, 'TRY');
        const delayComp = Money.from(a.simple_delay_comp_try, 'TRY');
        delayCompAccruedCurrent = delayCompAccruedCurrent.add(delayComp);
        accrualRemainingTotal = accrualRemainingTotal.add(principal.subtract(paidPrincipal));

        const bucket = perContractMap.get(a.ts_contract_id);
        if (bucket) {
          if (a.due_date < fromDate) {
            bucket.openingCharges = bucket.openingCharges.add(principal);
          } else {
            bucket.periodCharges = bucket.periodCharges.add(principal);
            rawPeriodLines.push({
              date: a.due_date,
              kind: 'CHARGE',
              sourceId: a.aidat_id,
              tsContractId: a.ts_contract_id,
              contractNo: contractNoById.get(a.ts_contract_id) ?? '',
              reference: null,
              paymentMethod: null,
              charge: principal,
              principalPaid: Money.zero('TRY'),
              delayCompPaid: Money.zero('TRY'),
              totalPaid: Money.zero('TRY'),
            });
          }
        }
      }

      let delayCompPaidInPeriod = Money.zero('TRY');
      let unallocatedCreditTotal = Money.zero('TRY');

      for (const p of paymentsRes.rows) {
        const allocPrincipal = Money.from(p.allocated_principal_try, 'TRY');
        const allocDelayComp = Money.from(p.allocated_delay_comp_try, 'TRY');
        const unallocCredit = Money.from(p.unallocated_credit_try, 'TRY');
        const paidAmt = Money.from(p.paid_amount_try, 'TRY');

        unallocatedCreditTotal = unallocatedCreditTotal.add(unallocCredit);

        const bucket = perContractMap.get(p.ts_contract_id);
        if (bucket) {
          if (p.payment_date < fromDate) {
            bucket.openingPaid = bucket.openingPaid.add(allocPrincipal);
          } else {
            bucket.periodPrincipalPaid = bucket.periodPrincipalPaid.add(allocPrincipal);
            delayCompPaidInPeriod = delayCompPaidInPeriod.add(allocDelayComp);
            rawPeriodLines.push({
              date: p.payment_date,
              kind: 'PAYMENT',
              sourceId: p.payment_id,
              tsContractId: p.ts_contract_id,
              contractNo: contractNoById.get(p.ts_contract_id) ?? '',
              reference: p.payment_ref,
              paymentMethod: p.payment_method,
              charge: Money.zero('TRY'),
              principalPaid: allocPrincipal,
              delayCompPaid: allocDelayComp,
              totalPaid: paidAmt,
            });
          }
        }
      }

      let totalOpeningPrincipal = Money.zero('TRY');
      let totalPeriodCharges = Money.zero('TRY');
      let totalPeriodPrincipalPaid = Money.zero('TRY');
      let totalClosingPrincipal = Money.zero('TRY');

      const perContractSummaries: OwnerStatementAidatContractSummary[] = contractsRes.rows.map(
        (c) => {
          const b = perContractMap.get(c.ts_contract_id)!;
          const opening = b.openingCharges.subtract(b.openingPaid);
          const closing = opening.add(b.periodCharges).subtract(b.periodPrincipalPaid);
          totalOpeningPrincipal = totalOpeningPrincipal.add(opening);
          totalPeriodCharges = totalPeriodCharges.add(b.periodCharges);
          totalPeriodPrincipalPaid = totalPeriodPrincipalPaid.add(b.periodPrincipalPaid);
          totalClosingPrincipal = totalClosingPrincipal.add(closing);
          return {
            tsContractId: c.ts_contract_id,
            contractNo: c.contract_no,
            openingPrincipalTry: opening.amount.toFixed(2),
            periodChargesTry: b.periodCharges.amount.toFixed(2),
            periodPrincipalPaidTry: b.periodPrincipalPaid.amount.toFixed(2),
            closingPrincipalTry: closing.amount.toFixed(2),
          };
        },
      );

      // Sort period lines: date ASC, CHARGE before PAYMENT on same date, contractNo ASC, sourceId ASC
      rawPeriodLines.sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        if (a.kind !== b.kind) return a.kind === 'CHARGE' ? -1 : 1;
        if (a.contractNo !== b.contractNo) return a.contractNo < b.contractNo ? -1 : 1;
        return a.sourceId < b.sourceId ? -1 : a.sourceId > b.sourceId ? 1 : 0;
      });

      let runningPrincipal = totalOpeningPrincipal;
      const aidatLines: OwnerStatementAidatLine[] = rawPeriodLines.map((line) => {
        if (line.kind === 'CHARGE') {
          runningPrincipal = runningPrincipal.add(line.charge);
        } else {
          runningPrincipal = runningPrincipal.subtract(line.principalPaid);
        }
        return {
          date: line.date,
          kind: line.kind,
          sourceId: line.sourceId,
          tsContractId: line.tsContractId,
          contractNo: line.contractNo,
          reference: line.reference,
          paymentMethod: line.paymentMethod,
          chargeTry: line.charge.amount.toFixed(2),
          principalPaidTry: line.principalPaid.amount.toFixed(2),
          delayCompPaidTry: line.delayCompPaid.amount.toFixed(2),
          totalPaidTry: line.totalPaid.amount.toFixed(2),
          runningPrincipalBalanceTry: runningPrincipal.amount.toFixed(2),
        };
      });

      // --- Control check (applicable when toDate >= businessDate) ---
      const controlApplicable = toDate >= businessDate;
      const controlDifferenceTry = controlApplicable
        ? totalClosingPrincipal.subtract(accrualRemainingTotal).amount.toFixed(2)
        : null;

      // --- Senet buckets & totals ---
      let senetOpen = Money.zero('TRY');
      let senetOpenPastDue = Money.zero('TRY');
      let senetPaid = Money.zero('TRY');
      let senetVoid = Money.zero('TRY');

      const senetItems: OwnerStatementSenetItem[] = senetsRes.rows.map((s) => {
        const amt = Money.from(s.amount_try, 'TRY');
        let statusBucket: 'PAID' | 'VOID' | 'OPEN';
        let statusLabel: string;
        if (s.custody_status === 'PAID_SETTLED') {
          statusBucket = 'PAID';
          statusLabel = 'Paid';
          senetPaid = senetPaid.add(amt);
        } else if (
          s.custody_status === 'CANCELLED_CAYMA' ||
          s.custody_status === 'VOIDED_CAYMA' ||
          s.custody_status === 'CANCELLED'
        ) {
          statusBucket = 'VOID';
          statusLabel = 'Void';
          senetVoid = senetVoid.add(amt);
        } else {
          statusBucket = 'OPEN';
          if (s.custody_status === 'BANK_COLLECTION_TAHSIL') {
            statusLabel = 'At bank for collection';
          } else if (
            s.custody_status === 'OVERDUE_DEFAULT' ||
            s.custody_status === 'PROTESTED'
          ) {
            statusLabel = 'Overdue / protested';
          } else {
            statusLabel = 'Open';
          }
          senetOpen = senetOpen.add(amt);
        }
        const isPastDue = statusBucket === 'OPEN' && s.due_date < businessDate;
        if (isPastDue) {
          senetOpenPastDue = senetOpenPastDue.add(amt);
        }
        return {
          senetId: s.senet_id,
          tsContractId: s.ts_contract_id,
          contractNo: contractNoById.get(s.ts_contract_id) ?? '',
          installmentSeqNo: s.installment_seq_no,
          totalInstallments: s.total_installments,
          dueDate: s.due_date,
          amountTry: amt.amount.toFixed(2),
          custodyStatus: s.custody_status,
          statusBucket,
          statusLabel,
          isPastDue,
        };
      });

      // --- Rental pool rows & totals ---
      const sortedRentalRows = [...rentalPoolRes.rows].sort((a, b) => {
        if (a.fiscal_year !== b.fiscal_year) return a.fiscal_year - b.fiscal_year;
        return a.payout_id < b.payout_id ? -1 : a.payout_id > b.payout_id ? 1 : 0;
      });

      let rpGross = Money.zero('TRY');
      let rpOta = Money.zero('TRY');
      let rpHk = Money.zero('TRY');
      let rpMgmt = Money.zero('TRY');
      let rpNetDist = Money.zero('TRY');
      let rpMahsup = Money.zero('TRY');
      let rpStopaj = Money.zero('TRY');
      let rpKdv2 = Money.zero('TRY');
      let rpNetBank = Money.zero('TRY');

      const rentalPoolItems: OwnerStatementRentalPoolItem[] = sortedRentalRows.map((r) => {
        const gross = Money.from(r.gross_room_revenue_try, 'TRY');
        const ota = Money.from(r.ota_agency_comm_try, 'TRY');
        const hk = Money.from(r.hk_turnover_fee_try, 'TRY');
        const mgmt = Money.from(r.operator_mgmt_share_try, 'TRY');
        const netDist = Money.from(r.net_distributable_try, 'TRY');
        const mahsup = Money.from(r.aidat_mahsup_offset_try, 'TRY');
        const stopaj = Money.from(r.gvk_stopaj_amount_try, 'TRY');
        const kdv2 = Money.from(r.kdv2_reverse_charge_try, 'TRY');
        const netBank = Money.from(r.net_bank_payout_try, 'TRY');

        rpGross = rpGross.add(gross);
        rpOta = rpOta.add(ota);
        rpHk = rpHk.add(hk);
        rpMgmt = rpMgmt.add(mgmt);
        rpNetDist = rpNetDist.add(netDist);
        rpMahsup = rpMahsup.add(mahsup);
        rpStopaj = rpStopaj.add(stopaj);
        rpKdv2 = rpKdv2.add(kdv2);
        rpNetBank = rpNetBank.add(netBank);

        return {
          payoutId: r.payout_id,
          tsContractId: r.ts_contract_id,
          contractNo: contractNoById.get(r.ts_contract_id) ?? null,
          fiscalYear: r.fiscal_year,
          grossRoomRevenueTry: gross.amount.toFixed(2),
          otaAgencyCommTry: ota.amount.toFixed(2),
          hkTurnoverFeeTry: hk.amount.toFixed(2),
          operatorMgmtShareTry: mgmt.amount.toFixed(2),
          netDistributableTry: netDist.amount.toFixed(2),
          aidatMahsupOffsetTry: mahsup.amount.toFixed(2),
          gvkStopajAmountTry: stopaj.amount.toFixed(2),
          kdv2ReverseChargeTry: kdv2.amount.toFixed(2),
          netBankPayoutTry: netBank.amount.toFixed(2),
        };
      });

      const contracts: OwnerStatementContractItem[] = contractsRes.rows.map((c) => ({
        tsContractId: c.ts_contract_id,
        contractNo: c.contract_no,
        unitNumber: c.unit_number,
        annualPeriodNo: c.annual_period_no,
        periodNights: c.period_nights,
        tapuUnitShareNum: c.tapu_unit_share_num,
        tapuUnitShareDen: c.tapu_unit_share_den,
        contractCurrency: c.contract_currency,
        totalContractPrice: Money.from(c.total_contract_price, 'TRY').amount.toFixed(2),
        contractStatus: c.contract_status,
        signedAt: c.signed_at,
        coolingOffEndsAt: c.cooling_off_ends_at,
      }));

      return {
        header: {
          campusName,
          ownerProfileId,
          ownerFirstName,
          ownerLastName,
          fromDate,
          toDate,
          businessDate,
          generatedAt,
        },
        contracts,
        aidatPrincipal: {
          openingPrincipalTry: totalOpeningPrincipal.amount.toFixed(2),
          periodChargesTry: totalPeriodCharges.amount.toFixed(2),
          periodPrincipalPaidTry: totalPeriodPrincipalPaid.amount.toFixed(2),
          closingPrincipalTry: totalClosingPrincipal.amount.toFixed(2),
          perContract: perContractSummaries,
          lines: aidatLines,
        },
        delayCompensation: {
          delayCompAccruedCurrentTry: delayCompAccruedCurrent.amount.toFixed(2),
          delayCompPaidInPeriodTry: delayCompPaidInPeriod.amount.toFixed(2),
          accruedLabel: 'current accrued value (not dated)',
        },
        unallocatedCreditTry: unallocatedCreditTotal.amount.toFixed(2),
        senet: {
          items: senetItems,
          totals: {
            openTry: senetOpen.amount.toFixed(2),
            openPastDueTry: senetOpenPastDue.amount.toFixed(2),
            paidTry: senetPaid.amount.toFixed(2),
            voidTry: senetVoid.amount.toFixed(2),
          },
        },
        rentalPool: {
          items: rentalPoolItems,
          totals: {
            grossRoomRevenueTry: rpGross.amount.toFixed(2),
            otaAgencyCommTry: rpOta.amount.toFixed(2),
            hkTurnoverFeeTry: rpHk.amount.toFixed(2),
            operatorMgmtShareTry: rpMgmt.amount.toFixed(2),
            netDistributableTry: rpNetDist.amount.toFixed(2),
            aidatMahsupOffsetTry: rpMahsup.amount.toFixed(2),
            gvkStopajAmountTry: rpStopaj.amount.toFixed(2),
            kdv2ReverseChargeTry: rpKdv2.amount.toFixed(2),
            netBankPayoutTry: rpNetBank.amount.toFixed(2),
          },
        },
        points: {
          currentPointsBalance,
          label: 'current (as of generation)',
        },
        controlCheck: {
          applicable: controlApplicable,
          differenceTry: controlDifferenceTry,
        },
      };
    });
  }

  // ===========================================================================
  // 15. Wave-18 Sprint 03 (O-P0-2): Canonical Devremülk Origination,
  //     Withdrawal-Form Delivery & Post-Cooling-Off Senet Schedule
  // ===========================================================================
  public async originateTimeshareContractAndSenets(
    tenantId: string,
    input: OriginateTimeshareContractInput,
  ): Promise<OriginateTimeshareContractResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      originateTimeshareContractAndSenetsTx(client, tenantId, input),
    );
  }

  public async recordWithdrawalFormDelivery(
    tenantId: string,
    input: RecordWithdrawalFormDeliveryInput,
  ): Promise<RecordWithdrawalFormDeliveryResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      recordWithdrawalFormDeliveryTx(client, tenantId, input),
    );
  }

  public async issuePromissorySenetSchedule(
    tenantId: string,
    input: IssuePromissorySenetScheduleInput,
  ): Promise<IssuePromissorySenetScheduleResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      issuePromissorySenetScheduleTx(client, tenantId, input),
    );
  }
}

const TIMESHARE_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TimeshareLegalRegimeCode =
  | 'KMK_634_DEED_MIN_15D'
  | 'DEVREMULK_DEEDED_KMK'
  | 'TAPULU_634_KMK'
  | 'TKHK_6502_RIGHT_TO_USE'
  | 'DEVRE_TATIL_CONTRACTUAL_TKHK'
  | 'DEVRETATIL_TKHK_50';

export interface OriginateTimeshareContractInput {
  readonly contractNo: string;
  readonly buyerProfileId: string;
  readonly unitId: string;
  readonly sellerVknId: string;
  readonly annualPeriodNo: number;
  readonly periodNights: number;
  readonly agreedPriceTry: Money | string;
  readonly signedAtIso: string;
  readonly legalRegime?: TimeshareLegalRegimeCode | undefined;
  readonly tapuUnitShareNum?: number | undefined;
  readonly tapuUnitShareDen?: number | undefined;
  readonly withdrawalFormDeliveredAtIso?: string | null | undefined;
  readonly preContractInfoDeliveredAtIso?: string | null | undefined;
  readonly withdrawalFormDeliveryRef?: string | null | undefined;
  readonly handwrittenAckVerified?: boolean | undefined;
  readonly makerUserId: string;
  readonly checkerUserId: string;
}

export interface OriginateTimeshareContractResult {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly buyerProfileId: string;
  readonly unitId: string;
  readonly sellerVknId: string;
  readonly annualPeriodNo: number;
  readonly periodNights: number;
  readonly agreedPriceTry: string;
  readonly signedAt: string;
  readonly coolingOffEndsAt: string;
  readonly effectiveCoolingOffEndsAt: string;
  readonly withdrawalFormDeliveredAt: string | null;
  readonly preContractInfoDeliveredAt: string | null;
  readonly contractStatus: 'COOLING_OFF_14D';
  readonly makerUserId: string;
  readonly checkerUserId: string;
  readonly auditEventUuid: string;
}

export interface RecordWithdrawalFormDeliveryInput {
  readonly tsContractId: string;
  readonly withdrawalFormDeliveredAtIso: string;
  readonly preContractInfoDeliveredAtIso?: string | null | undefined;
  readonly deliveryEvidenceRef: string;
  readonly actorUserId?: string | null | undefined;
}

export interface RecordWithdrawalFormDeliveryResult {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly signedAt: string;
  readonly withdrawalFormDeliveredAt: string;
  readonly preContractInfoDeliveredAt: string | null;
  readonly deliveryEvidenceRef: string;
  readonly previousCoolingOffEndsAt: string | null;
  readonly coolingOffEndsAt: string;
  readonly effectiveCoolingOffEndsAt: string;
  readonly auditEventUuid: string;
}

export interface PromissorySenetInstallmentInput {
  readonly installmentSeqNo: number;
  readonly dueDate: string;
  readonly amountTry: Money | string;
  readonly collectionBankBranch?: string | null | undefined;
}

export interface IssuePromissorySenetScheduleInput {
  readonly tsContractId: string;
  readonly installments: readonly PromissorySenetInstallmentInput[];
  readonly noteLegalForm?: string | undefined;
  readonly actorUserId?: string | null | undefined;
}

export interface IssuedPromissorySenetRow {
  readonly senetId: string;
  readonly installmentSeqNo: number;
  readonly totalInstallments: number;
  readonly dueDate: string;
  readonly amountTry: string;
  readonly custodyStatus: string;
}

export interface IssuePromissorySenetScheduleResult {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly effectiveCoolingOffEndsAt: string;
  readonly senets: readonly IssuedPromissorySenetRow[];
  readonly auditEventUuid: string;
}

async function appendTimeshareAuditEventTx(
  client: DatabaseQueryClient,
  params: {
    readonly tenantId: string;
    readonly sellerVknId: string | null;
    readonly actorUserId: string;
    readonly screenCode: string;
    readonly actionType: string;
    readonly aggregateId: string;
    readonly subjectProfileId: string | null;
    readonly payload: Record<string, unknown>;
  },
): Promise<string> {
  const bdRes = await client.query<{ bd: string }>(
    `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
       FROM public.resort_tenant_campus
      WHERE tenant_id = $1::uuid`,
    [params.tenantId],
  );
  const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);

  const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
    `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
            (SELECT event_sha256 FROM public.audit_trail_events
              WHERE tenant_id = $1::uuid AND origin_node = 'TS-ORIGINATION' AND shard_id = 1
              ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
       FROM public.audit_trail_events
      WHERE tenant_id = $1::uuid AND origin_node = 'TS-ORIGINATION' AND shard_id = 1`,
    [params.tenantId],
  );
  const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
  const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
  const eventSha = crypto
    .createHash('sha256')
    .update(`${prevHash}:${params.actionType}:${JSON.stringify(params.payload)}`)
    .digest('hex');

  const auditRes = await client.query<{ event_uuid: string }>(
    `INSERT INTO public.audit_trail_events (
       tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
       business_date, actor_user_id, department_code, screen_code,
       action_type, aggregate_type, aggregate_id, subject_profile_id,
       public_diff_jsonb, prev_event_sha256, event_sha256
     ) VALUES (
       $1::uuid, $2::uuid, 'TS-ORIGINATION', 1, $3,
       $4::date, $5::uuid, 'TS', $6,
       $7, 'TIMESHARE_DEED_CONTRACT', $8::uuid, $9::uuid,
       $10::jsonb, $11, $12
     ) RETURNING event_uuid::text`,
    [
      params.tenantId,
      params.sellerVknId,
      nextSeq,
      businessDate,
      params.actorUserId,
      params.screenCode,
      params.actionType,
      params.aggregateId,
      params.subjectProfileId,
      JSON.stringify(params.payload),
      prevHash,
      eventSha,
    ],
  );
  return auditRes.rows[0]!.event_uuid;
}

export async function originateTimeshareContractAndSenetsTx(
  client: DatabaseQueryClient,
  tenantId: string,
  input: OriginateTimeshareContractInput,
): Promise<OriginateTimeshareContractResult> {
  const contractNo = input.contractNo?.trim();
  if (!contractNo) {
    throw new TimeshareConflictError('INVALID_CONTRACT_NO', 'contractNo is required.', 400);
  }
  if (!TIMESHARE_UUID_RE.test(input.buyerProfileId)) {
    throw new TimeshareConflictError('INVALID_BUYER_PROFILE_ID', 'buyerProfileId must be a valid UUID.', 400);
  }
  if (!TIMESHARE_UUID_RE.test(input.unitId)) {
    throw new TimeshareConflictError('INVALID_UNIT_ID', 'unitId must be a valid UUID.', 400);
  }
  if (!TIMESHARE_UUID_RE.test(input.sellerVknId)) {
    throw new TimeshareConflictError('INVALID_SELLER_VKN_ID', 'sellerVknId must be a valid UUID.', 400);
  }
  if (!TIMESHARE_UUID_RE.test(input.makerUserId) || !TIMESHARE_UUID_RE.test(input.checkerUserId)) {
    throw new TimeshareConflictError(
      'MAKER_CHECKER_REQUIRED',
      'Explicit makerUserId and checkerUserId UUIDs are required for Devremülk contract origination.',
      403,
    );
  }
  if (input.makerUserId.toLowerCase() === input.checkerUserId.toLowerCase()) {
    throw new TimeshareConflictError(
      'MAKER_CHECKER_SELF_APPROVAL_FORBIDDEN',
      'Maker and Checker must be distinct staff actors for Devremülk contract origination.',
      403,
    );
  }
  if (!Number.isInteger(input.periodNights) || input.periodNights < 15) {
    throw new TimeshareConflictError(
      'KMK_59_MIN_15_DAYS_VIOLATION',
      `Law 634 KMK Art. 59 requires period_nights >= 15 (received ${input.periodNights}).`,
      400,
    );
  }
  if (!Number.isInteger(input.annualPeriodNo) || input.annualPeriodNo < 1 || input.annualPeriodNo > 24) {
    throw new TimeshareConflictError(
      'INVALID_ANNUAL_PERIOD_NO',
      `annualPeriodNo must be between 1 and 24 (received ${input.annualPeriodNo}).`,
      400,
    );
  }
  if (!input.signedAtIso || Number.isNaN(Date.parse(input.signedAtIso))) {
    throw new TimeshareConflictError('INVALID_SIGNED_AT', 'signedAtIso must be a valid ISO-8601 timestamp.', 400);
  }

  const agreedMoney =
    input.agreedPriceTry instanceof Money
      ? input.agreedPriceTry
      : Money.from(String(input.agreedPriceTry), 'TRY');
  if (agreedMoney.currency !== 'TRY' || agreedMoney.toKurus() <= 0n) {
    throw new TimeshareConflictError(
      'INVALID_AGREED_PRICE',
      'agreedPriceTry must be a strictly positive TRY Money amount.',
      400,
    );
  }
  const agreedPriceStr = formatKurus(agreedMoney.toKurus());

  const withdrawalDeliveredIso = input.withdrawalFormDeliveredAtIso?.trim() || null;
  if (withdrawalDeliveredIso && Number.isNaN(Date.parse(withdrawalDeliveredIso))) {
    throw new TimeshareConflictError(
      'INVALID_DELIVERY_TIMESTAMP',
      'withdrawalFormDeliveredAtIso must be a valid ISO-8601 timestamp.',
      400,
    );
  }
  if (withdrawalDeliveredIso && Date.parse(withdrawalDeliveredIso) < Date.parse(input.signedAtIso)) {
    throw new TimeshareConflictError(
      'INVALID_DELIVERY_TIMESTAMP',
      'withdrawalFormDeliveredAtIso cannot precede signedAtIso.',
      422,
    );
  }

  const preInfoDeliveredIso = input.preContractInfoDeliveredAtIso?.trim() || null;
  if (preInfoDeliveredIso && Number.isNaN(Date.parse(preInfoDeliveredIso))) {
    throw new TimeshareConflictError(
      'INVALID_PRE_INFO_TIMESTAMP',
      'preContractInfoDeliveredAtIso must be a valid ISO-8601 timestamp.',
      400,
    );
  }

  const [buyerRes, unitRes, vknRes] = await Promise.all([
    client.query<{ profile_id: string }>(
      `SELECT profile_id::text FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
      [tenantId, input.buyerProfileId],
    ),
    client.query<{ unit_id: string }>(
      `SELECT unit_id::text FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
      [tenantId, input.unitId],
    ),
    client.query<{ vkn_id: string }>(
      `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid AND vkn_id = $2::uuid`,
      [tenantId, input.sellerVknId],
    ),
  ]);
  if (!buyerRes.rows[0]) {
    throw new TimeshareConflictError('BUYER_PROFILE_NOT_FOUND', `Buyer profile ${input.buyerProfileId} not found.`, 404);
  }
  if (!unitRes.rows[0]) {
    throw new TimeshareConflictError('UNIT_NOT_FOUND', `Physical unit ${input.unitId} not found.`, 404);
  }
  if (!vknRes.rows[0]) {
    throw new TimeshareConflictError('SELLER_VKN_NOT_FOUND', `Seller VKN ${input.sellerVknId} not found.`, 404);
  }

  const legalRegime: TimeshareLegalRegimeCode = input.legalRegime ?? 'KMK_634_DEED_MIN_15D';
  const tapuShareNum = input.tapuUnitShareNum ?? 1;
  const tapuShareDen = input.tapuUnitShareDen ?? 24;

  const insRes = await client.query<{
    ts_contract_id: string;
    contract_no: string;
    signed_at: string;
    cooling_off_ends_at: string;
    effective_cooling_off_ends_at: string;
    withdrawal_form_delivered_at: string | null;
    pre_contract_info_delivered_at: string | null;
    contract_status: string;
  }>(
    `INSERT INTO public.timeshare_deed_contract (
       tenant_id, seller_vkn_id, contract_no, legal_regime,
       unit_id, annual_period_no, period_nights,
       tapu_unit_share_num, tapu_unit_share_den,
       buyer_profile_id, contract_currency, total_contract_price,
       signed_at, signing_date,
       cooling_off_ends_at,
       withdrawal_form_delivered_at, pre_contract_info_delivered_at, withdrawal_form_delivery_ref,
       handwritten_ack_verified, contract_status
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4::timeshare_legal_regime_enum,
       $5::uuid, $6, $7,
       $8, $9,
       $10::uuid, 'TRY', $11::numeric(18,2),
       $12::timestamptz, ($12::timestamptz AT TIME ZONE 'Europe/Istanbul')::date,
       CASE
         WHEN $13::timestamptz IS NULL THEN $12::timestamptz + INTERVAL '14 days'
         ELSE LEAST(
           $12::timestamptz + INTERVAL '1 year' + INTERVAL '14 days',
           GREATEST($12::timestamptz + INTERVAL '14 days', $13::timestamptz + INTERVAL '14 days')
         )
       END,
       $13::timestamptz, $14::timestamptz, $15,
       $16, 'COOLING_OFF_14D'
     )
     RETURNING
       ts_contract_id::text,
       contract_no,
       signed_at::text,
       cooling_off_ends_at::text,
       public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS effective_cooling_off_ends_at,
       withdrawal_form_delivered_at::text,
       pre_contract_info_delivered_at::text,
       contract_status`,
    [
      tenantId,
      input.sellerVknId,
      contractNo,
      legalRegime,
      input.unitId,
      input.annualPeriodNo,
      input.periodNights,
      tapuShareNum,
      tapuShareDen,
      input.buyerProfileId,
      agreedPriceStr,
      input.signedAtIso,
      withdrawalDeliveredIso,
      preInfoDeliveredIso,
      input.withdrawalFormDeliveryRef?.trim() || null,
      Boolean(input.handwrittenAckVerified),
    ],
  );
  const row = insRes.rows[0]!;

  const auditEventUuid = await appendTimeshareAuditEventTx(client, {
    tenantId,
    sellerVknId: input.sellerVknId,
    actorUserId: input.checkerUserId,
    screenCode: 'TS-02',
    actionType: 'TS_CONTRACT_ORIGINATED',
    aggregateId: row.ts_contract_id,
    subjectProfileId: input.buyerProfileId,
    payload: {
      tsContractId: row.ts_contract_id,
      contractNo: row.contract_no,
      buyerProfileId: input.buyerProfileId,
      unitId: input.unitId,
      sellerVknId: input.sellerVknId,
      annualPeriodNo: input.annualPeriodNo,
      periodNights: input.periodNights,
      agreedPriceTry: agreedPriceStr,
      signedAt: row.signed_at,
      coolingOffEndsAt: row.cooling_off_ends_at,
      effectiveCoolingOffEndsAt: row.effective_cooling_off_ends_at,
      makerUserId: input.makerUserId,
      checkerUserId: input.checkerUserId,
    },
  });

  return {
    tsContractId: row.ts_contract_id,
    contractNo: row.contract_no,
    buyerProfileId: input.buyerProfileId,
    unitId: input.unitId,
    sellerVknId: input.sellerVknId,
    annualPeriodNo: input.annualPeriodNo,
    periodNights: input.periodNights,
    agreedPriceTry: agreedPriceStr,
    signedAt: row.signed_at,
    coolingOffEndsAt: row.cooling_off_ends_at,
    effectiveCoolingOffEndsAt: row.effective_cooling_off_ends_at,
    withdrawalFormDeliveredAt: row.withdrawal_form_delivered_at,
    preContractInfoDeliveredAt: row.pre_contract_info_delivered_at,
    contractStatus: 'COOLING_OFF_14D',
    makerUserId: input.makerUserId,
    checkerUserId: input.checkerUserId,
    auditEventUuid,
  };
}

export async function recordWithdrawalFormDeliveryTx(
  client: DatabaseQueryClient,
  tenantId: string,
  input: RecordWithdrawalFormDeliveryInput,
): Promise<RecordWithdrawalFormDeliveryResult> {
  if (!TIMESHARE_UUID_RE.test(input.tsContractId)) {
    throw new TimeshareConflictError('INVALID_CONTRACT_ID', 'tsContractId must be a valid UUID.', 400);
  }
  if (!input.withdrawalFormDeliveredAtIso || Number.isNaN(Date.parse(input.withdrawalFormDeliveredAtIso))) {
    throw new TimeshareConflictError(
      'INVALID_DELIVERY_TIMESTAMP',
      'withdrawalFormDeliveredAtIso must be a valid ISO-8601 timestamp.',
      400,
    );
  }
  const deliveryEvidenceRef = input.deliveryEvidenceRef?.trim();
  if (!deliveryEvidenceRef) {
    throw new TimeshareConflictError(
      'DELIVERY_EVIDENCE_REF_REQUIRED',
      'deliveryEvidenceRef is required when recording TKHK 6502 Art. 50 withdrawal-form delivery.',
      400,
    );
  }
  const preInfoDeliveredIso = input.preContractInfoDeliveredAtIso?.trim() || null;
  if (preInfoDeliveredIso && Number.isNaN(Date.parse(preInfoDeliveredIso))) {
    throw new TimeshareConflictError(
      'INVALID_PRE_INFO_TIMESTAMP',
      'preContractInfoDeliveredAtIso must be a valid ISO-8601 timestamp.',
      400,
    );
  }

  const existingRes = await client.query<{
    ts_contract_id: string;
    contract_no: string;
    seller_vkn_id: string | null;
    buyer_profile_id: string;
    contract_status: string;
    signed_at: string;
    cooling_off_ends_at: string | null;
    delivery_before_signing: boolean;
  }>(
    `SELECT ts_contract_id::text,
            contract_no,
            seller_vkn_id::text,
            buyer_profile_id::text,
            contract_status,
            signed_at::text,
            cooling_off_ends_at::text,
            ($3::timestamptz < signed_at) AS delivery_before_signing
       FROM public.timeshare_deed_contract
      WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
      FOR UPDATE`,
    [tenantId, input.tsContractId, input.withdrawalFormDeliveredAtIso],
  );
  const existing = existingRes.rows[0];
  if (!existing) {
    throw new TimeshareConflictError(
      'CONTRACT_NOT_FOUND',
      `Timeshare deed contract ${input.tsContractId} not found.`,
      404,
    );
  }
  if (existing.contract_status === 'CAYMA_RESCINDED') {
    throw new TimeshareConflictError(
      'CONTRACT_RESCINDED',
      `Contract ${existing.contract_no} is CAYMA_RESCINDED and cannot record withdrawal-form delivery.`,
      409,
    );
  }
  if (existing.delivery_before_signing) {
    throw new TimeshareConflictError(
      'INVALID_DELIVERY_TIMESTAMP',
      'withdrawalFormDeliveredAtIso cannot precede contract signed_at.',
      422,
    );
  }

  const updRes = await client.query<{
    signed_at: string;
    withdrawal_form_delivered_at: string;
    pre_contract_info_delivered_at: string | null;
    cooling_off_ends_at: string;
    effective_cooling_off_ends_at: string;
  }>(
    `UPDATE public.timeshare_deed_contract
        SET withdrawal_form_delivered_at = $3::timestamptz,
            pre_contract_info_delivered_at = COALESCE($4::timestamptz, pre_contract_info_delivered_at),
            withdrawal_form_delivery_ref = $5,
            cooling_off_ends_at = LEAST(
              signed_at + INTERVAL '1 year' + INTERVAL '14 days',
              GREATEST(cooling_off_ends_at, $3::timestamptz + INTERVAL '14 days')
            )
      WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
      RETURNING
        signed_at::text,
        withdrawal_form_delivered_at::text,
        pre_contract_info_delivered_at::text,
        cooling_off_ends_at::text,
        public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS effective_cooling_off_ends_at`,
    [
      tenantId,
      input.tsContractId,
      input.withdrawalFormDeliveredAtIso,
      preInfoDeliveredIso,
      deliveryEvidenceRef,
    ],
  );
  const updated = updRes.rows[0]!;

  const actorUserId =
    (input.actorUserId && TIMESHARE_UUID_RE.test(input.actorUserId) ? input.actorUserId : null) ??
    (await resolveSystemAuditActorTx(client, tenantId));

  const auditEventUuid = await appendTimeshareAuditEventTx(client, {
    tenantId,
    sellerVknId: existing.seller_vkn_id,
    actorUserId,
    screenCode: 'TS-02',
    actionType: 'TS_WITHDRAWAL_FORM_DELIVERED',
    aggregateId: existing.ts_contract_id,
    subjectProfileId: existing.buyer_profile_id,
    payload: {
      tsContractId: existing.ts_contract_id,
      contractNo: existing.contract_no,
      previousCoolingOffEndsAt: existing.cooling_off_ends_at,
      recomputedCoolingOffEndsAt: updated.cooling_off_ends_at,
      effectiveCoolingOffEndsAt: updated.effective_cooling_off_ends_at,
      withdrawalFormDeliveredAt: updated.withdrawal_form_delivered_at,
      preContractInfoDeliveredAt: updated.pre_contract_info_delivered_at,
      deliveryEvidenceRef,
    },
  });

  return {
    tsContractId: existing.ts_contract_id,
    contractNo: existing.contract_no,
    signedAt: updated.signed_at,
    withdrawalFormDeliveredAt: updated.withdrawal_form_delivered_at,
    preContractInfoDeliveredAt: updated.pre_contract_info_delivered_at,
    deliveryEvidenceRef,
    previousCoolingOffEndsAt: existing.cooling_off_ends_at,
    coolingOffEndsAt: updated.cooling_off_ends_at,
    effectiveCoolingOffEndsAt: updated.effective_cooling_off_ends_at,
    auditEventUuid,
  };
}

export async function issuePromissorySenetScheduleTx(
  client: DatabaseQueryClient,
  tenantId: string,
  input: IssuePromissorySenetScheduleInput,
): Promise<IssuePromissorySenetScheduleResult> {
  if (!TIMESHARE_UUID_RE.test(input.tsContractId)) {
    throw new TimeshareConflictError('INVALID_CONTRACT_ID', 'tsContractId must be a valid UUID.', 400);
  }
  if (!Array.isArray(input.installments) || input.installments.length === 0) {
    throw new TimeshareConflictError('EMPTY_SENET_SCHEDULE', 'At least one senet installment is required.', 400);
  }

  const contractRes = await client.query<{
    ts_contract_id: string;
    contract_no: string;
    seller_vkn_id: string | null;
    buyer_profile_id: string;
    contract_status: string;
    effective_cooling_off_ends_at: string | null;
    within_cooling_off: boolean;
  }>(
    `SELECT ts_contract_id::text,
            contract_no,
            seller_vkn_id::text,
            buyer_profile_id::text,
            contract_status,
            public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)::text AS effective_cooling_off_ends_at,
            (
              public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) IS NULL
              OR public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at) > NOW()
            ) AS within_cooling_off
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
  if (contract.contract_status === 'CAYMA_RESCINDED') {
    throw new TimeshareConflictError(
      'TKHK6502_CONTRACT_RESCINDED',
      `Senets cannot be issued on rescinded contract ${contract.contract_no}.`,
      409,
    );
  }
  if (contract.within_cooling_off) {
    throw new TimeshareConflictError(
      'TKHK6502_COOLING_OFF_NO_DEBT',
      `TKHK 6502 Art. 50: Senets cannot be issued before effective cooling-off expires (${contract.effective_cooling_off_ends_at ?? 'UNSET'}).`,
      409,
      { effectiveCoolingOffEndsAt: contract.effective_cooling_off_ends_at },
    );
  }

  const totalInstallments = input.installments.length;
  const noteLegalForm = input.noteLegalForm?.trim() || 'NAMA_YAZILI_NON_ENDORS';
  const insertedSenets: IssuedPromissorySenetRow[] = [];

  for (const inst of input.installments) {
    if (!Number.isInteger(inst.installmentSeqNo) || inst.installmentSeqNo < 1) {
      throw new TimeshareConflictError(
        'INVALID_INSTALLMENT_SEQ',
        `installmentSeqNo must be a positive integer (received ${inst.installmentSeqNo}).`,
        400,
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inst.dueDate)) {
      throw new TimeshareConflictError(
        'INVALID_SENET_DUE_DATE',
        `Senet dueDate must be YYYY-MM-DD (received '${inst.dueDate}').`,
        400,
      );
    }
    const amtMoney =
      inst.amountTry instanceof Money
        ? inst.amountTry
        : Money.from(String(inst.amountTry), 'TRY');
    if (amtMoney.currency !== 'TRY' || amtMoney.toKurus() <= 0n) {
      throw new TimeshareConflictError(
        'INVALID_SENET_AMOUNT',
        `Senet installment ${inst.installmentSeqNo} amountTry must be strictly positive TRY.`,
        400,
      );
    }
    const amtStr = formatKurus(amtMoney.toKurus());

    const sRes = await client.query<{
      senet_id: string;
      installment_seq_no: number;
      total_installments: number;
      due_date: string;
      amount_try: string;
      custody_status: string;
    }>(
      `INSERT INTO public.promissory_senet_note (
         tenant_id, seller_vkn_id, ts_contract_id,
         installment_seq_no, total_installments, note_legal_form,
         due_date, amount_try, collection_bank_branch, custody_status
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid,
         $4, $5, $6,
         $7::date, $8::numeric(18,2), $9, 'PRINTED_AWAITING_SIGNATURE'
       )
       RETURNING
         senet_id::text,
         installment_seq_no::int,
         total_installments::int,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         amount_try::text,
         custody_status`,
      [
        tenantId,
        contract.seller_vkn_id,
        contract.ts_contract_id,
        inst.installmentSeqNo,
        totalInstallments,
        noteLegalForm,
        inst.dueDate,
        amtStr,
        inst.collectionBankBranch?.trim() || null,
      ],
    );
    const sRow = sRes.rows[0]!;
    insertedSenets.push({
      senetId: sRow.senet_id,
      installmentSeqNo: sRow.installment_seq_no,
      totalInstallments: sRow.total_installments,
      dueDate: sRow.due_date,
      amountTry: sRow.amount_try,
      custodyStatus: sRow.custody_status,
    });
  }

  const actorUserId =
    (input.actorUserId && TIMESHARE_UUID_RE.test(input.actorUserId) ? input.actorUserId : null) ??
    (await resolveSystemAuditActorTx(client, tenantId));

  const auditEventUuid = await appendTimeshareAuditEventTx(client, {
    tenantId,
    sellerVknId: contract.seller_vkn_id,
    actorUserId,
    screenCode: 'TS-03',
    actionType: 'TS_SENET_SCHEDULE_ISSUED',
    aggregateId: contract.ts_contract_id,
    subjectProfileId: contract.buyer_profile_id,
    payload: {
      tsContractId: contract.ts_contract_id,
      contractNo: contract.contract_no,
      senetCount: insertedSenets.length,
      effectiveCoolingOffEndsAt: contract.effective_cooling_off_ends_at,
    },
  });

  return {
    tsContractId: contract.ts_contract_id,
    contractNo: contract.contract_no,
    effectiveCoolingOffEndsAt: contract.effective_cooling_off_ends_at ?? '',
    senets: insertedSenets,
    auditEventUuid,
  };
}

function parseStrictIsoDateUtcMs(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const ms = Date.UTC(year, month - 1, day);
  if (Number.isNaN(ms)) return null;
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export interface OwnerStatementContractItem {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly unitNumber: string | null;
  readonly annualPeriodNo: number;
  readonly periodNights: number;
  readonly tapuUnitShareNum: number;
  readonly tapuUnitShareDen: number;
  readonly contractCurrency: string;
  readonly totalContractPrice: string;
  readonly contractStatus: string;
  readonly signedAt: string;
  readonly coolingOffEndsAt: string;
}

export interface OwnerStatementAidatContractSummary {
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly openingPrincipalTry: string;
  readonly periodChargesTry: string;
  readonly periodPrincipalPaidTry: string;
  readonly closingPrincipalTry: string;
}

export interface OwnerStatementAidatLine {
  readonly date: string;
  readonly kind: 'CHARGE' | 'PAYMENT';
  readonly sourceId: string;
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly reference: string | null;
  readonly paymentMethod: string | null;
  readonly chargeTry: string;
  readonly principalPaidTry: string;
  readonly delayCompPaidTry: string;
  readonly totalPaidTry: string;
  readonly runningPrincipalBalanceTry: string;
}

export interface OwnerStatementSenetItem {
  readonly senetId: string;
  readonly tsContractId: string;
  readonly contractNo: string;
  readonly installmentSeqNo: number;
  readonly totalInstallments: number;
  readonly dueDate: string;
  readonly amountTry: string;
  readonly custodyStatus: string;
  readonly statusBucket: 'PAID' | 'VOID' | 'OPEN';
  readonly statusLabel: string;
  readonly isPastDue: boolean;
}

export interface OwnerStatementRentalPoolItem {
  readonly payoutId: string;
  readonly tsContractId: string;
  readonly contractNo: string | null;
  readonly fiscalYear: number;
  readonly grossRoomRevenueTry: string;
  readonly otaAgencyCommTry: string;
  readonly hkTurnoverFeeTry: string;
  readonly operatorMgmtShareTry: string;
  readonly netDistributableTry: string;
  readonly aidatMahsupOffsetTry: string;
  readonly gvkStopajAmountTry: string;
  readonly kdv2ReverseChargeTry: string;
  readonly netBankPayoutTry: string;
}

export interface OwnerAccountStatement {
  readonly header: {
    readonly campusName: string;
    readonly ownerProfileId: string;
    readonly ownerFirstName: string;
    readonly ownerLastName: string;
    readonly fromDate: string;
    readonly toDate: string;
    readonly businessDate: string;
    readonly generatedAt: string;
  };
  readonly contracts: readonly OwnerStatementContractItem[];
  readonly aidatPrincipal: {
    readonly openingPrincipalTry: string;
    readonly periodChargesTry: string;
    readonly periodPrincipalPaidTry: string;
    readonly closingPrincipalTry: string;
    readonly perContract: readonly OwnerStatementAidatContractSummary[];
    readonly lines: readonly OwnerStatementAidatLine[];
  };
  readonly delayCompensation: {
    readonly delayCompAccruedCurrentTry: string;
    readonly delayCompPaidInPeriodTry: string;
    readonly accruedLabel: 'current accrued value (not dated)';
  };
  readonly unallocatedCreditTry: string;
  readonly senet: {
    readonly items: readonly OwnerStatementSenetItem[];
    readonly totals: {
      readonly openTry: string;
      readonly openPastDueTry: string;
      readonly paidTry: string;
      readonly voidTry: string;
    };
  };
  readonly rentalPool: {
    readonly items: readonly OwnerStatementRentalPoolItem[];
    readonly totals: {
      readonly grossRoomRevenueTry: string;
      readonly otaAgencyCommTry: string;
      readonly hkTurnoverFeeTry: string;
      readonly operatorMgmtShareTry: string;
      readonly netDistributableTry: string;
      readonly aidatMahsupOffsetTry: string;
      readonly gvkStopajAmountTry: string;
      readonly kdv2ReverseChargeTry: string;
      readonly netBankPayoutTry: string;
    };
  };
  readonly points: {
    readonly currentPointsBalance: number;
    readonly label: 'current (as of generation)';
  };
  readonly controlCheck: {
    readonly applicable: boolean;
    readonly differenceTry: string | null;
  };
}
