/**
 * @panoptesh/db — Canonical HR, Security & Safe-Deposit Custody Repository
 * (`public.hr_leave_accrual_and_request`, `public.master_key_custody_audit`, `public.safe_deposit_box_custody`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface SafeDepositCustodyRow {
  readonly safe_custody_id: string;
  readonly tenant_id: string;
  readonly safe_box_number: string;
  readonly stay_id: string;
  readonly checkout_hold_active: boolean;
}

export class CanonicalHrSecurityB2bRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async assignSafeDepositBox(
    tenantId: string,
    input: {
      readonly safeCustodyId?: string;
      readonly safeBoxNumber: string;
      readonly stayId: string;
      readonly checkoutHoldActive?: boolean;
    },
  ): Promise<SafeDepositCustodyRow> {
    const safeCustodyId = input.safeCustodyId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<SafeDepositCustodyRow>(
        `INSERT INTO public.safe_deposit_box_custody (
           safe_custody_id, tenant_id, safe_box_number, stay_id,
           dual_key_issued_at, checkout_hold_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid,
           NOW(), $5
         )
         ON CONFLICT (safe_custody_id) DO UPDATE SET
           checkout_hold_active = EXCLUDED.checkout_hold_active
         RETURNING safe_custody_id, tenant_id, safe_box_number, stay_id, checkout_hold_active`,
        [
          safeCustodyId,
          tenantId,
          input.safeBoxNumber,
          input.stayId,
          input.checkoutHoldActive ?? true,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist safe_deposit_box_custody ${safeCustodyId}`);
      return row;
    });
  }

  public async listMasterKeyAudits(
    tenantId: string,
    limit = 100,
  ): Promise<Array<{ key_custody_id: string; kale_master_card_uid: string; building_floor_scope: string }>> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        key_custody_id: string;
        kale_master_card_uid: string;
        building_floor_scope: string;
      }>(
        `SELECT key_custody_id, kale_master_card_uid, building_floor_scope
         FROM public.master_key_custody_audit
         WHERE tenant_id = $1::uuid
         ORDER BY valid_shift_from DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
