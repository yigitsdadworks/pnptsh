/**
 * @panoptesh/db — Canonical Core Folio Billing, Settlement & Night Audit Rollover Repository
 *
 * 100% PostgreSQL-backed financial spine:
 *   - `public.folio_window` (N-window per reservation)
 *   - `public.folio_ledger_entry` (append-only zero-float debit/credit ledger with 10% KDV + 2% Konaklama)
 *   - Real Zero-Balance Checkout Gate (`getReservationBalanceTry`)
 *   - Real Night Audit Rollover (`executeNightAuditRollover`):
 *       Posts room charges for all CHECKED_IN stays from `rms_daily_rate_restriction_grid`,
 *       records `public.night_audit_run_log`, and advances `resort_tenant_campus.current_business_date` +1 day.
 */

import crypto from 'node:crypto';
import { ACTIVE_PRE_ARRIVAL_STATUSES } from '@panoptesh/contracts';
import { Decimal, Money, computeGrossInclusiveTaxBreakdown, toDecimal } from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { decryptProfileIdentityFieldTx } from '../pii-blind-index.js';
import {
  normalizeStatutoryKdvPct,
  normalizeStatutoryKonaklamaPct,
  resolveOutputKdvGlAccount,
  resolveStatutoryTaxRatesTx,
} from './statutory-tax-rates.js';
import {
  defaultCanonicalWindowPurposeForNumber,
  resolveHotelOperatorVknIdTx,
  type CanonicalFolioWindowPurpose,
} from '../tenant-context-resolver.js';

export interface FolioSummaryRow {
  readonly folio_window_id: string;
  readonly reservation_id: string;
  readonly pnr_code: string;
  readonly guest_name: string;
  readonly unit_number: string | null;
  readonly window_number: number;
  readonly window_purpose: string;
  readonly window_status: string;
  readonly reservation_status: string;
  readonly entry_count: number;
  readonly total_debits_try: string;
  readonly total_credits_try: string;
  readonly balance_try: string;
}

export interface FolioLedgerEntryRow {
  readonly entry_id: string;
  readonly folio_window_id: string;
  readonly pnr_code: string | null;
  readonly unit_number: string | null;
  readonly business_date: string;
  readonly occurred_at: string;
  readonly entry_direction: string;
  readonly trx_code: string;
  readonly usali_schedule_code: string;
  readonly logo_gl_account_code: string;
  readonly net_amount_try: string;
  readonly kdv_rate_pct: string;
  readonly kdv_amount_try: string;
  readonly konaklama_tax_rate_pct: string;
  readonly konaklama_tax_amt_try: string;
  readonly gross_amount_try: string;
  readonly debit_amount_try: string;
  readonly credit_amount_try: string;
  readonly description: string | null;
  readonly reference_no: string | null;
}

export interface NightAuditRunRow {
  readonly audit_run_id: string;
  readonly business_date_closed: string;
  readonly cutoff_partition_ts: string;
  readonly guest_ledger_balance: string;
  readonly city_ledger_balance: string;
  readonly deposit_ledger_balance: string;
  readonly logo_mahsup_pushed: boolean;
}

export interface NightAuditRolloverResult {
  readonly auditRun: NightAuditRunRow;
  readonly closedBusinessDate: string;
  readonly nextBusinessDate: string;
  readonly inHouseStaysProcessed: number;
  readonly roomChargesPostedCount: number;
  readonly totalRoomRevenuePostedTry: string;
  readonly occupiedUnitsDirtiedCount: number;
  readonly stayoverTasksCreatedCount: number;
  readonly stayoverCleanTasksCreatedCount: number;
  readonly logoMahsupOutboxId: string | null;
  readonly logoMahsupOutboxIds?: readonly string[];
  readonly logoMahsupStatus?: 'ENQUEUED' | 'ZERO_ACTIVITY_DAY';
  readonly unpricedStays: readonly { readonly reservationId: string; readonly pnrCode: string }[];
}

export interface NightAuditBatchCheckpointRow {
  readonly tenant_id: string;
  readonly business_date: string;
  readonly job_id: string;
  readonly total_stays: number;
  readonly processed_stays: number;
  readonly last_reservation_id: string | null;
  readonly status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  readonly started_at: string;
  readonly updated_at: string;
}

export interface NightAuditChunkedRolloverResult {
  readonly completed: boolean;
  readonly jobId: string;
  readonly closedBusinessDate: string;
  readonly totalStays: number;
  readonly processedStays: number;
  readonly chunksExecuted: number;
  readonly chunkSize: number;
  readonly newlyPostedInChunks: number;
  readonly checkpoint: NightAuditBatchCheckpointRow;
  readonly rolloverResult: NightAuditRolloverResult | null;
}

export interface EodNoShowSweepInput {
  readonly actorStaffUserUuid: string;
  readonly applyOneNightPenalty?: boolean | undefined;
  readonly businessDate?: string | undefined;
}

export interface EodNoShowSweptReservation {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly previousStatus: string;
  readonly newStatus: 'NO_SHOW';
  readonly releasedUnitId: string | null;
  readonly penaltyPostedTry: string;
  readonly journalBatchId: string | null;
}

export interface EodNoShowSweepResult {
  readonly tenantId: string;
  readonly businessDate: string;
  readonly sweptCount: number;
  readonly totalPenaltyPostedTry: string;
  readonly reservations: readonly EodNoShowSweptReservation[];
}

export interface NightAuditOperationalReadiness {
  readonly businessDate: string;
  readonly openCashierShiftsCount: number;
  readonly openPosChecksCount: number;
  readonly unbatchedEftPosTerminalsCount: number;
  readonly pendingDueInsCount: number;
  readonly pendingDueOutsCount: number;
}

export interface CashierShiftSessionRow {
  readonly shift_session_id: string;
  readonly tenant_id: string;
  readonly cashier_user_id: string;
  readonly profit_center_id: string;
  readonly business_date: string;
  readonly opening_float_try: string;
  readonly system_expected_cash: string;
  readonly blind_declared_cash: string | null;
  readonly over_short_variance_try: string | null;
  readonly variance_reason_code: string | null;
  readonly shift_status: string;
  readonly opened_at: string;
  readonly closed_at: string | null;
}

export type FolioTenderKind = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';

export interface ResolvedTenderGlAccount {
  readonly tenderCode: string;
  readonly tenderKind: FolioTenderKind;
  readonly glAccountCode: string;
}

export interface CashierShiftListRow {
  readonly shift_session_id: string;
  readonly tenant_id: string;
  readonly cashier_user_id: string;
  readonly cashier_full_name: string | null;
  readonly profit_center_id: string;
  readonly facility_name_tr: string | null;
  readonly business_date: string;
  readonly opening_float_try: string;
  readonly system_expected_cash: string | null;
  readonly blind_declared_cash: string | null;
  readonly over_short_variance_try: string | null;
  readonly variance_reason_code: string | null;
  readonly shift_status: string;
  readonly opened_at: string;
  readonly closed_at: string | null;
}

export interface ProfitCenterOption {
  readonly profit_center_id: string;
  readonly facility_code: string;
  readonly facility_name_tr: string;
}

export interface AdvanceDepositBalanceRow {
  readonly reservation_id: string;
  readonly pnr_code: string;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly reservation_status: string;
  readonly deposit_balance_try: string;
}

/**
 * Resolve an active tender code to its Tekduzen GL account from public.folio_tender_gl_account.
 * Fails closed with FOLIO_TENDER_GL_NOT_MAPPED when unconfigured or inactive.
 */
export async function resolveTenderGlAccountTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  tenderCode: string,
): Promise<ResolvedTenderGlAccount> {
  const normalized = String(tenderCode ?? '').trim().toUpperCase();
  if (!normalized) {
    throw new Error('FOLIO_TENDER_GL_NOT_MAPPED: ');
  }
  const res = await client.query<{
    tender_code: string;
    tender_kind: FolioTenderKind;
    logo_gl_account_code: string;
  }>(
    `SELECT tender_code, tender_kind, logo_gl_account_code
       FROM public.folio_tender_gl_account
      WHERE tenant_id = $1::uuid
        AND tender_code = $2
        AND is_active = TRUE
      LIMIT 1`,
    [tenantUuid, normalized],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error(`FOLIO_TENDER_GL_NOT_MAPPED: ${normalized}`);
  }
  return {
    tenderCode: row.tender_code,
    tenderKind: row.tender_kind,
    glAccountCode: row.logo_gl_account_code,
  };
}

export interface ResolvedRevenueGlAccount {
  readonly mappingKey: string;
  readonly glAccountCode: string;
  readonly usaliScheduleCode: string;
  readonly taxCategoryHint: string | null;
  readonly applyAccommodationTax: boolean;
}

/**
 * Resolve an active revenue transaction code to its Tekduzen GL account & USALI schedule
 * from `public.folio_revenue_gl_account` (Wave-15 Sprint 02: O-P2-12).
 * Fails closed with `FOLIO_REVENUE_GL_NOT_MAPPED` when unconfigured.
 */
export async function resolveRevenueGlAccountTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  trxCode: string,
): Promise<ResolvedRevenueGlAccount> {
  const normalized = String(trxCode ?? '').trim().toUpperCase();
  if (!normalized) {
    throw new Error('FOLIO_REVENUE_GL_NOT_MAPPED: empty trxCode');
  }
  const res = await client.query<{
    mapping_key: string;
    logo_gl_account_code: string;
    usali_schedule_code: string;
    tax_category_hint: string | null;
    apply_accommodation_tax: boolean;
  }>(
    `SELECT mapping_key, logo_gl_account_code, usali_schedule_code,
            tax_category_hint, apply_accommodation_tax
       FROM public.folio_revenue_gl_account
      WHERE tenant_id = $1::uuid
        AND mapping_scope = 'TRX_CODE'
        AND mapping_key IN ($2, '*')
        AND is_active = TRUE
      ORDER BY CASE WHEN mapping_key = $2 THEN 0 ELSE 1 END
      LIMIT 1`,
    [tenantUuid, normalized],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error(`FOLIO_REVENUE_GL_NOT_MAPPED: ${normalized}`);
  }
  return {
    mappingKey: row.mapping_key,
    glAccountCode: row.logo_gl_account_code,
    usaliScheduleCode: row.usali_schedule_code,
    taxCategoryHint: row.tax_category_hint,
    applyAccommodationTax: Boolean(row.apply_accommodation_tax),
  };
}

/**
 * Resolve an active POS outlet's revenue GL account from `public.folio_revenue_gl_account`
 * (`mapping_scope = 'POS_OUTLET'`) or `public.profit_center_facility.revenue_gl_account_code`
 * (Wave-15 Sprint 02: O-P2-12). Fails closed with `POS_OUTLET_REVENUE_GL_NOT_MAPPED`.
 */
export async function resolvePosOutletRevenueGlAccountTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  profitCenterId: string,
  facilityCode?: string | null,
): Promise<{ readonly glAccountCode: string; readonly usaliScheduleCode: string }> {
  const cleanPcId = String(profitCenterId ?? '').trim();
  const cleanFacCode = typeof facilityCode === 'string' ? facilityCode.trim().toUpperCase() : '';
  const keys = [cleanPcId, ...(cleanFacCode ? [cleanFacCode] : []), '*'].filter(Boolean);

  const mapRes = await client.query<{
    mapping_key: string;
    logo_gl_account_code: string;
    usali_schedule_code: string;
  }>(
    `SELECT mapping_key, logo_gl_account_code, usali_schedule_code
       FROM public.folio_revenue_gl_account
      WHERE tenant_id = $1::uuid
        AND mapping_scope = 'POS_OUTLET'
        AND mapping_key = ANY($2::text[])
        AND is_active = TRUE
      ORDER BY CASE
        WHEN mapping_key = $3 THEN 0
        WHEN $4 <> '' AND mapping_key = $4 THEN 1
        ELSE 2
      END
      LIMIT 1`,
    [tenantUuid, keys, cleanPcId, cleanFacCode],
  );
  if (mapRes.rows[0]) {
    return {
      glAccountCode: mapRes.rows[0].logo_gl_account_code,
      usaliScheduleCode: mapRes.rows[0].usali_schedule_code,
    };
  }

  if (UUID_REGEX.test(cleanPcId)) {
    const pcRes = await client.query<{
      revenue_gl_account_code: string | null;
      usali_schedule_code: string | null;
    }>(
      `SELECT revenue_gl_account_code, usali_schedule_code
         FROM public.profit_center_facility
        WHERE tenant_id = $1::uuid
          AND profit_center_id = $2::uuid
        LIMIT 1`,
      [tenantUuid, cleanPcId],
    );
    const gl = pcRes.rows[0]?.revenue_gl_account_code?.trim();
    if (gl) {
      return {
        glAccountCode: gl,
        usaliScheduleCode: pcRes.rows[0]?.usali_schedule_code?.trim() || 'SCH-02-FNB',
      };
    }
  }

  throw new Error(`POS_OUTLET_REVENUE_GL_NOT_MAPPED: ${cleanPcId || cleanFacCode || 'UNKNOWN'}`);
}

async function resolveCashShiftForPostingTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  postedByUserId: string | null,
  resolvedTender: ResolvedTenderGlAccount,
): Promise<string | null> {
  if (resolvedTender.tenderKind === 'CASH') {
    if (!postedByUserId) {
      throw new Error('CASH_TENDER_REQUIRES_STAFF_ACTOR: cash postings require an authenticated staff actor');
    }
    const shiftRes = await client.query<{ shift_session_id: string }>(
      `SELECT shift_session_id::text
         FROM public.cashier_shift_session
        WHERE tenant_id = $1::uuid
          AND cashier_user_id = $2::uuid
          AND shift_status = 'OPEN'
        FOR SHARE`,
      [tenantUuid, postedByUserId],
    );
    const shiftId = shiftRes.rows[0]?.shift_session_id;
    if (!shiftId) {
      throw new Error(
        `CASHIER_SHIFT_NOT_OPEN: staff user ${postedByUserId} has no OPEN cashier shift for cash tender ${resolvedTender.tenderCode}`,
      );
    }
    return shiftId;
  }

  if (!postedByUserId) {
    return null;
  }
  const shiftRes = await client.query<{ shift_session_id: string }>(
    `SELECT shift_session_id::text
       FROM public.cashier_shift_session
      WHERE tenant_id = $1::uuid
        AND cashier_user_id = $2::uuid
        AND shift_status = 'OPEN'
      LIMIT 1`,
    [tenantUuid, postedByUserId],
  );
  return shiftRes.rows[0]?.shift_session_id ?? null;
}

export interface WindowTaxBucket {
  readonly kdvRatePct: number;
  readonly netAmountTry: string;
  readonly kdvAmountTry: string;
  readonly konaklamaTaxAmtTry: string;
  readonly grossAmountTry: string;
}

export interface AggregatedWindowTaxBreakdown {
  readonly netMoney: Money;
  readonly kdvMoney: Money;
  readonly konaklamaMoney: Money;
  readonly grossMoney: Money;
  readonly dominantKdvPct: number;
  readonly dominantKonaklamaPct: number;
  readonly taxBuckets: readonly WindowTaxBucket[];
  readonly derivedFromUnderlyingPostings: boolean;
}

function addIsoDaysLocal(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Aggregate actual net, KDV (bucketed by statutory rate 0%/1%/10%/20%), and Konaklama Vergisi
 * from a folio window's underlying active receivable postings, scaled proportionally to
 * `targetGrossMoney` when partial transfers occur.
 */
export async function aggregateWindowTaxBreakdownTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  folioWindowId: string,
  targetGrossMoney: Money,
  businessDate: string,
): Promise<AggregatedWindowTaxBreakdown> {
  const rowsRes = await client.query<{
    kdv_rate_pct: string;
    konaklama_tax_rate_pct: string;
    rem_net: string;
    rem_kdv: string;
    rem_kv: string;
    rem_gross: string;
  }>(
    `SELECT le.kdv_rate_pct::numeric(5,2)::text AS kdv_rate_pct,
            le.konaklama_tax_rate_pct::numeric(5,2)::text AS konaklama_tax_rate_pct,
            COALESCE(SUM(GREATEST(COALESCE(le.net_amount_try, le.amount_net_try, 0) - COALESCE(rev.rev_net, 0), 0)), 0)::numeric(18,2)::text AS rem_net,
            COALESCE(SUM(GREATEST(COALESCE(le.kdv_amount_try, 0) - COALESCE(rev.rev_kdv, 0), 0)), 0)::numeric(18,2)::text AS rem_kdv,
            COALESCE(SUM(GREATEST(COALESCE(le.konaklama_tax_amt_try, 0) - COALESCE(rev.rev_kv, 0), 0)), 0)::numeric(18,2)::text AS rem_kv,
            COALESCE(SUM(GREATEST(COALESCE(le.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0), 0)), 0)::numeric(18,2)::text AS rem_gross
       FROM public.folio_ledger_entry le
       LEFT JOIN (
         SELECT rev_row.reverses_entry_id,
                rev_row.logo_gl_account_code,
                COALESCE(SUM(COALESCE(rev_row.net_amount_try, rev_row.amount_net_try, 0)), 0) AS rev_net,
                COALESCE(SUM(COALESCE(rev_row.kdv_amount_try, 0)), 0) AS rev_kdv,
                COALESCE(SUM(COALESCE(rev_row.konaklama_tax_amt_try, 0)), 0) AS rev_kv,
                COALESCE(SUM(COALESCE(rev_row.gross_amount_try, 0)), 0) AS rev_gross
           FROM public.folio_ledger_entry rev_row
          WHERE rev_row.tenant_id = $1::uuid
            AND TRIM(rev_row.entry_direction) = 'C'
            AND rev_row.reverses_entry_id IS NOT NULL
          GROUP BY rev_row.reverses_entry_id, rev_row.logo_gl_account_code
       ) rev ON rev.reverses_entry_id = le.entry_id AND rev.logo_gl_account_code = le.logo_gl_account_code
      WHERE le.tenant_id = $1::uuid
        AND le.folio_window_id = $2::uuid
        AND TRIM(le.entry_direction) = 'D'
        AND le.reverses_entry_id IS NULL
        AND le.logo_gl_account_code LIKE '120.01.%'
        AND COALESCE(le.transaction_group, '') NOT IN ('PAYMENT', 'CITY_LEDGER', 'DEPOSIT', 'SETTLEMENT')
      GROUP BY le.kdv_rate_pct, le.konaklama_tax_rate_pct`,
    [tenantUuid, folioWindowId],
  );

  let windowGross = Money.zero('TRY');
  let windowKdv = Money.zero('TRY');
  let windowKv = Money.zero('TRY');
  let dominantKdvRate = 0;
  let dominantKdvKurus = -1n;
  let dominantKvRate = 0;
  let dominantKvKurus = -1n;

  const bucketMap = new Map<
    number,
    { net: Money; kdv: Money; kv: Money; gross: Money }
  >();

  for (const r of rowsRes.rows) {
    const g = Money.from(r.rem_gross, 'TRY');
    if (g.toKurus() <= 0n) continue;
    const n = Money.from(r.rem_net, 'TRY');
    const kdv = Money.from(r.rem_kdv, 'TRY');
    const kv = Money.from(r.rem_kv, 'TRY');
    const kdvRate = normalizeStatutoryKdvPct(Number(r.kdv_rate_pct));
    const kvRate = normalizeStatutoryKonaklamaPct(Number(r.konaklama_tax_rate_pct));

    windowGross = windowGross.add(g);
    windowKdv = windowKdv.add(kdv);
    windowKv = windowKv.add(kv);

    if (kdv.toKurus() > dominantKdvKurus) {
      dominantKdvKurus = kdv.toKurus();
      dominantKdvRate = kdv.toKurus() > 0n ? kdvRate : 0;
    }
    if (kv.toKurus() > dominantKvKurus) {
      dominantKvKurus = kv.toKurus();
      dominantKvRate = kv.toKurus() > 0n ? kvRate : 0;
    }

    const existing = bucketMap.get(kdvRate);
    if (existing) {
      bucketMap.set(kdvRate, {
        net: existing.net.add(n),
        kdv: existing.kdv.add(kdv),
        kv: existing.kv.add(kv),
        gross: existing.gross.add(g),
      });
    } else {
      bucketMap.set(kdvRate, { net: n, kdv, kv, gross: g });
    }
  }

  if (windowGross.toKurus() > 0n) {
    const exactMatch = targetGrossMoney.toKurus() === windowGross.toKurus();
    const ratio = exactMatch
      ? new Decimal(1)
      : targetGrossMoney.amount.div(windowGross.amount);

    const kdvMoney = exactMatch
      ? windowKdv
      : Money.from(windowKdv.amount.mul(ratio), 'TRY');
    const konaklamaMoney = exactMatch
      ? windowKv
      : Money.from(windowKv.amount.mul(ratio), 'TRY');
    const netMoney = targetGrossMoney.subtract(kdvMoney).subtract(konaklamaMoney);

    const taxBuckets: WindowTaxBucket[] = Array.from(bucketMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([kdvRatePct, b]) => {
        const bGross = exactMatch ? b.gross : Money.from(b.gross.amount.mul(ratio), 'TRY');
        const bKdv = exactMatch ? b.kdv : Money.from(b.kdv.amount.mul(ratio), 'TRY');
        const bKv = exactMatch ? b.kv : Money.from(b.kv.amount.mul(ratio), 'TRY');
        const bNet = bGross.subtract(bKdv).subtract(bKv);
        return {
          kdvRatePct,
          netAmountTry: bNet.amount.toFixed(2),
          kdvAmountTry: bKdv.amount.toFixed(2),
          konaklamaTaxAmtTry: bKv.amount.toFixed(2),
          grossAmountTry: bGross.amount.toFixed(2),
        };
      });

    return {
      netMoney,
      kdvMoney,
      konaklamaMoney,
      grossMoney: targetGrossMoney,
      dominantKdvPct: kdvMoney.toKurus() > 0n ? dominantKdvRate : 0,
      dominantKonaklamaPct: konaklamaMoney.toKurus() > 0n ? dominantKvRate : 0,
      taxBuckets,
      derivedFromUnderlyingPostings: true,
    };
  }

  // Fallback only when no underlying charges exist on the window yet
  const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(client, tenantUuid, businessDate, true);
  const { netMoney, konaklamaMoney, kdvMoney } = computeGrossInclusiveTaxBreakdown(
    targetGrossMoney,
    kdvPct,
    konaklamaPct,
  );
  return {
    netMoney,
    kdvMoney,
    konaklamaMoney,
    grossMoney: targetGrossMoney,
    dominantKdvPct: kdvPct,
    dominantKonaklamaPct: konaklamaPct,
    taxBuckets: [
      {
        kdvRatePct: kdvPct,
        netAmountTry: netMoney.amount.toFixed(2),
        kdvAmountTry: kdvMoney.amount.toFixed(2),
        konaklamaTaxAmtTry: konaklamaMoney.amount.toFixed(2),
        grossAmountTry: targetGrossMoney.amount.toFixed(2),
      },
    ],
    derivedFromUnderlyingPostings: false,
  };
}

export interface CityLedgerAgingAgencyBucket {
  readonly cariId: string | null;
  readonly agencyCode: string;
  readonly legalTitle: string;
  readonly current0To30DaysTry: string;
  readonly aging31To60DaysTry: string;
  readonly aging61To90DaysTry: string;
  readonly agingOver90DaysTry: string;
  readonly totalArBalanceTry: string;
}

export interface CityLedgerAgingReport {
  readonly businessDate: string;
  readonly current0To30DaysTry: string;
  readonly aging31To60DaysTry: string;
  readonly aging61To90DaysTry: string;
  readonly agingOver90DaysTry: string;
  readonly totalArBalanceTry: string;
  readonly agencies: readonly CityLedgerAgingAgencyBucket[];
  readonly vuk231SevenDayCountdownEntries: readonly {
    readonly stayId: string;
    readonly reservationId: string;
    readonly pnrCode: string;
    readonly agencyCode: string;
    readonly checkoutDate: string;
    readonly daysRemainingToInvoice: number;
    readonly grossMatrahTry: string;
  }[];
}

export interface BatchAgencyVknInvoiceItem {
  readonly invoiceId: string;
  readonly outboxId: string;
  readonly sellerVknId: string;
  readonly gibInvoiceNumber: string | null;
  readonly ettnGuid: string | null;
  readonly logoSyncStatus: 'QUEUED';
  readonly windowIds: readonly string[];
  readonly settledStaysCount: number;
  readonly totalNetTry: string;
  readonly kdvTotalTry: string;
  readonly konaklamaTaxTotalTry: string;
  readonly totalGrossTry: string;
  readonly taxBuckets: readonly WindowTaxBucket[];
  readonly vuk231StatutoryDeadlineMet: boolean;
}

export interface BatchAgencyInvoiceResult {
  readonly invoiceId: string;
  readonly outboxId: string;
  readonly agencyCode: string;
  readonly cariId: string | null;
  readonly invoiceNumber: string | null;
  readonly gibInvoiceNumber: string | null;
  readonly ettnGuid: string | null;
  readonly logoSyncStatus: 'QUEUED';
  readonly settledStaysCount: number;
  readonly totalNetTry: string;
  readonly kdvTotalTry: string;
  readonly konaklamaTaxTotalTry: string;
  readonly totalGrossTry: string;
  readonly taxBuckets?: readonly WindowTaxBucket[];
  readonly vuk231StatutoryDeadlineMet: boolean;
  readonly eFaturaOutboxStaged: boolean;
  readonly invoices: readonly BatchAgencyVknInvoiceItem[];
}

export interface CloseBankPosBatchResult {
  readonly batchId: string;
  readonly outboxId: string;
  readonly clearingJournalBatchId?: string | null;
  readonly bankTerminalId: string | null;
  readonly closedCount: number;
  readonly status: 'BATCHED' | 'SETTLED';
  readonly businessDate: string;
  readonly grossTotalTry: string;
  readonly mdrCommissionTry: string;
  readonly netSettlementTry: string;
  readonly posTrxIds: readonly string[];
}

export interface KurFarkiPostingResult {
  readonly voucherId: string;
  readonly invoiceId: string;
  readonly journalBatchId: string;
  readonly outboxId: string;
  readonly postingStatus: 'POSTED_TO_GL';
  readonly gibInvoiceNumber: string | null;
  readonly logoSyncStatus: 'QUEUED';
  readonly routedGlAccount: string;
  readonly grossKurFarkiTry: string;
  readonly kdvInternalTry: string;
  readonly netKurFarkiTry: string;
}

export interface AdvanceDepositResult {
  readonly entryId: string;
  readonly journalBatchId: string;
  readonly folioWindowId: string;
  readonly amountTry: string;
  readonly remainingDepositBalanceTry: string;
}

export type NightAuditPreCheckSeverity = 'BLOCKER' | 'WARNING_REQUIRES_COMPLIANCE_ACK';

export interface NightAuditPreCheckBlocker {
  readonly code:
    | 'UNRESOLVED_DUE_INS'
    | 'UNRESOLVED_DUE_OUTS'
    | 'IN_HOUSE_MISSING_RATES'
    | 'OPEN_CASHIER_SHIFTS'
    | 'OPEN_POS_CHECKS'
    | 'UNBATCHED_EFT_POS'
    | 'UNRESOLVED_HK_DISCREPANCIES'
    | 'KBS_DELIVERY_FAILURES'
    | 'DEPARTED_OPEN_BALANCES';
  readonly severity?: NightAuditPreCheckSeverity;
  readonly count: number;
  readonly message: string;
}

export interface NightAuditPreCheckReport {
  readonly currentBusinessDate: string;
  readonly unresolvedDueIns: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
  readonly unresolvedDueOuts: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
  readonly inHouseMissingRates: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
  readonly openCashierShiftsCount: number;
  readonly openPosChecksCount: number;
  readonly unbatchedEftPosCount: number;
  readonly unresolvedHkDiscrepanciesCount: number;
  readonly kbsDeliveryFailuresCount: number;
  readonly departedOpenBalances: readonly {
    readonly reservation_id: string;
    readonly pnr_code: string;
    readonly guest_name: string;
    readonly unit_number: string | null;
    readonly open_balance_try: string;
  }[];
  readonly blockers: readonly NightAuditPreCheckBlocker[];
  readonly complianceWarnings: readonly NightAuditPreCheckBlocker[];
  readonly canRollover: boolean;
  readonly canRolloverCleanly: boolean;
}

export interface PrintableFolioStatement {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly campusName: string;
  readonly propertyAddress: string | null;
  readonly city: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly guestName: string;
  readonly guestTcknOrPassport: string | null;
  readonly unitNumber: string | null;
  readonly blockName: string | null;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly entries: readonly FolioLedgerEntryRow[];
  readonly totalNetTry: string;
  readonly totalKonaklamaTry: string;
  readonly totalKdvTry: string;
  readonly totalDebitsTry: string;
  readonly totalCreditsTry: string;
  readonly balanceDueTry: string;
}

export interface LiveManagementFlashReport {
  readonly campusName: string;
  readonly businessDate: string;
  readonly totalUnits: number;
  readonly occupiedUnits: number;
  readonly vacantUnits: number;
  readonly dirtyUnits: number;
  readonly oooUnits: number;
  readonly availableForSaleUnits: number;
  readonly occupancyPct: string;
  readonly roomsRevenueTry: string;
  readonly fnbRevenueTry: string;
  readonly spaRevenueTry: string;
  readonly otherRevenueTry: string;
  readonly totalRevenueTry: string;
  readonly adrTry: string;
  readonly revparTry: string;
  readonly openGuestLedgerTry: string;
  readonly reservationsByStatus: Readonly<Record<string, number>>;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function extractNightlyBreakdownAmountTry(breakdownJsonb: unknown, businessDate: string): Money | null {
  if (!breakdownJsonb || typeof breakdownJsonb !== 'object') return null;
  const parseCandidate = (val: unknown): Money | null => {
    if (typeof val === 'number' || typeof val === 'string') {
      const m = Money.from(val, 'TRY');
      return m.toKurus() > 0n ? m : null;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const raw = obj['grossTry'] ?? obj['amountTry'] ?? obj['rateTry'] ?? obj['totalTry'] ?? obj['priceTry'];
      if (typeof raw === 'number' || typeof raw === 'string') {
        const m = Money.from(raw, 'TRY');
        return m.toKurus() > 0n ? m : null;
      }
    }
    return null;
  };
  if (Array.isArray(breakdownJsonb)) {
    for (const item of breakdownJsonb) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const d = String(rec['date'] ?? rec['stayDate'] ?? rec['businessDate'] ?? '').slice(0, 10);
        if (d === businessDate) {
          return parseCandidate(rec);
        }
      }
    }
    return null;
  }
  const map = breakdownJsonb as Record<string, unknown>;
  if (businessDate in map) {
    return parseCandidate(map[businessDate]);
  }
  return null;
}

function computeTotalStayNights(arrivalDate: string, departureDate: string): number {
  const aMs = Date.parse(`${arrivalDate.slice(0, 10)}T00:00:00Z`);
  const dMs = Date.parse(`${departureDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(aMs) || !Number.isFinite(dMs)) return 1;
  return Math.max(1, Math.round((dMs - aMs) / 86_400_000));
}

async function resolvePairedRevenueGlTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  orig: {
    readonly folio_window_id: string;
    readonly journal_batch_id: string | null;
    readonly reference_no: string | null;
    readonly usali_schedule_code: string;
    readonly trx_code: string;
    readonly konaklama_tax_rate_pct: string;
  },
): Promise<string> {
  if (orig.journal_batch_id || orig.reference_no) {
    const pairRes = await client.query<{ logo_gl_account_code: string }>(
      `SELECT logo_gl_account_code
       FROM public.folio_ledger_entry
       WHERE tenant_id = $1::uuid
         AND folio_window_id = $2::uuid
         AND TRIM(entry_direction) = 'C'
         AND logo_gl_account_code LIKE '600.%'
         AND (
           ($3::uuid IS NOT NULL AND journal_batch_id = $3::uuid)
           OR ($4::text IS NOT NULL AND reference_no = $4::text)
         )
       ORDER BY (CASE WHEN $3::uuid IS NOT NULL AND journal_batch_id = $3::uuid THEN 0 ELSE 1 END) ASC,
                occurred_at DESC
       LIMIT 1`,
      [tenantUuid, orig.folio_window_id, orig.journal_batch_id, orig.reference_no],
    );
    if (pairRes.rows[0]?.logo_gl_account_code) {
      return pairRes.rows[0].logo_gl_account_code;
    }
  }
  const isRoom =
    Number(orig.konaklama_tax_rate_pct) > 0 ||
    orig.usali_schedule_code === 'ROOMS' ||
    orig.usali_schedule_code === 'SCH-01';
  if (isRoom) return '600.01.001';
  if (orig.usali_schedule_code === 'SPA_WELLNESS' || /SPA|THERM|CLIN/i.test(orig.trx_code)) {
    return '600.03.001';
  }
  if (orig.usali_schedule_code === 'FNB' || orig.usali_schedule_code === 'SCH-02' || /FNB|POS|BAR|REST/i.test(orig.trx_code)) {
    return '600.02.001';
  }
  return '600.09.001';
}

async function ensureDefaultVknId(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  return resolveHotelOperatorVknIdTx(client, tenantUuid);
}

async function getTenantBusinessDate(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const res = await client.query<{ bd: string | null }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantUuid],
  );
  const bd = res.rows[0]?.bd?.trim();
  if (!bd) {
    throw new Error(
      `MISSING_PROPERTY_BUSINESS_DATE: Property current_business_date is not configured for tenant ${tenantUuid}.`,
    );
  }
  return bd;
}

async function ensureWindowTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  reservationId: string,
  windowNumber = 1,
): Promise<{ folioWindowId: string; sellerVknId: string; unitId: string | null }> {
  const vknId = await ensureDefaultVknId(client, tenantUuid);
  const resInfo = await client.query<{ primary_profile_id: string; assigned_unit_id: string | null }>(
    `SELECT primary_profile_id, assigned_unit_id FROM public.reservation_master
     WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
    [tenantUuid, reservationId],
  );
  const r = resInfo.rows[0];
  if (!r) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);

  const winNo = Math.min(Math.max(1, Math.trunc(windowNumber)), 8);
  const existing = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
    `SELECT folio_window_id, seller_vkn_id FROM public.folio_window
     WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = $3`,
    [tenantUuid, reservationId, winNo],
  );
  if (existing.rows[0]) {
    return {
      folioWindowId: existing.rows[0].folio_window_id,
      sellerVknId: existing.rows[0].seller_vkn_id,
      unitId: r.assigned_unit_id,
    };
  }

  const winId = crypto.randomUUID();
  const purpose = defaultCanonicalWindowPurposeForNumber(winNo);
  await client.query(
    `INSERT INTO public.folio_window (
       folio_window_id, tenant_id, reservation_id, window_number,
       window_purpose, seller_vkn_id, payer_profile_id, window_status
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::uuid, $7::uuid, 'OPEN'
     )`,
    [winId, tenantUuid, reservationId, winNo, purpose, vknId, r.primary_profile_id],
  );
  return { folioWindowId: winId, sellerVknId: vknId, unitId: r.assigned_unit_id };
}

export class CoreFolioAndNightAuditRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listFolioSummaries(tenantId: string, limit = 100): Promise<FolioSummaryRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<FolioSummaryRow>(
        `SELECT fw.folio_window_id,
                fw.reservation_id,
                r.pnr_code,
                (p.first_name || ' ' || p.last_name) AS guest_name,
                u.unit_number,
                fw.window_number,
                fw.window_purpose,
                fw.window_status,
                r.reservation_status,
                COUNT(le.entry_id) FILTER (WHERE le.logo_gl_account_code LIKE '120.01.%')::int AS entry_count,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code LIKE '120.01.%' THEN COALESCE(le.debit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS total_debits_try,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code LIKE '120.01.%' THEN COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS total_credits_try,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code LIKE '120.01.%' THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_window fw
         INNER JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid
         GROUP BY fw.folio_window_id, r.pnr_code, p.first_name, p.last_name, u.unit_number, r.reservation_status
         ORDER BY fw.window_status ASC, r.pnr_code DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async listFolioEntries(
    tenantId: string,
    reservationIdOrOptions?: string | {
      readonly reservationId?: string | undefined;
      readonly startDate?: string | undefined;
      readonly endDate?: string | undefined;
      readonly page?: number | undefined;
      readonly pageSize?: number | undefined;
      readonly limit?: number | undefined;
    },
    limit = 120,
  ): Promise<FolioLedgerEntryRow[]> {
    const opts =
      typeof reservationIdOrOptions === 'string'
        ? { reservationId: reservationIdOrOptions, limit }
        : reservationIdOrOptions
          ? { limit, ...reservationIdOrOptions }
          : { limit };
    const paged = await this.listFolioEntriesPaginated(tenantId, opts);
    return paged.rows;
  }

  public async listFolioEntriesPaginated(
    tenantId: string,
    options?: {
      readonly reservationId?: string | undefined;
      readonly startDate?: string | undefined;
      readonly endDate?: string | undefined;
      readonly page?: number | undefined;
      readonly pageSize?: number | undefined;
      readonly limit?: number | undefined;
    },
  ): Promise<{
    readonly rows: FolioLedgerEntryRow[];
    readonly totalCount: number;
    readonly page: number;
    readonly pageSize: number;
    readonly totalPages: number;
    readonly hasMore: boolean;
    readonly startDate: string | null;
    readonly endDate: string | null;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    const startDate =
      options?.startDate && isoRe.test(options.startDate.trim()) ? options.startDate.trim() : null;
    const endDate =
      options?.endDate && isoRe.test(options.endDate.trim()) ? options.endDate.trim() : null;
    const page = Math.max(1, Math.trunc(options?.page ?? 1));
    const pageSize = Math.min(
      Math.max(1, Math.trunc(options?.pageSize ?? options?.limit ?? 120)),
      1000,
    );
    const offset = (page - 1) * pageSize;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      const whereParts: string[] = ['le.tenant_id = $1::uuid'];
      if (options?.reservationId) {
        params.push(options.reservationId);
        whereParts.push(`fw.reservation_id = $${params.length}::uuid`);
      }
      if (startDate) {
        params.push(startDate);
        whereParts.push(`le.business_date >= $${params.length}::date`);
      }
      if (endDate) {
        params.push(endDate);
        whereParts.push(`le.business_date <= $${params.length}::date`);
      }
      const whereSql = whereParts.join(' AND ');

      const countRes = await client.query<{ total_count: number }>(
        `SELECT COUNT(*)::int AS total_count
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE ${whereSql}`,
        params,
      );
      const totalCount = Number(countRes.rows[0]?.total_count ?? 0);

      const queryParams = [...params, pageSize, offset];
      const limitParam = `$${params.length + 1}`;
      const offsetParam = `$${params.length + 2}`;

      const res = await client.query<FolioLedgerEntryRow>(
        `SELECT le.entry_id,
                le.folio_window_id,
                r.pnr_code,
                u.unit_number,
                TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date,
                le.occurred_at::text,
                TRIM(le.entry_direction) AS entry_direction,
                le.trx_code,
                le.usali_schedule_code,
                le.logo_gl_account_code,
                le.net_amount_try::text,
                le.kdv_rate_pct::text,
                le.kdv_amount_try::text,
                le.konaklama_tax_rate_pct::text,
                le.konaklama_tax_amt_try::text,
                le.gross_amount_try::text,
                COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                COALESCE(le.credit_amount_try, 0)::numeric(18,2)::text AS credit_amount_try,
                le.description,
                le.reference_no
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN public.physical_unit u ON u.unit_id = le.unit_id
         WHERE ${whereSql}
         ORDER BY le.occurred_at DESC, le.entry_id ASC
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        queryParams,
      );

      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        rows: res.rows,
        totalCount,
        page,
        pageSize,
        totalPages,
        hasMore: page * pageSize < totalCount,
        startDate,
        endDate,
      };
    });
  }

  public async getReservationBalanceTry(tenantId: string, reservationId: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ balance_try: string }>(
        `SELECT COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                       THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      return Money.from(res.rows[0]?.balance_try ?? '0.00', 'TRY').amount.toFixed(2);
    });
  }

  public async getFolioWindowBalanceTry(tenantId: string, folioWindowId: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ balance_try: string }>(
        `SELECT COALESCE(SUM(COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0)), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid
           AND folio_window_id = $2::uuid
           AND logo_gl_account_code LIKE '120.01.%'`,
        [tenantUuid, folioWindowId],
      );
      return Money.from(res.rows[0]?.balance_try ?? '0.00', 'TRY').amount.toFixed(2);
    });
  }

  public async getReservationDepositBalanceTry(tenantId: string, reservationId: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ balance_try: string }>(
        `SELECT COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      return Money.from(res.rows[0]?.balance_try ?? '0.00', 'TRY').amount.toFixed(2);
    });
  }

  public async postFolioCharge(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly trxCode: string;
      readonly grossAmountTry: number | string;
      readonly applyAccommodationTax?: boolean;
      readonly kdvTaxTypeCode?: string | null;
      readonly explicitKdvRatePct?: 0 | 1 | 10 | 20;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, (client) =>
      this.postFolioChargeWithClient(client, tenantUuid, input),
    );
  }

  public async postFolioChargeWithClient(
    client: DatabaseQueryClient,
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly trxCode: string;
      readonly grossAmountTry: number | string;
      readonly applyAccommodationTax?: boolean;
      readonly kdvTaxTypeCode?: string | null;
      readonly explicitKdvRatePct?: 0 | 1 | 10 | 20;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const grossMoney = Money.from(input.grossAmountTry, 'TRY');
    if (grossMoney.toKurus() <= 0n) {
      throw new Error('CHARGE_AMOUNT_MUST_BE_POSITIVE');
    }
    const trx = input.trxCode.trim().toUpperCase().slice(0, 20);
    if (!trx) throw new Error('TRX_CODE_REQUIRED');

    const resolvedRevGl = await resolveRevenueGlAccountTx(client, tenantUuid, trx);
    const isRoom = input.applyAccommodationTax ?? resolvedRevGl.applyAccommodationTax;
    const usali = resolvedRevGl.usaliScheduleCode;
    const glCode = resolvedRevGl.glAccountCode;
    const taxCategoryHint = input.kdvTaxTypeCode?.trim()
      ? input.kdvTaxTypeCode.trim().toUpperCase()
      : resolvedRevGl.taxCategoryHint?.trim()
        ? resolvedRevGl.taxCategoryHint.trim().toUpperCase()
        : isRoom
          ? 'ROOM'
          : 'FNB';

    const businessDate = await getTenantBusinessDate(client, tenantUuid);

    // Read live statutory tax rates from public.statutory_tax_rate_schedule & compute exact integer-kurus breakdown
    const resolvedTax =
      input.explicitKdvRatePct !== undefined && !isRoom
        ? {
            kdvPct: normalizeStatutoryKdvPct(input.explicitKdvRatePct),
            konaklamaPct: 0 as const,
          }
        : await resolveStatutoryTaxRatesTx(
            client,
            tenantUuid,
            businessDate,
            isRoom,
            taxCategoryHint,
          );
    const { kdvPct, konaklamaPct } = resolvedTax;
    const { netMoney, konaklamaMoney, kdvMoney } = computeGrossInclusiveTaxBreakdown(
      grossMoney,
      kdvPct,
      konaklamaPct,
    );

      let folioWindowId: string;
      let sellerVknId: string;
      let unitId: string | null;

      // When no explicit windowNumber is forced, auto-route via folio_routing_rule & reservation_master.folio_routing_rules_jsonb
      if (input.windowNumber === undefined) {
        try {
          const resolvedWin = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
            reservationId: input.reservationId,
            trxCode: trx,
            departmentCode: usali,
            defaultWindowNumber: 1,
            allowNoPost: true,
          });
          folioWindowId = resolvedWin.folioWindowId;
          sellerVknId = resolvedWin.sellerVknId;
          unitId = resolvedWin.unitId;
        } catch (err) {
          if (err instanceof FolioResolutionError && err.code === 'ROOM_NOT_OCCUPIED_OR_NO_POST') {
            // Non-CHECKED_IN reservation (e.g. CONFIRMED pre-arrival or CANCELLED penalty):
            // still evaluate folio_routing_rule (deterministic priority + created_at) and reservation_master.folio_routing_rules_jsonb
            const routeRes = await client.query<{ target_folio_window_id: string }>(
              `SELECT target_folio_window_id::text FROM public.folio_routing_rule
               WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                 AND ($3 ILIKE trx_code_pattern OR $4 ILIKE trx_code_pattern OR trx_code_pattern = '*')
               ORDER BY priority ASC, created_at ASC
               LIMIT 1`,
              [tenantUuid, input.reservationId, trx, usali],
            );
            if (routeRes.rows[0]?.target_folio_window_id) {
              const targetWinRes = await client.query<{
                folio_window_id: string;
                seller_vkn_id: string;
                window_status: string;
                window_number: number;
              }>(
                `SELECT folio_window_id::text, seller_vkn_id::text, window_status, window_number
                   FROM public.folio_window
                  WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid
                  LIMIT 1`,
                [tenantUuid, routeRes.rows[0].target_folio_window_id],
              );
              const targetWin = targetWinRes.rows[0];
              if (!targetWin) {
                throw new Error(`FOLIO_WINDOW_NOT_FOUND: Routed target window ${routeRes.rows[0].target_folio_window_id} not found`);
              }
              if (targetWin.window_status === 'CLOSED' || targetWin.window_status === 'LOCKED') {
                throw new FolioResolutionError(
                  422,
                  'FOLIO_WINDOW_CLOSED',
                  `Routed folio window W${targetWin.window_number} (${targetWin.folio_window_id}) is ${targetWin.window_status}.`,
                );
              }
              const unitRes = await client.query<{ assigned_unit_id: string | null }>(
                `SELECT assigned_unit_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
                [tenantUuid, input.reservationId],
              );
              folioWindowId = targetWin.folio_window_id;
              sellerVknId = targetWin.seller_vkn_id;
              unitId = unitRes.rows[0]?.assigned_unit_id ?? null;
            } else {
              let targetWinNo = 1;
              const jsonbRes = await client.query<{ folio_routing_rules_jsonb: Record<string, unknown> | null }>(
                `SELECT COALESCE(folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
                   FROM public.reservation_master
                  WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                  LIMIT 1`,
                [tenantUuid, input.reservationId],
              );
              const rules = jsonbRes.rows[0]?.folio_routing_rules_jsonb;
              if (rules && typeof rules === 'object') {
                for (const [patternKey, rawWin] of Object.entries(rules)) {
                  if (matchesRoutingPattern(patternKey, trx) || matchesRoutingPattern(patternKey, usali)) {
                    const parsedWin =
                      typeof rawWin === 'number'
                        ? rawWin
                        : parseInt(String(rawWin).replace(/^W/i, ''), 10);
                    if (Number.isInteger(parsedWin) && parsedWin >= 1 && parsedWin <= 8) {
                      targetWinNo = parsedWin;
                      break;
                    }
                  }
                }
              }
              const winInfo = await ensureWindowTx(client, tenantUuid, input.reservationId, targetWinNo);
              folioWindowId = winInfo.folioWindowId;
              sellerVknId = winInfo.sellerVknId;
              unitId = winInfo.unitId;
            }
          } else {
            throw err;
          }
        }
      } else {
        const winInfo = await ensureWindowTx(
          client,
          tenantUuid,
          input.reservationId,
          input.windowNumber,
        );
        folioWindowId = winInfo.folioWindowId;
        sellerVknId = winInfo.sellerVknId;
        unitId = winInfo.unitId;
      }
      const entryId = crypto.randomUUID();
      const offsetId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const grossStr = grossMoney.amount.toFixed(2);
      const netStr = netMoney.amount.toFixed(2);
      const kdvStr = kdvMoney.amount.toFixed(2);
      const konakStr = konaklamaMoney.amount.toFixed(2);

      const descText = input.description?.trim() || null;
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Journal Batch:
      //   1. DEBIT  120.01.001 (Guest Ledger Receivable - Gross)
      //   2. CREDIT 600.xx.001 (Net Revenue) + 391.01.xxx (Output KDV) + 360.02.001 (Accommodation Tax, rooms only)
      const hasTaxSplit = kdvMoney.toKurus() > 0n || konaklamaMoney.toKurus() > 0n;
      const kdvGlAccountCode = resolveOutputKdvGlAccount(kdvPct);
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', $7, $8, '120.01.001',
           $9, $10, $11, $12, $13,
           $14, 'TRY', $14, $14, 0.00,
           $9, false, 'RECEIVABLE', $15::uuid, $16, $17
         )`,
        [
          entryId, tenantUuid, folioWindowId, sellerVknId, unitId,
          businessDate, trx, usali,
          netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
          grossStr, batchId, descText, refText,
        ],
      );
      if (hasTaxSplit) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', $7, $8, $9,
             $10, $11, 0.00, $12, 0.00,
             $10, 'TRY', $10, 0.00, $10,
             $10, true, $8, $13::uuid, $14, $15
           )`,
          [
            offsetId, tenantUuid, folioWindowId, sellerVknId, unitId,
            businessDate, `${trx}_REV`.slice(0, 24), usali, glCode,
            netStr, kdvPct, konaklamaPct, batchId, descText, refText,
          ],
        );
        if (kdvMoney.toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', $7, 'SCH-TAX-KDV', $8,
               0.00, $9, $10, 0.00, 0.00,
               $10, 'TRY', $10, 0.00, $10,
               0.00, false, 'TAX_LIABILITY', $11::uuid, $12, $13
             )`,
            [
              crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
              businessDate, `${trx}_KDV`.slice(0, 24), kdvGlAccountCode, kdvPct, kdvStr, batchId, descText, refText,
            ],
          );
        }
        if (konaklamaMoney.toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', $7, 'SCH-TAX-KONAK', '360.02.001',
               0.00, 0.00, 0.00, $8, $9,
               $9, 'TRY', $9, 0.00, $9,
               0.00, false, 'TAX_LIABILITY', $10::uuid, $11, $12
             )`,
            [
              crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
              businessDate, `${trx}_KONAK`.slice(0, 24), konaklamaPct, konakStr, batchId, descText, refText,
            ],
          );
        }
      } else {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', $7, $8, $9,
             $10, $11, $12, $13, $14,
             $15, 'TRY', $15, 0.00, $15,
             $10, true, $8, $16::uuid, $17, $18
           )`,
          [
            offsetId, tenantUuid, folioWindowId, sellerVknId, unitId,
            businessDate, `${trx}_REV`.slice(0, 24), usali, glCode,
            netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
            grossStr, batchId, descText, refText,
          ],
        );
      }

      const res = await client.query<FolioLedgerEntryRow>(
        `SELECT le.entry_id, le.folio_window_id, r.pnr_code, u.unit_number,
                TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date, le.occurred_at::text,
                TRIM(le.entry_direction) AS entry_direction, le.trx_code, le.usali_schedule_code,
                le.logo_gl_account_code, le.net_amount_try::text, le.kdv_rate_pct::text,
                le.kdv_amount_try::text, le.konaklama_tax_rate_pct::text, le.konaklama_tax_amt_try::text,
                le.gross_amount_try::text, le.debit_amount_try::text, le.credit_amount_try::text,
                le.description, le.reference_no
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN public.physical_unit u ON u.unit_id = le.unit_id
         WHERE le.entry_id = $1::uuid`,
        [entryId],
      );
      return res.rows[0]!;
  }

  public async postFolioPayment(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly tenderCode: string;
      readonly amountTry: number | string;
      readonly postedByUserId: string | null;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, (client) =>
      this.postFolioPaymentTx(client, tenantUuid, input),
    );
  }

  public async postFolioPaymentTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly tenderCode: string;
      readonly amountTry: number | string;
      readonly postedByUserId: string | null;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const payMoney = Money.from(input.amountTry, 'TRY');
    if (payMoney.toKurus() <= 0n) {
      throw new Error('PAYMENT_AMOUNT_MUST_BE_POSITIVE');
    }
    const rawTender = typeof input.tenderCode === 'string' ? input.tenderCode.trim() : '';
    if (!rawTender) {
      throw new Error('PAYMENT_TENDER_REQUIRED');
    }

    const resolvedTender = await resolveTenderGlAccountTx(client, tenantUuid, rawTender);
    const cashierShiftSessionId = await resolveCashShiftForPostingTx(
      client,
      tenantUuid,
      input.postedByUserId,
      resolvedTender,
    );
    const trx = `PAY_${resolvedTender.tenderCode}`.slice(0, 20);
    const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(
      client,
      tenantUuid,
      input.reservationId,
      input.windowNumber ?? 1,
    );
    const businessDate = await getTenantBusinessDate(client, tenantUuid);
    const entryId = crypto.randomUUID();
    const bankDrId = crypto.randomUUID();
    const batchId = crypto.randomUUID();
    const amtStr = payMoney.amount.toFixed(2);
    const descText = input.description?.trim() || null;
    const refText = input.referenceNo?.trim().slice(0, 64) || null;

    // Balanced Double-Entry Settlement Batch:
    //   1. DEBIT  <resolvedTender.glAccountCode> (Tekduzen 100/102/108)
    //   2. CREDIT 120.01.001 (Guest Ledger Receivable)
    await client.query(
      `INSERT INTO public.folio_ledger_entry (
         entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
         business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
         net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
         gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
         amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
         posted_by_user_id, cashier_shift_session_id
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
         $6::date, 'D', $7, 'SETTLEMENT', $12,
         $8, 0, 0.00, 0, 0.00,
         $8, 'TRY', $8, $8, 0.00,
         $8, false, 'PAYMENT', $9::uuid, $10, $11,
         $13::uuid, $14::uuid
       )`,
      [
        bankDrId,
        tenantUuid,
        folioWindowId,
        sellerVknId,
        unitId,
        businessDate,
        `${trx}_DR`.slice(0, 24),
        amtStr,
        batchId,
        descText,
        refText,
        resolvedTender.glAccountCode,
        input.postedByUserId,
        cashierShiftSessionId,
      ],
    );
    await client.query(
      `INSERT INTO public.folio_ledger_entry (
         entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
         business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
         net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
         gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
         amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
         posted_by_user_id, cashier_shift_session_id
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
         $6::date, 'C', $7, 'SETTLEMENT', '120.01.001',
         $8, 0, 0.00, 0, 0.00,
         $8, 'TRY', $8, 0.00, $8,
         $8, false, 'PAYMENT', $9::uuid, $10, $11,
         $12::uuid, $13::uuid
       )`,
      [
        entryId,
        tenantUuid,
        folioWindowId,
        sellerVknId,
        unitId,
        businessDate,
        trx,
        amtStr,
        batchId,
        descText,
        refText,
        input.postedByUserId,
        cashierShiftSessionId,
      ],
    );

    const res = await client.query<FolioLedgerEntryRow>(
      `SELECT le.entry_id, le.folio_window_id, r.pnr_code, u.unit_number,
              TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date, le.occurred_at::text,
              TRIM(le.entry_direction) AS entry_direction, le.trx_code, le.usali_schedule_code,
              le.logo_gl_account_code, le.net_amount_try::text, le.kdv_rate_pct::text,
              le.kdv_amount_try::text, le.konaklama_tax_rate_pct::text, le.konaklama_tax_amt_try::text,
              le.gross_amount_try::text, le.debit_amount_try::text, le.credit_amount_try::text,
              le.description, le.reference_no
       FROM public.folio_ledger_entry le
       INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
       LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
       LEFT JOIN public.physical_unit u ON u.unit_id = le.unit_id
       WHERE le.entry_id = $1::uuid`,
      [entryId],
    );
    return res.rows[0]!;
  }

  public async listNightAuditRuns(tenantId: string): Promise<{ currentBusinessDate: string; runs: readonly NightAuditRunRow[] }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const currentBusinessDate = await getTenantBusinessDate(client, tenantUuid);
      const res = await client.query<NightAuditRunRow>(
        `SELECT audit_run_id,
                TO_CHAR(business_date_closed, 'YYYY-MM-DD') AS business_date_closed,
                cutoff_partition_ts::text,
                guest_ledger_balance::text,
                city_ledger_balance::text,
                deposit_ledger_balance::text,
                logo_mahsup_pushed
         FROM public.night_audit_run_log
         WHERE tenant_id = $1::uuid
         ORDER BY business_date_closed DESC
         LIMIT 60`,
        [tenantUuid],
      );
      return { currentBusinessDate, runs: res.rows };
    });
  }

  public async executeNightAuditRollover(
    tenantId: string,
    options?: {
      readonly forceRollover?: boolean;
      readonly forceOverrideBlockers?: boolean;
      readonly overrideReason?: string | null;
      readonly actorUserId?: string | null;
      readonly executedByUserId?: string | null;
    },
  ): Promise<NightAuditRolloverResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const NIGHT_AUDIT_FORCE_OVERRIDE_ROLES = new Set<string>([
      'D01_GENERAL_MANAGER',
      'D05_FRONT_OFFICE_MANAGER',
      'D05_ASSISTANT_FOM_DUTY_MANAGER',
      'D05_NIGHT_MANAGER',
      'D16_FINANCIAL_CONTROLLER',
      'D16_CFO',
      'D16_CHIEF_FINANCIAL_OFFICER',
      'D01_SYSTEM_ADMIN',
    ]);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // Serialize concurrent Night Audit rollovers per tenant & lock resort_tenant_campus row exclusively
      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('night_audit_rollover'))`,
        [tenantUuid],
      );
      const nextOpenDateRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(
                  GREATEST(
                    c.current_business_date,
                    COALESCE((SELECT MAX(business_date_closed) + INTERVAL '1 day' FROM public.night_audit_run_log WHERE tenant_id = $1::uuid), c.current_business_date)::date
                  ),
                  'YYYY-MM-DD'
                ) AS bd
         FROM public.resort_tenant_campus c
         WHERE c.tenant_id = $1::uuid
         FOR UPDATE OF c`,
        [tenantUuid],
      );
      const closedDate = nextOpenDateRes.rows[0]?.bd ?? (await getTenantBusinessDate(client, tenantUuid));

      // Enforce Night Audit Pre-Check gate (due-ins, due-outs, unpriced stays, open cashier shifts, open POS checks, unbatched EFT-POS, unresolved HK discrepancies, KBS delivery failures, departed stays with open balances)
      const [
        dueIns,
        dueOuts,
        missingRates,
        openShiftsRes,
        openPosChecksRes,
        unbatchedPosRes,
        hkDiscrepRes,
        kbsFailuresRes,
        departedOpenBalRes,
      ] = await Promise.all([
        client.query<{ reservation_id: string; pnr_code: string }>(
          `SELECT r.reservation_id, r.pnr_code
           FROM public.reservation_master r
           WHERE r.tenant_id = $1::uuid
             AND r.reservation_status = ANY($3::text[])
             AND r.arrival_date <= $2::date`,
          [tenantUuid, closedDate, [...ACTIVE_PRE_ARRIVAL_STATUSES]],
        ),
        client.query<{ reservation_id: string; pnr_code: string }>(
          `SELECT r.reservation_id, r.pnr_code
           FROM public.reservation_master r
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CHECKED_IN' AND r.departure_date <= $2::date`,
          [tenantUuid, closedDate],
        ),
        client.query<{ reservation_id: string; pnr_code: string }>(
          `SELECT r.reservation_id, r.pnr_code
           FROM public.reservation_master r
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CHECKED_IN'
             AND COALESCE(r.agreed_total_try, 0) <= 0
             AND (r.agreed_nightly_breakdown_jsonb IS NULL OR r.agreed_nightly_breakdown_jsonb = '{}'::jsonb OR r.agreed_nightly_breakdown_jsonb = '[]'::jsonb)
             AND NOT EXISTS (
               SELECT 1 FROM public.rms_daily_rate_restriction_grid g
               WHERE g.tenant_id = r.tenant_id AND g.stay_date = $2::date
                 AND r.rate_plan_id IS NOT NULL
                 AND g.rate_plan_id = r.rate_plan_id
                 AND (r.booked_category_id IS NULL OR g.category_id = r.booked_category_id)
                 AND COALESCE(g.double_rate, 0) > 0
             )`,
          [tenantUuid, closedDate],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.cashier_shift_session
           WHERE tenant_id = $1::uuid
             AND shift_status = 'OPEN'`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.pos_check_header
           WHERE tenant_id = $1::uuid
             AND check_status IN ('OPEN', 'PARTIALLY_SETTLED')`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.bank_pos_valor_settlement
           WHERE tenant_id = $1::uuid
             AND (
               UPPER(COALESCE(reconciliation_status, '')) IN ('PENDING', 'UNBATCHED')
               OR UPPER(COALESCE(chargeback_case_status, '')) = 'UNBATCHED'
             )`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.hk_room_cleaning_task
           WHERE tenant_id = $1::uuid
             AND sleep_skip_discrepancy <> 'NONE'
             AND discrepancy_resolved_at IS NULL`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid
             AND UPPER(target_system) LIKE 'KBS%'
             AND delivery_status IN ('DEAD_LETTER', 'UNCERTAIN_DELIVERY')`,
          [tenantUuid],
        ),
        client.query<{ reservation_id: string; pnr_code: string; open_balance_try: string }>(
          `SELECT r.reservation_id::text,
                  r.pnr_code,
                  COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)::numeric(18,2)::text AS open_balance_try
           FROM public.reservation_master r
           INNER JOIN public.folio_window fw
             ON fw.reservation_id = r.reservation_id AND fw.tenant_id = r.tenant_id
           INNER JOIN public.folio_ledger_entry le
             ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = r.tenant_id
           WHERE r.tenant_id = $1::uuid
             AND r.reservation_status = 'CHECKED_OUT'
           GROUP BY r.reservation_id, r.pnr_code
           HAVING ABS(COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)) >= 0.01
           LIMIT 50`,
          [tenantUuid],
        ),
      ]);

      const openCashierShiftsCount = openShiftsRes.rows[0]?.cnt ?? 0;
      const openPosChecksCount = openPosChecksRes.rows[0]?.cnt ?? 0;
      const unbatchedEftPosCount = unbatchedPosRes.rows[0]?.cnt ?? 0;
      const unresolvedHkDiscrepanciesCount = hkDiscrepRes.rows[0]?.cnt ?? 0;
      const kbsDeliveryFailuresCount = kbsFailuresRes.rows[0]?.cnt ?? 0;

      const reasons: string[] = [];
      if (dueIns.rows.length > 0) {
        reasons.push(`unresolvedDueIns=${dueIns.rows.length} (${dueIns.rows.map((r) => r.pnr_code).join(', ')})`);
      }
      if (dueOuts.rows.length > 0) {
        reasons.push(`unresolvedDueOuts=${dueOuts.rows.length} (${dueOuts.rows.map((r) => r.pnr_code).join(', ')})`);
      }
      if (missingRates.rows.length > 0) {
        reasons.push(`inHouseMissingRates=${missingRates.rows.length} (${missingRates.rows.map((r) => r.pnr_code).join(', ')})`);
      }
      if (openCashierShiftsCount > 0) {
        reasons.push(`openCashierShiftsCount=${openCashierShiftsCount}`);
      }
      if (openPosChecksCount > 0) {
        reasons.push(`openPosChecksCount=${openPosChecksCount}`);
      }
      if (unbatchedEftPosCount > 0) {
        reasons.push(`unbatchedEftPosCount=${unbatchedEftPosCount}`);
      }
      if (unresolvedHkDiscrepanciesCount > 0) {
        reasons.push(`unresolvedHkDiscrepanciesCount=${unresolvedHkDiscrepanciesCount}`);
      }
      // Wave-16 Sprint 06 (O-P0-4): KBS_DELIVERY_FAILURES is an audited non-blocking compliance
      // escalation warning (WARNING_REQUIRES_COMPLIANCE_ACK) so an EGM/Jandarma outage never
      // deadlocks daily hotel financial close.
      if (departedOpenBalRes.rows.length > 0) {
        reasons.push(
          `departedOpenBalances=${departedOpenBalRes.rows.length} (${departedOpenBalRes.rows
            .map((r) => `${r.pnr_code}:${r.open_balance_try}`)
            .join(', ')})`,
        );
      }

      const canRolloverCleanly = reasons.length === 0;
      const forceOverride = Boolean(options?.forceRollover || options?.forceOverrideBlockers);
      if (!canRolloverCleanly && !forceOverride) {
        throw new NightAuditPrecheckError(`NIGHT_AUDIT_PRECHECK_FAILED (${closedDate}): ${reasons.join('; ')}`, {
          closedDate,
          canRolloverCleanly: false,
          blockingReasons: reasons,
        });
      }
      if (!canRolloverCleanly && forceOverride) {
        const rawActorId = (options?.actorUserId ?? options?.executedByUserId)?.trim() || null;
        if (!rawActorId) {
          throw new NightAuditAuthorizationError(
            'NIGHT_AUDIT_OVERRIDE_REQUIRES_AUTHENTICATED_ACTOR',
            'NIGHT_AUDIT_OVERRIDE_REQUIRES_AUTHENTICATED_ACTOR: Forced Night Audit blocker override requires an authenticated staff actorUserId.',
          );
        }
        const overrideReason = options?.overrideReason?.trim() ?? '';
        if (!overrideReason) {
          throw new NightAuditAuthorizationError(
            'NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED',
            'NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED: Forced Night Audit blocker override requires a non-empty overrideReason.',
          );
        }
        const staffRes = UUID_REGEX.test(rawActorId)
          ? await client.query<{ user_id: string; role_code: string }>(
              `SELECT user_id::text, role_code FROM public.iam_staff_user
               WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND is_active = true
               LIMIT 1`,
              [tenantUuid, rawActorId],
            )
          : await client.query<{ user_id: string; role_code: string }>(
              `SELECT user_id::text, role_code FROM public.iam_staff_user
               WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) AND is_active = true
               LIMIT 1`,
              [tenantUuid, rawActorId],
            );
        const staffRow = staffRes.rows[0] ?? null;
        if (!staffRow) {
          throw new NightAuditAuthorizationError(
            'NIGHT_AUDIT_OVERRIDE_REQUIRES_AUTHENTICATED_ACTOR',
            `NIGHT_AUDIT_OVERRIDE_REQUIRES_AUTHENTICATED_ACTOR: Staff actor '${rawActorId}' is not authorized for this property.`,
          );
        }
        if (!NIGHT_AUDIT_FORCE_OVERRIDE_ROLES.has(staffRow.role_code.trim().toUpperCase())) {
          throw new NightAuditAuthorizationError(
            'NIGHT_AUDIT_OVERRIDE_INSUFFICIENT_ROLE',
            `NIGHT_AUDIT_OVERRIDE_INSUFFICIENT_ROLE: Role '${staffRow.role_code}' is not permitted to force Night Audit rollover.`,
          );
        }
        const actorUserId = staffRow.user_id;
        {
          await client.query(
            `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('audit_trail_shard_0'))`,
            [tenantUuid],
          );
          const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
            `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
                    (SELECT event_sha256 FROM public.audit_trail_events
                      WHERE tenant_id = $1::uuid AND origin_node = 'NIGHT-AUDIT' AND shard_id = 1
                      ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
               FROM public.audit_trail_events
              WHERE tenant_id = $1::uuid AND origin_node = 'NIGHT-AUDIT' AND shard_id = 1`,
            [tenantUuid],
          );
          const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
          const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
          const diffPayload = {
            closedDate,
            overrideReason,
            overriddenBlockers: reasons,
            openCashierShiftsCount,
            openPosChecksCount,
            unbatchedEftPosCount,
            unresolvedHkDiscrepanciesCount,
          };
          const eventSha = crypto
            .createHash('sha256')
            .update(`${prevHash}:NIGHT_AUDIT_FORCE_OVERRIDE:${JSON.stringify(diffPayload)}`)
            .digest('hex');

          await client.query(
            `INSERT INTO public.audit_trail_events (
               tenant_id, origin_node, shard_id, shard_seq_no,
               business_date, actor_user_id, department_code, screen_code,
               action_type, aggregate_type, aggregate_id,
               public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
             ) VALUES (
               $1::uuid, 'NIGHT-AUDIT', 1, $2,
               $3::date, $4::uuid, 'FIN', 'PMS-10',
               'NIGHT_AUDIT_FORCE_OVERRIDE', 'NIGHT_AUDIT_RUN', $5::uuid,
               $6::jsonb, 'FORCE_OVERRIDE_BLOCKERS', $7, $8
             )`,
            [
              tenantUuid,
              nextSeq,
              closedDate,
              actorUserId,
              crypto.randomUUID(),
              JSON.stringify(diffPayload),
              prevHash,
              eventSha,
            ],
          );
        }
      }

      // Wave-16 Sprint 06 (O-P0-4): Record audited non-blocking KBS compliance escalation in
      // public.audit_trail_events whenever KBS outbox rows are DEAD_LETTER / UNCERTAIN_DELIVERY.
      if (kbsDeliveryFailuresCount > 0) {
        let escalationActorId: string | null = null;
        const candidateActor = (options?.actorUserId ?? options?.executedByUserId)?.trim() || null;
        if (candidateActor) {
          const actorLookup = UUID_REGEX.test(candidateActor)
            ? await client.query<{ user_id: string }>(
                `SELECT user_id::text FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND user_id = $2::uuid
                  LIMIT 1`,
                [tenantUuid, candidateActor],
              )
            : await client.query<{ user_id: string }>(
                `SELECT user_id::text FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2)
                  LIMIT 1`,
                [tenantUuid, candidateActor],
              );
          escalationActorId = actorLookup.rows[0]?.user_id ?? null;
        }
        if (!escalationActorId) {
          const fallbackActor = await client.query<{ user_id: string }>(
            `SELECT user_id::text FROM public.iam_staff_user
              WHERE tenant_id = $1::uuid
              ORDER BY is_active DESC, user_id ASC
              LIMIT 1`,
            [tenantUuid],
          );
          escalationActorId = fallbackActor.rows[0]?.user_id ?? null;
        }
        if (escalationActorId) {
          await client.query(
            `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('audit_trail_shard_0'))`,
            [tenantUuid],
          );
          const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
            `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
                    (SELECT event_sha256 FROM public.audit_trail_events
                      WHERE tenant_id = $1::uuid AND origin_node = 'NIGHT-AUDIT' AND shard_id = 1
                      ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
               FROM public.audit_trail_events
              WHERE tenant_id = $1::uuid AND origin_node = 'NIGHT-AUDIT' AND shard_id = 1`,
            [tenantUuid],
          );
          const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
          const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
          const escalationPayload = {
            closedDate,
            code: 'KBS_DELIVERY_FAILURES',
            severity: 'WARNING_REQUIRES_COMPLIANCE_ACK',
            kbsDeliveryFailuresCount,
            statutoryCitation: 'Law 1774',
            nonBlockingFinancialRollover: true,
          };
          const eventSha = crypto
            .createHash('sha256')
            .update(`${prevHash}:KBS_COMPLIANCE_ESCALATION:${JSON.stringify(escalationPayload)}`)
            .digest('hex');

          await client.query(
            `INSERT INTO public.audit_trail_events (
               tenant_id, origin_node, shard_id, shard_seq_no,
               business_date, actor_user_id, department_code, screen_code,
               action_type, aggregate_type, aggregate_id,
               public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
             ) VALUES (
               $1::uuid, 'NIGHT-AUDIT', 1, $2,
               $3::date, $4::uuid, 'COMP', 'PMS-10',
               'KBS_COMPLIANCE_ESCALATION', 'NIGHT_AUDIT_RUN', $5::uuid,
               $6::jsonb, 'KBS_OUTAGE_WARNING_ACK', $7, $8
             )`,
            [
              tenantUuid,
              nextSeq,
              closedDate,
              escalationActorId,
              crypto.randomUUID(),
              JSON.stringify(escalationPayload),
              prevHash,
              eventSha,
            ],
          );
        }
      }

      const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(client, tenantUuid, closedDate, true);

      const inHouse = await client.query<{
        reservation_id: string;
        pnr_code: string;
        booked_category_id: string | null;
        rate_plan_id: string | null;
        arrival_date: string;
        departure_date: string;
        adult_count: number;
        child_count: number;
        child_ages_months: number[] | null;
        agreed_total_try: string;
        agreed_nightly_breakdown_jsonb: unknown;
        segment_unit_id: string | null;
        segment_nightly_rate_try: string | null;
        board_basis_code: string;
      }>(
        `SELECT rm.reservation_id, rm.pnr_code,
                COALESCE(seg.category_id, rm.booked_category_id) AS booked_category_id,
                rm.rate_plan_id,
                TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(rm.departure_date, 'YYYY-MM-DD') AS departure_date,
                COALESCE(rm.adult_count, 2)::int AS adult_count,
                COALESCE(rm.child_count, 0)::int AS child_count,
                rm.child_ages_months,
                COALESCE(rm.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                rm.agreed_nightly_breakdown_jsonb,
                seg.unit_id::text AS segment_unit_id,
                seg.nightly_rate_try::numeric(18,2)::text AS segment_nightly_rate_try,
                UPPER(TRIM(COALESCE(rm.board_basis_code, ''))) AS board_basis_code
         FROM public.reservation_master rm
         LEFT JOIN LATERAL (
           SELECT s.unit_id, s.category_id, s.nightly_rate_try
             FROM public.reservation_stay_segment s
            WHERE s.tenant_id = rm.tenant_id
              AND s.reservation_id = rm.reservation_id
              AND $2::date >= s.segment_start
              AND $2::date < s.segment_end
            ORDER BY s.created_at DESC
            LIMIT 1
         ) seg ON TRUE
         WHERE rm.tenant_id = $1::uuid
           AND rm.reservation_status = 'CHECKED_IN'
           AND rm.arrival_date <= $2::date`,
        [tenantUuid, closedDate],
      );

      let postedCount = 0;
      let totalPostedMoney = Money.zero('TRY');
      const unpricedStays: { readonly reservationId: string; readonly pnrCode: string }[] = [];

      const resolveGridGrossBreakdownTx = async (
        stay: (typeof inHouse.rows)[number],
      ): Promise<ReturnType<typeof computeGrossInclusiveTaxBreakdown> | null> => {
        // Wave-16 Sprint 04 (O-P1-13): Never borrow an arbitrary rate from another rate plan when
        // rate_plan_id IS NULL; treat as unpriced so Night Audit pre-check/rollover fails closed.
        if (!stay.rate_plan_id) {
          return null;
        }
        const rateRes = await client.query<{
          single_rate: string | null;
          double_rate: string | null;
          extra_adult_rate: string | null;
        }>(
          `SELECT single_rate::text, double_rate::text, extra_adult_rate::text
           FROM public.rms_daily_rate_restriction_grid
           WHERE tenant_id = $1::uuid AND stay_date = $2::date
             AND rate_plan_id = $3::uuid
             AND ($4::uuid IS NULL OR category_id = $4::uuid)
           ORDER BY updated_at DESC LIMIT 1`,
          [tenantUuid, closedDate, stay.rate_plan_id, stay.booked_category_id],
        );
        const gridRow = rateRes.rows[0];
        const adults = Math.max(1, stay.adult_count || 2);
        const doubleRate = Money.from(gridRow?.double_rate ?? '0.00', 'TRY');
        const singleRate =
          gridRow?.single_rate && Money.from(gridRow.single_rate, 'TRY').toKurus() > 0n
            ? Money.from(gridRow.single_rate, 'TRY')
            : doubleRate;
        const extraAdultRate = Money.from(gridRow?.extra_adult_rate ?? '0.00', 'TRY');

        let grossRate = adults === 1 ? singleRate : doubleRate;
        if (adults > 2 && extraAdultRate.toKurus() > 0n) {
          grossRate = grossRate.add(Money.from(extraAdultRate.amount.times(adults - 2), 'TRY'));
        }

        // Child-age bracket adjustments from stay.child_ages_months & public.rms_child_age_bracket
        const childAges = Array.isArray(stay.child_ages_months) ? stay.child_ages_months : [];
        if (grossRate.toKurus() > 0n && childAges.length > 0) {
          const bracketsRes = await client.query<{
            min_months: number;
            max_months: number;
            discount_percent: string;
            first_child_free: boolean;
          }>(
            `SELECT min_months::int, max_months::int, discount_percent::text, first_child_free
             FROM public.rms_child_age_bracket
             WHERE tenant_id = $1::uuid
               AND is_active = true
               AND (rate_plan_id = $2::uuid OR rate_plan_id IS NULL)
             ORDER BY (CASE WHEN rate_plan_id = $2::uuid THEN 0 ELSE 1 END) ASC, min_months ASC`,
            [tenantUuid, stay.rate_plan_id],
          );
          const childBaseRef =
            extraAdultRate.toKurus() > 0n
              ? extraAdultRate
              : Money.from(doubleRate.amount.dividedBy(2), 'TRY');
          let firstFreeConsumed = false;
          for (const ageMonths of childAges) {
            const matched = bracketsRes.rows.find(
              (b) => ageMonths >= b.min_months && ageMonths <= b.max_months,
            );
            if (!matched) continue;
            if (matched.first_child_free && !firstFreeConsumed) {
              firstFreeConsumed = true;
              continue;
            }
            const discountDec = toDecimal(matched.discount_percent);
            const payablePct = Decimal.max(new Decimal(0), new Decimal(100).minus(discountDec));
            const childCharge = Money.from(
              childBaseRef.amount.times(payablePct).dividedBy(100),
              'TRY',
            );
            if (childCharge.toKurus() > 0n) {
              grossRate = grossRate.add(childCharge);
            }
          }
        }

        if (grossRate.toKurus() > 0n) {
          // Grid rates are GROSS-inclusive (consistent with quoteAndValidateStayPricing & D1)
          return computeGrossInclusiveTaxBreakdown(grossRate, kdvPct, konaklamaPct);
        }
        return null;
      };

      const kdvGlCode = resolveOutputKdvGlAccount(kdvPct);

      // Wave-16 Sprint 01 (O-P1-6): Load effective-dated tenant board_basis_tax_component splits (AI/UAI/FB/HB/BB/RO)
      const boardComponentRows = await client.query<{
        board_basis_code: string;
        component_code: string;
        share_pct: string;
        kdv_rate_pct: string;
        konaklama_tax_rate_pct: string | null;
        usali_schedule_code: string;
        logo_gl_account_code: string;
        trx_code: string;
        effective_from: string;
      }>(
        `SELECT UPPER(TRIM(board_basis_code)) AS board_basis_code,
                UPPER(TRIM(component_code)) AS component_code,
                share_pct::text,
                kdv_rate_pct::text,
                konaklama_tax_rate_pct::text,
                usali_schedule_code,
                logo_gl_account_code,
                trx_code,
                TO_CHAR(effective_from, 'YYYY-MM-DD') AS effective_from
           FROM public.board_basis_tax_component
          WHERE tenant_id = $1::uuid
            AND is_active = TRUE
            AND effective_from <= $2::date
            AND (effective_to IS NULL OR effective_to >= $2::date)
          ORDER BY board_basis_code ASC, effective_from DESC, share_pct DESC, component_code ASC`,
        [tenantUuid, closedDate],
      );
      const boardComponentsByCode = new Map<string, (typeof boardComponentRows.rows)>();
      const boardLatestEffectiveByCode = new Map<string, string>();
      for (const compRow of boardComponentRows.rows) {
        const latestEff = boardLatestEffectiveByCode.get(compRow.board_basis_code);
        if (!latestEff) {
          boardLatestEffectiveByCode.set(compRow.board_basis_code, compRow.effective_from);
        } else if (compRow.effective_from !== latestEff) {
          continue;
        }
        const list = boardComponentsByCode.get(compRow.board_basis_code) ?? [];
        list.push(compRow);
        boardComponentsByCode.set(compRow.board_basis_code, list);
      }

      for (const stay of inHouse.rows) {
        const resolvedWin = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
          reservationId: stay.reservation_id,
          departmentCode: 'ROOMS',
          trxCode: 'ROOM_CHARGE',
          defaultWindowNumber: 1,
          allowNoPost: true,
        });
        const { folioWindowId, sellerVknId } = resolvedWin;
        const unitId = stay.segment_unit_id ?? resolvedWin.unitId;
        const naReferenceNo = `NA:${stay.reservation_id}`;

        // Idempotency guard keyed by reservation (reference_no = 'NA:<reservation_id>'), falling back
        // to folio_window_id ONLY for legacy rows with reference_no IS NULL so Group Master Rooms 2..N
        // routed to a shared master_pm_folio_win_id are NEVER skipped.
        const dup = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date
             AND transaction_group = 'RECEIVABLE'
             AND TRIM(entry_direction) = 'D'
             AND reverses_entry_id IS NULL
             AND (
               reference_no = $3
               OR (reference_no IS NULL AND folio_window_id = $4::uuid AND trx_code = 'ROOM_NIGHT_AUDIT')
             )`,
          [tenantUuid, closedDate, naReferenceNo, folioWindowId],
        );
        if ((dup.rows[0]?.cnt ?? 0) > 0) continue;

        const isOverstay = closedDate >= stay.departure_date;
        let breakdown: ReturnType<typeof computeGrossInclusiveTaxBreakdown> | null = null;

        if (isOverstay) {
          // Overstay CHECKED_IN guest (business_date >= departure_date):
          // Bill daily rate-grid extension rate first; fallback to contracted nightly average.
          breakdown = await resolveGridGrossBreakdownTx(stay);
          if (!breakdown) {
            const agreedTotal = Money.from(stay.agreed_total_try ?? '0.00', 'TRY');
            if (agreedTotal.toKurus() > 0n) {
              const totalNights = computeTotalStayNights(stay.arrival_date, stay.departure_date);
              const extNightGross = Money.from(agreedTotal.amount.dividedBy(totalNights), 'TRY');
              breakdown = computeGrossInclusiveTaxBreakdown(extNightGross, kdvPct, konaklamaPct);
            }
          }
        } else {
          // Priority (0 — Wave-13 Sprint 02 P0-10): Active reservation_stay_segment nightly_rate_try
          // for mid-stay room moves ($closedDate >= seg.segment_start AND $closedDate < seg.segment_end)
          if (stay.segment_nightly_rate_try !== null) {
            const segmentNightlyGross = Money.from(stay.segment_nightly_rate_try, 'TRY');
            if (segmentNightlyGross.toKurus() > 0n) {
              breakdown = computeGrossInclusiveTaxBreakdown(segmentNightlyGross, kdvPct, konaklamaPct);
            }
          }

          // Priority (a): agreed_nightly_breakdown_jsonb[closedDate] (GROSS-inclusive)
          if (!breakdown) {
            const nightlyGrossFromJson = extractNightlyBreakdownAmountTry(
              stay.agreed_nightly_breakdown_jsonb,
              closedDate,
            );
            if (nightlyGrossFromJson && nightlyGrossFromJson.toKurus() > 0n) {
              breakdown = computeGrossInclusiveTaxBreakdown(nightlyGrossFromJson, kdvPct, konaklamaPct);
            }
          }

          // Priority (b): agreed_total_try / totalNights with final-night exact kuruş reconciliation
          if (!breakdown) {
            const agreedTotal = Money.from(stay.agreed_total_try ?? '0.00', 'TRY');
            if (agreedTotal.toKurus() > 0n) {
              const totalNights = computeTotalStayNights(stay.arrival_date, stay.departure_date);
              const isFinalContractedNight = addIsoDaysLocal(closedDate, 1) === stay.departure_date;
              let perNightGross = Money.from(agreedTotal.amount.dividedBy(totalNights), 'TRY');

              if (isFinalContractedNight && totalNights > 1) {
                const priorRes = await client.query<{ posted_gross: string }>(
                  `SELECT COALESCE(SUM(
                            GREATEST(COALESCE(le.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0), 0)
                          ), 0)::numeric(18,2)::text AS posted_gross
                     FROM public.folio_ledger_entry le
                     LEFT JOIN (
                       SELECT rev_row.reverses_entry_id,
                              COALESCE(SUM(COALESCE(rev_row.gross_amount_try, 0)), 0) AS rev_gross
                         FROM public.folio_ledger_entry rev_row
                        WHERE rev_row.tenant_id = $1::uuid
                          AND TRIM(rev_row.entry_direction) = 'C'
                          AND rev_row.reverses_entry_id IS NOT NULL
                        GROUP BY rev_row.reverses_entry_id
                     ) rev ON rev.reverses_entry_id = le.entry_id
                    WHERE le.tenant_id = $1::uuid
                      AND le.transaction_group = 'RECEIVABLE'
                      AND TRIM(le.entry_direction) = 'D'
                      AND le.reverses_entry_id IS NULL
                      AND le.business_date >= $2::date
                      AND le.business_date < $3::date
                      AND (
                        le.reference_no = $4
                        OR (le.reference_no IS NULL AND le.folio_window_id = $5::uuid AND le.trx_code = 'ROOM_NIGHT_AUDIT')
                      )`,
                  [tenantUuid, stay.arrival_date, closedDate, naReferenceNo, folioWindowId],
                );
                const alreadyPosted = Money.from(priorRes.rows[0]?.posted_gross ?? '0.00', 'TRY');
                const remaining = agreedTotal.subtract(alreadyPosted);
                if (remaining.toKurus() > 0n) {
                  perNightGross = remaining;
                }
              }

              breakdown = computeGrossInclusiveTaxBreakdown(perNightGross, kdvPct, konaklamaPct);
            }
          }

          // Priority (c): rms_daily_rate_restriction_grid + child-age bracket adjustments (GROSS-inclusive)
          if (!breakdown) {
            breakdown = await resolveGridGrossBreakdownTx(stay);
          }
        }

        if (!breakdown || breakdown.grossMoney.toKurus() <= 0n) {
          unpricedStays.push({ reservationId: stay.reservation_id, pnrCode: stay.pnr_code });
          continue;
        }

        const batchId = crypto.randomUUID();
        const naDescription = isOverstay
          ? `Overstay Night Audit Room Charge (${stay.pnr_code} / ${closedDate})`
          : `Night Audit Room Charge (${stay.pnr_code} / ${closedDate})`;

        const boardComps = boardComponentsByCode.get(stay.board_basis_code);
        if (boardComps && boardComps.length > 0) {
          // Wave-15 Sprint 04 (O-P1-1): Exact integer-kuruş D1 package component tax split
          const shareSum = boardComps.reduce(
            (acc, c) => acc.plus(toDecimal(c.share_pct)),
            new Decimal(0),
          );
          if (!shareSum.equals(new Decimal(100))) {
            throw new Error(
              `BOARD_BASIS_TAX_COMPONENT_SUM_INVALID: board_basis_code '${stay.board_basis_code}' share_pct sum is ${shareSum.toFixed(2)}, expected 100.00`,
            );
          }

          const totalGrossKurus = breakdown.grossMoney.toKurus();
          let allocatedGrossKurus = 0n;
          const computedComponents: Array<{
            readonly componentCode: string;
            readonly trxCode: string;
            readonly usaliScheduleCode: string;
            readonly logoGlAccountCode: string;
            readonly kdvPct: 0 | 1 | 10 | 20;
            readonly konaklamaPct: 0 | 1 | 2;
            readonly compBreakdown: ReturnType<typeof computeGrossInclusiveTaxBreakdown>;
          }> = [];

          for (let idx = 0; idx < boardComps.length; idx++) {
            const comp = boardComps[idx]!;
            const compGrossKurus =
              idx === boardComps.length - 1
                ? totalGrossKurus - allocatedGrossKurus
                : BigInt(
                    new Decimal(totalGrossKurus.toString())
                      .times(toDecimal(comp.share_pct))
                      .dividedBy(100)
                      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
                      .toFixed(0),
                  );
            allocatedGrossKurus += compGrossKurus;

            const compKdvPct = normalizeStatutoryKdvPct(Number(comp.kdv_rate_pct));
            // Wave-16 Sprint 01 (O-P1-6): Package Konaklama Vergisi applies across full package gross by
            // default when a component does not explicitly override konaklama_tax_rate_pct (D1 non-compounding).
            const compKonakPct =
              comp.konaklama_tax_rate_pct !== null &&
              comp.konaklama_tax_rate_pct !== undefined &&
              String(comp.konaklama_tax_rate_pct).trim() !== ''
                ? normalizeStatutoryKonaklamaPct(Number(comp.konaklama_tax_rate_pct))
                : konaklamaPct;
            const compBreakdown = computeGrossInclusiveTaxBreakdown(
              Money.fromKurus(compGrossKurus, 'TRY'),
              compKdvPct,
              compKonakPct,
            );
            computedComponents.push({
              componentCode: comp.component_code,
              trxCode: comp.trx_code.slice(0, 24),
              usaliScheduleCode: comp.usali_schedule_code.slice(0, 16),
              logoGlAccountCode: comp.logo_gl_account_code.slice(0, 32),
              kdvPct: compKdvPct,
              konaklamaPct: compKonakPct,
              compBreakdown,
            });
          }

          // 1. Per-component DR 120.01.001 Guest Folio Receivable rows (Wave-16 Sprint 01 N-P0-1)
          for (const c of computedComponents) {
            const compNetStr = c.compBreakdown.netMoney.amount.toFixed(2);
            const compKdvStr = c.compBreakdown.kdvMoney.amount.toFixed(2);
            const compKonakStr = c.compBreakdown.konaklamaMoney.amount.toFixed(2);
            const compGrossStr = c.compBreakdown.grossMoney.amount.toFixed(2);
            const compDesc = `${naDescription} [${stay.board_basis_code}:${c.componentCode}]`;
            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'D', $7, $8, '120.01.001',
                 $9, $10, $11, $12, $13,
                 $14, 'TRY', $14, $14, 0.00,
                 $9, false, 'RECEIVABLE', $15::uuid,
                 $16, $17
               )`,
              [
                crypto.randomUUID(),
                tenantUuid,
                folioWindowId,
                sellerVknId,
                unitId,
                closedDate,
                c.trxCode,
                c.usaliScheduleCode,
                compNetStr,
                c.kdvPct,
                compKdvStr,
                c.konaklamaPct,
                compKonakStr,
                compGrossStr,
                batchId,
                compDesc,
                naReferenceNo,
              ],
            );
          }

          // 2..N. Per-component CR Revenue, CR KDV (per-rate 391.01.xxx), CR Konaklama (360.02.001)
          for (const c of computedComponents) {
            const compNetStr = c.compBreakdown.netMoney.amount.toFixed(2);
            const compKdvStr = c.compBreakdown.kdvMoney.amount.toFixed(2);
            const compKonakStr = c.compBreakdown.konaklamaMoney.amount.toFixed(2);
            const compDesc = `${naDescription} [${stay.board_basis_code}:${c.componentCode}]`;
            const compKdvGl = resolveOutputKdvGlAccount(c.kdvPct);

            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'C', $7, $8, $9,
                 $10, $11, 0.00, $12, 0.00,
                 $10, 'TRY', $10, 0.00, $10,
                 $10, true, $8, $13::uuid,
                 $14, $15
               )`,
              [
                crypto.randomUUID(),
                tenantUuid,
                folioWindowId,
                sellerVknId,
                unitId,
                closedDate,
                c.trxCode,
                c.usaliScheduleCode,
                c.logoGlAccountCode,
                compNetStr,
                c.kdvPct,
                c.konaklamaPct,
                batchId,
                compDesc,
                naReferenceNo,
              ],
            );

            if (c.compBreakdown.kdvMoney.toKurus() > 0n) {
              await client.query(
                `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                   business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                   amount_net_try, is_revenue, transaction_group, journal_batch_id,
                   description, reference_no
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6::date, 'C', 'ROOM_NIGHT_AUDIT_KDV', 'SCH-TAX-KDV', $7,
                   0.00, $8, $9, 0.00, 0.00,
                   $9, 'TRY', $9, 0.00, $9,
                   0.00, false, 'TAX_LIABILITY', $10::uuid,
                   $11, $12
                 )`,
                [
                  crypto.randomUUID(),
                  tenantUuid,
                  folioWindowId,
                  sellerVknId,
                  unitId,
                  closedDate,
                  compKdvGl,
                  c.kdvPct,
                  compKdvStr,
                  batchId,
                  compDesc,
                  naReferenceNo,
                ],
              );
            }

            if (c.compBreakdown.konaklamaMoney.toKurus() > 0n) {
              await client.query(
                `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                   business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                   amount_net_try, is_revenue, transaction_group, journal_batch_id,
                   description, reference_no
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6::date, 'C', 'ROOM_NIGHT_AUDIT_KONAK', 'SCH-TAX-KONAK', '360.02.001',
                   0.00, 0.00, 0.00, $7, $8,
                   $8, 'TRY', $8, 0.00, $8,
                   0.00, false, 'TAX_LIABILITY', $9::uuid,
                   $10, $11
                 )`,
                [
                  crypto.randomUUID(),
                  tenantUuid,
                  folioWindowId,
                  sellerVknId,
                  unitId,
                  closedDate,
                  c.konaklamaPct,
                  compKonakStr,
                  batchId,
                  compDesc,
                  naReferenceNo,
                ],
              );
            }
          }
        } else {
        const netStr = breakdown.netMoney.amount.toFixed(2);
        const kdvStr = breakdown.kdvMoney.amount.toFixed(2);
        const konakStr = breakdown.konaklamaMoney.amount.toFixed(2);
        const grossStr = breakdown.grossMoney.amount.toFixed(2);

        // Balanced 4-Leg Double-Entry Journal Batch (Decimal/Kurus exact):
        //   1. DR 120.01.001 Guest Folio Receivable (Gross)
        //   2. CR 600.01.001 Room Revenue (Net)
        //   3. CR 391.01.xxx VAT/KDV Liability
        //   4. CR 360.02.001 Accommodation Tax / Konaklama Vergisi Liability
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001',
             $7, $8, $9, $10, $11,
             $12, 'TRY', $12, $12, 0.00,
             $7, false, 'RECEIVABLE', $13::uuid,
             $14, $15
           )`,
          [
            crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
            closedDate, netStr, kdvPct, kdvStr, konaklamaPct, konakStr, grossStr, batchId,
            naDescription, naReferenceNo,
          ],
        );
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', 'ROOM_NIGHT_AUDIT_REV', 'ROOMS', '600.01.001',
             $7, $8, 0.00, $9, 0.00,
             $7, 'TRY', $7, 0.00, $7,
             $7, true, 'ROOMS', $10::uuid,
             $11, $12
           )`,
          [
            crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
            closedDate, netStr, kdvPct, konaklamaPct, batchId,
            naDescription, naReferenceNo,
          ],
        );
        if (breakdown.kdvMoney.toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', 'ROOM_NIGHT_AUDIT_KDV', 'SCH-TAX-KDV', $7,
               0.00, $8, $9, 0.00, 0.00,
               $9, 'TRY', $9, 0.00, $9,
               0.00, false, 'TAX_LIABILITY', $10::uuid,
               $11, $12
             )`,
            [
              crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
              closedDate, kdvGlCode, kdvPct, kdvStr, batchId,
              naDescription, naReferenceNo,
            ],
          );
        }
        if (breakdown.konaklamaMoney.toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', 'ROOM_NIGHT_AUDIT_KONAK', 'SCH-TAX-KONAK', '360.02.001',
               0.00, 0.00, 0.00, $7, $8,
               $8, 'TRY', $8, 0.00, $8,
               0.00, false, 'TAX_LIABILITY', $9::uuid,
               $10, $11
             )`,
            [
              crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
              closedDate, konaklamaPct, konakStr, batchId,
              naDescription, naReferenceNo,
            ],
          );
        }
        }
        postedCount += 1;
        totalPostedMoney = totalPostedMoney.add(breakdown.grossMoney);
      }

      if (unpricedStays.length > 0) {
        if (!options?.forceRollover) {
          throw new Error(
            `NIGHT_AUDIT_UNPRICED_STAYS (${closedDate}): Missing rate-grid rows for ${unpricedStays.map((s) => s.pnrCode).join(', ')}`,
          );
        }
        if (!(options?.overrideReason?.trim())) {
          throw new NightAuditAuthorizationError(
            'NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED',
            `NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED: Skipping unpriced stays (${unpricedStays.map((s) => s.pnrCode).join(', ')}) with forceRollover requires a non-empty overrideReason.`,
          );
        }
      }

      // Compute real Guest Ledger (120.01.%), City Ledger (120.02.%), and Deposit Ledger (340.%) balances
      const ledgerRollupRes = await client.query<{
        guest_bal: string;
        city_bal: string;
        deposit_bal: string;
      }>(
        `SELECT
           COALESCE(SUM(CASE WHEN logo_gl_account_code LIKE '120.01.%' THEN COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS guest_bal,
           COALESCE(SUM(CASE WHEN logo_gl_account_code LIKE '120.02.%' THEN COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS city_bal,
           COALESCE(SUM(CASE WHEN logo_gl_account_code LIKE '340.%' THEN COALESCE(credit_amount_try, 0) - COALESCE(debit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS deposit_bal
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const guestLedgerBal = ledgerRollupRes.rows[0]?.guest_bal ?? '0.00';
      const cityLedgerBal = ledgerRollupRes.rows[0]?.city_bal ?? '0.00';
      const depositLedgerBal = ledgerRollupRes.rows[0]?.deposit_bal ?? '0.00';

      // Compute next business date (+1 day); resort_tenant_campus.current_business_date
      // is advanced AFTER night_audit_run_log is recorded so trg_night_audit_run_log_date_match
      // verifies NEW.business_date_closed = resort_tenant_campus.current_business_date.
      const nextBusinessDate = addIsoDaysLocal(closedDate, 1);

      // Wave-15 Sprint 05 (N-P1-1): Consolidated single idempotent STAYOVER_CLEAN pass
      // Auto-dirty all OCCUPIED / OCCUPIED_STAYOVER and CHECKED_IN stayover rooms, and create
      // exactly ONE idempotent STAYOVER_CLEAN HK task per stayover room (eliminating duplicate STAYOVER_REFRESH).
      const defaultVknId = await ensureDefaultVknId(client, tenantUuid);
      const dirtiedUnitsRes = await client.query<{ unit_id: string }>(
        `UPDATE public.physical_unit
         SET hk_condition_status = 'DIRTY'
         WHERE tenant_id = $1::uuid
           AND fo_occupancy_status IN ('OCCUPIED', 'OCCUPIED_STAYOVER')
         RETURNING unit_id::text AS unit_id`,
        [tenantUuid],
      );

      const stayoverUnitsRes = await client.query<{ unit_id: string }>(
        `SELECT DISTINCT rm.assigned_unit_id::text AS unit_id
         FROM public.reservation_master rm
         WHERE rm.tenant_id = $1::uuid
           AND rm.reservation_status = 'CHECKED_IN'
           AND rm.assigned_unit_id IS NOT NULL
           AND rm.departure_date > $2::date
         ORDER BY rm.assigned_unit_id::text ASC`,
        [tenantUuid, nextBusinessDate],
      );
      const stayoverUnitIds = stayoverUnitsRes.rows.map((r) => r.unit_id);
      let extraStayoverDirtiedCount = 0;
      let stayoverCleanTasksCreatedCount = 0;
      if (stayoverUnitIds.length > 0) {
        const stayoverDirtiedRes = await client.query<{ unit_id: string }>(
          `UPDATE public.physical_unit
           SET hk_condition_status = 'DIRTY'
           WHERE tenant_id = $1::uuid
             AND unit_id = ANY($2::uuid[])
             AND hk_condition_status IN ('CLEAN', 'INSPECTED')
           RETURNING unit_id::text AS unit_id`,
          [tenantUuid, stayoverUnitIds],
        );
        extraStayoverDirtiedCount = stayoverDirtiedRes.rows.length;
        for (let i = 0; i < stayoverUnitIds.length; i += 1) {
          const stayoverUnitId = stayoverUnitIds[i]!;
          const insStayoverClean = await client.query<{ hk_task_id: string }>(
            `INSERT INTO public.hk_room_cleaning_task (
               hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date,
               task_type, effort_credits, queue_position_order, task_status, task_kind
             )
             SELECT $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
                    'STAYOVER_CLEAN', 1.00, $6, 'QUEUED', 'STAYOVER_CLEAN'
             WHERE NOT EXISTS (
               SELECT 1
               FROM public.hk_room_cleaning_task t
               WHERE t.tenant_id = $2::uuid
                 AND t.unit_id = $4::uuid
                 AND t.business_date = $5::date
                 AND t.task_type = 'STAYOVER_CLEAN'
             )
             RETURNING hk_task_id`,
            [crypto.randomUUID(), tenantUuid, defaultVknId, stayoverUnitId, nextBusinessDate, i + 1],
          );
          if (insStayoverClean.rows.length > 0) {
            stayoverCleanTasksCreatedCount += 1;
          }
        }
      }
      const stayoverTasksCreatedCount = stayoverCleanTasksCreatedCount;

      // Aggregate real balanced GL voucher lines from folio_ledger_entry PER seller_vkn_id (O-P0-2, N-P0-1)
      const glLinesRes = await client.query<{
        seller_vkn_id: string;
        logo_gl_account_code: string;
        entry_direction: string;
        usali_schedule_code: string;
        sum_try: string;
      }>(
        `SELECT seller_vkn_id::text AS seller_vkn_id,
                COALESCE(NULLIF(TRIM(logo_gl_account_code), ''), '399.99.999') AS logo_gl_account_code,
                TRIM(entry_direction) AS entry_direction,
                COALESCE(NULLIF(TRIM(usali_schedule_code), ''), 'SCH-GENERAL') AS usali_schedule_code,
                SUM(gross_amount_try)::text AS sum_try
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND business_date = $2::date
         GROUP BY 1, 2, 3, 4
         ORDER BY 1 ASC, 2 ASC, 3 ASC`,
        [tenantUuid, closedDate],
      );

      // Load Logo company/period routing metadata per VKN for this tenant
      const vknMetaRes = await client.query<{
        vkn_id: string;
        vkn_tax_number: string;
        logo_company_nr: number;
        logo_period_nr: number;
      }>(
        `SELECT vkn_id::text, vkn_tax_number, logo_company_nr, logo_period_nr
           FROM public.legal_entity_vkn
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const vknMetaById = new Map(vknMetaRes.rows.map((v) => [v.vkn_id, v]));

      const linesByVkn = new Map<
        string,
        {
          debitDec: Decimal;
          creditDec: Decimal;
          lines: Array<{
            GL_ACCOUNT: string;
            ENTRY_DIRECTION: string;
            DEBIT: string;
            CREDIT: string;
            USALI_SCHEDULE: string;
            DESCRIPTION: string;
          }>;
        }
      >();
      for (const r of glLinesRes.rows) {
        let bucket = linesByVkn.get(r.seller_vkn_id);
        if (!bucket) {
          bucket = { debitDec: new Decimal('0'), creditDec: new Decimal('0'), lines: [] };
          linesByVkn.set(r.seller_vkn_id, bucket);
        }
        const amtDec = new Decimal(r.sum_try || '0').toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        if (r.entry_direction === 'D') {
          bucket.debitDec = bucket.debitDec.plus(amtDec);
        } else {
          bucket.creditDec = bucket.creditDec.plus(amtDec);
        }
        bucket.lines.push({
          GL_ACCOUNT: r.logo_gl_account_code,
          ENTRY_DIRECTION: r.entry_direction,
          DEBIT: r.entry_direction === 'D' ? amtDec.toFixed(2) : '0.00',
          CREDIT: r.entry_direction === 'C' ? amtDec.toFixed(2) : '0.00',
          USALI_SCHEDULE: r.usali_schedule_code,
          DESCRIPTION: `Night Audit ${closedDate} ${r.logo_gl_account_code}`,
        });
      }

      // Wave-16 Sprint 01 (O-P2-3): If a VKN (or the entire day) has zero ledger lines on closedDate,
      // do NOT enqueue a LOGO_REST outbox row (record ZERO_ACTIVITY_DAY instead of triggering
      // LOGO_EMPTY_GL_LINES dead-letters).
      const enqueuedOutboxRows: Array<{ outbox_id: string; delivery_status: string }> = [];
      for (const [sellerVknId, bucket] of linesByVkn.entries()) {
        if (bucket.lines.length === 0) {
          continue;
        }
        if (!bucket.debitDec.equals(bucket.creditDec)) {
          throw new Error(
            `NIGHT_AUDIT_VKN_MAHSUP_UNBALANCED: seller_vkn_id=${sellerVknId} business_date=${closedDate} debit=${bucket.debitDec.toFixed(2)} credit=${bucket.creditDec.toFixed(2)}`,
          );
        }
        const vknMeta = vknMetaById.get(sellerVknId);
        if (!vknMeta) {
          throw new Error(
            `NIGHT_AUDIT_VKN_NOT_PROVISIONED: legal_entity_vkn missing for seller_vkn_id=${sellerVknId}`,
          );
        }
        const logoCompanyNr = String(vknMeta.logo_company_nr).padStart(3, '0');
        const logoPeriodNr = String(vknMeta.logo_period_nr).padStart(2, '0');
        const mahsupIdempotencyKey = `logo_mahsup:${tenantUuid}:${sellerVknId}:${closedDate}`;
        const mahsupPayload = {
          voucherType: 'DAILY_MAHSUP',
          tenantId: tenantUuid,
          sellerVknId,
          sellerVknTaxNumber: vknMeta.vkn_tax_number,
          logoCompanyNr,
          logoPeriodNr,
          businessDate: closedDate,
          businessDateClosed: closedDate,
          nextBusinessDate,
          guestLedgerBalanceTry: guestLedgerBal,
          cityLedgerBalanceTry: cityLedgerBal,
          depositLedgerBalanceTry: depositLedgerBal,
          roomChargesPostedCount: postedCount,
          totalRoomRevenuePostedTry: totalPostedMoney.amount.toFixed(2),
          totalDebitTry: bucket.debitDec.toFixed(2),
          totalCreditTry: bucket.creditDec.toFixed(2),
          lines: bucket.lines,
        };
        const outboxIns = await client.query<{ outbox_id: string; delivery_status: string }>(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, $5::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
           RETURNING outbox_id, delivery_status`,
          [crypto.randomUUID(), tenantUuid, sellerVknId, mahsupIdempotencyKey, JSON.stringify(mahsupPayload)],
        );
        let outboxRow = outboxIns.rows[0];
        if (!outboxRow) {
          const existingOutbox = await client.query<{ outbox_id: string; delivery_status: string }>(
            `SELECT outbox_id::text, delivery_status
               FROM public.integration_transactional_outbox
              WHERE tenant_id = $1::uuid AND idempotency_key = $2
              LIMIT 1`,
            [tenantUuid, mahsupIdempotencyKey],
          );
          outboxRow = existingOutbox.rows[0]!;
        }
        enqueuedOutboxRows.push(outboxRow);
      }
      const logoMahsupPushed =
        enqueuedOutboxRows.length > 0 &&
        enqueuedOutboxRows.every((r) => String(r.delivery_status).toUpperCase() === 'ACK_CONFIRMED');

      const auditId = crypto.randomUUID();
      const runIns = await client.query<NightAuditRunRow>(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance, logo_mahsup_pushed
         ) VALUES (
           $1::uuid, $2::uuid, $3::date, NOW(), $4, $5, $6, $7
         )
         RETURNING audit_run_id,
                   TO_CHAR(business_date_closed, 'YYYY-MM-DD') AS business_date_closed,
                   cutoff_partition_ts::text,
                   guest_ledger_balance::text,
                   city_ledger_balance::text,
                   deposit_ledger_balance::text,
                   logo_mahsup_pushed`,
        [auditId, tenantUuid, closedDate, guestLedgerBal, cityLedgerBal, depositLedgerBal, logoMahsupPushed],
      );

      // Advance tenant business_date to closedDate + 1 day AFTER recording night_audit_run_log
      const nextDateRes = await client.query<{ next_bd: string }>(
        `UPDATE public.resort_tenant_campus
         SET current_business_date = ($2::date + INTERVAL '1 day')::date
         WHERE tenant_id = $1::uuid
         RETURNING TO_CHAR(current_business_date, 'YYYY-MM-DD') AS next_bd`,
        [tenantUuid, closedDate],
      );
      const committedNextBusinessDate = nextDateRes.rows[0]?.next_bd ?? nextBusinessDate;

      return {
        auditRun: runIns.rows[0]!,
        closedBusinessDate: closedDate,
        nextBusinessDate: committedNextBusinessDate,
        inHouseStaysProcessed: inHouse.rows.length,
        roomChargesPostedCount: postedCount,
        totalRoomRevenuePostedTry: totalPostedMoney.amount.toFixed(2),
        occupiedUnitsDirtiedCount: dirtiedUnitsRes.rows.length + extraStayoverDirtiedCount,
        stayoverTasksCreatedCount,
        stayoverCleanTasksCreatedCount,
        logoMahsupOutboxId: enqueuedOutboxRows[0]?.outbox_id ?? null,
        logoMahsupOutboxIds: enqueuedOutboxRows.map((r) => r.outbox_id),
        logoMahsupStatus: enqueuedOutboxRows.length === 0 ? 'ZERO_ACTIVITY_DAY' : 'ENQUEUED',
        unpricedStays,
      };
    });
  }

  /**
   * Wave-16 Sprint 04 (O-P1-11): Read live Night Audit batch checkpoint progress.
   */
  public async getNightAuditBatchCheckpoint(
    tenantId: string,
    businessDate?: string | null,
  ): Promise<NightAuditBatchCheckpointRow | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const targetDate = businessDate?.trim() || null;
      const res = targetDate
        ? await client.query<NightAuditBatchCheckpointRow>(
            `SELECT tenant_id::text,
                    TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                    job_id::text,
                    total_stays::int,
                    processed_stays::int,
                    last_reservation_id::text,
                    status,
                    started_at::text,
                    updated_at::text
               FROM public.night_audit_batch_checkpoint
              WHERE tenant_id = $1::uuid AND business_date = $2::date
              LIMIT 1`,
            [tenantUuid, targetDate],
          )
        : await client.query<NightAuditBatchCheckpointRow>(
            `SELECT tenant_id::text,
                    TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                    job_id::text,
                    total_stays::int,
                    processed_stays::int,
                    last_reservation_id::text,
                    status,
                    started_at::text,
                    updated_at::text
               FROM public.night_audit_batch_checkpoint
              WHERE tenant_id = $1::uuid
              ORDER BY business_date DESC, updated_at DESC
              LIMIT 1`,
            [tenantUuid],
          );
      return res.rows[0] ?? null;
    });
  }

  /**
   * Wave-16 Sprint 04 (O-P1-11): Enqueue an async Night Audit rollover job in
   * `public.night_audit_batch_checkpoint` (used by serverless/Vercel endpoints to return 202 QUEUED).
   */
  public async enqueueNightAuditRolloverJob(
    tenantId: string,
    options?: { readonly businessDate?: string | null; readonly jobId?: string | null },
  ): Promise<NightAuditBatchCheckpointRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const closedDate = options?.businessDate?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const existingRun = await client.query<{ audit_run_id: string }>(
        `SELECT audit_run_id::text FROM public.night_audit_run_log
          WHERE tenant_id = $1::uuid AND business_date_closed = $2::date
          LIMIT 1`,
        [tenantUuid, closedDate],
      );
      if (existingRun.rows[0]) {
        throw new Error(
          `NIGHT_AUDIT_ALREADY_CLOSED_FOR_DATE: Business date ${closedDate} is already closed in night_audit_run_log.`,
        );
      }
      const existingCp = await client.query<NightAuditBatchCheckpointRow>(
        `SELECT tenant_id::text,
                TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                job_id::text,
                total_stays::int,
                processed_stays::int,
                last_reservation_id::text,
                status,
                started_at::text,
                updated_at::text
           FROM public.night_audit_batch_checkpoint
          WHERE tenant_id = $1::uuid AND business_date = $2::date
          FOR UPDATE`,
        [tenantUuid, closedDate],
      );
      if (existingCp.rows[0] && (existingCp.rows[0].status === 'QUEUED' || existingCp.rows[0].status === 'RUNNING')) {
        return existingCp.rows[0];
      }
      const stayCountRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid
            AND reservation_status = 'CHECKED_IN'
            AND arrival_date <= $2::date`,
        [tenantUuid, closedDate],
      );
      const totalStays = stayCountRes.rows[0]?.cnt ?? 0;
      const jobId = options?.jobId?.trim() || crypto.randomUUID();
      const upsertRes = await client.query<NightAuditBatchCheckpointRow>(
        `INSERT INTO public.night_audit_batch_checkpoint (
           tenant_id, business_date, job_id, total_stays, processed_stays,
           last_reservation_id, status, started_at, updated_at
         ) VALUES ($1::uuid, $2::date, $3::uuid, $4::int, 0, NULL, 'QUEUED', NOW(), NOW())
         ON CONFLICT (tenant_id, business_date) DO UPDATE
           SET job_id = EXCLUDED.job_id,
               total_stays = EXCLUDED.total_stays,
               processed_stays = 0,
               last_reservation_id = NULL,
               status = 'QUEUED',
               started_at = NOW(),
               updated_at = NOW()
         RETURNING tenant_id::text,
                   TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   job_id::text,
                   total_stays::int,
                   processed_stays::int,
                   last_reservation_id::text,
                   status,
                   started_at::text,
                   updated_at::text`,
        [tenantUuid, closedDate, jobId, totalStays],
      );
      return upsertRes.rows[0]!;
    });
  }

  /**
   * Wave-16 Sprint 04 (O-P1-11): Chunked & checkpointed Night Audit rollover.
   * Processes in-house stays in idempotent chunks (default `chunkSize = 50`), persisting
   * progress into Force-RLS `public.night_audit_batch_checkpoint` after every chunk so a
   * worker restart resumes from `last_reservation_id` with zero duplicate folio postings.
   */
  public async executeNightAuditRolloverChunked(
    tenantId: string,
    options?: {
      readonly chunkSize?: number | undefined;
      readonly maxChunks?: number | undefined;
      readonly jobId?: string | null | undefined;
      readonly businessDate?: string | null | undefined;
      readonly forceRollover?: boolean | undefined;
      readonly overrideReason?: string | null | undefined;
      readonly actorUserId?: string | null | undefined;
      readonly actorRoleCode?: string | null | undefined;
    },
  ): Promise<NightAuditChunkedRolloverResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const chunkSize = Math.max(1, Math.floor(options?.chunkSize ?? 50));
    const maxChunks =
      options?.maxChunks !== undefined ? Math.max(1, Math.floor(options.maxChunks)) : Number.POSITIVE_INFINITY;

    // Phase 1: Initialize or resume checkpoint & load ordered remaining stay IDs
    const initState = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const closedDate = options?.businessDate?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const existingRun = await client.query<{ audit_run_id: string }>(
        `SELECT audit_run_id::text FROM public.night_audit_run_log
          WHERE tenant_id = $1::uuid AND business_date_closed = $2::date
          LIMIT 1`,
        [tenantUuid, closedDate],
      );
      if (existingRun.rows[0]) {
        throw new Error(
          `NIGHT_AUDIT_ALREADY_CLOSED_FOR_DATE: Business date ${closedDate} is already closed in night_audit_run_log.`,
        );
      }

      const allStaysRes = await client.query<{ reservation_id: string }>(
        `SELECT reservation_id::text AS reservation_id
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid
            AND reservation_status = 'CHECKED_IN'
            AND arrival_date <= $2::date
          ORDER BY reservation_id ASC`,
        [tenantUuid, closedDate],
      );
      const allStayIds = allStaysRes.rows.map((r) => r.reservation_id);

      const cpRes = await client.query<NightAuditBatchCheckpointRow>(
        `SELECT tenant_id::text,
                TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                job_id::text,
                total_stays::int,
                processed_stays::int,
                last_reservation_id::text,
                status,
                started_at::text,
                updated_at::text
           FROM public.night_audit_batch_checkpoint
          WHERE tenant_id = $1::uuid AND business_date = $2::date
          FOR UPDATE`,
        [tenantUuid, closedDate],
      );
      const existingCp = cpRes.rows[0] ?? null;
      const resumeCursor =
        existingCp && existingCp.status !== 'COMPLETED' ? existingCp.last_reservation_id : null;
      const jobId = existingCp?.job_id ?? options?.jobId?.trim() ?? crypto.randomUUID();
      const baseProcessed =
        existingCp && existingCp.status !== 'COMPLETED' ? existingCp.processed_stays : 0;

      const updatedCp = await client.query<NightAuditBatchCheckpointRow>(
        `INSERT INTO public.night_audit_batch_checkpoint (
           tenant_id, business_date, job_id, total_stays, processed_stays,
           last_reservation_id, status, started_at, updated_at
         ) VALUES ($1::uuid, $2::date, $3::uuid, $4::int, $5::int, $6::uuid, 'RUNNING', NOW(), NOW())
         ON CONFLICT (tenant_id, business_date) DO UPDATE
           SET job_id = EXCLUDED.job_id,
               total_stays = EXCLUDED.total_stays,
               processed_stays = EXCLUDED.processed_stays,
               last_reservation_id = EXCLUDED.last_reservation_id,
               status = 'RUNNING',
               updated_at = NOW()
         RETURNING tenant_id::text,
                   TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   job_id::text,
                   total_stays::int,
                   processed_stays::int,
                   last_reservation_id::text,
                   status,
                   started_at::text,
                   updated_at::text`,
        [tenantUuid, closedDate, jobId, allStayIds.length, baseProcessed, resumeCursor],
      );

      const remainingStayIds = resumeCursor
        ? allStayIds.filter((id) => id > resumeCursor)
        : allStayIds;

      return {
        closedDate,
        jobId,
        totalStays: allStayIds.length,
        remainingStayIds,
        checkpoint: updatedCp.rows[0]!,
      };
    });

    const { closedDate, jobId, totalStays, remainingStayIds } = initState;
    let latestCheckpoint = initState.checkpoint;
    let chunksExecuted = 0;
    let newlyPostedInChunks = 0;
    let cursorIdx = 0;

    // Phase 2: Post stays in idempotent chunks, persisting checkpoint after each chunk
    while (cursorIdx < remainingStayIds.length && chunksExecuted < maxChunks) {
      const chunkIds = remainingStayIds.slice(cursorIdx, cursorIdx + chunkSize);
      const lastIdInChunk = chunkIds[chunkIds.length - 1]!;
      try {
        const chunkRes = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
          const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(client, tenantUuid, closedDate, true);
          const kdvGlCode = resolveOutputKdvGlAccount(kdvPct);

          const staysRes = await client.query<{
            reservation_id: string;
            pnr_code: string;
            booked_category_id: string | null;
            rate_plan_id: string | null;
            arrival_date: string;
            departure_date: string;
            adult_count: number;
            child_count: number;
            child_ages_months: number[] | null;
            agreed_total_try: string;
            agreed_nightly_breakdown_jsonb: unknown;
            segment_unit_id: string | null;
            segment_nightly_rate_try: string | null;
          }>(
            `SELECT rm.reservation_id::text, rm.pnr_code,
                    COALESCE(seg.category_id, rm.booked_category_id)::text AS booked_category_id,
                    rm.rate_plan_id::text,
                    TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                    TO_CHAR(rm.departure_date, 'YYYY-MM-DD') AS departure_date,
                    COALESCE(rm.adult_count, 2)::int AS adult_count,
                    COALESCE(rm.child_count, 0)::int AS child_count,
                    rm.child_ages_months,
                    COALESCE(rm.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                    rm.agreed_nightly_breakdown_jsonb,
                    seg.unit_id::text AS segment_unit_id,
                    seg.nightly_rate_try::numeric(18,2)::text AS segment_nightly_rate_try
               FROM public.reservation_master rm
               LEFT JOIN LATERAL (
                 SELECT s.unit_id, s.category_id, s.nightly_rate_try
                   FROM public.reservation_stay_segment s
                  WHERE s.tenant_id = rm.tenant_id
                    AND s.reservation_id = rm.reservation_id
                    AND $2::date >= s.segment_start
                    AND $2::date < s.segment_end
                  ORDER BY s.created_at DESC
                  LIMIT 1
               ) seg ON TRUE
              WHERE rm.tenant_id = $1::uuid
                AND rm.reservation_id = ANY($3::uuid[])
              ORDER BY rm.reservation_id ASC`,
            [tenantUuid, closedDate, chunkIds],
          );

          let chunkPosted = 0;
          const chunkUnpriced: { readonly reservationId: string; readonly pnrCode: string }[] = [];

          for (const stay of staysRes.rows) {
            const resolvedWin = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
              reservationId: stay.reservation_id,
              departmentCode: 'ROOMS',
              trxCode: 'ROOM_CHARGE',
              defaultWindowNumber: 1,
              allowNoPost: true,
            });
            const { folioWindowId, sellerVknId } = resolvedWin;
            const unitId = stay.segment_unit_id ?? resolvedWin.unitId;
            const naReferenceNo = `NA:${stay.reservation_id}`;

            const dup = await client.query<{ cnt: number }>(
              `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
                WHERE tenant_id = $1::uuid
                  AND business_date = $2::date
                  AND transaction_group = 'RECEIVABLE'
                  AND TRIM(entry_direction) = 'D'
                  AND reverses_entry_id IS NULL
                  AND (
                    reference_no = $3
                    OR (reference_no IS NULL AND folio_window_id = $4::uuid AND trx_code = 'ROOM_NIGHT_AUDIT')
                  )`,
              [tenantUuid, closedDate, naReferenceNo, folioWindowId],
            );
            if ((dup.rows[0]?.cnt ?? 0) > 0) continue;

            let breakdown: ReturnType<typeof computeGrossInclusiveTaxBreakdown> | null = null;

            const resolveStrictGridTx = async (): Promise<ReturnType<typeof computeGrossInclusiveTaxBreakdown> | null> => {
              if (!stay.rate_plan_id) return null;
              const rateRes = await client.query<{
                single_rate: string | null;
                double_rate: string | null;
                extra_adult_rate: string | null;
              }>(
                `SELECT single_rate::text, double_rate::text, extra_adult_rate::text
                   FROM public.rms_daily_rate_restriction_grid
                  WHERE tenant_id = $1::uuid AND stay_date = $2::date
                    AND rate_plan_id = $3::uuid
                    AND ($4::uuid IS NULL OR category_id = $4::uuid)
                  ORDER BY updated_at DESC LIMIT 1`,
                [tenantUuid, closedDate, stay.rate_plan_id, stay.booked_category_id],
              );
              const gridRow = rateRes.rows[0];
              if (!gridRow) return null;
              const adults = Math.max(1, stay.adult_count || 2);
              const doubleRate = Money.from(gridRow.double_rate ?? '0.00', 'TRY');
              const singleRate =
                gridRow.single_rate && Money.from(gridRow.single_rate, 'TRY').toKurus() > 0n
                  ? Money.from(gridRow.single_rate, 'TRY')
                  : doubleRate;
              const extraAdultRate = Money.from(gridRow.extra_adult_rate ?? '0.00', 'TRY');
              let grossRate = adults === 1 ? singleRate : doubleRate;
              if (adults > 2 && extraAdultRate.toKurus() > 0n) {
                grossRate = grossRate.add(Money.from(extraAdultRate.amount.times(adults - 2), 'TRY'));
              }
              if (grossRate.toKurus() <= 0n) return null;
              return computeGrossInclusiveTaxBreakdown(grossRate, kdvPct, konaklamaPct);
            };

            const isOverstay = closedDate >= stay.departure_date;
            if (isOverstay) {
              breakdown = await resolveStrictGridTx();
              if (!breakdown) {
                const agreedTotal = Money.from(stay.agreed_total_try ?? '0.00', 'TRY');
                if (agreedTotal.toKurus() > 0n) {
                  const totalNights = computeTotalStayNights(stay.arrival_date, stay.departure_date);
                  const extNightGross = Money.from(agreedTotal.amount.dividedBy(totalNights), 'TRY');
                  breakdown = computeGrossInclusiveTaxBreakdown(extNightGross, kdvPct, konaklamaPct);
                }
              }
            } else {
              if (stay.segment_nightly_rate_try !== null) {
                const segGross = Money.from(stay.segment_nightly_rate_try, 'TRY');
                if (segGross.toKurus() > 0n) {
                  breakdown = computeGrossInclusiveTaxBreakdown(segGross, kdvPct, konaklamaPct);
                }
              }
              if (!breakdown) {
                const nightlyGrossFromJson = extractNightlyBreakdownAmountTry(
                  stay.agreed_nightly_breakdown_jsonb,
                  closedDate,
                );
                if (nightlyGrossFromJson && nightlyGrossFromJson.toKurus() > 0n) {
                  breakdown = computeGrossInclusiveTaxBreakdown(nightlyGrossFromJson, kdvPct, konaklamaPct);
                }
              }
              if (!breakdown) {
                const agreedTotal = Money.from(stay.agreed_total_try ?? '0.00', 'TRY');
                if (agreedTotal.toKurus() > 0n) {
                  const totalNights = computeTotalStayNights(stay.arrival_date, stay.departure_date);
                  const perNightGross = Money.from(agreedTotal.amount.dividedBy(totalNights), 'TRY');
                  breakdown = computeGrossInclusiveTaxBreakdown(perNightGross, kdvPct, konaklamaPct);
                }
              }
              if (!breakdown) {
                breakdown = await resolveStrictGridTx();
              }
            }

            if (!breakdown) {
              chunkUnpriced.push({ reservationId: stay.reservation_id, pnrCode: stay.pnr_code });
              continue;
            }

            const batchId = crypto.randomUUID();
            const netStr = breakdown.netMoney.amount.toFixed(2);
            const kdvStr = breakdown.kdvMoney.amount.toFixed(2);
            const konakStr = breakdown.konaklamaMoney.amount.toFixed(2);
            const grossStr = breakdown.grossMoney.amount.toFixed(2);
            const naDesc = `Night Audit Room Charge (${closedDate})`;

            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'SCH-01-ROOMS', '120.01.001',
                 $7, $8, $9, $10, $11,
                 $12, 'TRY', $12, $12, 0.00,
                 $7, false, 'RECEIVABLE', $13::uuid,
                 $14, $15
               )`,
              [
                crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
                closedDate, netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
                grossStr, batchId, naDesc, naReferenceNo,
              ],
            );
            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'C', 'ROOM_NIGHT_AUDIT', 'SCH-01-ROOMS', '600.01.001',
                 $7, $8, 0.00, $9, 0.00,
                 $7, 'TRY', $7, 0.00, $7,
                 $7, true, 'ROOMS', $10::uuid,
                 $11, $12
               )`,
              [
                crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
                closedDate, netStr, kdvPct, konaklamaPct, batchId, naDesc, naReferenceNo,
              ],
            );
            if (breakdown.kdvMoney.toKurus() > 0n) {
              await client.query(
                `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                   business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                   amount_net_try, is_revenue, transaction_group, journal_batch_id,
                   description, reference_no
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6::date, 'C', 'ROOM_NIGHT_AUDIT_KDV', 'SCH-TAX-KDV', $7,
                   0.00, $8, $9, 0.00, 0.00,
                   $9, 'TRY', $9, 0.00, $9,
                   0.00, false, 'TAX_LIABILITY', $10::uuid,
                   $11, $12
                 )`,
                [
                  crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
                  closedDate, kdvGlCode, kdvPct, kdvStr, batchId, naDesc, naReferenceNo,
                ],
              );
            }
            if (breakdown.konaklamaMoney.toKurus() > 0n) {
              await client.query(
                `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                   business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                   amount_net_try, is_revenue, transaction_group, journal_batch_id,
                   description, reference_no
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6::date, 'C', 'ROOM_NIGHT_AUDIT_KONAK', 'SCH-TAX-KONAK', '360.02.001',
                   0.00, 0.00, 0.00, $7, $8,
                   $8, 'TRY', $8, 0.00, $8,
                   0.00, false, 'TAX_LIABILITY', $9::uuid,
                   $10, $11
                 )`,
                [
                  crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId,
                  closedDate, konaklamaPct, konakStr, batchId, naDesc, naReferenceNo,
                ],
              );
            }
            chunkPosted += 1;
          }

          if (chunkUnpriced.length > 0 && !options?.forceRollover) {
            throw new Error(
              `NIGHT_AUDIT_UNPRICED_STAYS (${closedDate}): Missing rate-grid rows for ${chunkUnpriced.map((s) => s.pnrCode).join(', ')}`,
            );
          }

          const cpUpd = await client.query<NightAuditBatchCheckpointRow>(
            `UPDATE public.night_audit_batch_checkpoint
                SET processed_stays = LEAST(total_stays, processed_stays + $3::int),
                    last_reservation_id = $4::uuid,
                    status = 'RUNNING',
                    updated_at = NOW()
              WHERE tenant_id = $1::uuid AND business_date = $2::date
              RETURNING tenant_id::text,
                        TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                        job_id::text,
                        total_stays::int,
                        processed_stays::int,
                        last_reservation_id::text,
                        status,
                        started_at::text,
                        updated_at::text`,
            [tenantUuid, closedDate, chunkIds.length, lastIdInChunk],
          );

          return {
            chunkPosted,
            checkpoint: cpUpd.rows[0]!,
          };
        });

        newlyPostedInChunks += chunkRes.chunkPosted;
        latestCheckpoint = chunkRes.checkpoint;
        cursorIdx += chunkIds.length;
        chunksExecuted += 1;
      } catch (err) {
        await this.driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `UPDATE public.night_audit_batch_checkpoint
                SET status = 'FAILED', updated_at = NOW()
              WHERE tenant_id = $1::uuid AND business_date = $2::date`,
            [tenantUuid, closedDate],
          );
        });
        throw err;
      }
    }

    // If stopped early by maxChunks before finishing all stays, return partial checkpoint state
    if (cursorIdx < remainingStayIds.length) {
      return {
        completed: false,
        jobId,
        closedBusinessDate: closedDate,
        totalStays,
        processedStays: latestCheckpoint.processed_stays,
        chunksExecuted,
        chunkSize,
        newlyPostedInChunks,
        checkpoint: latestCheckpoint,
        rolloverResult: null,
      };
    }

    // Phase 3: Finalize rollover (idempotency guard skips already-posted stays; computes GL Mahsup, HK tasks, advances date)
    let rolloverResult: NightAuditRolloverResult;
    try {
      rolloverResult = await this.executeNightAuditRollover(tenantId, {
        ...(options?.forceRollover !== undefined ? { forceRollover: options.forceRollover } : {}),
        ...(options?.overrideReason !== undefined ? { overrideReason: options.overrideReason } : {}),
        ...(options?.actorUserId !== undefined ? { actorUserId: options.actorUserId } : {}),
        ...(options?.actorRoleCode !== undefined ? { actorRoleCode: options.actorRoleCode } : {}),
      });
    } catch (err) {
      await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.night_audit_batch_checkpoint
              SET status = 'FAILED', updated_at = NOW()
            WHERE tenant_id = $1::uuid AND business_date = $2::date`,
          [tenantUuid, closedDate],
        );
      });
      throw err;
    }

    latestCheckpoint = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const finRes = await client.query<NightAuditBatchCheckpointRow>(
        `UPDATE public.night_audit_batch_checkpoint
            SET processed_stays = total_stays,
                status = 'COMPLETED',
                updated_at = NOW()
          WHERE tenant_id = $1::uuid AND business_date = $2::date
          RETURNING tenant_id::text,
                    TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                    job_id::text,
                    total_stays::int,
                    processed_stays::int,
                    last_reservation_id::text,
                    status,
                    started_at::text,
                    updated_at::text`,
        [tenantUuid, closedDate],
      );
      return finRes.rows[0]!;
    });

    return {
      completed: true,
      jobId,
      closedBusinessDate: closedDate,
      totalStays,
      processedStays: latestCheckpoint.processed_stays,
      chunksExecuted,
      chunkSize,
      newlyPostedInChunks,
      checkpoint: latestCheckpoint,
      rolloverResult,
    };
  }

  /**
   * P1-08: Automated EOD No-Show Batch Sweep.
   * Finds all CONFIRMED / GUARANTEED arrivals with arrival_date <= business_date
   * that did not check in, posts a balanced 1-night no-show penalty if enabled
   * and a rate exists, transitions them to NO_SHOW, and releases assigned unit
   * inventory atomically inside a single tenant transaction.
   */
  public async executeEodNoShowSweep(
    tenantId: string,
    input: EodNoShowSweepInput,
  ): Promise<EodNoShowSweepResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const actorStaffUserUuid = input.actorStaffUserUuid?.trim();
    if (!actorStaffUserUuid) {
      throw new Error('NO_SHOW_SWEEP_ACTOR_REQUIRED: actorStaffUserUuid is required.');
    }
    const applyOneNightPenalty = input.applyOneNightPenalty !== false;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('eod_no_show_sweep'))`,
        [tenantUuid],
      );

      const businessDate =
        input.businessDate?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(
        client,
        tenantUuid,
        businessDate,
        true,
      );
      const kdvGlCode = resolveOutputKdvGlAccount(kdvPct);

      // Wave-16 Sprint 01 (O-P1-6): Load effective-dated tenant board_basis_tax_component splits (AI/UAI/FB/HB/BB/RO)
      const boardComponentRows = await client.query<{
        board_basis_code: string;
        component_code: string;
        share_pct: string;
        kdv_rate_pct: string;
        konaklama_tax_rate_pct: string | null;
        usali_schedule_code: string;
        logo_gl_account_code: string;
        trx_code: string;
        effective_from: string;
      }>(
        `SELECT UPPER(TRIM(board_basis_code)) AS board_basis_code,
                UPPER(TRIM(component_code)) AS component_code,
                share_pct::text,
                kdv_rate_pct::text,
                konaklama_tax_rate_pct::text,
                usali_schedule_code,
                logo_gl_account_code,
                trx_code,
                TO_CHAR(effective_from, 'YYYY-MM-DD') AS effective_from
           FROM public.board_basis_tax_component
          WHERE tenant_id = $1::uuid
            AND is_active = TRUE
            AND effective_from <= $2::date
            AND (effective_to IS NULL OR effective_to >= $2::date)
          ORDER BY board_basis_code ASC, effective_from DESC, share_pct DESC, component_code ASC`,
        [tenantUuid, businessDate],
      );
      const boardComponentsByCode = new Map<string, (typeof boardComponentRows.rows)>();
      const boardLatestEffectiveByCode = new Map<string, string>();
      for (const compRow of boardComponentRows.rows) {
        const latestEff = boardLatestEffectiveByCode.get(compRow.board_basis_code);
        if (!latestEff) {
          boardLatestEffectiveByCode.set(compRow.board_basis_code, compRow.effective_from);
        } else if (compRow.effective_from !== latestEff) {
          continue;
        }
        const list = boardComponentsByCode.get(compRow.board_basis_code) ?? [];
        list.push(compRow);
        boardComponentsByCode.set(compRow.board_basis_code, list);
      }
      const defaultVknId = await ensureDefaultVknId(client, tenantUuid);

      const candidatesRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        reservation_status: string;
        primary_profile_id: string;
        assigned_unit_id: string | null;
        booked_category_id: string | null;
        rate_plan_id: string | null;
        arrival_date: string;
        departure_date: string;
        agreed_total_try: string;
        agreed_nightly_breakdown_jsonb: unknown;
      }>(
        `SELECT r.reservation_id::text AS reservation_id,
                r.pnr_code,
                r.reservation_status,
                r.primary_profile_id::text AS primary_profile_id,
                r.assigned_unit_id::text AS assigned_unit_id,
                r.booked_category_id::text AS booked_category_id,
                r.rate_plan_id::text AS rate_plan_id,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                COALESCE(r.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                r.agreed_nightly_breakdown_jsonb
         FROM public.reservation_master r
         WHERE r.tenant_id = $1::uuid
           AND r.reservation_status = ANY($3::text[])
           AND r.arrival_date <= $2::date
         ORDER BY r.arrival_date ASC, r.created_at ASC
         FOR UPDATE OF r`,
        [tenantUuid, businessDate, [...ACTIVE_PRE_ARRIVAL_STATUSES]],
      );

      let totalPenaltyMoney = Money.zero('TRY');
      const swept: EodNoShowSweptReservation[] = [];

      for (const r of candidatesRes.rows) {
        let oneNightGrossMoney: Money | null = null;
        if (applyOneNightPenalty) {
          // Priority 1: agreed_nightly_breakdown_jsonb first night / arrival date entry
          const nightly = r.agreed_nightly_breakdown_jsonb;
          if (Array.isArray(nightly) && nightly.length > 0) {
            const firstEntry = nightly[0] as Record<string, unknown> | undefined;
            const rawAmt =
              firstEntry?.['grossTry'] ??
              firstEntry?.['gross_try'] ??
              firstEntry?.['rateTry'] ??
              firstEntry?.['amountTry'] ??
              firstEntry?.['rate'];
            if (rawAmt !== undefined && rawAmt !== null) {
              const dec = new Decimal(String(rawAmt));
              if (dec.gt(0)) {
                oneNightGrossMoney = Money.from(
                  dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
                  'TRY',
                );
              }
            }
          } else if (nightly && typeof nightly === 'object') {
            const map = nightly as Record<string, unknown>;
            const rawAmt = map[r.arrival_date] ?? Object.values(map)[0];
            if (rawAmt !== undefined && rawAmt !== null && (typeof rawAmt === 'string' || typeof rawAmt === 'number')) {
              const dec = new Decimal(String(rawAmt));
              if (dec.gt(0)) {
                oneNightGrossMoney = Money.from(
                  dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
                  'TRY',
                );
              }
            }
          }

          // Priority 2: agreed_total_try / stay nights
          if (!oneNightGrossMoney) {
            const agreedDec = new Decimal(r.agreed_total_try || '0');
            if (agreedDec.gt(0)) {
              const stayMs =
                Date.parse(`${r.departure_date}T00:00:00Z`) -
                Date.parse(`${r.arrival_date}T00:00:00Z`);
              const totalNights = Math.max(1, Math.round(stayMs / 86_400_000));
              const perNight = agreedDec
                .dividedBy(totalNights)
                .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
              if (perNight.gt(0)) {
                oneNightGrossMoney = Money.from(perNight.toFixed(2), 'TRY');
              }
            }
          }

          // Priority 3: RMS daily rate grid for arrival_date
          if (!oneNightGrossMoney && (r.rate_plan_id || r.booked_category_id)) {
            const gridRes = await client.query<{ rate_try: string }>(
              `SELECT COALESCE(NULLIF(double_rate, 0), single_rate, 0)::numeric(18,2)::text AS rate_try
               FROM public.rms_daily_rate_restriction_grid
               WHERE tenant_id = $1::uuid
                 AND stay_date = $2::date
                 AND ($3::uuid IS NULL OR rate_plan_id = $3::uuid)
                 AND ($4::uuid IS NULL OR category_id = $4::uuid)
               ORDER BY COALESCE(NULLIF(double_rate, 0), single_rate, 0) DESC
               LIMIT 1`,
              [tenantUuid, r.arrival_date, r.rate_plan_id, r.booked_category_id],
            );
            const gridDec = new Decimal(gridRes.rows[0]?.rate_try || '0');
            if (gridDec.gt(0)) {
              oneNightGrossMoney = Money.from(
                gridDec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2),
                'TRY',
              );
            }
          }
        }

        let penaltyPostedTry = '0.00';
        let journalBatchId: string | null = null;

        if (oneNightGrossMoney && oneNightGrossMoney.toKurus() > 0n) {
          // Ensure Window 1 exists for the reservation
          let fwRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
            `SELECT folio_window_id::text AS folio_window_id, seller_vkn_id::text AS seller_vkn_id
             FROM public.folio_window
             WHERE tenant_id = $1::uuid
               AND reservation_id = $2::uuid
               AND window_number = 1
             LIMIT 1`,
            [tenantUuid, r.reservation_id],
          );
          if (fwRes.rows.length === 0) {
            fwRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
              `INSERT INTO public.folio_window (
                 folio_window_id, tenant_id, reservation_id, window_number,
                 window_purpose, seller_vkn_id, payer_profile_id, window_status
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, 1,
                 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN'
               )
               RETURNING folio_window_id::text AS folio_window_id, seller_vkn_id::text AS seller_vkn_id`,
              [
                crypto.randomUUID(),
                tenantUuid,
                r.reservation_id,
                defaultVknId,
                r.primary_profile_id,
              ],
            );
          }
          const folioWindowId = fwRes.rows[0]!.folio_window_id;
          const sellerVknId = fwRes.rows[0]!.seller_vkn_id;

          const breakdown = computeGrossInclusiveTaxBreakdown(
            oneNightGrossMoney,
            kdvPct,
            konaklamaPct,
          );
          const batchId = crypto.randomUUID();
          const netStr = breakdown.netMoney.amount.toFixed(2);
          const kdvStr = breakdown.kdvMoney.amount.toFixed(2);
          const konakStr = breakdown.konaklamaMoney.amount.toFixed(2);
          const grossStr = breakdown.grossMoney.amount.toFixed(2);
          const refNo = `NOSHOW:${r.reservation_id}:${businessDate}`;
          const desc = `EOD No-Show 1-Night Penalty (${r.pnr_code} / ${businessDate})`;

          // Balanced 4-Leg Double-Entry Journal Batch (DR 120.01.001 = CR 600 + CR 391 + CR 360)
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'D', 'NO_SHOW_PENALTY', 'ROOMS', '120.01.001',
               $7, $8, $9, $10, $11,
               $12, 'TRY', $12, $12, 0.00,
               $7, false, 'RECEIVABLE', $13::uuid,
               $14, $15
             )`,
            [
              crypto.randomUUID(),
              tenantUuid,
              folioWindowId,
              sellerVknId,
              r.assigned_unit_id,
              businessDate,
              netStr,
              kdvPct,
              kdvStr,
              konaklamaPct,
              konakStr,
              grossStr,
              batchId,
              desc,
              refNo,
            ],
          );
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', 'NO_SHOW_PENALTY_REV', 'ROOMS', '600.01.001',
               $7, $8, 0.00, $9, 0.00,
               $7, 'TRY', $7, 0.00, $7,
               $7, true, 'ROOMS', $10::uuid,
               $11, $12
             )`,
            [
              crypto.randomUUID(),
              tenantUuid,
              folioWindowId,
              sellerVknId,
              r.assigned_unit_id,
              businessDate,
              netStr,
              kdvPct,
              konaklamaPct,
              batchId,
              desc,
              refNo,
            ],
          );
          if (breakdown.kdvMoney.toKurus() > 0n) {
            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'C', 'NO_SHOW_PENALTY_KDV', 'SCH-TAX-KDV', $7,
                 0.00, $8, $9, 0.00, 0.00,
                 $9, 'TRY', $9, 0.00, $9,
                 0.00, false, 'TAX_LIABILITY', $10::uuid,
                 $11, $12
               )`,
              [
                crypto.randomUUID(),
                tenantUuid,
                folioWindowId,
                sellerVknId,
                r.assigned_unit_id,
                businessDate,
                kdvGlCode,
                kdvPct,
                kdvStr,
                batchId,
                desc,
                refNo,
              ],
            );
          }
          if (breakdown.konaklamaMoney.toKurus() > 0n) {
            await client.query(
              `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
                 business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
                 amount_net_try, is_revenue, transaction_group, journal_batch_id,
                 description, reference_no
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, 'C', 'NO_SHOW_PENALTY_KONAK', 'SCH-TAX-KONAK', '360.02.001',
                 0.00, 0.00, 0.00, $7, $8,
                 $8, 'TRY', $8, 0.00, $8,
                 0.00, false, 'TAX_LIABILITY', $9::uuid,
                 $10, $11
               )`,
              [
                crypto.randomUUID(),
                tenantUuid,
                folioWindowId,
                sellerVknId,
                r.assigned_unit_id,
                businessDate,
                konaklamaPct,
                konakStr,
                batchId,
                desc,
                refNo,
              ],
            );
          }

          penaltyPostedTry = grossStr;
          journalBatchId = batchId;
          totalPenaltyMoney = totalPenaltyMoney.add(breakdown.grossMoney);
        }

        // Transition reservation to NO_SHOW and release assigned unit inventory atomically
        await client.query(
          `UPDATE public.reservation_master
              SET reservation_status = 'NO_SHOW',
                  assigned_unit_id = NULL,
                  cancellation_penalty_try = $3::numeric(18,2),
                  cancellation_reason = 'EOD_NO_SHOW_SWEEP',
                  cancelled_at = NOW()
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, r.reservation_id, penaltyPostedTry],
        );

        await client.query(
          `DELETE FROM public.unit_inventory_day_lock
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
          [tenantUuid, r.reservation_id],
        );

        if (r.assigned_unit_id) {
          await client.query(
            `UPDATE public.physical_unit
                SET fo_occupancy_status = 'VACANT'
              WHERE tenant_id = $1::uuid
                AND unit_id = $2::uuid
                AND fo_occupancy_status IN ('ASSIGNED', 'RESERVED')
                AND NOT EXISTS (
                  SELECT 1
                    FROM public.reservation_master active_rm
                   WHERE active_rm.tenant_id = $1::uuid
                     AND active_rm.assigned_unit_id = $2::uuid
                     AND active_rm.reservation_status IN ('CHECKED_IN', 'IN_HOUSE')
                )`,
            [tenantUuid, r.assigned_unit_id],
          );
        }

        swept.push({
          reservationId: r.reservation_id,
          pnrCode: r.pnr_code,
          previousStatus: r.reservation_status,
          newStatus: 'NO_SHOW',
          releasedUnitId: r.assigned_unit_id,
          penaltyPostedTry,
          journalBatchId,
        });
      }

      return {
        tenantId: tenantUuid,
        businessDate,
        sweptCount: swept.length,
        totalPenaltyPostedTry: totalPenaltyMoney.amount.toFixed(2),
        reservations: swept,
      };
    });
  }

  public async reverseFolioEntry(
    tenantId: string,
    entryId: string,
    options?: { readonly reasonCode?: string | null; readonly allowanceAmountTry?: number | string | null },
  ): Promise<{ readonly reversedEntryId: string; readonly reversalBatchId: string; readonly revenueGlAccountCode: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const origRes = await client.query<{
        entry_id: string;
        folio_window_id: string;
        seller_vkn_id: string;
        unit_id: string | null;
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
        journal_batch_id: string | null;
        description: string | null;
        reference_no: string | null;
      }>(
        `SELECT entry_id, folio_window_id, seller_vkn_id, unit_id, trx_code, usali_schedule_code,
                logo_gl_account_code,
                net_amount_try::text, kdv_rate_pct::text, kdv_amount_try::text,
                konaklama_tax_rate_pct::text, konaklama_tax_amt_try::text,
                gross_amount_try::text, COALESCE(debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                journal_batch_id::text, description, reference_no
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND entry_id = $2::uuid AND logo_gl_account_code LIKE '120.01.%'`,
        [tenantUuid, entryId],
      );
      const orig = origRes.rows[0];
      if (!orig) throw new Error(`FOLIO_ENTRY_NOT_FOUND_OR_NOT_GUEST_LINE: ${entryId}`);

      const origGross = Money.from(orig.debit_amount_try, 'TRY');
      if (origGross.toKurus() <= 0n) throw new Error('ONLY_DEBIT_CHARGES_CAN_BE_REVERSED');

      const alreadyRes = await client.query<{ reversed_sum: string; cnt: number }>(
        `SELECT COALESCE(SUM(COALESCE(credit_amount_try, 0)), 0)::numeric(18,2)::text AS reversed_sum,
                COUNT(*)::int AS cnt
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND reverses_entry_id = $2::uuid AND logo_gl_account_code LIKE '120.01.%'`,
        [tenantUuid, entryId],
      );
      const alreadyReversed = Money.from(alreadyRes.rows[0]?.reversed_sum ?? '0.00', 'TRY');
      const remainingReversible = origGross.subtract(alreadyReversed);
      if (remainingReversible.toKurus() <= 0n) {
        throw new Error(`FOLIO_ENTRY_ALREADY_REVERSED: ${entryId}`);
      }

      const requestedAllowance =
        options?.allowanceAmountTry !== undefined && options?.allowanceAmountTry !== null && String(options.allowanceAmountTry).trim() !== ''
          ? Money.from(options.allowanceAmountTry, 'TRY')
          : null;
      if (requestedAllowance && (requestedAllowance.toKurus() <= 0n || requestedAllowance.toKurus() > remainingReversible.toKurus())) {
        throw new Error(`INVALID_ALLOWANCE_AMOUNT: max reversible is ${remainingReversible.amount.toFixed(2)} TRY`);
      }

      const isPartialAllowance =
        requestedAllowance !== null && requestedAllowance.toKurus() < origGross.toKurus();

      const kdvPct = normalizeStatutoryKdvPct(Number(orig.kdv_rate_pct));
      const konaklamaPct = normalizeStatutoryKonaklamaPct(Number(orig.konaklama_tax_rate_pct));
      let netStr = orig.net_amount_try;
      let kdvStr = orig.kdv_amount_try;
      let konakStr = orig.konaklama_tax_amt_try;
      let grossStr = orig.gross_amount_try;
      if (isPartialAllowance && requestedAllowance) {
        const split = computeGrossInclusiveTaxBreakdown(requestedAllowance, kdvPct, konaklamaPct);
        netStr = split.netMoney.amount.toFixed(2);
        kdvStr = split.kdvMoney.amount.toFixed(2);
        konakStr = split.konaklamaMoney.amount.toFixed(2);
        grossStr = split.grossMoney.amount.toFixed(2);
      }

      // Resolve exact original paired revenue GL account (600.01.001, 600.02.001, 600.03.001, etc.)
      const revGlCode = await resolvePairedRevenueGlTx(client, tenantUuid, orig);

      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const batchId = crypto.randomUUID();
      const revPrefix = isPartialAllowance ? 'ALW_' : 'VOID_';
      const revTrx = `${revPrefix}${orig.trx_code}`.slice(0, 20);
      const descText = options?.reasonCode
        ? `${orig.description ?? orig.trx_code} [${options.reasonCode.trim()}]`
        : orig.description;

      const splitTaxLegsRes = orig.journal_batch_id
        ? await client.query<{ logo_gl_account_code: string }>(
            `SELECT logo_gl_account_code
             FROM public.folio_ledger_entry
             WHERE tenant_id = $1::uuid
               AND journal_batch_id = $2::uuid
               AND TRIM(entry_direction) = 'C'
               AND (logo_gl_account_code LIKE '391.%' OR logo_gl_account_code LIKE '360.02.%')`,
            [tenantUuid, orig.journal_batch_id],
          )
        : { rows: [] };
      const hasSplitTaxCredits = splitTaxLegsRes.rows.length > 0;

      // Balanced Double-Entry Reversal / Allowance:
      //   1. CREDIT exact original AR control account (e.g. 120.01.001)
      //   2. DEBIT  exact original revenue GL account (and split 391/360.02 tax liability legs when present)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
           description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'TRY', $15, 0.00, $15,
           $10, false, 'REVERSAL', $16::uuid, $17::uuid,
           $18, $19
         )`,
        [
          crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
          businessDate, revTrx, orig.usali_schedule_code, orig.logo_gl_account_code,
          netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
          grossStr, entryId, batchId, descText, orig.reference_no,
        ],
      );
      if (hasSplitTaxCredits) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, $8, $9,
             $10, $11, 0.00, $12, 0.00,
             $10, 'TRY', $10, $10, 0.00,
             $10, false, 'REVERSAL', $13::uuid, $14::uuid,
             $15, $16
           )`,
          [
            crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
            businessDate, `${revTrx}_DR`.slice(0, 24), orig.usali_schedule_code, revGlCode,
            netStr, kdvPct, konaklamaPct, entryId, batchId, descText, orig.reference_no,
          ],
        );
        if (Money.from(kdvStr, 'TRY').toKurus() > 0n) {
          const revKdvGlCode = resolveOutputKdvGlAccount(normalizeStatutoryKdvPct(kdvPct));
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'D', $7, 'SCH-TAX-KDV', $8,
               0.00, $9, $10, 0.00, 0.00,
               $10, 'TRY', $10, $10, 0.00,
               0.00, false, 'REVERSAL', $11::uuid, $12::uuid,
               $13, $14
             )`,
            [
              crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
              businessDate, `${revTrx}_KDV`.slice(0, 24), revKdvGlCode, kdvPct, kdvStr, entryId, batchId, descText, orig.reference_no,
            ],
          );
        }
        if (Money.from(konakStr, 'TRY').toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'D', $7, 'SCH-TAX-KONAK', '360.02.001',
               0.00, 0.00, 0.00, $8, $9,
               $9, 'TRY', $9, $9, 0.00,
               0.00, false, 'REVERSAL', $10::uuid, $11::uuid,
               $12, $13
             )`,
            [
              crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
              businessDate, `${revTrx}_KNK`.slice(0, 24), konaklamaPct, konakStr, entryId, batchId, descText, orig.reference_no,
            ],
          );
        }
      } else {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, $8, $9,
             $10, $11, $12, $13, $14,
             $15, 'TRY', $15, $15, 0.00,
             $10, false, 'REVERSAL', $16::uuid, $17::uuid,
             $18, $19
           )`,
          [
            crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
            businessDate, `${revTrx}_DR`.slice(0, 24), orig.usali_schedule_code, revGlCode,
            netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
            grossStr, entryId, batchId, descText, orig.reference_no,
          ],
        );
      }
      return { reversedEntryId: entryId, reversalBatchId: batchId, revenueGlAccountCode: revGlCode };
    });
  }

  public async transferFolioEntryToWindow(
    tenantId: string,
    entryId: string,
    targetWindowNumber: number,
    options?: {
      readonly operationMode?:
        | 'TRANSFER_ALL'
        | 'TRANSFER_WINDOW'
        | 'SPLIT_PERCENT'
        | 'SPLIT_BY_PERCENT'
        | 'SPLIT_AMOUNT'
        | 'SPLIT_BY_AMOUNT'
        | string
        | undefined;
      readonly splitPercent?: number | string | undefined;
      readonly amountTry?: number | string | undefined;
      readonly reason?: string | undefined;
    },
  ): Promise<{
    readonly transferredEntryId: string;
    readonly targetWindowNumber: number;
    readonly operationMode: 'TRANSFER_ALL' | 'SPLIT_PERCENT' | 'SPLIT_AMOUNT';
    readonly transferredGrossTry: string;
    readonly remainingGrossTry: string;
    readonly receivableGlAccountCode: string;
    readonly revenueGlAccountCode: string;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const origRes = await client.query<{
        entry_id: string;
        reservation_id: string;
        folio_window_id: string;
        seller_vkn_id: string;
        unit_id: string | null;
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
        journal_batch_id: string | null;
        description: string | null;
        reference_no: string | null;
      }>(
        `SELECT le.entry_id, fw.reservation_id, le.folio_window_id, le.seller_vkn_id, le.unit_id,
                le.trx_code, le.usali_schedule_code, le.logo_gl_account_code,
                le.net_amount_try::text, le.kdv_rate_pct::text, le.kdv_amount_try::text,
                le.konaklama_tax_rate_pct::text, le.konaklama_tax_amt_try::text,
                le.gross_amount_try::text,
                COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                le.journal_batch_id::text,
                le.description, le.reference_no
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         WHERE le.tenant_id = $1::uuid
           AND le.entry_id = $2::uuid
           AND (le.logo_gl_account_code LIKE '120.01.%' OR le.logo_gl_account_code LIKE '120.02.%')`,
        [tenantUuid, entryId],
      );
      const orig = origRes.rows[0];
      if (!orig) throw new Error(`FOLIO_ENTRY_NOT_FOUND: ${entryId}`);

      const origGross = Money.from(orig.gross_amount_try, 'TRY');
      if (Money.from(orig.debit_amount_try, 'TRY').toKurus() <= 0n || origGross.toKurus() <= 0n) {
        throw new Error('ONLY_DEBIT_CHARGES_CAN_BE_REVERSED');
      }

      const origReceivableGlCode = orig.logo_gl_account_code.trim();
      const alreadyRevRes = await client.query<{ reversed_gross: string }>(
        `SELECT COALESCE(SUM(credit_amount_try), 0)::numeric(18,2)::text AS reversed_gross
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND reverses_entry_id = $2::uuid
            AND entry_direction = 'C'
            AND logo_gl_account_code = $3`,
        [tenantUuid, entryId, origReceivableGlCode],
      );
      const alreadyReversedGross = Money.from(alreadyRevRes.rows[0]?.reversed_gross ?? '0.00', 'TRY');
      const remainingGross = origGross.subtract(alreadyReversedGross);
      if (remainingGross.toKurus() <= 0n) {
        throw new Error(`FOLIO_ENTRY_ALREADY_REVERSED: ${entryId}`);
      }

      const rawMode = String(options?.operationMode ?? 'TRANSFER_ALL').trim().toUpperCase();
      const normalizedMode: 'TRANSFER_ALL' | 'SPLIT_PERCENT' | 'SPLIT_AMOUNT' =
        rawMode === 'SPLIT_PERCENT' || rawMode === 'SPLIT_BY_PERCENT'
          ? 'SPLIT_PERCENT'
          : rawMode === 'SPLIT_AMOUNT' ||
              rawMode === 'SPLIT_BY_AMOUNT' ||
              rawMode === 'SPLIT_BY_EXACT_TRY' ||
              rawMode === 'SPLIT_EXACT_TRY'
            ? 'SPLIT_AMOUNT'
            : 'TRANSFER_ALL';

      let transferGross = remainingGross;
      if (normalizedMode === 'SPLIT_PERCENT') {
        const pctDec = toDecimal(options?.splitPercent ?? 0);
        if (!pctDec.isFinite() || pctDec.lte(0) || pctDec.gt(100)) {
          throw new Error(`INVALID_SPLIT_PERCENT: splitPercent must be in (0, 100], got ${String(options?.splitPercent ?? '')}`);
        }
        if (pctDec.eq(100)) {
          transferGross = remainingGross;
        } else {
          transferGross = Money.from(origGross.amount.mul(pctDec).div(100), 'TRY');
        }
        if (transferGross.toKurus() <= 0n) {
          throw new Error('SPLIT_AMOUNT_TOO_SMALL: Computed split amount must be at least 0.01 TRY');
        }
        if (transferGross.toKurus() > remainingGross.toKurus()) {
          throw new Error(
            `SPLIT_EXCEEDS_REMAINING_BALANCE: Requested ${transferGross.amount.toFixed(2)} TRY exceeds remaining ${remainingGross.amount.toFixed(2)} TRY`,
          );
        }
      } else if (normalizedMode === 'SPLIT_AMOUNT') {
        const amtDec = toDecimal(options?.amountTry ?? 0);
        if (!amtDec.isFinite() || amtDec.lte(0)) {
          throw new Error(`INVALID_SPLIT_AMOUNT: amountTry must be > 0, got ${String(options?.amountTry ?? '')}`);
        }
        transferGross = Money.from(amtDec, 'TRY');
        if (transferGross.toKurus() > remainingGross.toKurus()) {
          throw new Error(
            `SPLIT_EXCEEDS_REMAINING_BALANCE: Requested ${transferGross.amount.toFixed(2)} TRY exceeds remaining ${remainingGross.amount.toFixed(2)} TRY`,
          );
        }
      }

      const isFullOrigTransfer = transferGross.toKurus() === origGross.toKurus();
      let transferNetStr = orig.net_amount_try;
      let transferKdvStr = orig.kdv_amount_try;
      let transferKonakStr = orig.konaklama_tax_amt_try;
      const transferGrossStr = transferGross.amount.toFixed(2);
      if (!isFullOrigTransfer) {
        const ratio = transferGross.amount.div(origGross.amount);
        const transferKdv = Money.from(toDecimal(orig.kdv_amount_try).mul(ratio), 'TRY');
        const transferKonak = Money.from(toDecimal(orig.konaklama_tax_amt_try).mul(ratio), 'TRY');
        const transferNet = transferGross.subtract(transferKdv).subtract(transferKonak);
        transferNetStr = transferNet.amount.toFixed(2);
        transferKdvStr = transferKdv.amount.toFixed(2);
        transferKonakStr = transferKonak.amount.toFixed(2);
      }

      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const targetWin = await ensureWindowTx(client, tenantUuid, orig.reservation_id, targetWindowNumber);
      if (targetWin.sellerVknId !== orig.seller_vkn_id) {
        const err = new Error(
          `CROSS_VKN_WINDOW_TRANSFER_FORBIDDEN: Cannot transfer entry ${entryId} from VKN ${orig.seller_vkn_id} to Window ${targetWindowNumber} (VKN ${targetWin.sellerVknId}).`,
        ) as Error & { statusCode?: number; code?: string };
        err.statusCode = 422;
        err.code = 'CROSS_VKN_WINDOW_TRANSFER_FORBIDDEN';
        throw err;
      }

      const revGlCode = await resolvePairedRevenueGlTx(client, tenantUuid, orig);
      const kdvGlCode = resolveOutputKdvGlAccount(normalizeStatutoryKdvPct(Number(orig.kdv_rate_pct)));
      const transferNetMoney = Money.from(transferNetStr, 'TRY');
      const transferKdvMoney = Money.from(transferKdvStr, 'TRY');
      const transferKonakMoney = Money.from(transferKonakStr, 'TRY');

      const revTrx = (isFullOrigTransfer ? `VOID_${orig.trx_code}` : `SPLT_${orig.trx_code}`).slice(0, 18);
      const reversalBatchId = crypto.randomUUID();
      const splitNote = options?.reason?.trim()
        ? `${orig.description || orig.trx_code} [${options.reason.trim()}]`
        : orig.description;

      // 1. Atomic Balanced Reversal (full or partial) on source window:
      //    CR 120.xx (Gross) = DR 600.xx (Net) + DR 391.01.xxx (KDV) + DR 360.02.001 (KV)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
           description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'TRY', $15, 0.00, $15,
           $10, false, 'REVERSAL', $16::uuid, $17::uuid,
           $18, $19
         )`,
        [
          crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
          businessDate, revTrx, orig.usali_schedule_code, origReceivableGlCode,
          transferNetStr, orig.kdv_rate_pct, transferKdvStr, orig.konaklama_tax_rate_pct, transferKonakStr,
          transferGrossStr, entryId, reversalBatchId,
          splitNote, orig.reference_no,
        ],
      );
      if (transferNetMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, $8, $9,
             $10, $11, 0.00, $12, 0.00,
             $10, 'TRY', $10, $10, 0.00,
             $10, false, 'REVERSAL', $13::uuid, $14::uuid,
             $15, $16
           )`,
          [
            crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
            businessDate, `${revTrx}_DR`.slice(0, 24), orig.usali_schedule_code, revGlCode,
            transferNetStr, orig.kdv_rate_pct, orig.konaklama_tax_rate_pct,
            entryId, reversalBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }
      if (transferKdvMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, 'SCH-TAX-KDV', $8,
             0.00, $9, $10, 0.00, 0.00,
             $10, 'TRY', $10, $10, 0.00,
             0.00, false, 'REVERSAL', $11::uuid, $12::uuid,
             $13, $14
           )`,
          [
            crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
            businessDate, `${revTrx}_KDV`.slice(0, 24), kdvGlCode,
            orig.kdv_rate_pct, transferKdvStr,
            entryId, reversalBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }
      if (transferKonakMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, 'SCH-TAX-KONAK', '360.02.001',
             0.00, 0.00, 0.00, $8, $9,
             $9, 'TRY', $9, $9, 0.00,
             0.00, false, 'REVERSAL', $10::uuid, $11::uuid,
             $12, $13
           )`,
          [
            crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
            businessDate, `${revTrx}_KV`.slice(0, 24),
            orig.konaklama_tax_rate_pct, transferKonakStr,
            entryId, reversalBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }

      // 2. Atomic Balanced Re-posting (full or partial) onto target window:
      //    DR 120.xx (Gross) = CR 600.xx (Net) + CR 391.01.xxx (KDV) + CR 360.02.001 (KV)
      const repostBatchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id,
           description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'TRY', $15, $15, 0.00,
           $10, false, 'RECEIVABLE', $16::uuid,
           $17, $18
         )`,
        [
          crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
          businessDate, orig.trx_code, orig.usali_schedule_code, origReceivableGlCode,
          transferNetStr, orig.kdv_rate_pct, transferKdvStr, orig.konaklama_tax_rate_pct, transferKonakStr,
          transferGrossStr, repostBatchId,
          splitNote, orig.reference_no,
        ],
      );
      if (transferNetMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', $7, $8, $9,
             $10, $11, 0.00, $12, 0.00,
             $10, 'TRY', $10, 0.00, $10,
             $10, true, $8, $13::uuid,
             $14, $15
           )`,
          [
            crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
            businessDate, `${orig.trx_code}_REV`.slice(0, 24), orig.usali_schedule_code, revGlCode,
            transferNetStr, orig.kdv_rate_pct, orig.konaklama_tax_rate_pct,
            repostBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }
      if (transferKdvMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', $7, 'SCH-TAX-KDV', $8,
             0.00, $9, $10, 0.00, 0.00,
             $10, 'TRY', $10, 0.00, $10,
             0.00, false, 'TAX_LIABILITY', $11::uuid,
             $12, $13
           )`,
          [
            crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
            businessDate, `${orig.trx_code}_KDV`.slice(0, 24), kdvGlCode,
            orig.kdv_rate_pct, transferKdvStr,
            repostBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }
      if (transferKonakMoney.toKurus() > 0n) {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id,
             description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', $7, 'SCH-TAX-KONAK', '360.02.001',
             0.00, 0.00, 0.00, $8, $9,
             $9, 'TRY', $9, 0.00, $9,
             0.00, false, 'TAX_LIABILITY', $10::uuid,
             $11, $12
           )`,
          [
            crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
            businessDate, `${orig.trx_code}_KV`.slice(0, 24),
            orig.konaklama_tax_rate_pct, transferKonakStr,
            repostBatchId,
            splitNote, orig.reference_no,
          ],
        );
      }

      const newRemainingGross = remainingGross.subtract(transferGross);
      return {
        transferredEntryId: entryId,
        targetWindowNumber,
        operationMode: normalizedMode,
        transferredGrossTry: transferGrossStr,
        remainingGrossTry: newRemainingGross.amount.toFixed(2),
        receivableGlAccountCode: origReceivableGlCode,
        revenueGlAccountCode: revGlCode,
      };
    });
  }

  public async getPrintableFolioStatementData(
    tenantId: string,
    reservationId: string,
    windowNumber?: number | null,
  ): Promise<PrintableFolioStatement> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const rRes = await client.query<{
        reservation_id: string;
        primary_profile_id: string;
        pnr_code: string;
        guest_name: string;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        key_version: number | null;
        unit_number: string | null;
        block_name: string | null;
        arrival_date: string;
        departure_date: string;
      }>(
        `SELECT r.reservation_id, r.primary_profile_id::text, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name,
                p.tckn_encrypted, p.passport_encrypted, p.key_version, u.unit_number, b.block_name,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date
         FROM public.reservation_master r
         INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      const r = rRes.rows[0];
      if (!r) throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);
      const decryptedGuestDoc = await decryptProfileIdentityFieldTx(this.driver, client, {
        profileId: r.primary_profile_id,
        tenantId: tenantUuid,
        tcknEncrypted: r.tckn_encrypted,
        passportEncrypted: r.passport_encrypted,
      });

      const eRes = await client.query<
        FolioLedgerEntryRow & { readonly transaction_group: string | null; readonly reverses_entry_id: string | null }
      >(
        `SELECT le.entry_id, le.folio_window_id, r.pnr_code, u.unit_number,
                TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date, le.occurred_at::text,
                TRIM(le.entry_direction) AS entry_direction, le.trx_code, le.usali_schedule_code,
                le.logo_gl_account_code, le.net_amount_try::text, le.kdv_rate_pct::text,
                le.kdv_amount_try::text, le.konaklama_tax_rate_pct::text, le.konaklama_tax_amt_try::text,
                le.gross_amount_try::text,
                COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                COALESCE(le.credit_amount_try, 0)::numeric(18,2)::text AS credit_amount_try,
                le.description,
                le.reference_no,
                le.transaction_group,
                le.reverses_entry_id::text
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN public.physical_unit u ON u.unit_id = le.unit_id
         WHERE le.tenant_id = $1::uuid
           AND fw.reservation_id = $2::uuid
           AND (le.logo_gl_account_code LIKE '120.01.%' OR le.logo_gl_account_code LIKE '120.02.%')
           AND ($3::int IS NULL OR fw.window_number = $3::int)
         ORDER BY le.occurred_at ASC`,
        [tenantUuid, reservationId, windowNumber && Number.isInteger(windowNumber) ? windowNumber : null],
      );
      let netMoney = Money.zero('TRY');
      let konakMoney = Money.zero('TRY');
      let kdvMoney = Money.zero('TRY');
      let drMoney = Money.zero('TRY');
      let crMoney = Money.zero('TRY');
      for (const e of eRes.rows) {
        const dr = Money.from(e.debit_amount_try, 'TRY');
        const cr = Money.from(e.credit_amount_try, 'TRY');
        drMoney = drMoney.add(dr);
        crMoney = crMoney.add(cr);
        if (dr.toKurus() > 0n) {
          netMoney = netMoney.add(Money.from(e.net_amount_try, 'TRY'));
          konakMoney = konakMoney.add(Money.from(e.konaklama_tax_amt_try, 'TRY'));
          kdvMoney = kdvMoney.add(Money.from(e.kdv_amount_try, 'TRY'));
        } else if (cr.toKurus() > 0n) {
          const isSettlementPayment =
            e.usali_schedule_code === 'SETTLEMENT' ||
            e.transaction_group === 'PAYMENT' ||
            e.transaction_group === 'DEPOSIT_APPLICATION' ||
            e.trx_code.startsWith('PAY_') ||
            e.trx_code.startsWith('DEP_');
          const isReversalOrCreditMemo =
            Boolean(e.reverses_entry_id) ||
            e.transaction_group === 'REVERSAL' ||
            e.trx_code.startsWith('VOID_') ||
            e.trx_code.startsWith('ALW_') ||
            !isSettlementPayment;
          if (isReversalOrCreditMemo) {
            netMoney = netMoney.subtract(Money.from(e.net_amount_try, 'TRY'));
            konakMoney = konakMoney.subtract(Money.from(e.konaklama_tax_amt_try, 'TRY'));
            kdvMoney = kdvMoney.subtract(Money.from(e.kdv_amount_try, 'TRY'));
          }
        }
      }
      const propRes = await client.query<{
        campus_name: string;
        property_address: string | null;
        city: string | null;
        phone: string | null;
        email: string | null;
      }>(
        `SELECT campus_name, property_address, city, phone, email
         FROM public.resort_tenant_campus
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const prop = propRes.rows[0];
      return {
        reservationId: r.reservation_id,
        pnrCode: r.pnr_code,
        campusName: prop?.campus_name ?? '',
        propertyAddress: prop?.property_address ?? null,
        city: prop?.city ?? null,
        phone: prop?.phone ?? null,
        email: prop?.email ?? null,
        guestName: r.guest_name,
        guestTcknOrPassport: decryptedGuestDoc,
        unitNumber: r.unit_number,
        blockName: r.block_name,
        arrivalDate: r.arrival_date,
        departureDate: r.departure_date,
        entries: eRes.rows,
        totalNetTry: netMoney.amount.toFixed(2),
        totalKonaklamaTry: konakMoney.amount.toFixed(2),
        totalKdvTry: kdvMoney.amount.toFixed(2),
        totalDebitsTry: drMoney.amount.toFixed(2),
        totalCreditsTry: crMoney.amount.toFixed(2),
        balanceDueTry: drMoney.subtract(crMoney).amount.toFixed(2),
      };
    });
  }

  public async getNightAuditPreCheck(tenantId: string): Promise<NightAuditPreCheckReport> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const currentBusinessDate = await getTenantBusinessDate(client, tenantUuid);
      const [
        dueIns,
        dueOuts,
        missingRates,
        openShiftsRes,
        openPosChecksRes,
        unbatchedPosRes,
        hkDiscrepRes,
        kbsFailuresRes,
        departedOpenBalRes,
      ] = await Promise.all([
        client.query<{ reservation_id: string; pnr_code: string; guest_name: string; unit_number: string | null }>(
          `SELECT r.reservation_id, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name, u.unit_number
           FROM public.reservation_master r
           INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
           LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
           WHERE r.tenant_id = $1::uuid
             AND r.reservation_status = ANY($3::text[])
             AND r.arrival_date <= $2::date
           LIMIT 50`,
          [tenantUuid, currentBusinessDate, [...ACTIVE_PRE_ARRIVAL_STATUSES]],
        ),
        client.query<{ reservation_id: string; pnr_code: string; guest_name: string; unit_number: string | null }>(
          `SELECT r.reservation_id, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name, u.unit_number
           FROM public.reservation_master r
           INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
           LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CHECKED_IN' AND r.departure_date <= $2::date
           LIMIT 50`,
          [tenantUuid, currentBusinessDate],
        ),
        client.query<{ reservation_id: string; pnr_code: string; guest_name: string; unit_number: string | null }>(
          `SELECT r.reservation_id, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name, u.unit_number
           FROM public.reservation_master r
           INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
           LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CHECKED_IN'
             AND COALESCE(r.agreed_total_try, 0) <= 0
             AND (r.agreed_nightly_breakdown_jsonb IS NULL OR r.agreed_nightly_breakdown_jsonb = '{}'::jsonb OR r.agreed_nightly_breakdown_jsonb = '[]'::jsonb)
             AND NOT EXISTS (
               SELECT 1 FROM public.rms_daily_rate_restriction_grid g
               WHERE g.tenant_id = r.tenant_id AND g.stay_date = $2::date
                 AND r.rate_plan_id IS NOT NULL
                 AND g.rate_plan_id = r.rate_plan_id
                 AND (r.booked_category_id IS NULL OR g.category_id = r.booked_category_id)
                 AND COALESCE(g.double_rate, 0) > 0
             )
           LIMIT 50`,
          [tenantUuid, currentBusinessDate],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.cashier_shift_session
           WHERE tenant_id = $1::uuid
             AND shift_status = 'OPEN'`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.pos_check_header
           WHERE tenant_id = $1::uuid
             AND check_status IN ('OPEN', 'PARTIALLY_SETTLED')`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.bank_pos_valor_settlement
           WHERE tenant_id = $1::uuid
             AND (
               UPPER(COALESCE(reconciliation_status, '')) IN ('PENDING', 'UNBATCHED')
               OR UPPER(COALESCE(chargeback_case_status, '')) = 'UNBATCHED'
             )`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.hk_room_cleaning_task
           WHERE tenant_id = $1::uuid
             AND sleep_skip_discrepancy <> 'NONE'
             AND discrepancy_resolved_at IS NULL`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid
             AND UPPER(target_system) LIKE 'KBS%'
             AND delivery_status IN ('DEAD_LETTER', 'UNCERTAIN_DELIVERY')`,
          [tenantUuid],
        ),
        client.query<{
          reservation_id: string;
          pnr_code: string;
          guest_name: string;
          unit_number: string | null;
          open_balance_try: string;
        }>(
          `SELECT r.reservation_id::text,
                  r.pnr_code,
                  (p.first_name || ' ' || p.last_name) AS guest_name,
                  u.unit_number,
                  COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)::numeric(18,2)::text AS open_balance_try
           FROM public.reservation_master r
           INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
           LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
           INNER JOIN public.folio_window fw
             ON fw.reservation_id = r.reservation_id AND fw.tenant_id = r.tenant_id
           INNER JOIN public.folio_ledger_entry le
             ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = r.tenant_id
           WHERE r.tenant_id = $1::uuid
             AND r.reservation_status = 'CHECKED_OUT'
           GROUP BY r.reservation_id, r.pnr_code, p.first_name, p.last_name, u.unit_number
           HAVING ABS(COALESCE(SUM(
                    CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                         THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                         ELSE 0 END
                  ), 0)) >= 0.01
           LIMIT 50`,
          [tenantUuid],
        ),
      ]);

      const openCashierShiftsCount = openShiftsRes.rows[0]?.cnt ?? 0;
      const openPosChecksCount = openPosChecksRes.rows[0]?.cnt ?? 0;
      const unbatchedEftPosCount = unbatchedPosRes.rows[0]?.cnt ?? 0;
      const unresolvedHkDiscrepanciesCount = hkDiscrepRes.rows[0]?.cnt ?? 0;
      const kbsDeliveryFailuresCount = kbsFailuresRes.rows[0]?.cnt ?? 0;
      const departedOpenBalances = departedOpenBalRes.rows;

      const blockers: NightAuditPreCheckBlocker[] = [];
      if (dueIns.rows.length > 0) {
        blockers.push({
          code: 'UNRESOLVED_DUE_INS',
          count: dueIns.rows.length,
          message: `${dueIns.rows.length} unresolved due-in reservation(s) must be checked in or marked No-Show.`,
        });
      }
      if (dueOuts.rows.length > 0) {
        blockers.push({
          code: 'UNRESOLVED_DUE_OUTS',
          count: dueOuts.rows.length,
          message: `${dueOuts.rows.length} unresolved due-out reservation(s) must be checked out or extended.`,
        });
      }
      if (missingRates.rows.length > 0) {
        blockers.push({
          code: 'IN_HOUSE_MISSING_RATES',
          count: missingRates.rows.length,
          message: `${missingRates.rows.length} in-house stay(s) have no agreed rate or rate-grid price.`,
        });
      }
      if (openCashierShiftsCount > 0) {
        blockers.push({
          code: 'OPEN_CASHIER_SHIFTS',
          count: openCashierShiftsCount,
          message: `${openCashierShiftsCount} open cashier shift(s) must perform Z-Report blind close before Night Audit.`,
        });
      }
      if (openPosChecksCount > 0) {
        blockers.push({
          code: 'OPEN_POS_CHECKS',
          count: openPosChecksCount,
          message: `${openPosChecksCount} open or partially settled POS check(s) must be settled or voided before Night Audit.`,
        });
      }
      if (unbatchedEftPosCount > 0) {
        blockers.push({
          code: 'UNBATCHED_EFT_POS',
          count: unbatchedEftPosCount,
          message: `${unbatchedEftPosCount} EFT-POS settlement batch(es) remain PENDING/UNBATCHED.`,
        });
      }
      if (unresolvedHkDiscrepanciesCount > 0) {
        blockers.push({
          code: 'UNRESOLVED_HK_DISCREPANCIES',
          count: unresolvedHkDiscrepanciesCount,
          message: `${unresolvedHkDiscrepanciesCount} unresolved Housekeeping room discrepancy(ies) (SLEEP_OUT/SKIP/DND) must be cleared.`,
        });
      }
      const complianceWarnings: NightAuditPreCheckBlocker[] = [];
      if (kbsDeliveryFailuresCount > 0) {
        const kbsWarning: NightAuditPreCheckBlocker = {
          code: 'KBS_DELIVERY_FAILURES',
          severity: 'WARNING_REQUIRES_COMPLIANCE_ACK',
          count: kbsDeliveryFailuresCount,
          message: `${kbsDeliveryFailuresCount} statutory KBS police/jandarma notification(s) are in DEAD_LETTER or UNCERTAIN_DELIVERY status (audited non-blocking compliance warning).`,
        };
        complianceWarnings.push(kbsWarning);
        blockers.push(kbsWarning);
      }
      if (departedOpenBalances.length > 0) {
        blockers.push({
          code: 'DEPARTED_OPEN_BALANCES',
          severity: 'BLOCKER',
          count: departedOpenBalances.length,
          message: `${departedOpenBalances.length} departed (CHECKED_OUT) reservation(s) still carry an open guest ledger balance.`,
        });
      }

      const hardBlockers = blockers.filter((b) => b.severity !== 'WARNING_REQUIRES_COMPLIANCE_ACK');
      const canRollover = hardBlockers.length === 0;
      return {
        currentBusinessDate,
        unresolvedDueIns: dueIns.rows,
        unresolvedDueOuts: dueOuts.rows,
        inHouseMissingRates: missingRates.rows,
        openCashierShiftsCount,
        openPosChecksCount,
        unbatchedEftPosCount,
        unresolvedHkDiscrepanciesCount,
        kbsDeliveryFailuresCount,
        departedOpenBalances,
        blockers,
        complianceWarnings,
        canRollover,
        canRolloverCleanly: canRollover,
      };
    });
  }

  public async setReservationFolioRoutingRules(
    tenantId: string,
    reservationId: string,
    rules: Record<string, number>,
  ): Promise<Record<string, number>> {
    return setReservationFolioRoutingRules(this.driver, tenantId, reservationId, rules);
  }

  public async setBusinessDate(
    tenantId: string,
    businessDate: string,
    auditContext?: {
      readonly makerActorId?: string;
      readonly makerUserUuid?: string;
      readonly approverActorId?: string;
      readonly approverUserUuid?: string;
      readonly reasonCode?: string;
    },
  ): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const targetDate = businessDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      throw new Error('INVALID_BUSINESS_DATE_FORMAT');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const campusRes = await client.query<{
        current_bd: string | null;
        next_bd: string | null;
      }>(
        `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_bd,
                TO_CHAR((current_business_date + INTERVAL '1 day')::date, 'YYYY-MM-DD') AS next_bd
           FROM public.resort_tenant_campus
          WHERE tenant_id = $1::uuid
          FOR UPDATE`,
        [tenantUuid],
      );
      if (campusRes.rows.length === 0) {
        throw new Error('TENANT_CAMPUS_NOT_FOUND');
      }
      const currentBd = campusRes.rows[0]?.current_bd ?? null;
      const expectedNextBd = campusRes.rows[0]?.next_bd ?? null;

      if (currentBd !== null) {
        if (targetDate !== expectedNextBd) {
          throw new Error(
            `INVALID_BUSINESS_DATE_TRANSITION: Cannot jump/backdate business_date from ${currentBd} to ${targetDate}; only ${expectedNextBd} (currentBusinessDate + 1 day) is permitted.`,
          );
        }
        const closedRes = await client.query<{ audit_run_id: string }>(
          `SELECT audit_run_id::text
             FROM public.night_audit_run_log
            WHERE tenant_id = $1::uuid
              AND business_date_closed = $2::date
            LIMIT 1`,
          [tenantUuid, currentBd],
        );
        if (closedRes.rows.length === 0) {
          throw new Error(
            `INVALID_BUSINESS_DATE_TRANSITION: Current business_date ${currentBd} is not closed in night_audit_run_log; run Night Audit rollover before advancing.`,
          );
        }
      }

      const res = await client.query<{ bd: string }>(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = $2::date
          WHERE tenant_id = $1::uuid
          RETURNING TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd`,
        [tenantUuid, targetDate],
      );
      const updatedBd = res.rows[0]?.bd ?? targetDate;

      // Write serialized immutable audit trail event (O-P1-2, O-P1-9, N-P1-6)
      let actorUuid: string | null =
        auditContext?.makerUserUuid &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auditContext.makerUserUuid)
          ? auditContext.makerUserUuid.toLowerCase()
          : null;
      if (!actorUuid && auditContext?.makerActorId) {
        const uRes = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user
            WHERE tenant_id = $1::uuid AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
            LIMIT 1`,
          [tenantUuid, auditContext.makerActorId],
        );
        actorUuid = uRes.rows[0]?.user_id ?? null;
      }
      if (!actorUuid) {
        const anyUser = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        );
        actorUuid = anyUser.rows[0]?.user_id ?? toDeterministicUuid('system-actor', tenantUuid);
      }

      const supervisorUuid: string | null =
        auditContext?.approverUserUuid &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auditContext.approverUserUuid)
          ? auditContext.approverUserUuid.toLowerCase()
          : null;

      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('audit_trail_shard_0'))`,
        [tenantUuid],
      );
      const prevRes = await client.query<{ event_sha256: string; max_seq: string }>(
        `SELECT event_sha256, COALESCE(shard_seq_no, 0)::text AS max_seq
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND shard_id = 0
          ORDER BY shard_seq_no DESC
          LIMIT 1`,
        [tenantUuid],
      );
      const prevHash = (prevRes.rows[0]?.event_sha256 ?? '0'.repeat(64))
        .trim()
        .padEnd(64, '0')
        .slice(0, 64);
      const nextSeq = Number(prevRes.rows[0]?.max_seq ?? '0') + 1;
      const eventUuid = crypto.randomUUID();
      const diffPayload = {
        previousBusinessDate: currentBd,
        nextBusinessDate: updatedBd,
        makerActorId: auditContext?.makerActorId ?? null,
        approverActorId: auditContext?.approverActorId ?? null,
      };
      const diffJson = JSON.stringify(diffPayload);
      const eventHash = crypto
        .createHash('sha256')
        .update(`${prevHash}|${eventUuid}|SET_BUSINESS_DATE|${tenantUuid}|${diffJson}`)
        .digest('hex');

      await client.query(
        `INSERT INTO public.audit_trail_events (
           event_uuid, tenant_id, origin_node, shard_id, shard_seq_no,
           occurred_at, business_date, actor_user_id, supervisor_authorizer,
           department_code, screen_code, action_type, aggregate_type, aggregate_id,
           public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
         ) VALUES (
           $1::uuid, $2::uuid, 'NIGHT-AUDIT', 0, $3,
           NOW(), $4::date, $5::uuid, $6::uuid,
           'FIN', 'PMS-10', 'SET_BUSINESS_DATE', 'RESORT_TENANT_CAMPUS', $2::uuid,
           $7::jsonb, $8, $9, $10
         )`,
        [
          eventUuid,
          tenantUuid,
          nextSeq,
          updatedBd,
          actorUuid,
          supervisorUuid,
          diffJson,
          (auditContext?.reasonCode ?? 'DUAL_CONTROL_BD_ADVANCE').slice(0, 32),
          prevHash,
          eventHash,
        ],
      );

      return updatedBd;
    });
  }

  public async postPosRoomChargeByUnit(
    tenantId: string,
    input: {
      readonly unitNumber: string;
      readonly trxCode?: string;
      readonly grossAmountTry: number | string;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
      readonly posCheckId?: string | null;
      readonly kdvBuckets?: ReadonlyArray<{
        readonly kdvRatePct: 0 | 1 | 10 | 20;
        readonly grossAmountTry: number | string;
      }>;
    },
  ): Promise<{
    readonly reservationId: string;
    readonly pnrCode: string;
    readonly windowNumber: number;
    readonly folioWindowId: string;
    readonly entry: FolioLedgerEntryRow;
    readonly entries: readonly FolioLedgerEntryRow[];
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const effectiveTrxCode = (input.trxCode || 'FNB_POS').trim().toUpperCase();
    const baseDescription = input.description ?? `POS Room Charge (${input.unitNumber})`;
    const baseRef = input.referenceNo?.trim() || input.posCheckId?.trim() || null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const resolved = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
        unitNumber: input.unitNumber.trim(),
        departmentCode: 'FNB',
        trxCode: effectiveTrxCode,
        defaultWindowNumber: 1,
      });

      // Wave-16 Sprint 04 (O-P1-4): Group POS check lines by statutory KDV bucket in integer kuruş
      const kurusByRate = new Map<0 | 1 | 10 | 20, bigint>();
      const addBucketKurus = (rate: 0 | 1 | 10 | 20, kurus: bigint): void => {
        if (kurus === 0n) return;
        kurusByRate.set(rate, (kurusByRate.get(rate) ?? 0n) + kurus);
      };

      if (input.kdvBuckets && input.kdvBuckets.length > 0) {
        for (const b of input.kdvBuckets) {
          const rate = normalizeStatutoryKdvPct(b.kdvRatePct);
          addBucketKurus(rate, Money.from(toDecimal(b.grossAmountTry), 'TRY').toKurus());
        }
      } else {
        const lookupRef = (input.posCheckId ?? input.referenceNo ?? '').trim();
        if (lookupRef) {
          const linesRes = await client.query<{
            net_payable_try: string;
            tax_type_code: string | null;
            is_alcoholic_beverage: boolean;
            alcohol_regulatory_class: string | null;
          }>(
            `SELECT l.net_payable_try::text AS net_payable_try,
                    p.tax_type_code,
                    COALESCE(p.is_alcoholic_beverage, false) AS is_alcoholic_beverage,
                    p.alcohol_regulatory_class
               FROM public.pos_check_header h
               INNER JOIN public.pos_check_line l
                 ON l.pos_check_id = h.pos_check_id AND l.tenant_id = h.tenant_id
               INNER JOIN public.pos_menu_plu_item p
                 ON p.plu_id = l.plu_id AND p.tenant_id = h.tenant_id
              WHERE h.tenant_id = $1::uuid
                AND (h.pos_check_id::text = $2 OR h.check_id::text = $2 OR h.check_code = $2)`,
            [tenantUuid, lookupRef],
          );
          for (const row of linesRes.rows) {
            const taxCode = String(row.tax_type_code ?? '').trim().toUpperCase();
            const alcClass = String(row.alcohol_regulatory_class ?? 'NONE').trim().toUpperCase();
            let rate: 0 | 1 | 10 | 20 = 10;
            if (
              row.is_alcoholic_beverage ||
              (alcClass !== '' && alcClass !== 'NONE') ||
              /20|ALCOHOL|SPIRIT|WINE|BEER|LIQUOR/.test(taxCode)
            ) {
              rate = 20;
            } else if (/(?:^|_)0(?:$|_)|EXEMPT|ISTISNA/.test(taxCode)) {
              rate = 0;
            } else if (/(?:^|_)1(?:$|_)/.test(taxCode)) {
              rate = 1;
            }
            addBucketKurus(rate, Money.from(toDecimal(row.net_payable_try || '0'), 'TRY').toKurus());
          }
        }
      }

      const positiveBuckets = Array.from(kurusByRate.entries())
        .filter(([, kurus]) => kurus > 0n)
        .sort(([a], [b]) => a - b);

      const entries: FolioLedgerEntryRow[] = [];
      if (positiveBuckets.length > 0) {
        for (const [kdvRatePct, bucketKurus] of positiveBuckets) {
          const bucketTrxCode = `FNB_POS_${kdvRatePct}`;
          const bucketRef = baseRef ? `${baseRef}-KDV${kdvRatePct}` : null;
          const bucketDesc = `${baseDescription} (KDV %${kdvRatePct})`;
          const bucketGrossStr = new Decimal(bucketKurus.toString()).dividedBy(100).toFixed(2);
          const posted = await this.postFolioChargeWithClient(client, tenantUuid, {
            reservationId: resolved.reservationId,
            windowNumber: resolved.windowNumber,
            trxCode: bucketTrxCode,
            grossAmountTry: bucketGrossStr,
            applyAccommodationTax: false,
            explicitKdvRatePct: kdvRatePct,
            description: bucketDesc,
            referenceNo: bucketRef,
          });
          entries.push(posted);
        }
      } else {
        const posted = await this.postFolioChargeWithClient(client, tenantUuid, {
          reservationId: resolved.reservationId,
          windowNumber: resolved.windowNumber,
          trxCode: effectiveTrxCode,
          grossAmountTry: input.grossAmountTry,
          applyAccommodationTax: false,
          description: baseDescription,
          referenceNo: baseRef,
        });
        entries.push(posted);
      }

      return {
        reservationId: resolved.reservationId,
        pnrCode: resolved.pnrCode,
        windowNumber: resolved.windowNumber,
        folioWindowId: resolved.folioWindowId,
        entry: entries[0]!,
        entries,
      };
    });
  }

  public async getLiveManagementFlash(tenantId: string): Promise<LiveManagementFlashReport> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const [campusRes, uRes, revRes, glRes, stRes] = await Promise.all([
        client.query<{ campus_name: string }>(
          `SELECT campus_name FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{
          total_units: number;
          occupied_units: number;
          vacant_units: number;
          dirty_units: number;
          ooo_units: number;
        }>(
          `SELECT COUNT(*)::int AS total_units,
                  COUNT(*) FILTER (WHERE fo_occupancy_status = 'OCCUPIED')::int AS occupied_units,
                  COUNT(*) FILTER (WHERE fo_occupancy_status = 'VACANT')::int AS vacant_units,
                  COUNT(*) FILTER (WHERE hk_condition_status = 'DIRTY')::int AS dirty_units,
                  COUNT(*) FILTER (WHERE hk_condition_status = 'OUT_OF_ORDER')::int AS ooo_units
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{ usali_schedule_code: string; transaction_group: string | null; gross_sum: string }>(
          `SELECT usali_schedule_code,
                  transaction_group,
                  COALESCE(SUM(
                    CASE
                      WHEN debit_amount_try > 0 AND NOT trx_code LIKE 'VOID_%' THEN COALESCE(debit_amount_try, 0)
                      WHEN credit_amount_try > 0 AND (reverses_entry_id IS NOT NULL OR trx_code LIKE 'VOID_%' OR transaction_group = 'REVERSAL') THEN -COALESCE(credit_amount_try, 0)
                      ELSE 0
                    END
                  ), 0)::numeric(18,2)::text AS gross_sum
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid
             AND logo_gl_account_code = '120.01.001'
           GROUP BY usali_schedule_code, transaction_group`,
          [tenantUuid],
        ),
        client.query<{ open_bal: string }>(
          `SELECT COALESCE(SUM(COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0)), 0)::numeric(18,2)::text AS open_bal
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid AND logo_gl_account_code = '120.01.001'`,
          [tenantUuid],
        ),
        client.query<{ reservation_status: string; cnt: number }>(
          `SELECT reservation_status, COUNT(*)::int AS cnt
           FROM public.reservation_master
           WHERE tenant_id = $1::uuid
           GROUP BY reservation_status`,
          [tenantUuid],
        ),
      ]);

      const campusName = campusRes.rows[0]?.campus_name ?? '';
      const u = uRes.rows[0] ?? { total_units: 0, occupied_units: 0, vacant_units: 0, dirty_units: 0, ooo_units: 0 };
      const availForSale = Math.max(0, u.total_units - u.ooo_units);
      const occPct = availForSale > 0 ? ((u.occupied_units / availForSale) * 100).toFixed(1) : '0.0';

      let roomsMoney = Money.zero('TRY');
      let fnbMoney = Money.zero('TRY');
      let spaMoney = Money.zero('TRY');
      let otherMoney = Money.zero('TRY');
      for (const r of revRes.rows) {
        const m = Money.from(r.gross_sum, 'TRY');
        const sched = (r.usali_schedule_code || '').toUpperCase();
        const grp = (r.transaction_group || '').toUpperCase();
        if (sched === 'ROOMS' || sched === 'SCH-01' || grp === 'ROOM_REVENUE') {
          roomsMoney = roomsMoney.add(m);
        } else if (sched === 'FNB' || sched === 'SCH-02' || grp === 'FNB_REVENUE' || grp === 'FNB') {
          fnbMoney = fnbMoney.add(m);
        } else if (sched === 'SPA_WELLNESS' || sched === 'SCH-03' || grp === 'SPA_WELLNESS' || grp === 'SPA_REVENUE') {
          spaMoney = spaMoney.add(m);
        } else if (sched !== 'SETTLEMENT' && sched !== 'DEPOSIT' && grp !== 'PAYMENT' && grp !== 'ADVANCE_DEPOSIT' && grp !== 'DEPOSIT_APPLICATION') {
          otherMoney = otherMoney.add(m);
        }
      }
      const totalMoney = roomsMoney.add(fnbMoney).add(spaMoney).add(otherMoney);
      const adrMoney = u.occupied_units > 0 ? Money.from(roomsMoney.amount.dividedBy(u.occupied_units), 'TRY') : Money.zero('TRY');
      const revparMoney = availForSale > 0 ? Money.from(roomsMoney.amount.dividedBy(availForSale), 'TRY') : Money.zero('TRY');

      const reservationsByStatus: Record<string, number> = {};
      for (const s of stRes.rows) {
        reservationsByStatus[s.reservation_status] = s.cnt;
      }

      return {
        campusName,
        businessDate,
        totalUnits: u.total_units,
        occupiedUnits: u.occupied_units,
        vacantUnits: u.vacant_units,
        dirtyUnits: u.dirty_units,
        oooUnits: u.ooo_units,
        availableForSaleUnits: availForSale,
        occupancyPct: occPct,
        roomsRevenueTry: roomsMoney.amount.toFixed(2),
        fnbRevenueTry: fnbMoney.amount.toFixed(2),
        spaRevenueTry: spaMoney.amount.toFixed(2),
        otherRevenueTry: otherMoney.amount.toFixed(2),
        totalRevenueTry: totalMoney.amount.toFixed(2),
        adrTry: adrMoney.amount.toFixed(2),
        revparTry: revparMoney.amount.toFixed(2),
        openGuestLedgerTry: glRes.rows[0]?.open_bal ?? '0.00',
        reservationsByStatus,
      };
    });
  }

  // ===========================================================================
  // Advance Deposits (340 Avanslar): Post, Apply to Stay Folio, Partial Refund
  // ===========================================================================

  public async postAdvanceDeposit(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly amountTry: number | string;
      readonly tenderCode: string;
      readonly postedByUserId: string | null;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<AdvanceDepositResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const depMoney = Money.from(input.amountTry, 'TRY');
    if (depMoney.toKurus() <= 0n) {
      throw new Error('ADVANCE_DEPOSIT_AMOUNT_MUST_BE_POSITIVE');
    }
    const rawTender = typeof input.tenderCode === 'string' ? input.tenderCode.trim() : '';
    if (!rawTender) {
      throw new Error('DEPOSIT_TENDER_REQUIRED');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const resolvedTender = await resolveTenderGlAccountTx(client, tenantUuid, rawTender);
      const cashierShiftSessionId = await resolveCashShiftForPostingTx(
        client,
        tenantUuid,
        input.postedByUserId,
        resolvedTender,
      );
      const trx = `DEP_ADV_${resolvedTender.tenderCode.slice(0, 10)}`.slice(0, 20);
      const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(
        client,
        tenantUuid,
        input.reservationId,
        input.windowNumber ?? 1,
      );
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const bankDrId = crypto.randomUUID();
      const depCrId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const amtStr = depMoney.amount.toFixed(2);
      const descText = input.description?.trim() || 'Advance Deposit (340 Avanslar)';
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Advance Deposit:
      //   1. DEBIT  <resolvedTender.glAccountCode> (Tekduzen 100/102/108)
      //   2. CREDIT 340.01.001 (Alinan Siparis Avanslari — Advance Deposits)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', $7, 'DEPOSIT', $12,
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, $8, 0.00,
           $8, false, 'ADVANCE_DEPOSIT', $9::uuid, $10, $11,
           $13::uuid, $14::uuid
         )`,
        [
          bankDrId,
          tenantUuid,
          folioWindowId,
          sellerVknId,
          unitId,
          businessDate,
          `${trx}_DR`.slice(0, 24),
          amtStr,
          batchId,
          descText,
          refText,
          resolvedTender.glAccountCode,
          input.postedByUserId,
          cashierShiftSessionId,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', $7, 'DEPOSIT', '340.01.001',
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, 0.00, $8,
           $8, false, 'ADVANCE_DEPOSIT', $9::uuid, $10, $11,
           $12::uuid, $13::uuid
         )`,
        [
          depCrId,
          tenantUuid,
          folioWindowId,
          sellerVknId,
          unitId,
          businessDate,
          trx,
          amtStr,
          batchId,
          descText,
          refText,
          input.postedByUserId,
          cashierShiftSessionId,
        ],
      );

      const balRes = await client.query<{ bal: string }>(
        `SELECT COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS bal
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, input.reservationId],
      );

      return {
        entryId: depCrId,
        journalBatchId: batchId,
        folioWindowId,
        amountTry: amtStr,
        remainingDepositBalanceTry: Money.from(balRes.rows[0]?.bal ?? '0.00', 'TRY').amount.toFixed(2),
      };
    });
  }

  public async applyDepositToStayFolio(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly amountTry?: number | string;
      readonly postedByUserId: string | null;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<AdvanceDepositResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const availRes = await client.query<{ bal: string }>(
        `SELECT COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS bal
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, input.reservationId],
      );
      const availMoney = Money.from(availRes.rows[0]?.bal ?? '0.00', 'TRY');
      if (availMoney.toKurus() <= 0n) {
        throw new Error('NO_AVAILABLE_ADVANCE_DEPOSIT_BALANCE');
      }

      const applyMoney =
        input.amountTry !== undefined ? Money.from(input.amountTry, 'TRY') : availMoney;
      if (applyMoney.toKurus() <= 0n) {
        throw new Error('DEPOSIT_APPLICATION_AMOUNT_MUST_BE_POSITIVE');
      }
      if (applyMoney.toKurus() > availMoney.toKurus()) {
        throw new Error(
          `INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE: requested ${applyMoney.amount.toFixed(2)}, available ${availMoney.amount.toFixed(2)}`,
        );
      }

      const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(
        client,
        tenantUuid,
        input.reservationId,
        input.windowNumber ?? 1,
      );
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const depDrId = crypto.randomUUID();
      const arCrId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const amtStr = applyMoney.amount.toFixed(2);
      const descText = input.description?.trim() || 'Apply 340 Advance Deposit to Guest Folio';
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Deposit Application:
      //   1. DEBIT  340.01.001 (Release Advance Deposit Liability)
      //   2. CREDIT 120.01.001 (Credit Guest Ledger Receivable)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', 'DEP_APPLY_DR', 'SETTLEMENT', '340.01.001',
           $7, 0, 0.00, 0, 0.00,
           $7, 'TRY', $7, $7, 0.00,
           $7, false, 'DEPOSIT_APPLICATION', $8::uuid, $9, $10,
           $11::uuid, NULL
         )`,
        [depDrId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, amtStr, batchId, descText, refText, input.postedByUserId],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', 'DEP_APPLY', 'SETTLEMENT', '120.01.001',
           $7, 0, 0.00, 0, 0.00,
           $7, 'TRY', $7, 0.00, $7,
           $7, false, 'DEPOSIT_APPLICATION', $8::uuid, $9, $10,
           $11::uuid, NULL
         )`,
        [arCrId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, amtStr, batchId, descText, refText, input.postedByUserId],
      );

      const remaining = availMoney.subtract(applyMoney).amount.toFixed(2);
      return {
        entryId: arCrId,
        journalBatchId: batchId,
        folioWindowId,
        amountTry: amtStr,
        remainingDepositBalanceTry: remaining,
      };
    });
  }

  public async refundAdvanceDeposit(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly amountTry: number | string;
      readonly tenderCode: string;
      readonly postedByUserId: string | null;
      readonly reasonCode?: string | null;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<AdvanceDepositResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const refundMoney = Money.from(input.amountTry, 'TRY');
    if (refundMoney.toKurus() <= 0n) {
      throw new Error('DEPOSIT_REFUND_AMOUNT_MUST_BE_POSITIVE');
    }
    const rawTender = typeof input.tenderCode === 'string' ? input.tenderCode.trim() : '';
    if (!rawTender) {
      throw new Error('DEPOSIT_TENDER_REQUIRED');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const resolvedTender = await resolveTenderGlAccountTx(client, tenantUuid, rawTender);
      const cashierShiftSessionId = await resolveCashShiftForPostingTx(
        client,
        tenantUuid,
        input.postedByUserId,
        resolvedTender,
      );
      const trx = `DEP_REF_${resolvedTender.tenderCode.slice(0, 10)}`.slice(0, 20);
      const availRes = await client.query<{ bal: string }>(
        `SELECT COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS bal
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, input.reservationId],
      );
      const availMoney = Money.from(availRes.rows[0]?.bal ?? '0.00', 'TRY');
      if (refundMoney.toKurus() > availMoney.toKurus()) {
        throw new Error(
          `INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE: requested refund ${refundMoney.amount.toFixed(2)}, available ${availMoney.amount.toFixed(2)}`,
        );
      }

      const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(
        client,
        tenantUuid,
        input.reservationId,
        input.windowNumber ?? 1,
      );
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const depDrId = crypto.randomUUID();
      const bankCrId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const amtStr = refundMoney.amount.toFixed(2);
      const descText =
        input.description?.trim() ||
        `Advance Deposit Refund${input.reasonCode ? ` [${input.reasonCode.trim()}]` : ''}`;
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Advance Deposit Refund:
      //   1. DEBIT  340.01.001 (Reduce Advance Deposit Liability)
      //   2. CREDIT <resolvedTender.glAccountCode> (Tekduzen 100/102/108 Outflow)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', $7, 'DEPOSIT', '340.01.001',
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, $8, 0.00,
           $8, false, 'DEPOSIT_REFUND', $9::uuid, $10, $11,
           $12::uuid, $13::uuid
         )`,
        [
          depDrId,
          tenantUuid,
          folioWindowId,
          sellerVknId,
          unitId,
          businessDate,
          trx,
          amtStr,
          batchId,
          descText,
          refText,
          input.postedByUserId,
          cashierShiftSessionId,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
           posted_by_user_id, cashier_shift_session_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', $7, 'DEPOSIT', $12,
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, 0.00, $8,
           $8, false, 'DEPOSIT_REFUND', $9::uuid, $10, $11,
           $13::uuid, $14::uuid
         )`,
        [
          bankCrId,
          tenantUuid,
          folioWindowId,
          sellerVknId,
          unitId,
          businessDate,
          `${trx}_CR`.slice(0, 24),
          amtStr,
          batchId,
          descText,
          refText,
          resolvedTender.glAccountCode,
          input.postedByUserId,
          cashierShiftSessionId,
        ],
      );

      const remaining = availMoney.subtract(refundMoney).amount.toFixed(2);
      return {
        entryId: depDrId,
        journalBatchId: batchId,
        folioWindowId,
        amountTry: amtStr,
        remainingDepositBalanceTry: remaining,
      };
    });
  }

  // ===========================================================================
  // Cashier Shift Open / Blind Close / Variance & Night Audit Readiness
  // ===========================================================================

  public async openCashierShift(
    tenantId: string,
    input: {
      readonly cashierUserId: string;
      readonly profitCenterId: string;
      readonly openingFloatTry: number | string;
      readonly businessDate?: string;
    },
  ): Promise<CashierShiftSessionRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const openingFloat = Money.from(input.openingFloatTry, 'TRY');
    if (openingFloat.toKurus() < 0n) {
      throw new Error('OPENING_FLOAT_CANNOT_BE_NEGATIVE');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = input.businessDate?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const shiftId = crypto.randomUUID();
      const amtStr = openingFloat.amount.toFixed(2);
      const res = await client.query<CashierShiftSessionRow>(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, cashier_user_id, profit_center_id,
           business_date, opening_float_try, system_expected_cash, shift_status, opened_at, closed_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::date, $6, $6, 'OPEN', NOW(), NULL
         )
         RETURNING shift_session_id, tenant_id, cashier_user_id, profit_center_id,
                   TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   opening_float_try::text, system_expected_cash::text,
                   blind_declared_cash::text, over_short_variance_try::text,
                   variance_reason_code, shift_status, opened_at::text, closed_at::text`,
        [shiftId, tenantUuid, input.cashierUserId, input.profitCenterId, businessDate, amtStr],
      );
      return res.rows[0]!;
    });
  }

  public async closeCashierShiftBlind(
    tenantId: string,
    input: {
      readonly shiftSessionId: string;
      readonly blindDeclaredCashTry: number | string;
      readonly closedByUserId?: string | null;
      readonly varianceReasonCode?: string | null;
    },
  ): Promise<CashierShiftSessionRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const blindDeclared = Money.from(input.blindDeclaredCashTry, 'TRY');
    if (blindDeclared.toKurus() < 0n) {
      throw new Error('BLIND_DECLARED_CASH_CANNOT_BE_NEGATIVE');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        shift_session_id: string;
        business_date: string;
        opening_float_try: string;
        shift_status: string;
      }>(
        `SELECT shift_session_id, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                opening_float_try::text, shift_status
         FROM public.cashier_shift_session
         WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid
         FOR UPDATE`,
        [tenantUuid, input.shiftSessionId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`CASHIER_SHIFT_NOT_FOUND: ${input.shiftSessionId}`);
      if (cur.shift_status === 'CLOSED') throw new Error(`CASHIER_SHIFT_ALREADY_CLOSED: ${input.shiftSessionId}`);

      // Compute shift-attributed cash net movement from folio_ledger_entry
      const cashRes = await client.query<{ net_cash: string }>(
        `SELECT COALESCE(SUM(COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0)), 0)::numeric(18,2)::text AS net_cash
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid
           AND cashier_shift_session_id = $2::uuid
           AND logo_gl_account_code IN (
             SELECT logo_gl_account_code
               FROM public.folio_tender_gl_account
              WHERE tenant_id = $1::uuid
                AND tender_kind = 'CASH'
           )
           AND (trx_code LIKE 'PAY_CASH%' OR trx_code LIKE 'DEP_ADV_CASH%' OR trx_code LIKE 'DEP_REF_CASH%')`,
        [tenantUuid, input.shiftSessionId],
      );
      const openingFloat = Money.from(cur.opening_float_try, 'TRY');
      const netCashCollected = Money.from(cashRes.rows[0]?.net_cash ?? '0.00', 'TRY');
      const expectedCash = openingFloat.add(netCashCollected);
      const variance = blindDeclared.subtract(expectedCash);
      const reasonCode =
        input.varianceReasonCode?.trim().slice(0, 32) ||
        (variance.toKurus() === 0n ? 'EXACT_MATCH' : variance.toKurus() > 0n ? 'OVERAGE' : 'SHORTAGE');

      const upd = await client.query<CashierShiftSessionRow>(
        `UPDATE public.cashier_shift_session
         SET system_expected_cash = $3,
             blind_declared_cash = $4,
             over_short_variance_try = $5,
             variance_reason_code = $6,
             shift_status = 'CLOSED',
             closed_at = NOW(),
             closed_by_user_id = $7::uuid
         WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid
         RETURNING shift_session_id, tenant_id, cashier_user_id, profit_center_id,
                   TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                   opening_float_try::text, system_expected_cash::text,
                   blind_declared_cash::text, over_short_variance_try::text,
                   variance_reason_code, shift_status, opened_at::text, closed_at::text`,
        [
          tenantUuid,
          input.shiftSessionId,
          expectedCash.amount.toFixed(2),
          blindDeclared.amount.toFixed(2),
          variance.amount.toFixed(2),
          reasonCode,
          input.closedByUserId ?? null,
        ],
      );
      return upd.rows[0]!;
    });
  }

  public async listCashierShifts(
    tenantId: string,
    options?: {
      readonly status?: 'OPEN' | 'CLOSED';
      readonly businessDate?: string;
      readonly limit?: number;
    },
  ): Promise<readonly CashierShiftListRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const limit = Math.max(1, Math.min(200, Math.floor(options?.limit ?? 50)));
    const statusFilter = options?.status ? options.status.trim().toUpperCase() : null;
    const dateFilter = options?.businessDate?.trim() || null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const conds: string[] = ['cs.tenant_id = $1::uuid'];
      const params: unknown[] = [tenantUuid];
      if (statusFilter === 'OPEN' || statusFilter === 'CLOSED') {
        params.push(statusFilter);
        conds.push(`cs.shift_status = $${params.length}`);
      }
      if (dateFilter) {
        params.push(dateFilter);
        conds.push(`cs.business_date = $${params.length}::date`);
      }
      params.push(limit);
      const res = await client.query<CashierShiftListRow>(
        `SELECT cs.shift_session_id::text,
                cs.tenant_id::text,
                cs.cashier_user_id::text,
                su.full_name AS cashier_full_name,
                cs.profit_center_id::text,
                pc.facility_name_tr,
                TO_CHAR(cs.business_date, 'YYYY-MM-DD') AS business_date,
                cs.opening_float_try::text,
                CASE WHEN cs.shift_status = 'OPEN' THEN NULL ELSE cs.system_expected_cash::text END AS system_expected_cash,
                cs.blind_declared_cash::text,
                cs.over_short_variance_try::text,
                cs.variance_reason_code,
                cs.shift_status,
                cs.opened_at::text,
                cs.closed_at::text
           FROM public.cashier_shift_session cs
           LEFT JOIN public.iam_staff_user su
             ON su.tenant_id = cs.tenant_id AND su.user_id = cs.cashier_user_id
           LEFT JOIN public.profit_center_facility pc
             ON pc.tenant_id = cs.tenant_id AND pc.profit_center_id = cs.profit_center_id
          WHERE ${conds.join(' AND ')}
          ORDER BY cs.opened_at DESC
          LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async listActiveProfitCenters(tenantId: string): Promise<readonly ProfitCenterOption[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<ProfitCenterOption>(
        `SELECT profit_center_id::text, facility_code, facility_name_tr
           FROM public.profit_center_facility
          WHERE tenant_id = $1::uuid
            AND is_active = TRUE
          ORDER BY facility_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async listActiveTenders(tenantId: string): Promise<readonly ResolvedTenderGlAccount[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        tender_code: string;
        tender_kind: FolioTenderKind;
        logo_gl_account_code: string;
      }>(
        `SELECT tender_code, tender_kind, logo_gl_account_code
           FROM public.folio_tender_gl_account
          WHERE tenant_id = $1::uuid
            AND is_active = TRUE
          ORDER BY tender_code ASC`,
        [tenantUuid],
      );
      return res.rows.map((r) => ({
        tenderCode: r.tender_code,
        tenderKind: r.tender_kind,
        glAccountCode: r.logo_gl_account_code,
      }));
    });
  }

  public async listAdvanceDepositBalances(
    tenantId: string,
    options?: { readonly limit?: number },
  ): Promise<readonly AdvanceDepositBalanceRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const limit = Math.max(1, Math.min(500, Math.floor(options?.limit ?? 100)));
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<AdvanceDepositBalanceRow>(
        `SELECT r.reservation_id::text,
                r.pnr_code,
                TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                r.reservation_status,
                COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0)::numeric(18,2)::text AS deposit_balance_try
           FROM public.reservation_master r
           INNER JOIN public.folio_window fw
             ON fw.tenant_id = r.tenant_id AND fw.reservation_id = r.reservation_id
           LEFT JOIN public.folio_ledger_entry le
             ON le.folio_window_id = fw.folio_window_id
          WHERE r.tenant_id = $1::uuid
          GROUP BY r.reservation_id, r.pnr_code, r.arrival_date, r.departure_date, r.reservation_status
         HAVING COALESCE(SUM(
                  CASE WHEN le.logo_gl_account_code LIKE '340.%'
                       THEN COALESCE(le.credit_amount_try, 0) - COALESCE(le.debit_amount_try, 0)
                       ELSE 0 END
                ), 0) <> 0
          ORDER BY r.arrival_date ASC, r.pnr_code ASC
          LIMIT $2`,
        [tenantUuid, limit],
      );
      return res.rows;
    });
  }

  public async getNightAuditOperationalReadiness(
    tenantId: string,
    businessDateOverride?: string,
  ): Promise<NightAuditOperationalReadiness> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = businessDateOverride?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const [shiftsRes, openPosRes, eftPosRes, dueInsRes, dueOutsRes] = await Promise.all([
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.cashier_shift_session
           WHERE tenant_id = $1::uuid
             AND (shift_status = 'OPEN' OR closed_at IS NULL)`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.pos_check_header
           WHERE tenant_id = $1::uuid
             AND check_status IN ('OPEN', 'PARTIALLY_SETTLED')`,
          [tenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT (
             (SELECT COUNT(DISTINCT bank_terminal_id)::int
              FROM public.bank_pos_valor_settlement
              WHERE tenant_id = $1::uuid
                AND UPPER(chargeback_case_status) = 'UNBATCHED')
             +
             (SELECT COUNT(*)::int
              FROM public.folio_ledger_entry le
              WHERE le.tenant_id = $1::uuid
                AND le.business_date = $2::date
                AND TRIM(le.entry_direction) = 'D'
                AND le.reverses_entry_id IS NULL
                AND le.trx_code <> 'POS_VALOR_CLEAR'
                AND EXISTS (
                  SELECT 1
                    FROM public.folio_tender_gl_account tga
                   WHERE tga.tenant_id = le.tenant_id
                     AND tga.logo_gl_account_code = le.logo_gl_account_code
                     AND (tga.tender_kind = 'CARD' OR tga.logo_gl_account_code LIKE '108.%')
                )
                AND NOT EXISTS (
                  SELECT 1 FROM public.bank_pos_valor_settlement bp
                  WHERE bp.tenant_id = le.tenant_id AND bp.folio_entry_id = le.entry_id
                ))
           )::int AS cnt`,
          [tenantUuid, businessDate],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND reservation_status = 'CONFIRMED'
             AND arrival_date <= $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND reservation_status = 'CHECKED_IN'
             AND departure_date <= $2::date`,
          [tenantUuid, businessDate],
        ),
      ]);
      return {
        businessDate,
        openCashierShiftsCount: shiftsRes.rows[0]?.cnt ?? 0,
        openPosChecksCount: openPosRes.rows[0]?.cnt ?? 0,
        unbatchedEftPosTerminalsCount: eftPosRes.rows[0]?.cnt ?? 0,
        pendingDueInsCount: dueInsRes.rows[0]?.cnt ?? 0,
        pendingDueOutsCount: dueOutsRes.rows[0]?.cnt ?? 0,
      };
    });
  }

  // ===========================================================================
  // City Ledger AR (120.02.%) — Transfer, Aging Buckets & Batch Agency Invoice
  // ===========================================================================

  public async postCityLedgerTransfer(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly payerCariId?: string | null;
      readonly grossAmountTry: number | string;
      readonly businessDateOverride?: string;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<{ readonly entryId: string; readonly journalBatchId: string; readonly folioWindowId: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const amtMoney = Money.from(input.grossAmountTry, 'TRY');
    if (amtMoney.toKurus() <= 0n) {
      throw new Error('CITY_LEDGER_AMOUNT_MUST_BE_POSITIVE');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(
        client,
        tenantUuid,
        input.reservationId,
        input.windowNumber ?? 1,
      );
      if (input.payerCariId) {
        await client.query(
          `UPDATE public.folio_window SET payer_cari_id = $3::uuid
           WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid`,
          [tenantUuid, folioWindowId, input.payerCariId],
        );
      }
      const businessDate = input.businessDateOverride?.trim() || (await getTenantBusinessDate(client, tenantUuid));
      const aggTax = await aggregateWindowTaxBreakdownTx(
        client,
        tenantUuid,
        folioWindowId,
        amtMoney,
        businessDate,
      );
      const { netMoney, konaklamaMoney, kdvMoney } = aggTax;
      const kdvPct = aggTax.dominantKdvPct;
      const konaklamaPct = aggTax.dominantKonaklamaPct;
      const arDrId = crypto.randomUUID();
      const guestCrId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const amtStr = amtMoney.amount.toFixed(2);
      const netStr = netMoney.amount.toFixed(2);
      const kdvStr = kdvMoney.amount.toFixed(2);
      const konakStr = konaklamaMoney.amount.toFixed(2);
      const descText = input.description?.trim() || 'City Ledger AR Transfer (120.02.001)';
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry City Ledger Transfer:
      //   1. DEBIT  120.02.001 (City Ledger Corporate/Agency AR)
      //   2. CREDIT 120.01.001 (Guest Ledger Receivable)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', 'CITY_LEDGER_AR', 'SETTLEMENT', '120.02.001',
           $7, $8, $9, $10, $11,
           $12, 'TRY', $12, $12, 0.00,
           $7, false, 'CITY_LEDGER', $13::uuid, $14, $15
         )`,
        [arDrId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, netStr, kdvPct, kdvStr, konaklamaPct, konakStr, amtStr, batchId, descText, refText],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', 'CITY_LEDGER_XFER', 'SETTLEMENT', '120.01.001',
           $7, $8, $9, $10, $11,
           $12, 'TRY', $12, 0.00, $12,
           $7, false, 'CITY_LEDGER', $13::uuid, $14, $15
         )`,
        [guestCrId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, netStr, kdvPct, kdvStr, konaklamaPct, konakStr, amtStr, batchId, descText, refText],
      );
      return { entryId: arDrId, journalBatchId: batchId, folioWindowId };
    });
  }

  public async getCityLedgerAging(tenantId: string): Promise<CityLedgerAgingReport> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);

      const agingRes = await client.query<{
        cari_id: string | null;
        agency_code: string;
        legal_title: string;
        b_0_30: string;
        b_31_60: string;
        b_61_90: string;
        b_90_plus: string;
        total_bal: string;
      }>(
        `SELECT
           COALESCE(fw.payer_cari_id, r.agency_cari_id)::text AS cari_id,
           COALESCE(c.logo_arp_code, 'UNASSIGNED_AR') AS agency_code,
           COALESCE(c.legal_title, 'Direct Corporate AR') AS legal_title,
           COALESCE(SUM(CASE WHEN ($2::date - le.business_date) <= 30 THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS b_0_30,
           COALESCE(SUM(CASE WHEN ($2::date - le.business_date) BETWEEN 31 AND 60 THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS b_31_60,
           COALESCE(SUM(CASE WHEN ($2::date - le.business_date) BETWEEN 61 AND 90 THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS b_61_90,
           COALESCE(SUM(CASE WHEN ($2::date - le.business_date) > 90 THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS b_90_plus,
           COALESCE(SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)), 0)::numeric(18,2)::text AS total_bal
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN public.b2b_cari_account c ON c.cari_id = COALESCE(fw.payer_cari_id, r.agency_cari_id)
         WHERE le.tenant_id = $1::uuid
           AND le.logo_gl_account_code LIKE '120.02.%'
         GROUP BY COALESCE(fw.payer_cari_id, r.agency_cari_id), COALESCE(c.logo_arp_code, 'UNASSIGNED_AR'), COALESCE(c.legal_title, 'Direct Corporate AR')
         ORDER BY total_bal DESC`,
        [tenantUuid, businessDate],
      );

      let t0_30 = Money.zero('TRY');
      let t31_60 = Money.zero('TRY');
      let t61_90 = Money.zero('TRY');
      let t90p = Money.zero('TRY');
      let tAll = Money.zero('TRY');

      const agencies: CityLedgerAgingAgencyBucket[] = agingRes.rows.map((row) => {
        const m0 = Money.from(row.b_0_30, 'TRY');
        const m31 = Money.from(row.b_31_60, 'TRY');
        const m61 = Money.from(row.b_61_90, 'TRY');
        const m90 = Money.from(row.b_90_plus, 'TRY');
        const mTot = Money.from(row.total_bal, 'TRY');
        t0_30 = t0_30.add(m0);
        t31_60 = t31_60.add(m31);
        t61_90 = t61_90.add(m61);
        t90p = t90p.add(m90);
        tAll = tAll.add(mTot);
        return {
          cariId: row.cari_id,
          agencyCode: row.agency_code,
          legalTitle: row.legal_title,
          current0To30DaysTry: m0.amount.toFixed(2),
          aging31To60DaysTry: m31.amount.toFixed(2),
          aging61To90DaysTry: m61.amount.toFixed(2),
          agingOver90DaysTry: m90.amount.toFixed(2),
          totalArBalanceTry: mTot.amount.toFixed(2),
        };
      });

      const vukRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        agency_code: string;
        checkout_date: string;
        days_elapsed: number;
        gross_matrah: string;
      }>(
        `SELECT
           r.reservation_id::text,
           r.pnr_code,
           COALESCE(c.logo_arp_code, 'UNASSIGNED_AR') AS agency_code,
           TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS checkout_date,
           GREATEST(0, ($2::date - r.departure_date))::int AS days_elapsed,
           COALESCE(SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)), 0)::numeric(18,2)::text AS gross_matrah
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         INNER JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN public.b2b_cari_account c ON c.cari_id = COALESCE(fw.payer_cari_id, r.agency_cari_id)
         WHERE le.tenant_id = $1::uuid
           AND le.logo_gl_account_code LIKE '120.02.%'
           AND NOT EXISTS (
             SELECT 1 FROM public.e_document_invoice inv
             WHERE inv.tenant_id = le.tenant_id AND inv.folio_window_id = fw.folio_window_id
           )
         GROUP BY r.reservation_id, r.pnr_code, COALESCE(c.logo_arp_code, 'UNASSIGNED_AR'), r.departure_date
         HAVING SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)) > 0
         ORDER BY r.departure_date ASC
         LIMIT 50`,
        [tenantUuid, businessDate],
      );

      return {
        businessDate,
        current0To30DaysTry: t0_30.amount.toFixed(2),
        aging31To60DaysTry: t31_60.amount.toFixed(2),
        aging61To90DaysTry: t61_90.amount.toFixed(2),
        agingOver90DaysTry: t90p.amount.toFixed(2),
        totalArBalanceTry: tAll.amount.toFixed(2),
        agencies,
        vuk231SevenDayCountdownEntries: vukRes.rows.map((v) => ({
          stayId: v.reservation_id,
          reservationId: v.reservation_id,
          pnrCode: v.pnr_code,
          agencyCode: v.agency_code,
          checkoutDate: v.checkout_date,
          daysRemainingToInvoice: Math.max(0, 7 - v.days_elapsed),
          grossMatrahTry: Money.from(v.gross_matrah, 'TRY').amount.toFixed(2),
        })),
      };
    });
  }

  public async generateBatchAgencyInvoice(
    tenantId: string,
    input: { readonly agencyCode?: string; readonly cariId?: string | null },
  ): Promise<BatchAgencyInvoiceResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const agencyCode = (input.agencyCode || '').trim();
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      await ensureDefaultVknId(client, tenantUuid);

      let resolvedCariId: string | null = input.cariId ?? null;
      let resolvedAgencyCode = agencyCode;
      if (!resolvedCariId && agencyCode) {
        const cRes = await client.query<{ cari_id: string; logo_arp_code: string }>(
          `SELECT cari_id::text, logo_arp_code FROM public.b2b_cari_account
           WHERE tenant_id = $1::uuid AND UPPER(logo_arp_code) = UPPER($2) LIMIT 1`,
          [tenantUuid, agencyCode],
        );
        resolvedCariId = cRes.rows[0]?.cari_id ?? null;
        resolvedAgencyCode = cRes.rows[0]?.logo_arp_code ?? agencyCode;
      }

      const entriesRes = await client.query<{
        folio_window_id: string;
        seller_vkn_id: string;
        reservation_id: string | null;
        departure_date: string | null;
        net_amount_try: string;
        kdv_amount_try: string;
        konaklama_tax_amt_try: string;
        gross_amount_try: string;
      }>(
        `SELECT le.folio_window_id::text,
                fw.seller_vkn_id::text AS seller_vkn_id,
                fw.reservation_id::text,
                TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                (COALESCE(le.net_amount_try, le.amount_net_try, 0) - COALESCE(rev.rev_net, 0))::numeric(18,2)::text AS net_amount_try,
                (COALESCE(le.kdv_amount_try, 0) - COALESCE(rev.rev_kdv, 0))::numeric(18,2)::text AS kdv_amount_try,
                (COALESCE(le.konaklama_tax_amt_try, 0) - COALESCE(rev.rev_kv, 0))::numeric(18,2)::text AS konaklama_tax_amt_try,
                (COALESCE(le.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0))::numeric(18,2)::text AS gross_amount_try
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
         LEFT JOIN (
           SELECT rev_row.reverses_entry_id,
                  COALESCE(SUM(COALESCE(rev_row.net_amount_try, rev_row.amount_net_try, 0)), 0) AS rev_net,
                  COALESCE(SUM(COALESCE(rev_row.kdv_amount_try, 0)), 0) AS rev_kdv,
                  COALESCE(SUM(COALESCE(rev_row.konaklama_tax_amt_try, 0)), 0) AS rev_kv,
                  COALESCE(SUM(COALESCE(rev_row.gross_amount_try, 0)), 0) AS rev_gross
           FROM public.folio_ledger_entry rev_row
           WHERE rev_row.tenant_id = $1::uuid
             AND TRIM(rev_row.entry_direction) = 'C'
             AND rev_row.reverses_entry_id IS NOT NULL
           GROUP BY rev_row.reverses_entry_id
         ) rev ON rev.reverses_entry_id = le.entry_id
         WHERE le.tenant_id = $1::uuid
           AND TRIM(le.entry_direction) = 'D'
           AND le.reverses_entry_id IS NULL
           AND (COALESCE(le.gross_amount_try, 0) - COALESCE(rev.rev_gross, 0)) > 0
           AND (
             le.logo_gl_account_code LIKE '120.02.%'
             OR (
               le.logo_gl_account_code LIKE '120.01.%'
               AND le.transaction_group = 'RECEIVABLE'
               AND (
                 fw.payer_cari_id IS NOT NULL
                 OR fw.window_purpose IN ('CORPORATE', 'AGENCY')
               )
               AND NOT EXISTS (
                 SELECT 1 FROM public.folio_ledger_entry cl
                 WHERE cl.tenant_id = le.tenant_id
                   AND cl.folio_window_id = le.folio_window_id
                   AND cl.logo_gl_account_code LIKE '120.02.%'
                   AND TRIM(cl.entry_direction) = 'D'
               )
             )
           )
           AND ($2::uuid IS NULL OR COALESCE(fw.payer_cari_id, r.agency_cari_id) = $2::uuid)
           AND fw.e_document_invoice_id IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM public.e_document_invoice inv
             WHERE inv.tenant_id = le.tenant_id AND inv.folio_window_id = fw.folio_window_id
           )`,
        [tenantUuid, resolvedCariId],
      );

      if (entriesRes.rows.length === 0) {
        throw new Error(
          `NO_UNINVOICED_CITY_LEDGER_ENTRIES: All city-ledger windows for ${resolvedAgencyCode || resolvedCariId || 'agency'} have already been invoiced.`,
        );
      }

      // Wave-14 Sprint 02 (P0-5): Partition strictly by fw.seller_vkn_id so distinct legal entity VKNs
      // NEVER share a single e_document_invoice, city_ledger_ar_settlement, or LOGO_SALES_INVOICE outbox row.
      const rowsByVkn = new Map<string, typeof entriesRes.rows>();
      for (const row of entriesRes.rows) {
        if (!row.seller_vkn_id) {
          throw new Error(
            `SELLER_VKN_MISSING: folio_window ${row.folio_window_id} has no seller_vkn_id.`,
          );
        }
        const existing = rowsByVkn.get(row.seller_vkn_id);
        if (existing) {
          existing.push(row);
        } else {
          rowsByVkn.set(row.seller_vkn_id, [row]);
        }
      }

      let grandTotalNet = Money.zero('TRY');
      let grandTotalKdv = Money.zero('TRY');
      let grandTotalKonak = Money.zero('TRY');
      let grandTotalGross = Money.zero('TRY');
      const grandDistinctStays = new Set<string>();
      const grandBucketMap = new Map<
        number,
        { net: Money; kdv: Money; kv: Money; gross: Money }
      >();
      const vknInvoices: BatchAgencyVknInvoiceItem[] = [];
      let allVukDeadlinesMet = true;

      for (const groupSellerVknId of Array.from(rowsByVkn.keys()).sort()) {
        const groupRows = rowsByVkn.get(groupSellerVknId)!;
        let groupTotalNet = Money.zero('TRY');
        let groupTotalKdv = Money.zero('TRY');
        let groupTotalKonak = Money.zero('TRY');
        let groupTotalGross = Money.zero('TRY');
        const groupDistinctStays = new Set<string>();
        const groupIncludedWindowIds = new Set<string>();
        const groupGrossByWindow = new Map<string, Money>();
        let groupEarliestCheckout: string | null = null;
        let groupPrimaryWindowId: string | null = null;

        for (const row of groupRows) {
          if (!groupPrimaryWindowId) groupPrimaryWindowId = row.folio_window_id;
          groupIncludedWindowIds.add(row.folio_window_id);
          if (row.reservation_id) {
            groupDistinctStays.add(row.reservation_id);
            grandDistinctStays.add(row.reservation_id);
          }
          if (row.departure_date && (!groupEarliestCheckout || row.departure_date < groupEarliestCheckout)) {
            groupEarliestCheckout = row.departure_date;
          }
          const rowGross = Money.from(row.gross_amount_try, 'TRY');
          const prevWinGross = groupGrossByWindow.get(row.folio_window_id) ?? Money.zero('TRY');
          groupGrossByWindow.set(row.folio_window_id, prevWinGross.add(rowGross));
        }

        // Re-derive verified multi-rate tax buckets (0%/1%/10%/20% KDV + 2% KV) directly from each
        // included folio window's underlying revenue postings so mixed outlets are never flattened.
        const groupBucketMap = new Map<
          number,
          { net: Money; kdv: Money; kv: Money; gross: Money }
        >();

        for (const [winId, winGross] of groupGrossByWindow.entries()) {
          const winTax = await aggregateWindowTaxBreakdownTx(
            client,
            tenantUuid,
            winId,
            winGross,
            businessDate,
          );
          if (winTax.derivedFromUnderlyingPostings) {
            groupTotalNet = groupTotalNet.add(winTax.netMoney);
            groupTotalKdv = groupTotalKdv.add(winTax.kdvMoney);
            groupTotalKonak = groupTotalKonak.add(winTax.konaklamaMoney);
            groupTotalGross = groupTotalGross.add(winTax.grossMoney);
            for (const b of winTax.taxBuckets) {
              const bNet = Money.from(b.netAmountTry, 'TRY');
              const bKdv = Money.from(b.kdvAmountTry, 'TRY');
              const bKv = Money.from(b.konaklamaTaxAmtTry, 'TRY');
              const bGross = Money.from(b.grossAmountTry, 'TRY');
              const prev = groupBucketMap.get(b.kdvRatePct);
              if (prev) {
                groupBucketMap.set(b.kdvRatePct, {
                  net: prev.net.add(bNet),
                  kdv: prev.kdv.add(bKdv),
                  kv: prev.kv.add(bKv),
                  gross: prev.gross.add(bGross),
                });
              } else {
                groupBucketMap.set(b.kdvRatePct, { net: bNet, kdv: bKdv, kv: bKv, gross: bGross });
              }
              const grandPrev = grandBucketMap.get(b.kdvRatePct);
              if (grandPrev) {
                grandBucketMap.set(b.kdvRatePct, {
                  net: grandPrev.net.add(bNet),
                  kdv: grandPrev.kdv.add(bKdv),
                  kv: grandPrev.kv.add(bKv),
                  gross: grandPrev.gross.add(bGross),
                });
              } else {
                grandBucketMap.set(b.kdvRatePct, { net: bNet, kdv: bKdv, kv: bKv, gross: bGross });
              }
            }
          } else {
            // Window has only direct 120.02 entries without underlying 120.01 postings: sum directly from entry rows
            for (const row of groupRows) {
              if (row.folio_window_id !== winId) continue;
              groupTotalNet = groupTotalNet.add(Money.from(row.net_amount_try, 'TRY'));
              groupTotalKdv = groupTotalKdv.add(Money.from(row.kdv_amount_try, 'TRY'));
              groupTotalKonak = groupTotalKonak.add(Money.from(row.konaklama_tax_amt_try, 'TRY'));
              groupTotalGross = groupTotalGross.add(Money.from(row.gross_amount_try, 'TRY'));
            }
          }
        }

        grandTotalNet = grandTotalNet.add(groupTotalNet);
        grandTotalKdv = grandTotalKdv.add(groupTotalKdv);
        grandTotalKonak = grandTotalKonak.add(groupTotalKonak);
        grandTotalGross = grandTotalGross.add(groupTotalGross);

        const groupInvoiceTaxBuckets: WindowTaxBucket[] = Array.from(groupBucketMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([kdvRatePct, b]) => ({
            kdvRatePct,
            netAmountTry: b.net.amount.toFixed(2),
            kdvAmountTry: b.kdv.amount.toFixed(2),
            konaklamaTaxAmtTry: b.kv.amount.toFixed(2),
            grossAmountTry: b.gross.amount.toFixed(2),
          }));

        const groupInvoiceId = crypto.randomUUID();
        const groupWindowIds = Array.from(groupIncludedWindowIds);

        await client.query(
          `INSERT INTO public.e_document_invoice (
             invoice_id, tenant_id, folio_window_id, seller_vkn_id, buyer_cari_id,
             gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
             business_date, earliest_checkout_date, already_sent_to_gib, logo_sync_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             NULL, 'E_FATURA', NULL, NOW(),
             $6::date, $7::date, false, 'QUEUED'
           )`,
          [
            groupInvoiceId,
            tenantUuid,
            groupPrimaryWindowId,
            groupSellerVknId,
            resolvedCariId,
            businessDate,
            groupEarliestCheckout,
          ],
        );

        // Stamp ONLY the folio windows belonging to this groupSellerVknId so distinct VKNs are never cross-stamped
        if (groupWindowIds.length > 0) {
          await client.query(
            `UPDATE public.folio_window
                SET e_document_invoice_id = $2::uuid
              WHERE tenant_id = $1::uuid
                AND folio_window_id = ANY($3::uuid[])
                AND seller_vkn_id = $4::uuid`,
            [tenantUuid, groupInvoiceId, groupWindowIds, groupSellerVknId],
          );
        }

        if (resolvedCariId) {
          await client.query(
            `INSERT INTO public.city_ledger_ar_settlement (
               settlement_id, tenant_id, invoice_id, cari_id,
               logo_bank_voucher_ref, invoice_fx_rate, payment_fx_rate,
               settled_fx_amount, realized_kur_farki_try,
               pro_rata_kdv_10_try, konaklama_vergisi_excluded_try,
               open_balance_try, settlement_status, invoice_date
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid,
               0, 1.000000, 1.000000,
               0.00, 0.00,
               $5, $6,
               $7, 'OPEN_RECEIVABLE', $8::date
             )`,
            [
              crypto.randomUUID(),
              tenantUuid,
              groupInvoiceId,
              resolvedCariId,
              groupTotalKdv.amount.toFixed(2),
              groupTotalKonak.amount.toFixed(2),
              groupTotalGross.amount.toFixed(2),
              businessDate,
            ],
          );
        }

        const groupOutboxId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 'LOGO_SALES_INVOICE', $4, $5::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            groupOutboxId,
            tenantUuid,
            groupSellerVknId,
            `LOGO_INV:${groupInvoiceId}`,
            JSON.stringify({
              invoiceId: groupInvoiceId,
              sellerVknId: groupSellerVknId,
              windowIds: groupWindowIds,
              totalNetTry: groupTotalNet.amount.toFixed(2),
              kdvTotalTry: groupTotalKdv.amount.toFixed(2),
              konaklamaTaxTotalTry: groupTotalKonak.amount.toFixed(2),
              totalGrossTry: groupTotalGross.amount.toFixed(2),
              taxBuckets: groupInvoiceTaxBuckets,
            }),
          ],
        );

        const groupVukDeadlineMet = groupEarliestCheckout
          ? computeTotalStayNights(groupEarliestCheckout, businessDate) <= 7
          : true;
        if (!groupVukDeadlineMet) {
          allVukDeadlinesMet = false;
        }

        vknInvoices.push({
          invoiceId: groupInvoiceId,
          outboxId: groupOutboxId,
          sellerVknId: groupSellerVknId,
          gibInvoiceNumber: null,
          ettnGuid: null,
          logoSyncStatus: 'QUEUED',
          windowIds: groupWindowIds,
          settledStaysCount: groupDistinctStays.size,
          totalNetTry: groupTotalNet.amount.toFixed(2),
          kdvTotalTry: groupTotalKdv.amount.toFixed(2),
          konaklamaTaxTotalTry: groupTotalKonak.amount.toFixed(2),
          totalGrossTry: groupTotalGross.amount.toFixed(2),
          taxBuckets: groupInvoiceTaxBuckets,
          vuk231StatutoryDeadlineMet: groupVukDeadlineMet,
        });
      }

      const combinedTaxBuckets: WindowTaxBucket[] = Array.from(grandBucketMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([kdvRatePct, b]) => ({
          kdvRatePct,
          netAmountTry: b.net.amount.toFixed(2),
          kdvAmountTry: b.kdv.amount.toFixed(2),
          konaklamaTaxAmtTry: b.kv.amount.toFixed(2),
          grossAmountTry: b.gross.amount.toFixed(2),
        }));

      const primaryInvoice = vknInvoices[0]!;
      return {
        invoiceId: primaryInvoice.invoiceId,
        outboxId: primaryInvoice.outboxId,
        agencyCode: resolvedAgencyCode,
        cariId: resolvedCariId,
        invoiceNumber: null,
        gibInvoiceNumber: null,
        ettnGuid: null,
        logoSyncStatus: 'QUEUED',
        settledStaysCount: grandDistinctStays.size,
        totalNetTry: grandTotalNet.amount.toFixed(2),
        kdvTotalTry: grandTotalKdv.amount.toFixed(2),
        konaklamaTaxTotalTry: grandTotalKonak.amount.toFixed(2),
        totalGrossTry: grandTotalGross.amount.toFixed(2),
        taxBuckets: combinedTaxBuckets,
        vuk231StatutoryDeadlineMet: allVukDeadlinesMet,
        eFaturaOutboxStaged: true,
        invoices: vknInvoices,
      };
    });
  }

  // ===========================================================================
  // Kur Farki FX Variance Settlement (601 / 646 / 656)
  // ===========================================================================

  public async postKurFarkiInvoice(
    tenantId: string,
    input: {
      readonly reservationId?: string | null;
      readonly folioWindowId?: string | null;
      readonly cariId?: string | null;
      readonly routedGlAccount: string;
      readonly grossKurFarkiTry: number | string;
      readonly kdvInternalTry: number | string;
      readonly netKurFarkiTry: number | string;
      readonly kdvRatePct?: number;
      readonly fxCurrencyCode?: string;
      readonly fxAmount?: number | string;
      readonly description?: string | null;
    },
  ): Promise<KurFarkiPostingResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const grossSigned = Money.from(input.grossKurFarkiTry, 'TRY');
    const netSigned = Money.from(input.netKurFarkiTry, 'TRY');
    const kdvSigned = Money.from(input.kdvInternalTry, 'TRY');
    const absGross = Money.from(grossSigned.amount.abs(), 'TRY');
    const absNet = Money.from(netSigned.amount.abs(), 'TRY');
    const absKdv = Money.from(kdvSigned.amount.abs(), 'TRY');
    const isGain = grossSigned.toKurus() >= 0n;
    const glCode = input.routedGlAccount.trim() || (isGain ? '646.01.001' : '656.01.001');
    const kdvPct = normalizeStatutoryKdvPct(input.kdvRatePct ?? (absKdv.toKurus() > 0n ? 20 : 0));

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const sellerVknId = await ensureDefaultVknId(client, tenantUuid);

      let folioWindowId = input.folioWindowId ?? null;
      if (!folioWindowId && input.reservationId) {
        const win = await ensureWindowTx(client, tenantUuid, input.reservationId, 1);
        folioWindowId = win.folioWindowId;
      }
      if (!folioWindowId) {
        const anyWin = await client.query<{ folio_window_id: string }>(
          `SELECT folio_window_id::text FROM public.folio_window
           WHERE tenant_id = $1::uuid ORDER BY created_at DESC LIMIT 1`,
          [tenantUuid],
        );
        folioWindowId = anyWin.rows[0]?.folio_window_id ?? null;
      }
      if (!folioWindowId) {
        throw new Error('KUR_FARKI_FOLIO_WINDOW_REQUIRED');
      }

      const journalBatchId = crypto.randomUUID();
      const invoiceId = crypto.randomUUID();
      const outboxId = crypto.randomUUID();
      const voucherId = `KF-${Date.now().toString().slice(-8)}`;
      const descText = input.description?.trim() || `Kur Farki Settlement (${glCode})`;
      const fxCcy = (input.fxCurrencyCode || 'EUR').trim().toUpperCase().slice(0, 3);
      const fxAmtStr = Money.from(input.fxAmount ?? absGross.amount, 'TRY').amount.toFixed(2);

      // Balanced Double-Entry FX Variance (601 / 646 gain vs 656 loss)
      const arDirection = isGain ? 'D' : 'C';
      const fxDirection = isGain ? 'C' : 'D';
      const arDebit = isGain ? absGross.amount.toFixed(2) : '0.00';
      const arCredit = isGain ? '0.00' : absGross.amount.toFixed(2);
      const fxDebit = isGain ? '0.00' : absGross.amount.toFixed(2);
      const fxCredit = isGain ? absGross.amount.toFixed(2) : '0.00';

      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::date, $6, 'KUR_FARKI_AR', 'FX_SETTLEMENT', '120.02.001',
           $7, $8, $9, 0, 0.00,
           $10, $11, $12, $13, $14,
           $7, false, 'KUR_FARKI', $15::uuid, $16, $17
         )`,
        [
          crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId,
          businessDate, arDirection, absNet.amount.toFixed(2), kdvPct, absKdv.amount.toFixed(2),
          absGross.amount.toFixed(2), fxCcy, fxAmtStr, arDebit, arCredit,
          journalBatchId, descText, voucherId,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::date, $6, 'KUR_FARKI_FX', 'FX_SETTLEMENT', $7,
           $8, $9, $10, 0, 0.00,
           $11, $12, $13, $14, $15,
           $8, $16, 'KUR_FARKI', $17::uuid, $18, $19
         )`,
        [
          crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId,
          businessDate, fxDirection, glCode,
          absNet.amount.toFixed(2), kdvPct, absKdv.amount.toFixed(2),
          absGross.amount.toFixed(2), fxCcy, fxAmtStr, fxDebit, fxCredit,
          isGain, journalBatchId, descText, voucherId,
        ],
      );

      await client.query(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, folio_window_id, seller_vkn_id, buyer_cari_id,
           gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
           business_date, already_sent_to_gib, logo_sync_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           NULL, 'KUR_FARKI_EFATURA', NULL, NOW(),
           $6::date, false, 'QUEUED'
         )`,
        [invoiceId, tenantUuid, folioWindowId, sellerVknId, input.cariId ?? null, businessDate],
      );

      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_SALES_INVOICE', $4, $5::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
        [
          outboxId,
          tenantUuid,
          sellerVknId,
          `LOGO_INV:${invoiceId}`,
          JSON.stringify({ invoiceId }),
        ],
      );

      return {
        voucherId,
        invoiceId,
        journalBatchId,
        outboxId,
        postingStatus: 'POSTED_TO_GL',
        gibInvoiceNumber: null,
        logoSyncStatus: 'QUEUED',
        routedGlAccount: glCode,
        grossKurFarkiTry: grossSigned.amount.toFixed(2),
        kdvInternalTry: kdvSigned.amount.toFixed(2),
        netKurFarkiTry: netSigned.amount.toFixed(2),
      };
    });
  }

  public async closeBankPosValorBatch(
    tenantId: string,
    input?: {
      readonly bankTerminalId?: string | undefined;
      readonly posTrxIds?: readonly string[] | undefined;
      readonly targetStatus?: 'BATCHED' | 'SETTLED' | undefined;
      readonly defaultMdrPct?: number | undefined;
    },
  ): Promise<CloseBankPosBatchResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const terminalFilter = input?.bankTerminalId?.trim() || null;
    const trxIdsFilter =
      Array.isArray(input?.posTrxIds) && input.posTrxIds.length > 0
        ? input.posTrxIds.filter((id) => UUID_REGEX.test(id))
        : null;
    const targetStatus: 'BATCHED' | 'SETTLED' =
      input?.targetStatus === 'SETTLED' ? 'SETTLED' : 'BATCHED';
    const explicitMdrPct: number | null =
      input?.defaultMdrPct !== undefined && Number.isFinite(input.defaultMdrPct) && input.defaultMdrPct >= 0
        ? Math.min(25, input.defaultMdrPct)
        : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const sellerVknId = await ensureDefaultVknId(client, tenantUuid);

      // Materialize any unbatched POS/card folio receipts (matched strictly via folio_tender_gl_account
      // where tender_kind = 'CARD' or logo_gl_account_code LIKE '108.%', never restricted to PAY_CARD%)
      const unlinkedRes = await client.query<{
        entry_id: string;
        seller_vkn_id: string | null;
        gross_amount_try: string;
        business_date: string;
      }>(
        `SELECT le.entry_id::text, le.seller_vkn_id::text, le.gross_amount_try::text,
                TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date
           FROM public.folio_ledger_entry le
          WHERE le.tenant_id = $1::uuid
            AND TRIM(le.entry_direction) = 'D'
            AND le.reverses_entry_id IS NULL
            AND le.trx_code <> 'POS_VALOR_CLEAR'
            AND EXISTS (
              SELECT 1
                FROM public.folio_tender_gl_account tga
               WHERE tga.tenant_id = le.tenant_id
                 AND tga.logo_gl_account_code = le.logo_gl_account_code
                 AND (tga.tender_kind = 'CARD' OR tga.logo_gl_account_code LIKE '108.%')
            )
            AND NOT EXISTS (
              SELECT 1 FROM public.bank_pos_valor_settlement bp
               WHERE bp.tenant_id = le.tenant_id AND bp.folio_entry_id = le.entry_id
            )`,
        [tenantUuid],
      );

      if (unlinkedRes.rows.length > 0) {
        if (!terminalFilter) {
          throw new Error(
            'BANK_POS_TERMINAL_ID_REQUIRED: Explicit bankTerminalId is required to materialize unbatched card receipts.',
          );
        }
        if (explicitMdrPct === null) {
          throw new Error(
            'BANK_POS_MDR_PCT_REQUIRED: Explicit defaultMdrPct is required to materialize unbatched card receipts.',
          );
        }
        for (const unlinked of unlinkedRes.rows) {
          await client.query(
            `INSERT INTO public.bank_pos_valor_settlement (
               pos_trx_id, tenant_id, seller_vkn_id, folio_entry_id,
               bank_terminal_id, gross_swipe_amt_try, mdr_commission_pct,
               expected_valor_date, chargeback_case_status, reconciliation_status
             ) VALUES (
               gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
               $4, $5::numeric(18,2), $6::numeric(5,2),
               ($7::date + INTERVAL '1 day')::date, 'NONE', 'PENDING'
             )`,
            [
              tenantUuid,
              unlinked.seller_vkn_id ?? sellerVknId,
              unlinked.entry_id,
              terminalFilter,
              Money.from(unlinked.gross_amount_try, 'TRY').amount.toFixed(2),
              explicitMdrPct.toFixed(2),
              unlinked.business_date || businessDate,
            ],
          );
        }
      }

      const conds: string[] = [
        'bp.tenant_id = $1::uuid',
        "UPPER(COALESCE(bp.reconciliation_status, '')) IN ('PENDING', 'UNBATCHED')",
      ];
      const params: unknown[] = [tenantUuid];
      if (terminalFilter) {
        params.push(terminalFilter);
        conds.push(`UPPER(bp.bank_terminal_id) = UPPER($${params.length})`);
      }
      if (trxIdsFilter && trxIdsFilter.length > 0) {
        params.push(trxIdsFilter);
        conds.push(`bp.pos_trx_id = ANY($${params.length}::uuid[])`);
      }

      const openRowsRes = await client.query<{
        pos_trx_id: string;
        seller_vkn_id: string | null;
        bank_terminal_id: string;
        gross_swipe_amt_try: string;
        mdr_commission_pct: string;
        folio_window_id: string | null;
        source_gl_account_code: string | null;
      }>(
        `SELECT bp.pos_trx_id::text, bp.seller_vkn_id::text, bp.bank_terminal_id,
                bp.gross_swipe_amt_try::text, bp.mdr_commission_pct::text,
                le.folio_window_id::text AS folio_window_id,
                le.logo_gl_account_code AS source_gl_account_code
           FROM public.bank_pos_valor_settlement bp
           LEFT JOIN public.folio_ledger_entry le
             ON le.tenant_id = bp.tenant_id AND le.entry_id = bp.folio_entry_id
          WHERE ${conds.join(' AND ')}
          FOR UPDATE OF bp`,
        params,
      );

      if (openRowsRes.rows.length === 0) {
        throw new Error(
          `NO_OPEN_BANK_POS_TRANSACTIONS: No PENDING or UNBATCHED Bank POS rows found${terminalFilter ? ` for terminal ${terminalFilter}` : ''}.`,
        );
      }

      const posTrxIds = openRowsRes.rows.map((r) => r.pos_trx_id);
      await client.query(
        `UPDATE public.bank_pos_valor_settlement
            SET reconciliation_status = $3,
                chargeback_case_status = CASE
                  WHEN UPPER(COALESCE(chargeback_case_status, '')) = 'UNBATCHED' THEN 'NONE'
                  ELSE chargeback_case_status
                END
          WHERE tenant_id = $1::uuid
            AND pos_trx_id = ANY($2::uuid[])`,
        [tenantUuid, posTrxIds, targetStatus],
      );

      let grossTotal = Money.zero('TRY');
      let mdrTotal = Money.zero('TRY');
      const creditBy108Gl = new Map<string, Money>();
      let clearingWindowId: string | null = null;
      for (const row of openRowsRes.rows) {
        if (!clearingWindowId && row.folio_window_id) {
          clearingWindowId = row.folio_window_id;
        }
        const g = Money.from(row.gross_swipe_amt_try, 'TRY');
        const mdr = Money.from(
          g.amount.times(row.mdr_commission_pct).dividedBy(100),
          'TRY',
        );
        grossTotal = grossTotal.add(g);
        mdrTotal = mdrTotal.add(mdr);
        const gl108 =
          row.source_gl_account_code && row.source_gl_account_code.startsWith('108.')
            ? row.source_gl_account_code
            : '108.01.001';
        creditBy108Gl.set(gl108, (creditBy108Gl.get(gl108) ?? Money.zero('TRY')).add(g));
      }
      const netTotal = grossTotal.subtract(mdrTotal);

      if (!clearingWindowId) {
        const winLookup = await client.query<{ folio_window_id: string }>(
          `SELECT folio_window_id::text
             FROM public.folio_window
            WHERE tenant_id = $1::uuid
            ORDER BY window_number ASC
            LIMIT 1`,
          [tenantUuid],
        );
        clearingWindowId = winLookup.rows[0]?.folio_window_id ?? null;
      }

      const batchId = crypto.randomUUID();
      const clearingSellerVknId = openRowsRes.rows[0]?.seller_vkn_id ?? sellerVknId;
      const resolvedTerminalId = terminalFilter ?? openRowsRes.rows[0]?.bank_terminal_id ?? null;
      let clearingJournalBatchId: string | null = null;

      // Post balanced double-entry Bank POS Valor clearing journal voucher (D8):
      //   DR 102.01.001 (Bank Net Settlement) + DR 770.01.001 (Bank POS MDR Commission) = CR 108.xx.xxx (Card Receivables)
      if (clearingWindowId && grossTotal.toKurus() > 0n) {
        clearingJournalBatchId = crypto.randomUUID();
        const refTag = `POS_BATCH:${batchId.slice(0, 24)}`;
        const descTag = `Bank POS Valor Clearing (${resolvedTerminalId ?? 'TERMINAL'})`;

        if (netTotal.toKurus() > 0n) {
          const netStr = netTotal.amount.toFixed(2);
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, is_operating_expense, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid,
               $5::date, 'D', 'POS_VALOR_BANK', 'SETTLEMENT', '102.01.001',
               $6, 0.00, 0.00, 0.00, 0.00,
               $6, 'TRY', $6, $6, 0.00,
               $6, false, false, 'SETTLEMENT', $7::uuid,
               $8, $9
             )`,
            [
              crypto.randomUUID(), tenantUuid, clearingWindowId, clearingSellerVknId,
              businessDate, netStr, clearingJournalBatchId, descTag, refTag,
            ],
          );
        }

        if (mdrTotal.toKurus() > 0n) {
          const mdrStr = mdrTotal.amount.toFixed(2);
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, is_operating_expense, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid,
               $5::date, 'D', 'POS_VALOR_MDR', 'SCH-ADMIN', '770.01.001',
               $6, 0.00, 0.00, 0.00, 0.00,
               $6, 'TRY', $6, $6, 0.00,
               $6, false, true, 'EXPENSE', $7::uuid,
               $8, $9
             )`,
            [
              crypto.randomUUID(), tenantUuid, clearingWindowId, clearingSellerVknId,
              businessDate, mdrStr, clearingJournalBatchId, descTag, refTag,
            ],
          );
        }

        for (const [gl108Code, glGross] of creditBy108Gl.entries()) {
          if (glGross.toKurus() <= 0n) continue;
          const glStr = glGross.amount.toFixed(2);
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, is_operating_expense, transaction_group, journal_batch_id,
               description, reference_no
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid,
               $5::date, 'C', 'POS_VALOR_CLEAR', 'SETTLEMENT', $6,
               $7, 0.00, 0.00, 0.00, 0.00,
               $7, 'TRY', $7, 0.00, $7,
               $7, false, false, 'SETTLEMENT', $8::uuid,
               $9, $10
             )`,
            [
              crypto.randomUUID(), tenantUuid, clearingWindowId, clearingSellerVknId,
              businessDate, gl108Code, glStr, clearingJournalBatchId, descTag, refTag,
            ],
          );
        }
      }

      const outboxId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, $5::jsonb, 'PENDING'
         )`,
        [
          outboxId,
          tenantUuid,
          clearingSellerVknId,
          `bank_pos_batch:${tenantUuid}:${batchId}`,
          JSON.stringify({
            voucherType: 'BANK_POS_VALOR_BATCH_CLOSE',
            batchId,
            clearingJournalBatchId,
            businessDate,
            bankTerminalId: resolvedTerminalId,
            closedCount: posTrxIds.length,
            status: targetStatus,
            grossTotalTry: grossTotal.amount.toFixed(2),
            mdrCommissionTry: mdrTotal.amount.toFixed(2),
            netSettlementTry: netTotal.amount.toFixed(2),
            posTrxIds,
          }),
        ],
      );

      return {
        batchId,
        outboxId,
        clearingJournalBatchId,
        bankTerminalId: terminalFilter,
        closedCount: posTrxIds.length,
        status: targetStatus,
        businessDate,
        grossTotalTry: grossTotal.amount.toFixed(2),
        mdrCommissionTry: mdrTotal.amount.toFixed(2),
        netSettlementTry: netTotal.amount.toFixed(2),
        posTrxIds,
      };
    });
  }
}

