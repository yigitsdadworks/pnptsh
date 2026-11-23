/**
 * @panoptesh/db — Canonical Transactional Outbox Repository
 * (`public.integration_transactional_outbox`)
 *
 * Implements atomic `FOR UPDATE SKIP LOCKED` batch claiming for horizontal
 * statutory integration workers (GİB UBL-TR, Logo REST, KBS SOAP, SANTSG OTA).
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface OutboxEventRow {
  readonly outbox_id: string;
  readonly tenant_id: string;
  readonly seller_vkn_id: string | null;
  readonly target_system: string;
  readonly idempotency_key: string;
  readonly payload_jsonb: Record<string, unknown>;
  readonly delivery_status: string;
  readonly retry_count: number;
  readonly next_retry_at: string;
  readonly last_error_detail: string | null;
  readonly created_at: string;
}

export class CanonicalOutboxRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async enqueue(
    tenantId: string,
    input: {
      readonly outboxId?: string;
      readonly sellerVknId?: string | null;
      readonly targetSystem: string;
      readonly idempotencyKey: string;
      readonly payload: Record<string, unknown>;
    },
  ): Promise<OutboxEventRow> {
    const outboxId = input.outboxId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<OutboxEventRow>(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status, retry_count, next_retry_at, created_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, $5,
           $6::jsonb, 'PENDING', 0, NOW(), NOW()
         )
         ON CONFLICT (outbox_id) DO UPDATE SET
           payload_jsonb = EXCLUDED.payload_jsonb
         RETURNING outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                   payload_jsonb, delivery_status, retry_count, next_retry_at::text,
                   last_error_detail, created_at::text`,
        [
          outboxId,
          tenantId,
          input.sellerVknId ?? null,
          input.targetSystem,
          input.idempotencyKey,
          JSON.stringify(input.payload),
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to enqueue outbox event ${outboxId}`);
      return row;
    });
  }

  /**
   * Atomically claims up to `batchSize` pending rows using `FOR UPDATE SKIP LOCKED`
   * and transitions them to `IN_FLIGHT` within the same tenant transaction.
   */
  public async claimPendingBatch(
    tenantId: string,
    batchSize = 25,
  ): Promise<OutboxEventRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<OutboxEventRow>(
        `WITH claimed AS (
           SELECT outbox_id
           FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid
             AND delivery_status IN ('PENDING', 'RETRY_SCHEDULED')
             AND next_retry_at <= NOW()
           ORDER BY created_at ASC
           LIMIT $2
           FOR UPDATE SKIP LOCKED
         )
         UPDATE public.integration_transactional_outbox o
         SET delivery_status = 'IN_FLIGHT'
         FROM claimed
         WHERE o.outbox_id = claimed.outbox_id
         RETURNING o.outbox_id, o.tenant_id, o.seller_vkn_id, o.target_system, o.idempotency_key,
                   o.payload_jsonb, o.delivery_status, o.retry_count, o.next_retry_at::text,
                   o.last_error_detail, o.created_at::text`,
        [tenantId, batchSize],
      );
      return res.rows;
    });
  }

  public async markPublished(
    tenantId: string,
    outboxId: string,
  ): Promise<OutboxEventRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<OutboxEventRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'DELIVERED',
             last_error_detail = NULL
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid
         RETURNING outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                   payload_jsonb, delivery_status, retry_count, next_retry_at::text,
                   last_error_detail, created_at::text`,
        [tenantId, outboxId],
      );
      return res.rows[0] ?? null;
    });
  }

  public async scheduleRetry(
    tenantId: string,
    outboxId: string,
    errorDetail: string,
    backoffSeconds = 60,
  ): Promise<OutboxEventRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<OutboxEventRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = CASE WHEN retry_count + 1 >= 5 THEN 'DLQ_MANUAL_REVIEW' ELSE 'RETRY_SCHEDULED' END,
             retry_count = retry_count + 1,
             next_retry_at = NOW() + ($4::int * INTERVAL '1 second'),
             last_error_detail = $3
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid
         RETURNING outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                   payload_jsonb, delivery_status, retry_count, next_retry_at::text,
                   last_error_detail, created_at::text`,
        [tenantId, outboxId, errorDetail, backoffSeconds],
      );
      return res.rows[0] ?? null;
    });
  }

  public async listRecentOutbox(tenantId: string, limit = 50): Promise<OutboxEventRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<OutboxEventRow>(
        `SELECT outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                payload_jsonb, delivery_status, retry_count, next_retry_at::text,
                last_error_detail, created_at::text
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
          ORDER BY created_at DESC
          LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
