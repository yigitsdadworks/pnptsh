/**
 * @panoptesh/db — Canonical Night Audit & Trial Balance Repository
 * (`public.night_audit_run_log`, `public.folio_ledger_entry`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface NightAuditRunRow {
  readonly audit_run_id: string;
  readonly tenant_id: string;
  readonly business_date_closed: string;
  readonly cutoff_partition_ts: string;
  readonly guest_ledger_balance: string;
  readonly city_ledger_balance: string;
  readonly deposit_ledger_balance: string;
  readonly income_auditor_user_id: string | null;
  readonly logo_mahsup_pushed: boolean;
}

export interface LiveTrialBalanceSnapshot {
  readonly businessDate: string;
  readonly entryCount: number;
  readonly totalDebitsTry: string;
  readonly totalCreditsTry: string;
  readonly netImbalanceTry: string;
  readonly isBalanced: boolean;
}

export interface RecordNightAuditRolloverInput {
  readonly auditRunId?: string;
  readonly businessDateClosed: string;
  readonly guestLedgerBalance: string;
  readonly cityLedgerBalance: string;
  readonly depositLedgerBalance: string;
  readonly incomeAuditorUserId?: string | null;
  readonly logoMahsupPushed?: boolean;
}

export class CanonicalNightAuditRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async queryTrialBalanceForDate(
    tenantId: string,
    businessDate: string,
  ): Promise<LiveTrialBalanceSnapshot> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        entry_count: string;
        total_debits_try: string;
        total_credits_try: string;
        net_imbalance_try: string;
      }>(
        `SELECT COUNT(*)::text AS entry_count,
                COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE 0 END), 0)::numeric(18,2)::text AS total_debits_try,
                COALESCE(SUM(CASE WHEN entry_direction = 'C' THEN gross_amount_try ELSE 0 END), 0)::numeric(18,2)::text AS total_credits_try,
                COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE -gross_amount_try END), 0)::numeric(18,2)::text AS net_imbalance_try
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND business_date = $2::date`,
        [tenantId, businessDate],
      );
      const row = res.rows[0];
      const entryCount = Number(row?.entry_count ?? '0');
      const netImbalanceTry = row?.net_imbalance_try ?? '0.00';
      return {
        businessDate,
        entryCount,
        totalDebitsTry: row?.total_debits_try ?? '0.00',
        totalCreditsTry: row?.total_credits_try ?? '0.00',
        netImbalanceTry,
        isBalanced: entryCount > 0 && (netImbalanceTry === '0.00' || netImbalanceTry === '-0.00'),
      };
    });
  }

  public async recordNightAuditRollover(
    tenantId: string,
    input: RecordNightAuditRolloverInput,
  ): Promise<NightAuditRunRow> {
    const auditRunId = input.auditRunId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<NightAuditRunRow>(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance,
           income_auditor_user_id, income_audit_signed_at, logo_mahsup_pushed
         ) VALUES (
           $1::uuid, $2::uuid, $3::date, NOW(),
           $4::numeric, $5::numeric, $6::numeric,
           $7::uuid, NOW(), $8
         )
         ON CONFLICT (audit_run_id) DO UPDATE SET
           guest_ledger_balance = EXCLUDED.guest_ledger_balance,
           city_ledger_balance = EXCLUDED.city_ledger_balance,
           deposit_ledger_balance = EXCLUDED.deposit_ledger_balance,
           logo_mahsup_pushed = EXCLUDED.logo_mahsup_pushed
         RETURNING audit_run_id, tenant_id, business_date_closed::text, cutoff_partition_ts::text,
                   guest_ledger_balance::text, city_ledger_balance::text, deposit_ledger_balance::text,
                   income_auditor_user_id, logo_mahsup_pushed`,
        [
          auditRunId,
          tenantId,
          input.businessDateClosed,
          input.guestLedgerBalance,
          input.cityLedgerBalance,
          input.depositLedgerBalance,
          input.incomeAuditorUserId ?? null,
          input.logoMahsupPushed ?? false,
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to persist night_audit_run_log ${auditRunId}`);
      }
      return row;
    });
  }

  public async listNightAuditRuns(
    tenantId: string,
    limit = 30,
  ): Promise<NightAuditRunRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<NightAuditRunRow>(
        `SELECT audit_run_id, tenant_id, business_date_closed::text, cutoff_partition_ts::text,
                guest_ledger_balance::text, city_ledger_balance::text, deposit_ledger_balance::text,
                income_auditor_user_id, logo_mahsup_pushed
         FROM public.night_audit_run_log
         WHERE tenant_id = $1::uuid
         ORDER BY business_date_closed DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