// ============================================================================
// Sprint 02: Canonical Cross-App Folio Window & Tax Resolution Helpers
// ============================================================================

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class FolioResolutionError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'FolioResolutionError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class NightAuditPrecheckError extends Error {
  readonly statusCode = 409;
  readonly code = 'NIGHT_AUDIT_PRECHECK_FAILED';
  readonly preCheck?: unknown;

  constructor(message: string, preCheck?: unknown) {
    super(message);
    this.name = 'NightAuditPrecheckError';
    this.preCheck = preCheck;
  }
}

export class NightAuditAuthorizationError extends Error {
  readonly statusCode = 403;
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'NightAuditAuthorizationError';
    this.code = code;
  }
}

export interface ResolveActiveFolioWindowParams {
  readonly unitNumber?: string | undefined;
  readonly reservationId?: string | undefined;
  readonly pnrCode?: string | undefined;
  readonly wristbandUid?: string | undefined;
  readonly departmentCode?: string | undefined;
  readonly trxCode?: string | undefined;
  readonly defaultWindowNumber?: number | undefined;
  readonly sellerVknId?: string | undefined;
  readonly allowNoPost?: boolean | undefined;
}

export interface ResolvedActiveFolioWindow {
  readonly reservationId: string;
  readonly pnrCode: string;
  readonly primaryProfileId: string;
  readonly stayId: string | null;
  readonly unitId: string | null;
  readonly unitNumber: string | null;
  readonly folioWindowId: string;
  readonly windowNumber: number;
  readonly sellerVknId: string;
  readonly noPostFlag: boolean;
}

