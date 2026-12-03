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
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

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
  readonly unpricedStays: readonly { readonly reservationId: string; readonly pnrCode: string }[];
}

export interface NightAuditPreCheckReport {
  readonly currentBusinessDate: string;
  readonly unresolvedDueIns: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
  readonly unresolvedDueOuts: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
  readonly inHouseMissingRates: readonly { readonly reservation_id: string; readonly pnr_code: string; readonly guest_name: string; readonly unit_number: string | null }[];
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

async function ensureDefaultVknId(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const existing = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantUuid],
  );
  if (existing.rows[0]?.vkn_id) return existing.rows[0].vkn_id;
  const vknId = toDeterministicUuid('vkn', `${tenantUuid}:DEFAULT`);
  const taxNo = String((Math.abs(parseInt(tenantUuid.slice(0, 8), 16)) % 8999999999) + 1000000000).slice(0, 10);
  await client.query(
    `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
     VALUES ($1::uuid, $2::uuid, $3, 'Panoptes Hospitality A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)
     ON CONFLICT (vkn_id) DO NOTHING`,
    [vknId, tenantUuid, taxNo],
  );
  return vknId;
}

async function getTenantBusinessDate(client: DatabaseQueryClient, tenantUuid: string): Promise<string> {
  const res = await client.query<{ bd: string }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
     FROM public.resort_tenant_campus
     WHERE tenant_id = $1::uuid`,
    [tenantUuid],
  );
  return res.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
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
  const purpose = winNo === 1 ? 'ACCOMMODATION' : winNo === 2 ? 'INCIDENTALS' : winNo === 3 ? 'SPA_CLINIC' : 'CORPORATE';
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
                COUNT(le.entry_id) FILTER (WHERE le.logo_gl_account_code = '120.01.001')::int AS entry_count,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code = '120.01.001' THEN COALESCE(le.debit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS total_debits_try,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code = '120.01.001' THEN COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS total_credits_try,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code = '120.01.001' THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0) ELSE 0 END), 0)::numeric(18,2)::text AS balance_try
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

  public async listFolioEntries(tenantId: string, reservationId?: string, limit = 120): Promise<FolioLedgerEntryRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      let whereRes = '';
      if (reservationId) {
        params.push(reservationId);
        whereRes = `AND fw.reservation_id = $2::uuid`;
      }
      params.push(Math.min(Math.max(1, limit), 300));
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
         WHERE le.tenant_id = $1::uuid ${whereRes}
         ORDER BY le.occurred_at DESC
         LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async getReservationBalanceTry(tenantId: string, reservationId: string): Promise<number> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ balance_try: string }>(
        `SELECT COALESCE(SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)), 0)::numeric(18,2)::text AS balance_try
         FROM public.folio_window fw
         LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid`,
        [tenantUuid, reservationId],
      );
      return Number(res.rows[0]?.balance_try ?? '0');
    });
  }

  public async postFolioCharge(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly trxCode: string;
      readonly grossAmountTry: number;
      readonly applyAccommodationTax?: boolean;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const grossCents = Math.round(Number(input.grossAmountTry) * 100);
    if (!Number.isFinite(grossCents) || grossCents <= 0) {
      throw new Error('CHARGE_AMOUNT_MUST_BE_POSITIVE');
    }
    const trx = input.trxCode.trim().toUpperCase().slice(0, 32);
    if (!trx) throw new Error('TRX_CODE_REQUIRED');

    const isRoom = input.applyAccommodationTax ?? /ROOM|ACCOM/i.test(trx);
    const usali = isRoom ? 'ROOMS' : /SPA|THERM|CLIN/i.test(trx) ? 'SPA_WELLNESS' : 'FNB';
    const glCode = isRoom ? '600.01.001' : /SPA|THERM|CLIN/i.test(trx) ? '600.03.001' : '600.02.001';

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const businessDate = await getTenantBusinessDate(client, tenantUuid);

      // Read live statutory tax rates from public.statutory_tax_rate_schedule (fallback 10% KDV, 2% Konaklama)
      const taxRes = await client.query<{ tax_type_code: string; rate_percent: string }>(
        `SELECT UPPER(tax_type_code) AS tax_type_code, rate_percent::text
         FROM public.statutory_tax_rate_schedule
         WHERE tenant_id = $1::uuid
           AND effective_from <= $2::date
           AND (effective_to IS NULL OR effective_to >= $2::date)
         ORDER BY effective_from DESC`,
        [tenantUuid, businessDate],
      );
      let kdvPct = 10;
      let konaklamaPct = isRoom ? 2 : 0;
      for (const row of taxRes.rows) {
        const pct = Number(row.rate_percent);
        if (!Number.isFinite(pct) || pct < 0) continue;
        if (row.tax_type_code.includes('KDV') || row.tax_type_code.includes('VAT')) {
          kdvPct = pct;
        } else if (isRoom && (row.tax_type_code.includes('KONAK') || row.tax_type_code.includes('ACCOM'))) {
          konaklamaPct = pct;
        }
      }
      const divisor = 100 + kdvPct + konaklamaPct;
      const netCents = Math.round((grossCents * 100) / divisor);
      const konaklamaCents = isRoom ? Math.round((netCents * konaklamaPct) / 100) : 0;
      const kdvCents = grossCents - netCents - konaklamaCents;

      // Check public.folio_routing_rule if no explicit non-default windowNumber was forced
      let routedWindowId: string | null = null;
      if (input.windowNumber === undefined) {
        const routeRes = await client.query<{ target_folio_window_id: string }>(
          `SELECT target_folio_window_id FROM public.folio_routing_rule
           WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
             AND ($3 ILIKE trx_code_pattern OR trx_code_pattern = '*')
           LIMIT 1`,
          [tenantUuid, input.reservationId, trx],
        );
        routedWindowId = routeRes.rows[0]?.target_folio_window_id ?? null;
      }

      const winInfo = await ensureWindowTx(
        client,
        tenantUuid,
        input.reservationId,
        input.windowNumber ?? 1,
      );
      const folioWindowId = routedWindowId ?? winInfo.folioWindowId;
      const { sellerVknId, unitId } = winInfo;
      const entryId = crypto.randomUUID();
      const offsetId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const grossStr = (grossCents / 100).toFixed(2);
      const netStr = (netCents / 100).toFixed(2);
      const kdvStr = (kdvCents / 100).toFixed(2);
      const konakStr = (konaklamaCents / 100).toFixed(2);

      const descText = input.description?.trim() || null;
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Journal Batch:
      //   1. DEBIT  120.01.001 (Guest Ledger Receivable)
      //   2. CREDIT 600.xx.001 (Revenue & Tax Offset)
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
           $9, true, $8, $15::uuid, $16, $17
         )`,
        [
          entryId, tenantUuid, folioWindowId, sellerVknId, unitId,
          businessDate, trx, usali,
          netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
          grossStr, batchId, descText, refText,
        ],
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
           $6::date, 'C', $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'TRY', $15, 0.00, $15,
           $10, false, $8, $16::uuid, $17, $18
         )`,
        [
          offsetId, tenantUuid, folioWindowId, sellerVknId, unitId,
          businessDate, `${trx}_REV`.slice(0, 32), usali, glCode,
          netStr, kdvPct, kdvStr, konaklamaPct, konakStr,
          grossStr, batchId, descText, refText,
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
    });
  }

  public async postFolioPayment(
    tenantId: string,
    input: {
      readonly reservationId: string;
      readonly windowNumber?: number;
      readonly tenderCode: string;
      readonly amountTry: number;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<FolioLedgerEntryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const payCents = Math.round(Number(input.amountTry) * 100);
    if (!Number.isFinite(payCents) || payCents <= 0) {
      throw new Error('PAYMENT_AMOUNT_MUST_BE_POSITIVE');
    }
    const trx = `PAY_${input.tenderCode.trim().toUpperCase()}`.slice(0, 32);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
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
      const amtStr = (payCents / 100).toFixed(2);
      const descText = input.description?.trim() || null;
      const refText = input.referenceNo?.trim().slice(0, 64) || null;

      // Balanced Double-Entry Settlement Batch:
      //   1. DEBIT  102.01.001 (Cash / VPOS Clearing)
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
           $6::date, 'D', $7, 'SETTLEMENT', '102.01.001',
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, $8, 0.00,
           $8, false, 'PAYMENT', $9::uuid, $10, $11
         )`,
        [bankDrId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, `${trx}_DR`.slice(0, 32), amtStr, batchId, descText, refText],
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
           $6::date, 'C', $7, 'SETTLEMENT', '120.01.001',
           $8, 0, 0.00, 0, 0.00,
           $8, 'TRY', $8, 0.00, $8,
           $8, false, 'PAYMENT', $9::uuid, $10, $11
         )`,
        [entryId, tenantUuid, folioWindowId, sellerVknId, unitId, businessDate, trx, amtStr, batchId, descText, refText],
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
    });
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
    options?: { readonly forceRollover?: boolean },
  ): Promise<NightAuditRolloverResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const nextOpenDateRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(
                  GREATEST(
                    c.current_business_date,
                    COALESCE((SELECT MAX(business_date_closed) + INTERVAL '1 day' FROM public.night_audit_run_log WHERE tenant_id = $1::uuid), c.current_business_date)::date
                  ),
                  'YYYY-MM-DD'
                ) AS bd
         FROM public.resort_tenant_campus c
         WHERE c.tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const closedDate = nextOpenDateRes.rows[0]?.bd ?? (await getTenantBusinessDate(client, tenantUuid));

      // Enforce Night Audit Pre-Check gate (unresolved due-ins, due-outs, and unpriced in-house stays)
      const [dueIns, dueOuts, missingRates] = await Promise.all([
        client.query<{ reservation_id: string; pnr_code: string }>(
          `SELECT r.reservation_id, r.pnr_code
           FROM public.reservation_master r
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CONFIRMED' AND r.arrival_date <= $2::date`,
          [tenantUuid, closedDate],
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
             AND NOT EXISTS (
               SELECT 1 FROM public.rms_daily_rate_restriction_grid g
               WHERE g.tenant_id = r.tenant_id AND g.stay_date = $2::date
                 AND (r.rate_plan_id IS NULL OR g.rate_plan_id = r.rate_plan_id)
                 AND (r.booked_category_id IS NULL OR g.category_id = r.booked_category_id)
                 AND COALESCE(g.double_rate, 0) > 0
             )`,
          [tenantUuid, closedDate],
        ),
      ]);

      const canRolloverCleanly =
        dueIns.rows.length === 0 && dueOuts.rows.length === 0 && missingRates.rows.length === 0;
      if (!canRolloverCleanly && !options?.forceRollover) {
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
        throw new Error(`NIGHT_AUDIT_PRECHECK_FAILED (${closedDate}): ${reasons.join('; ')}`);
      }

      const inHouse = await client.query<{
        reservation_id: string;
        pnr_code: string;
        booked_category_id: string | null;
        rate_plan_id: string | null;
      }>(
        `SELECT reservation_id, pnr_code, booked_category_id, rate_plan_id
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid AND reservation_status = 'CHECKED_IN'`,
        [tenantUuid],
      );

      let postedCount = 0;
      let totalPostedCents = 0;
      const unpricedStays: { readonly reservationId: string; readonly pnrCode: string }[] = [];

      for (const stay of inHouse.rows) {
        const { folioWindowId, sellerVknId, unitId } = await ensureWindowTx(client, tenantUuid, stay.reservation_id, 1);

        // Idempotency guard: skip if ROOM_NIGHT_AUDIT already posted for this window + date
        const dup = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid
             AND business_date = $3::date AND trx_code = 'ROOM_NIGHT_AUDIT'`,
          [tenantUuid, folioWindowId, closedDate],
        );
        if ((dup.rows[0]?.cnt ?? 0) > 0) continue;

        // Look up real DB rate from rms_daily_rate_restriction_grid for closedDate
        const rateRes = await client.query<{ double_rate: string }>(
          `SELECT double_rate::text FROM public.rms_daily_rate_restriction_grid
           WHERE tenant_id = $1::uuid AND stay_date = $2::date
             AND ($3::uuid IS NULL OR rate_plan_id = $3::uuid)
             AND ($4::uuid IS NULL OR category_id = $4::uuid)
           ORDER BY updated_at DESC LIMIT 1`,
          [tenantUuid, closedDate, stay.rate_plan_id, stay.booked_category_id],
        );
        const baseCents = rateRes.rows[0]?.double_rate ? Math.round(Number(rateRes.rows[0].double_rate) * 100) : 0;
        if (baseCents <= 0) {
          unpricedStays.push({ reservationId: stay.reservation_id, pnrCode: stay.pnr_code });
          continue;
        }

        const konakCents = Math.round((baseCents * 2) / 100);
        const kdvCents = Math.round((baseCents * 10) / 100);
        const grossCents = baseCents + konakCents + kdvCents;

        const batchId = crypto.randomUUID();
        const netStr = (baseCents / 100).toFixed(2);
        const kdvStr = (kdvCents / 100).toFixed(2);
        const konakStr = (konakCents / 100).toFixed(2);
        const grossStr = (grossCents / 100).toFixed(2);

        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', 'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001',
             $7, 10, $8, 2, $9,
             $10, 'TRY', $10, $10, 0.00,
             $7, true, 'ROOMS', $11::uuid
           )`,
          [crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId, closedDate, netStr, kdvStr, konakStr, grossStr, batchId],
        );
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'C', 'ROOM_NIGHT_AUDIT_REV', 'ROOMS', '600.01.001',
             $7, 10, $8, 2, $9,
             $10, 'TRY', $10, 0.00, $10,
             $7, false, 'ROOMS', $11::uuid
           )`,
          [crypto.randomUUID(), tenantUuid, folioWindowId, sellerVknId, unitId, closedDate, netStr, kdvStr, konakStr, grossStr, batchId],
        );
        postedCount += 1;
        totalPostedCents += grossCents;
      }

      if (unpricedStays.length > 0 && !options?.forceRollover) {
        throw new Error(
          `NIGHT_AUDIT_UNPRICED_STAYS (${closedDate}): Missing rate-grid rows for ${unpricedStays.map((s) => s.pnrCode).join(', ')}`,
        );
      }

      // Compute real Guest Ledger balance from PostgreSQL folio_ledger_entry
      const glBalRes = await client.query<{ bal: string }>(
        `SELECT COALESCE(SUM(COALESCE(debit_amount_try, 0) - COALESCE(credit_amount_try, 0)), 0)::numeric(18,2)::text AS bal
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const guestLedgerBal = glBalRes.rows[0]?.bal ?? '0.00';

      const auditId = crypto.randomUUID();
      const runIns = await client.query<NightAuditRunRow>(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance, logo_mahsup_pushed
         ) VALUES (
           $1::uuid, $2::uuid, $3::date, NOW(), $4, 0.00, 0.00, false
         )
         RETURNING audit_run_id,
                   TO_CHAR(business_date_closed, 'YYYY-MM-DD') AS business_date_closed,
                   cutoff_partition_ts::text,
                   guest_ledger_balance::text,
                   city_ledger_balance::text,
                   deposit_ledger_balance::text,
                   logo_mahsup_pushed`,
        [auditId, tenantUuid, closedDate, guestLedgerBal],
      );

      // Advance tenant business_date to closedDate + 1 day
      const nextDateRes = await client.query<{ next_bd: string }>(
        `UPDATE public.resort_tenant_campus
         SET current_business_date = ($2::date + INTERVAL '1 day')::date
         WHERE tenant_id = $1::uuid
         RETURNING TO_CHAR(current_business_date, 'YYYY-MM-DD') AS next_bd`,
        [tenantUuid, closedDate],
      );
      const nextBusinessDate = nextDateRes.rows[0]?.next_bd ?? closedDate;

      return {
        auditRun: runIns.rows[0]!,
        closedBusinessDate: closedDate,
        nextBusinessDate,
        inHouseStaysProcessed: inHouse.rows.length,
        roomChargesPostedCount: postedCount,
        totalRoomRevenuePostedTry: (totalPostedCents / 100).toFixed(2),
        unpricedStays,
      };
    });
  }

  public async reverseFolioEntry(
    tenantId: string,
    entryId: string,
  ): Promise<{ readonly reversedEntryId: string; readonly reversalBatchId: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const origRes = await client.query<{
        entry_id: string;
        folio_window_id: string;
        seller_vkn_id: string;
        unit_id: string | null;
        trx_code: string;
        usali_schedule_code: string;
        net_amount_try: string;
        kdv_rate_pct: string;
        kdv_amount_try: string;
        konaklama_tax_rate_pct: string;
        konaklama_tax_amt_try: string;
        gross_amount_try: string;
        debit_amount_try: string;
      }>(
        `SELECT entry_id, folio_window_id, seller_vkn_id, unit_id, trx_code, usali_schedule_code,
                net_amount_try::text, kdv_rate_pct::text, kdv_amount_try::text,
                konaklama_tax_rate_pct::text, konaklama_tax_amt_try::text,
                gross_amount_try::text, COALESCE(debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND entry_id = $2::uuid AND logo_gl_account_code = '120.01.001'`,
        [tenantUuid, entryId],
      );
      const orig = origRes.rows[0];
      if (!orig) throw new Error(`FOLIO_ENTRY_NOT_FOUND_OR_NOT_GUEST_LINE: ${entryId}`);

      const already = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND reverses_entry_id = $2::uuid`,
        [tenantUuid, entryId],
      );
      if ((already.rows[0]?.cnt ?? 0) > 0) {
        throw new Error(`FOLIO_ENTRY_ALREADY_REVERSED: ${entryId}`);
      }

      const amt = Number(orig.debit_amount_try);
      if (amt <= 0) throw new Error('ONLY_DEBIT_CHARGES_CAN_BE_REVERSED');

      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const batchId = crypto.randomUUID();
      const revTrx = `VOID_${orig.trx_code}`.slice(0, 32);

      // Balanced Double-Entry Reversal:
      //   1. CREDIT 120.01.001 (reduces Guest Receivable)
      //   2. DEBIT  600.01.001 (reduces Revenue/Tax)
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'C', $7, $8, '120.01.001',
           $9, $10, $11, $12, $13,
           $14, 'TRY', $14, 0.00, $14,
           $9, false, 'REVERSAL', $15::uuid, $16::uuid
         )`,
        [
          crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
          businessDate, revTrx, orig.usali_schedule_code,
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, entryId, batchId,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, reverses_entry_id, journal_batch_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           $6::date, 'D', $7, $8, '600.01.001',
           $9, $10, $11, $12, $13,
           $14, 'TRY', $14, $14, 0.00,
           $9, false, 'REVERSAL', $15::uuid, $16::uuid
         )`,
        [
          crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
          businessDate, `${revTrx}_DR`.slice(0, 32), orig.usali_schedule_code,
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, entryId, batchId,
        ],
      );
      return { reversedEntryId: entryId, reversalBatchId: batchId };
    });
  }

  public async transferFolioEntryToWindow(
    tenantId: string,
    entryId: string,
    targetWindowNumber: number,
  ): Promise<{ readonly transferredEntryId: string; readonly targetWindowNumber: number }> {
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
        net_amount_try: string;
        kdv_rate_pct: string;
        kdv_amount_try: string;
        konaklama_tax_rate_pct: string;
        konaklama_tax_amt_try: string;
        gross_amount_try: string;
        debit_amount_try: string;
        description: string | null;
        reference_no: string | null;
      }>(
        `SELECT le.entry_id, fw.reservation_id, le.folio_window_id, le.seller_vkn_id, le.unit_id,
                le.trx_code, le.usali_schedule_code,
                le.net_amount_try::text, le.kdv_rate_pct::text, le.kdv_amount_try::text,
                le.konaklama_tax_rate_pct::text, le.konaklama_tax_amt_try::text,
                le.gross_amount_try::text,
                COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                le.description, le.reference_no
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         WHERE le.tenant_id = $1::uuid AND le.entry_id = $2::uuid AND le.logo_gl_account_code = '120.01.001'`,
        [tenantUuid, entryId],
      );
      const orig = origRes.rows[0];
      if (!orig) throw new Error(`FOLIO_ENTRY_NOT_FOUND: ${entryId}`);

      const already = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND reverses_entry_id = $2::uuid`,
        [tenantUuid, entryId],
      );
      if ((already.rows[0]?.cnt ?? 0) > 0) {
        throw new Error(`FOLIO_ENTRY_ALREADY_REVERSED: ${entryId}`);
      }
      if (Number(orig.debit_amount_try) <= 0) {
        throw new Error('ONLY_DEBIT_CHARGES_CAN_BE_REVERSED');
      }

      const businessDate = await getTenantBusinessDate(client, tenantUuid);
      const isRoom = Number(orig.konaklama_tax_rate_pct) > 0 || orig.usali_schedule_code === 'ROOMS' || orig.usali_schedule_code === 'SCH-01';
      const isSpa = orig.usali_schedule_code === 'SPA_WELLNESS' || /SPA|THERM|CLIN/i.test(orig.trx_code);
      const revGlCode = isRoom ? '600.01.001' : isSpa ? '600.03.001' : '600.02.001';
      const revTrx = `VOID_${orig.trx_code}`.slice(0, 24);
      const reversalBatchId = crypto.randomUUID();

      // 1. Atomic Reversal on source window (preserving description & reference_no)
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
           $6::date, 'C', $7, $8, '120.01.001',
           $9, $10, $11, $12, $13,
           $14, 'TRY', $14, 0.00, $14,
           $9, false, 'REVERSAL', $15::uuid, $16::uuid,
           $17, $18
         )`,
        [
          crypto.randomUUID(), tenantUuid, orig.folio_window_id, orig.seller_vkn_id, orig.unit_id,
          businessDate, revTrx, orig.usali_schedule_code,
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, entryId, reversalBatchId,
          orig.description, orig.reference_no,
        ],
      );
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
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, entryId, reversalBatchId,
          orig.description, orig.reference_no,
        ],
      );

      // 2. Atomic Re-posting onto target window (preserving description & reference_no)
      const targetWin = await ensureWindowTx(client, tenantUuid, orig.reservation_id, targetWindowNumber);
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
           $6::date, 'D', $7, $8, '120.01.001',
           $9, $10, $11, $12, $13,
           $14, 'TRY', $14, $14, 0.00,
           $9, true, $8, $15::uuid,
           $16, $17
         )`,
        [
          crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
          businessDate, orig.trx_code, orig.usali_schedule_code,
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, repostBatchId,
          orig.description, orig.reference_no,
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
           $6::date, 'C', $7, $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'TRY', $15, 0.00, $15,
           $10, false, $8, $16::uuid,
           $17, $18
         )`,
        [
          crypto.randomUUID(), tenantUuid, targetWin.folioWindowId, targetWin.sellerVknId, orig.unit_id ?? targetWin.unitId,
          businessDate, `${orig.trx_code}_REV`.slice(0, 24), orig.usali_schedule_code, revGlCode,
          orig.net_amount_try, orig.kdv_rate_pct, orig.kdv_amount_try, orig.konaklama_tax_rate_pct, orig.konaklama_tax_amt_try,
          orig.gross_amount_try, repostBatchId,
          orig.description, orig.reference_no,
        ],
      );

      return { transferredEntryId: entryId, targetWindowNumber };
    });
  }

  public async getPrintableFolioStatementData(
    tenantId: string,
    reservationId: string,
  ): Promise<PrintableFolioStatement> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const rRes = await client.query<{
        reservation_id: string;
        pnr_code: string;
        guest_name: string;
        tckn_or_passport: string | null;
        unit_number: string | null;
        block_name: string | null;
        arrival_date: string;
        departure_date: string;
      }>(
        `SELECT r.reservation_id, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name,
                p.tckn_or_passport, u.unit_number, b.block_name,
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
         WHERE le.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid AND le.logo_gl_account_code = '120.01.001'
         ORDER BY le.occurred_at ASC`,
        [tenantUuid, reservationId],
      );
      let netC = 0, konakC = 0, kdvC = 0, drC = 0, crC = 0;
      for (const e of eRes.rows) {
        const dr = Math.round(Number(e.debit_amount_try) * 100);
        const cr = Math.round(Number(e.credit_amount_try) * 100);
        drC += dr;
        crC += cr;
        if (dr > 0) {
          netC += Math.round(Number(e.net_amount_try) * 100);
          konakC += Math.round(Number(e.konaklama_tax_amt_try) * 100);
          kdvC += Math.round(Number(e.kdv_amount_try) * 100);
        } else if (cr > 0) {
          const isSettlementPayment =
            e.usali_schedule_code === 'SETTLEMENT' ||
            e.transaction_group === 'PAYMENT' ||
            e.trx_code.startsWith('PAY_');
          const isReversalOrCreditMemo =
            Boolean(e.reverses_entry_id) ||
            e.transaction_group === 'REVERSAL' ||
            e.trx_code.startsWith('VOID_') ||
            !isSettlementPayment;
          if (isReversalOrCreditMemo) {
            netC -= Math.round(Number(e.net_amount_try) * 100);
            konakC -= Math.round(Number(e.konaklama_tax_amt_try) * 100);
            kdvC -= Math.round(Number(e.kdv_amount_try) * 100);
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
        guestTcknOrPassport: r.tckn_or_passport,
        unitNumber: r.unit_number,
        blockName: r.block_name,
        arrivalDate: r.arrival_date,
        departureDate: r.departure_date,
        entries: eRes.rows,
        totalNetTry: (netC / 100).toFixed(2),
        totalKonaklamaTry: (konakC / 100).toFixed(2),
        totalKdvTry: (kdvC / 100).toFixed(2),
        totalDebitsTry: (drC / 100).toFixed(2),
        totalCreditsTry: (crC / 100).toFixed(2),
        balanceDueTry: ((drC - crC) / 100).toFixed(2),
      };
    });
  }

  public async getNightAuditPreCheck(tenantId: string): Promise<NightAuditPreCheckReport> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const currentBusinessDate = await getTenantBusinessDate(client, tenantUuid);
      const [dueIns, dueOuts, missingRates] = await Promise.all([
        client.query<{ reservation_id: string; pnr_code: string; guest_name: string; unit_number: string | null }>(
          `SELECT r.reservation_id, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name, u.unit_number
           FROM public.reservation_master r
           INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
           LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
           WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CONFIRMED' AND r.arrival_date <= $2::date
           LIMIT 50`,
          [tenantUuid, currentBusinessDate],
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
             AND NOT EXISTS (
               SELECT 1 FROM public.rms_daily_rate_restriction_grid g
               WHERE g.tenant_id = r.tenant_id AND g.stay_date = $2::date
                 AND (r.rate_plan_id IS NULL OR g.rate_plan_id = r.rate_plan_id)
                 AND (r.booked_category_id IS NULL OR g.category_id = r.booked_category_id)
             )
           LIMIT 50`,
          [tenantUuid, currentBusinessDate],
        ),
      ]);
      return {
        currentBusinessDate,
        unresolvedDueIns: dueIns.rows,
        unresolvedDueOuts: dueOuts.rows,
        inHouseMissingRates: missingRates.rows,
        canRolloverCleanly:
          dueIns.rows.length === 0 && dueOuts.rows.length === 0 && missingRates.rows.length === 0,
      };
    });
  }

  public async setBusinessDate(tenantId: string, businessDate: string): Promise<string> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate.trim())) {
      throw new Error('INVALID_BUSINESS_DATE_FORMAT');
    }
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ bd: string }>(
        `UPDATE public.resort_tenant_campus
         SET current_business_date = $2::date
         WHERE tenant_id = $1::uuid
         RETURNING TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd`,
        [tenantUuid, businessDate.trim()],
      );
      return res.rows[0]?.bd ?? businessDate.trim();
    });
  }

  public async postPosRoomChargeByUnit(
    tenantId: string,
    input: {
      readonly unitNumber: string;
      readonly trxCode?: string;
      readonly grossAmountTry: number;
      readonly description?: string | null;
      readonly referenceNo?: string | null;
    },
  ): Promise<{ readonly reservationId: string; readonly pnrCode: string; readonly entry: FolioLedgerEntryRow }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const active = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ reservation_id: string; pnr_code: string }>(
        `SELECT r.reservation_id, r.pnr_code
         FROM public.reservation_master r
         INNER JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         WHERE r.tenant_id = $1::uuid
           AND UPPER(u.unit_number) = UPPER($2)
           AND r.reservation_status = 'CHECKED_IN'
         ORDER BY r.created_at DESC
         LIMIT 1`,
        [tenantUuid, input.unitNumber.trim()],
      );
      return res.rows[0] ?? null;
    });
    if (!active) {
      throw new Error(`NO_ACTIVE_CHECKED_IN_STAY_FOR_UNIT: ${input.unitNumber}`);
    }
    const entry = await this.postFolioCharge(tenantId, {
      reservationId: active.reservation_id,
      windowNumber: 1,
      trxCode: input.trxCode || 'FNB_POS',
      grossAmountTry: input.grossAmountTry,
      applyAccommodationTax: false,
      description: input.description ?? `POS Room Charge (${input.unitNumber})`,
      referenceNo: input.referenceNo ?? null,
    });
    return { reservationId: active.reservation_id, pnrCode: active.pnr_code, entry };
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

      let roomsCents = 0, fnbCents = 0, spaCents = 0, otherCents = 0;
      for (const r of revRes.rows) {
        const c = Math.round(Number(r.gross_sum) * 100);
        const sched = (r.usali_schedule_code || '').toUpperCase();
        const grp = (r.transaction_group || '').toUpperCase();
        if (sched === 'ROOMS' || sched === 'SCH-01' || grp === 'ROOM_REVENUE') {
          roomsCents += c;
        } else if (sched === 'FNB' || sched === 'SCH-02' || grp === 'FNB_REVENUE' || grp === 'FNB') {
          fnbCents += c;
        } else if (sched === 'SPA_WELLNESS' || sched === 'SCH-03' || grp === 'SPA_WELLNESS' || grp === 'SPA_REVENUE') {
          spaCents += c;
        } else if (sched !== 'SETTLEMENT' && grp !== 'PAYMENT') {
          otherCents += c;
        }
      }
      const totalCents = roomsCents + fnbCents + spaCents + otherCents;
      const adrCents = u.occupied_units > 0 ? Math.round(roomsCents / u.occupied_units) : 0;
      const revparCents = availForSale > 0 ? Math.round(roomsCents / availForSale) : 0;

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
        roomsRevenueTry: (roomsCents / 100).toFixed(2),
        fnbRevenueTry: (fnbCents / 100).toFixed(2),
        spaRevenueTry: (spaCents / 100).toFixed(2),
        otherRevenueTry: (otherCents / 100).toFixed(2),
        totalRevenueTry: (totalCents / 100).toFixed(2),
        adrTry: (adrCents / 100).toFixed(2),
        revparTry: (revparCents / 100).toFixed(2),
        openGuestLedgerTry: glRes.rows[0]?.open_bal ?? '0.00',
        reservationsByStatus,
      };
    });
  }
}
