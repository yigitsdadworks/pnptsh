/**
 * @panoptesh/db — Canonical Revenue, Pricing, B2B & Banquet Repository
 * (`public.cancellation_deposit_policy`, `public.rms_rate_plan`, `public.banquet_event_order_beo`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface CancellationPolicyRow {
  readonly policy_id: string;
  readonly tenant_id: string;
  readonly policy_code: string;
  readonly deposit_pct_at_booking: string;
  readonly free_cancel_days_before: number;
  readonly late_cancel_penalty_type: string;
  readonly late_cancel_penalty_val: string;
}

export interface RatePlanRow {
  readonly rate_plan_id: string;
  readonly tenant_id: string;
  readonly rate_plan_code: string;
  readonly currency_code: string;
  readonly derived_offset_pct: string;
  readonly is_day_use_gunubirlik: boolean;
}

export interface BanquetBeoRow {
  readonly beo_id: string;
  readonly tenant_id: string;
  readonly beo_number: string;
  readonly expected_pax: number;
  readonly actual_counted_pax: number | null;
  readonly ddr_per_person_rate: string;
}

export class CanonicalRevenueB2bBanquetRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async upsertCancellationPolicy(
    tenantId: string,
    input: {
      readonly policyId?: string;
      readonly policyCode: string;
      readonly depositPctAtBooking: string;
      readonly balanceDueDaysBefore: number;
      readonly freeCancelDaysBefore: number;
      readonly lateCancelPenaltyType: string;
      readonly lateCancelPenaltyVal: string;
    },
  ): Promise<CancellationPolicyRow> {
    const policyId = input.policyId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<CancellationPolicyRow>(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, deposit_pct_at_booking,
           balance_due_days_before, free_cancel_days_before,
           late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::numeric,
           $5, $6, $7, $8::numeric
         )
         ON CONFLICT (policy_id) DO UPDATE SET
           deposit_pct_at_booking = EXCLUDED.deposit_pct_at_booking,
           free_cancel_days_before = EXCLUDED.free_cancel_days_before
         RETURNING policy_id, tenant_id, policy_code, deposit_pct_at_booking::text,
                   free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val::text`,
        [
          policyId,
          tenantId,
          input.policyCode,
          input.depositPctAtBooking,
          input.balanceDueDaysBefore,
          input.freeCancelDaysBefore,
          input.lateCancelPenaltyType,
          input.lateCancelPenaltyVal,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist cancellation_deposit_policy ${input.policyCode}`);
      return row;
    });
  }

  public async listRatePlans(tenantId: string, limit = 100): Promise<RatePlanRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<RatePlanRow>(
        `SELECT rate_plan_id, tenant_id, rate_plan_code, currency_code,
                derived_offset_pct::text, is_day_use_gunubirlik
         FROM public.rms_rate_plan
         WHERE tenant_id = $1::uuid
         ORDER BY rate_plan_code ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async listBanquetEventOrders(tenantId: string, limit = 100): Promise<BanquetBeoRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<BanquetBeoRow>(
        `SELECT beo_id, tenant_id, beo_number, expected_pax,
                actual_counted_pax, ddr_per_person_rate::text
         FROM public.banquet_event_order_beo
         WHERE tenant_id = $1::uuid
         ORDER BY event_start_ts DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