function matchesRoutingPattern(pattern: string, candidate: string | undefined): boolean {
  if (!candidate) return false;
  const p = pattern.trim().toUpperCase();
  const c = candidate.trim().toUpperCase();
  if (!p || !c) return false;
  if (p === '*' || p === '%' || p === 'ALL') return true;
  if (p === c) return true;
  if (p.endsWith('*') || p.endsWith('%')) {
    const prefix = p.slice(0, -1);
    return c.startsWith(prefix);
  }
  if (c.startsWith(`${p}_`) || c.endsWith(`_${p}`) || c.includes(`_${p}_`)) {
    return true;
  }
  return false;
}

/**
 * Resolves the live CHECKED_IN reservation's canonical folio_window_id (W1–W8)
 * by room number, wristband UID, reservation UUID, or PNR code.
 *
 * Enforces:
 *   - Must belong to an active `CHECKED_IN` reservation (otherwise 422 ROOM_NOT_OCCUPIED_OR_NO_POST).
 *   - `no_post_flag = true` rejects with 422 ROOM_NOT_OCCUPIED_OR_NO_POST.
 *   - `window_status IN ('CLOSED', 'LOCKED')` rejects with 422 FOLIO_WINDOW_CLOSED.
 *   - Evaluates `public.folio_routing_rule` for department/trxCode routing across W1–W8.
 *   - NEVER falls back to FOL-DEFAULT-W1 or any global baseline folio window.
 */
