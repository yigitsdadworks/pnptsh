/**
 * @panoptesh/db — Canonical Timeshare & Promissory Senet Repository
 * (`public.timeshare_deed_contract`, `public.promissory_senet_note`)
 */

import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface TimeshareContractRow {
  readonly ts_contract_id: string;
  readonly tenant_id: string;
  readonly contract_no: string;
  readonly unit_id: string;
  readonly buyer_profile_id: string;
  readonly total_contract_price: string;
  readonly cooling_off_ends_at: string;
  readonly contract_status: string;
}

export interface PromissorySenetRow {
  readonly senet_id: string;
  readonly tenant_id: string;
  readonly ts_contract_id: string;
  readonly installment_seq_no: number;
  readonly due_date: string;
  readonly amount_try: string;
  readonly custody_status: string;
}

export class CanonicalTimeshareRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listContracts(
    tenantId: string,
    limit = 100,
  ): Promise<TimeshareContractRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<TimeshareContractRow>(
        `SELECT ts_contract_id, tenant_id, contract_no, unit_id, buyer_profile_id,
                total_contract_price::text, cooling_off_ends_at::text, contract_status
         FROM public.timeshare_deed_contract
         WHERE tenant_id = $1::uuid
         ORDER BY signed_at DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async updateContractStatus(
    tenantId: string,
    tsContractId: string,
    contractStatus: string,
  ): Promise<TimeshareContractRow | null> {
    const nextStatus = String(contractStatus ?? '').trim();
    if (!nextStatus) {
      const err = new Error(
        'TIMESHARE_CONTRACT_STATUS_REQUIRED: contractStatus must be provided explicitly.',
      ) as Error & { code?: string; statusCode?: number };
      err.code = 'TIMESHARE_CONTRACT_STATUS_REQUIRED';
      err.statusCode = 422;
      throw err;
    }
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const currentRes = await client.query<{ contract_status: string }>(
        `SELECT contract_status
         FROM public.timeshare_deed_contract
         WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
         FOR UPDATE`,
        [tenantId, tsContractId],
      );
      const current = currentRes.rows[0];
      if (!current) {
        return null;
      }
      if (current.contract_status === 'CAYMA_RESCINDED' && nextStatus !== 'CAYMA_RESCINDED') {
        const err = new Error(
          `TKHK6502_CONTRACT_RESCINDED_IMMUTABLE: rescinded contract cannot leave CAYMA_RESCINDED (contract_id=${tsContractId}, attempted_status=${nextStatus})`,
        ) as Error & { code?: string; statusCode?: number };
        err.code = 'TKHK6502_CONTRACT_RESCINDED_IMMUTABLE';
        err.statusCode = 409;
        throw err;
      }
      const res = await client.query<TimeshareContractRow>(
        `UPDATE public.timeshare_deed_contract
         SET contract_status = $3
         WHERE tenant_id = $1::uuid
           AND ts_contract_id = $2::uuid
           AND (contract_status <> 'CAYMA_RESCINDED' OR $3 = 'CAYMA_RESCINDED')
         RETURNING ts_contract_id, tenant_id, contract_no, unit_id, buyer_profile_id,
                   total_contract_price::text, cooling_off_ends_at::text, contract_status`,
        [tenantId, tsContractId, nextStatus],
      );
      return res.rows[0] ?? null;
    });
  }

  public async listSenetNotes(
    tenantId: string,
    limit = 200,
  ): Promise<PromissorySenetRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PromissorySenetRow>(
        `SELECT senet_id, tenant_id, ts_contract_id, installment_seq_no,
                due_date::text, amount_try::text, custody_status
         FROM public.promissory_senet_note
         WHERE tenant_id = $1::uuid
         ORDER BY due_date ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async updateSenetCustodyStatus(
    tenantId: string,
    senetId: string,
    custodyStatus: string,
  ): Promise<PromissorySenetRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PromissorySenetRow>(
        `UPDATE public.promissory_senet_note
         SET custody_status = $3
         WHERE tenant_id = $1::uuid AND senet_id = $2::uuid
         RETURNING senet_id, tenant_id, ts_contract_id, installment_seq_no,
                   due_date::text, amount_try::text, custody_status`,
        [tenantId, senetId, custodyStatus],
      );
      return res.rows[0] ?? null;
    });
  }
}
