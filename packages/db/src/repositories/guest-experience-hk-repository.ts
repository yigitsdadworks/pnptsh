/**
 * @panoptesh/db — Canonical Guest Experience & Housekeeping Custody Repository
 * (`public.laundry_batch_and_valet_order`, `public.hk_demirbas_and_loan_custody`, `public.lost_and_found_item`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface LaundryOrderRow {
  readonly laundry_id: string;
  readonly tenant_id: string;
  readonly batch_type: string;
  readonly guest_stay_id: string | null;
  readonly express_surcharge_apply: boolean;
}

export interface LoanCustodyRow {
  readonly audit_custody_id: string;
  readonly tenant_id: string;
  readonly unit_id: string;
  readonly record_type: string;
  readonly loan_item_barcode: string | null;
}

export class CanonicalGuestExperienceHkRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async createLaundryOrder(
    tenantId: string,
    input: {
      readonly laundryId?: string;
      readonly batchType: string;
      readonly soiledWeightKg?: string | null;
      readonly guestStayId?: string | null;
      readonly expressSurchargeApply: boolean;
    },
  ): Promise<LaundryOrderRow> {
    const laundryId = input.laundryId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<LaundryOrderRow>(
        `INSERT INTO public.laundry_batch_and_valet_order (
           laundry_id, tenant_id, batch_type, soiled_weight_kg,
           guest_stay_id, express_surcharge_apply
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::numeric,
           $5::uuid, $6
         )
         RETURNING laundry_id, tenant_id, batch_type, guest_stay_id, express_surcharge_apply`,
        [
          laundryId,
          tenantId,
          input.batchType,
          input.soiledWeightKg ?? null,
          input.guestStayId ?? null,
          input.expressSurchargeApply,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist laundry_batch_and_valet_order ${laundryId}`);
      return row;
    });
  }

  public async logLoanItemCustody(
    tenantId: string,
    input: {
      readonly auditCustodyId?: string;
      readonly sellerVknId?: string | null;
      readonly unitId: string;
      readonly reservationId?: string | null;
      readonly recordType: string;
      readonly loanItemBarcode: string;
    },
  ): Promise<LoanCustodyRow> {
    const auditCustodyId = input.auditCustodyId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<LoanCustodyRow>(
        `INSERT INTO public.hk_demirbas_and_loan_custody (
           audit_custody_id, tenant_id, seller_vkn_id, unit_id,
           reservation_id, record_type, loan_item_barcode
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::uuid, $6, $7
         )
         RETURNING audit_custody_id, tenant_id, unit_id, record_type, loan_item_barcode`,
        [
          auditCustodyId,
          tenantId,
          input.sellerVknId ?? null,
          input.unitId,
          input.reservationId ?? null,
          input.recordType,
          input.loanItemBarcode,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist hk_demirbas_and_loan_custody ${auditCustodyId}`);
      return row;
    });
  }

  public async listLoanCustody(tenantId: string, limit = 50): Promise<LoanCustodyRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<LoanCustodyRow>(
        `SELECT audit_custody_id, tenant_id, unit_id, record_type, loan_item_barcode
           FROM public.hk_demirbas_and_loan_custody
          WHERE tenant_id = $1::uuid
          LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