export async function resolveActiveFolioWindowByRoomOrReservation(
  tx: DatabaseQueryClient,
  tenantId: string,
  params: ResolveActiveFolioWindowParams,
): Promise<ResolvedActiveFolioWindow> {
  const tenantUuid = UUID_REGEX.test(tenantId.trim())
    ? tenantId.trim()
    : toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');

  interface ResLookupRow {
    readonly reservation_id: string;
    readonly pnr_code: string;
    readonly primary_profile_id: string;
    readonly group_id: string | null;
    readonly assigned_unit_id: string | null;
    readonly unit_number: string | null;
    readonly reservation_status: string;
    readonly no_post_flag: boolean;
    readonly folio_routing_rules_jsonb?: Record<string, unknown> | null;
  }

  let resRow: ResLookupRow | undefined;

  const cleanReservationId = params.reservationId?.trim() || '';
  const cleanPnr = params.pnrCode?.trim() || '';
  const cleanUnitNumber = params.unitNumber?.trim() || '';
  const cleanWristband = params.wristbandUid?.trim() || '';

  if (cleanReservationId || cleanPnr) {
    const lookupKey = cleanReservationId || cleanPnr;
    if (UUID_REGEX.test(lookupKey)) {
      const r = await tx.query<ResLookupRow>(
        `SELECT rm.reservation_id::text, rm.pnr_code, rm.primary_profile_id::text,
                rm.group_id::text, rm.assigned_unit_id::text, pu.unit_number,
                rm.reservation_status, COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
                COALESCE(rm.folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
           FROM public.reservation_master rm
           LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
          WHERE rm.tenant_id = $1::uuid
            AND rm.reservation_id = $2::uuid
          LIMIT 1`,
        [tenantUuid, lookupKey],
      );
      resRow = r.rows[0];
    } else {
      const r = await tx.query<ResLookupRow>(
        `SELECT rm.reservation_id::text, rm.pnr_code, rm.primary_profile_id::text,
                rm.group_id::text, rm.assigned_unit_id::text, pu.unit_number,
                rm.reservation_status, COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
                COALESCE(rm.folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
           FROM public.reservation_master rm
           LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
          WHERE rm.tenant_id = $1::uuid
            AND UPPER(rm.pnr_code) = UPPER($2)
          ORDER BY (CASE WHEN rm.reservation_status = 'CHECKED_IN' THEN 0 ELSE 1 END) ASC,
                   rm.created_at DESC
          LIMIT 1`,
        [tenantUuid, lookupKey],
      );
      resRow = r.rows[0];
    }
  } else if (cleanWristband) {
    const r = await tx.query<ResLookupRow>(
      `SELECT rm.reservation_id::text, rm.pnr_code, rm.primary_profile_id::text,
              rm.group_id::text, rm.assigned_unit_id::text, pu.unit_number,
              rm.reservation_status, COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
              COALESCE(rm.folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
         FROM public.credential_media_pass cmp
         JOIN public.reservation_stay_occupant rso
           ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
         JOIN public.reservation_master rm
           ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = cmp.tenant_id
         LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
        WHERE cmp.tenant_id = $1::uuid
          AND LOWER(cmp.mifare_uid_hex) = LOWER($2)
          AND cmp.scope_1_door_status = 'ACTIVE'
          AND cmp.revoked_at IS NULL
        ORDER BY (CASE WHEN rm.reservation_status = 'CHECKED_IN' THEN 0 ELSE 1 END) ASC,
                 cmp.issued_at DESC
        LIMIT 1`,
      [tenantUuid, cleanWristband],
    );
    resRow = r.rows[0];
  } else if (cleanUnitNumber && cleanUnitNumber.toUpperCase() !== 'UNASSIGNED') {
    const r = await tx.query<ResLookupRow>(
      `SELECT rm.reservation_id::text, rm.pnr_code, rm.primary_profile_id::text,
              rm.group_id::text, rm.assigned_unit_id::text, pu.unit_number,
              rm.reservation_status, COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
              COALESCE(rm.folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
         FROM public.reservation_master rm
         JOIN public.physical_unit pu
           ON pu.unit_id = rm.assigned_unit_id AND pu.tenant_id = rm.tenant_id
        WHERE rm.tenant_id = $1::uuid
          AND UPPER(pu.unit_number) = UPPER($2)
          AND rm.reservation_status = 'CHECKED_IN'
        ORDER BY rm.arrival_date DESC, rm.created_at DESC
        LIMIT 1`,
      [tenantUuid, cleanUnitNumber],
    );
    resRow = r.rows[0];
  } else {
    throw new FolioResolutionError(
      422,
      'ROOM_NOT_OCCUPIED_OR_NO_POST',
      'Room number, wristband UID, or reservation ID is required for folio posting.',
    );
  }

  if (!resRow) {
    throw new FolioResolutionError(
      422,
      'ROOM_NOT_OCCUPIED_OR_NO_POST',
      `No active CHECKED_IN stay found for ${cleanUnitNumber ? `room ${cleanUnitNumber}` : cleanWristband ? `wristband ${cleanWristband}` : `reservation ${cleanReservationId || cleanPnr}`}.`,
    );
  }

  if (resRow.reservation_status !== 'CHECKED_IN') {
    throw new FolioResolutionError(
      422,
      'ROOM_NOT_OCCUPIED_OR_NO_POST',
      `Reservation ${resRow.pnr_code} is in status ${resRow.reservation_status}; only CHECKED_IN stays accept room charges.`,
    );
  }

  if (resRow.no_post_flag && !params.allowNoPost) {
    throw new FolioResolutionError(
      422,
      'ROOM_NOT_OCCUPIED_OR_NO_POST',
      `Reservation ${resRow.pnr_code} has No-Post enabled; room charges are blocked.`,
    );
  }

  // Resolve active stay_id (optional if stay occupant row exists)
  const stayRes = await tx.query<{ stay_id: string }>(
    `SELECT stay_id::text
       FROM public.reservation_stay_occupant
      WHERE tenant_id = $1::uuid
        AND reservation_id = $2::uuid
      ORDER BY (CASE WHEN occupant_status = 'IN_HOUSE' THEN 0 ELSE 1 END) ASC
      LIMIT 1`,
    [tenantUuid, resRow.reservation_id],
  );
  const stayId = stayRes.rows[0]?.stay_id ?? null;

  // Check folio_routing_rule for W1–W8 routing
  const routingRes = await tx.query<{
    trx_code_pattern: string;
    target_folio_window_id: string;
  }>(
    `SELECT trx_code_pattern, target_folio_window_id::text
       FROM public.folio_routing_rule
      WHERE tenant_id = $1::uuid
        AND (reservation_id = $2::uuid OR ($3::uuid IS NOT NULL AND group_id = $3::uuid))
      ORDER BY priority ASC, created_at ASC`,
    [tenantUuid, resRow.reservation_id, resRow.group_id],
  );

  for (const rule of routingRes.rows) {
    if (
      matchesRoutingPattern(rule.trx_code_pattern, params.trxCode) ||
      matchesRoutingPattern(rule.trx_code_pattern, params.departmentCode)
    ) {
      const routedWinRes = await tx.query<{
        folio_window_id: string;
        window_number: number;
        window_status: string;
        seller_vkn_id: string;
      }>(
        `SELECT folio_window_id::text, window_number, window_status, seller_vkn_id::text
           FROM public.folio_window
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
          LIMIT 1`,
        [tenantUuid, rule.target_folio_window_id],
      );
      const routedWin = routedWinRes.rows[0];
      if (routedWin) {
        if (routedWin.window_status === 'CLOSED' || routedWin.window_status === 'LOCKED') {
          throw new FolioResolutionError(
            422,
            'FOLIO_WINDOW_CLOSED',
            `Routed folio window W${routedWin.window_number} (${routedWin.folio_window_id}) is ${routedWin.window_status}.`,
          );
        }
        return {
          reservationId: resRow.reservation_id,
          pnrCode: resRow.pnr_code,
          primaryProfileId: resRow.primary_profile_id,
          stayId,
          unitId: resRow.assigned_unit_id,
          unitNumber: resRow.unit_number,
          folioWindowId: routedWin.folio_window_id,
          windowNumber: routedWin.window_number,
          sellerVknId: routedWin.seller_vkn_id,
          noPostFlag: false,
        };
      }
    }
  }

  // Check per-reservation JSONB charge-code routing rules (exact match wins over wildcard/suffix match)
  let jsonbRoutedWindow: number | null = null;
  if (resRow.folio_routing_rules_jsonb && typeof resRow.folio_routing_rules_jsonb === 'object') {
    const entries = Object.entries(resRow.folio_routing_rules_jsonb);
    const parseWin = (rawWin: unknown): number | null => {
      const n = typeof rawWin === 'number' ? rawWin : parseInt(String(rawWin).replace(/^W/i, ''), 10);
      return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null;
    };
    const trxUpper = params.trxCode?.trim().toUpperCase() || '';
    const deptUpper = params.departmentCode?.trim().toUpperCase() || '';
    for (const [patternKey, rawWin] of entries) {
      const k = patternKey.trim().toUpperCase();
      if ((trxUpper && k === trxUpper) || (deptUpper && k === deptUpper)) {
        const parsedWin = parseWin(rawWin);
        if (parsedWin !== null) {
          jsonbRoutedWindow = parsedWin;
          break;
        }
      }
    }
    if (jsonbRoutedWindow === null) {
      for (const [patternKey, rawWin] of entries) {
        if (
          matchesRoutingPattern(patternKey, params.trxCode) ||
          matchesRoutingPattern(patternKey, params.departmentCode)
        ) {
          const parsedWin = parseWin(rawWin);
          if (parsedWin !== null) {
            jsonbRoutedWindow = parsedWin;
            break;
          }
        }
      }
    }
  }

  // Use JSONB-routed window or caller default (W1..W8)
  const targetWindowNumber = Math.min(
    8,
    Math.max(1, jsonbRoutedWindow ?? params.defaultWindowNumber ?? 1),
  );
  const existingWinRes = await tx.query<{
    folio_window_id: string;
    window_number: number;
    window_status: string;
    seller_vkn_id: string;
  }>(
    `SELECT folio_window_id::text, window_number, window_status, seller_vkn_id::text
       FROM public.folio_window
      WHERE tenant_id = $1::uuid
        AND reservation_id = $2::uuid
        AND window_number = $3
      LIMIT 1`,
    [tenantUuid, resRow.reservation_id, targetWindowNumber],
  );
  const existingWin = existingWinRes.rows[0];
  if (existingWin) {
    if (existingWin.window_status === 'CLOSED' || existingWin.window_status === 'LOCKED') {
      throw new FolioResolutionError(
        422,
        'FOLIO_WINDOW_CLOSED',
        `Folio window W${existingWin.window_number} for reservation ${resRow.pnr_code} is ${existingWin.window_status}.`,
      );
    }
    return {
      reservationId: resRow.reservation_id,
      pnrCode: resRow.pnr_code,
      primaryProfileId: resRow.primary_profile_id,
      stayId,
      unitId: resRow.assigned_unit_id,
      unitNumber: resRow.unit_number,
      folioWindowId: existingWin.folio_window_id,
      windowNumber: existingWin.window_number,
      sellerVknId: existingWin.seller_vkn_id,
      noPostFlag: false,
    };
  }

  // Create the reservation's real folio_window cleanly (never FOL-DEFAULT-W1)
  let resolvedSellerVknId = params.sellerVknId && UUID_REGEX.test(params.sellerVknId) ? params.sellerVknId : null;
  if (!resolvedSellerVknId) {
    try {
      resolvedSellerVknId = await resolveHotelOperatorVknIdTx(tx, tenantUuid);
    } catch {
      throw new FolioResolutionError(
        422,
        'SELLER_VKN_NOT_CONFIGURED',
        `No HOTEL_OPERATOR legal_entity_vkn configured for tenant ${tenantUuid}; cannot create folio window.`,
      );
    }
  }

  const windowPurpose =
    CANONICAL_FOLIO_WINDOW_PURPOSES[targetWindowNumber] ??
    defaultCanonicalWindowPurposeForNumber(targetWindowNumber);
  const createdWinRes = await tx.query<{
    folio_window_id: string;
    window_number: number;
    seller_vkn_id: string;
  }>(
    `INSERT INTO public.folio_window (
       folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
       seller_vkn_id, payer_profile_id, window_status
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6::uuid, $7::uuid, 'OPEN')
     ON CONFLICT (reservation_id, window_number) DO UPDATE SET
       window_status = folio_window.window_status
     RETURNING folio_window_id::text, window_number, seller_vkn_id::text`,
    [
      crypto.randomUUID(),
      tenantUuid,
      resRow.reservation_id,
      targetWindowNumber,
      windowPurpose,
      resolvedSellerVknId,
      resRow.primary_profile_id,
    ],
  );
  const createdWin = createdWinRes.rows[0]!;

  return {
    reservationId: resRow.reservation_id,
    pnrCode: resRow.pnr_code,
    primaryProfileId: resRow.primary_profile_id,
    stayId,
    unitId: resRow.assigned_unit_id,
    unitNumber: resRow.unit_number,
    folioWindowId: createdWin.folio_window_id,
    windowNumber: createdWin.window_number,
    sellerVknId: createdWin.seller_vkn_id,
    noPostFlag: false,
  };
}

