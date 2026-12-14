/**
 * @panoptesh/db — Canonical Folio Window & Double-Entry Ledger Repository
 * (`public.folio_window`, `public.folio_ledger_entry`)
 *
 * Posts real line-item double-entry batches sharing a `journal_batch_id` so the
 * PostgreSQL deferred constraint trigger `trg_folio_ledger_double_entry_balance`
 * enforces exact 0.00 TRY debit = credit balance at COMMIT (SQLSTATE `23514`).
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { normalizeCanonicalWindowPurpose } from '../tenant-context-resolver.js';

export interface FolioWindowRow {
  readonly folio_window_id: string;
  readonly tenant_id: string;
  readonly reservation_id: string | null;
  readonly window_number: number;
  readonly window_purpose: string;
  readonly seller_vkn_id: string;
  readonly payer_profile_id: string | null;
  readonly payer_cari_id: string | null;
  readonly window_status: string;
}

export interface FolioLedgerEntryRow {
  readonly entry_id: string;
  readonly tenant_id: string;
  readonly folio_window_id: string;
  readonly seller_vkn_id: string;
  readonly stay_id: string | null;
  readonly business_date: string;
  readonly entry_direction: 'D' | 'C';
  readonly trx_code: string;
  readonly usali_schedule_code: string;
  readonly logo_gl_account_code: string;
  readonly net_amount_try: string;
  readonly kdv_rate_pct: string;
  readonly kdv_amount_try: string;
  readonly konaklama_tax_rate_pct: string;
  readonly konaklama_tax_amt_try: string;
  readonly gross_amount_try: string;
  readonly fx_currency_code: string;
  readonly fx_amount: string;
  readonly tcmb_fx_rate: string;
  readonly journal_batch_id: string | null;
}

export interface EnsureFolioWindowInput {
  readonly folioWindowId?: string;
  readonly reservationId?: string | null;
  readonly windowNumber: number;
  readonly windowPurpose: string;
  readonly sellerVknId: string;
  readonly payerProfileId?: string | null;
  readonly payerCariId?: string | null;
  readonly windowStatus?: string;
}

export interface DoubleEntryLegInput {
  readonly entryId?: string;
  readonly folioWindowId: string;
  readonly sellerVknId: string;
  readonly stayId?: string | null;
  readonly unitId?: string | null;
  readonly businessDate: string;
  readonly entryDirection: 'D' | 'C';
  readonly trxCode: string;
  readonly usaliScheduleCode: string;
  readonly logoGlAccountCode: string;
  readonly isNonFiscalPassthrough?: boolean;
  readonly netAmountTry: string;
  readonly kdvRatePct?: string;
  readonly kdvAmountTry?: string;
  readonly konaklamaTaxRatePct?: string;
  readonly konaklamaTaxAmtTry?: string;
  readonly grossAmountTry: string;
  readonly fxCurrencyCode?: string;
  readonly fxAmount?: string;
  readonly tcmbFxRate?: string;
  readonly transactionGroup?: string;
  readonly isRevenue?: boolean;
  readonly isOperatingExpense?: boolean;
}

export class CanonicalFolioLedgerRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async ensureFolioWindow(
    tenantId: string,
    input: EnsureFolioWindowInput,
  ): Promise<FolioWindowRow> {
    const folioWindowId = input.folioWindowId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<FolioWindowRow>(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number,
           window_purpose, seller_vkn_id, payer_profile_id, payer_cari_id, window_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4,
           $5, $6::uuid, $7::uuid, $8::uuid, $9
         )
         ON CONFLICT (folio_window_id) DO UPDATE SET
           window_status = EXCLUDED.window_status
         RETURNING folio_window_id, tenant_id, reservation_id, window_number,
                   window_purpose, seller_vkn_id, payer_profile_id, payer_cari_id, window_status`,
        [
          folioWindowId,
          tenantId,
          input.reservationId ?? null,
          input.windowNumber,
          normalizeCanonicalWindowPurpose(input.windowPurpose, input.windowNumber),
          input.sellerVknId,
          input.payerProfileId ?? null,
          input.payerCariId ?? null,
          input.windowStatus ?? 'OPEN',
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to ensure folio_window ${folioWindowId}`);
      }
      return row;
    });
  }

  /**
   * Atomically inserts all legs of a journal batch under one `journal_batch_id`.
   * PostgreSQL's `trg_folio_ledger_double_entry_balance` verifies exact balance at COMMIT.
   */
  public async postJournalBatch(
    tenantId: string,
    legs: readonly DoubleEntryLegInput[],
    journalBatchId: string = crypto.randomUUID(),
  ): Promise<{ readonly journalBatchId: string; readonly entries: readonly FolioLedgerEntryRow[] }> {
    if (legs.length === 0) {
      throw new Error('postJournalBatch requires at least one ledger leg');
    }
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const inserted: FolioLedgerEntryRow[] = [];
      for (const leg of legs) {
        const entryId = leg.entryId ?? crypto.randomUUID();
        const debitTry = leg.entryDirection === 'D' ? leg.grossAmountTry : '0.00';
        const creditTry = leg.entryDirection === 'C' ? leg.grossAmountTry : '0.00';
        const res = await client.query<FolioLedgerEntryRow>(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, unit_id,
             business_date, occurred_at, entry_direction, trx_code, usali_schedule_code,
             logo_gl_account_code, is_non_fiscal_passthrough,
             net_amount_try, kdv_rate_pct, kdv_amount_try,
             konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
             fx_currency_code, fx_amount, tcmb_fx_rate,
             transaction_group, is_revenue, is_operating_expense,
             debit_amount_try, credit_amount_try, amount_net_try, journal_batch_id
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
             $7::date, NOW(), $8, $9, $10,
             $11, $12,
             $13::numeric, $14::numeric, $15::numeric,
             $16::numeric, $17::numeric, $18::numeric,
             $19, $20::numeric, $21::numeric,
             $22, $23, $24,
             $25::numeric, $26::numeric, $27::numeric, $28::uuid
           )
           RETURNING entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id,
                     business_date::text, entry_direction, trx_code, usali_schedule_code,
                     logo_gl_account_code, net_amount_try::text, kdv_rate_pct::text,
                     kdv_amount_try::text, konaklama_tax_rate_pct::text, konaklama_tax_amt_try::text,
                     gross_amount_try::text, fx_currency_code, fx_amount::text, tcmb_fx_rate::text,
                     journal_batch_id`,
          [
            entryId,
            tenantId,
            leg.folioWindowId,
            leg.sellerVknId,
            leg.stayId ?? null,
            leg.unitId ?? null,
            leg.businessDate,
            leg.entryDirection,
            leg.trxCode,
            leg.usaliScheduleCode,
            leg.logoGlAccountCode,
            leg.isNonFiscalPassthrough ?? false,
            leg.netAmountTry,
            leg.kdvRatePct ?? '0.00',
            leg.kdvAmountTry ?? '0.00',
            leg.konaklamaTaxRatePct ?? '0.00',
            leg.konaklamaTaxAmtTry ?? '0.00',
            leg.grossAmountTry,
            leg.fxCurrencyCode ?? 'TRY',
            leg.fxAmount ?? leg.grossAmountTry,
            leg.tcmbFxRate ?? '1.0000',
            leg.transactionGroup ?? 'FOLIO_POSTING',
            leg.isRevenue ?? (leg.entryDirection === 'C'),
            leg.isOperatingExpense ?? false,
            debitTry,
            creditTry,
            leg.netAmountTry,
            journalBatchId,
          ],
        );
        if (res.rows[0]) {
          inserted.push(res.rows[0]);
        }
      }
      return { journalBatchId, entries: inserted };
    });
  }

  public async listEntriesByWindow(
    tenantId: string,
    folioWindowId: string,
  ): Promise<FolioLedgerEntryRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<FolioLedgerEntryRow>(
        `SELECT entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id,
                business_date::text, entry_direction, trx_code, usali_schedule_code,
                logo_gl_account_code, net_amount_try::text, kdv_rate_pct::text,
                kdv_amount_try::text, konaklama_tax_rate_pct::text, konaklama_tax_amt_try::text,
                gross_amount_try::text, fx_currency_code, fx_amount::text, tcmb_fx_rate::text,
                journal_batch_id
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid
         ORDER BY occurred_at ASC`,
        [tenantId, folioWindowId],
      );
      return res.rows;
    });
  }
}