/**
 * Reads live statutory tax rate percentage from public.statutory_tax_rate_schedule
 * for a given tax_type_code and business_date.
 */
export async function resolveStatutoryTaxRateTx(
  tx: DatabaseQueryClient,
  tenantId: string,
  taxTypeCode: string,
  businessDate: string,
  fallbackRatePct: number,
): Promise<number> {
  const tenantUuid = UUID_REGEX.test(tenantId.trim())
    ? tenantId.trim()
    : toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');

  const res = await tx.query<{ rate_percent: string }>(
    `SELECT rate_percent::text
       FROM public.statutory_tax_rate_schedule
      WHERE tenant_id = $1::uuid
        AND tax_type_code = $2
        AND effective_from <= $3::date
        AND (effective_to IS NULL OR effective_to >= $3::date)
      ORDER BY effective_from DESC
      LIMIT 1`,
    [tenantUuid, taxTypeCode, businessDate],
  );
  const raw = res.rows[0]?.rate_percent;
  if (raw !== undefined && Number.isFinite(Number(raw))) {
    return Number(raw);
  }
  return fallbackRatePct;
}

export const CANONICAL_FOLIO_WINDOW_PURPOSES: Readonly<Record<number, CanonicalFolioWindowPurpose>> = {
  1: 'ACCOMMODATION',
  2: 'INCIDENTALS',
  3: 'SPA_CLINIC',
  4: 'HOA',
  5: 'INCIDENTALS',
  6: 'CORPORATE',
  7: 'CORPORATE',
  8: 'AGENCY',
};

/**
 * Persists per-reservation W1–W8 charge-code routing rules (e.g. ROOM->1, FNB->2, SPA->3, AGENCY->8)
 * onto `public.reservation_master.folio_routing_rules_jsonb`.
 */
export async function setReservationFolioRoutingRules(
  driver: SqlQueryDriver,
  tenantId: string,
  reservationId: string,
  rules: Record<string, number>,
): Promise<Record<string, number>> {
  const tenantUuid = UUID_REGEX.test(tenantId.trim())
    ? tenantId.trim()
    : toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');

  const sanitized: Record<string, number> = {};
  for (const [k, v] of Object.entries(rules)) {
    const cleanKey = k.trim().toUpperCase().slice(0, 32);
    const win = Number(v);
    if (cleanKey && Number.isInteger(win) && win >= 1 && win <= 8) {
      sanitized[cleanKey] = win;
    }
  }

  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const res = await client.query<{ folio_routing_rules_jsonb: Record<string, number> }>(
      `UPDATE public.reservation_master
          SET folio_routing_rules_jsonb = $3::jsonb
        WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
        RETURNING folio_routing_rules_jsonb`,
      [tenantUuid, reservationId, JSON.stringify(sanitized)],
    );
    if (!res.rows[0]) {
      throw new Error(`RESERVATION_NOT_FOUND: ${reservationId}`);
    }
    return res.rows[0].folio_routing_rules_jsonb;
  });
}
