/**
 * @panoptesh/db — Tenant-Scoped Cross-Lambda Realtime Event Outbox Repository
 *
 * Backs cross-instance SSE fan-out via `public.realtime_event_outbox` (with Forced RLS)
 * and PostgreSQL `NOTIFY panoptesh_realtime_events`. Topics are strictly prefixed by
 * canonical `tenantUuid` (`${tenantUuid}:${topic}`) so cross-tenant leakage is impossible.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeTenantUuid(tenantId: string): string {
  const trimmed = tenantId.trim();
  if (!trimmed) {
    throw new Error('TENANT_ID_REQUIRED_FOR_REALTIME_OUTBOX');
  }
  if (UUID_RE.test(trimmed)) return trimmed.toLowerCase();
  return toDeterministicUuid('tenant', trimmed);
}

/**
 * Formats a strictly tenant-scoped SSE topic (`${tenantUuid}:${topic}`).
 * Idempotent if already prefixed with `${tenantUuid}:`.
 */
export function buildTenantScopedSseTopic(tenantId: string, topic = 'god-view-telemetry'): string {
  const tenantUuid = normalizeTenantUuid(tenantId);
  const rawTopic = (topic || 'god-view-telemetry').trim() || 'god-view-telemetry';
  const prefix = `${tenantUuid}:`;
  const cleanTopic = rawTopic.startsWith(prefix) ? rawTopic.slice(prefix.length) : rawTopic;
  return `${prefix}${cleanTopic || 'god-view-telemetry'}`.slice(0, 160);
}

export interface RealtimeOutboxEventRow {
  readonly event_seq_id: string;
  readonly event_id: string;
  readonly tenant_id: string;
  readonly topic: string;
  readonly event_name: string;
  readonly payload_jsonb: Record<string, unknown>;
  readonly created_at: string;
}

export class RealtimeOutboxRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async publishEvent(
    tenantId: string,
    input: {
      readonly topic?: string;
      readonly eventName: string;
      readonly payload: Record<string, unknown> | unknown;
      readonly eventId?: string;
    },
  ): Promise<RealtimeOutboxEventRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const scopedTopic = buildTenantScopedSseTopic(tenantUuid, input.topic ?? 'god-view-telemetry');
    const eventName = (input.eventName || 'STATE_MUTATED').trim().slice(0, 96);
    const eventId =
      input.eventId && UUID_RE.test(input.eventId.trim())
        ? input.eventId.trim().toLowerCase()
        : crypto.randomUUID();
    const safePayload =
      input.payload && typeof input.payload === 'object' && !Array.isArray(input.payload)
        ? { ...(input.payload as Record<string, unknown>), tenantUuid }
        : { data: input.payload, tenantUuid };

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<RealtimeOutboxEventRow>(
        `INSERT INTO public.realtime_event_outbox (
           event_id, tenant_id, topic, event_name, payload_jsonb
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5::jsonb
         )
         RETURNING event_seq_id::text, event_id::text, tenant_id::text, topic, event_name, payload_jsonb, created_at::text`,
        [eventId, tenantUuid, scopedTopic, eventName, JSON.stringify(safePayload)],
      );
      return res.rows[0]!;
    });
  }

  public async pollEventsSince(
    tenantId: string,
    options?: {
      readonly topic?: string;
      readonly afterSeqId?: number | string;
      readonly lastEventId?: string;
      readonly limit?: number;
    },
  ): Promise<{ readonly rows: RealtimeOutboxEventRow[]; readonly latestSeqId: number }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const rawTopic = (options?.topic ?? 'god-view-telemetry').trim() || 'god-view-telemetry';
    const scopedTopic = buildTenantScopedSseTopic(tenantUuid, rawTopic);
    const allTopic = buildTenantScopedSseTopic(tenantUuid, 'all');
    const isWildcardAll = rawTopic === 'all' || scopedTopic === allTopic;
    const safeLimit = Math.min(Math.max(1, Math.trunc(options?.limit ?? 100)), 500);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let afterSeq = Number(options?.afterSeqId ?? 0);
      if (!Number.isFinite(afterSeq) || afterSeq < 0) afterSeq = 0;

      if (afterSeq === 0 && options?.lastEventId) {
        const rawLast = options.lastEventId.trim();
        if (/^\d+$/.test(rawLast)) {
          afterSeq = Number(rawLast);
        } else if (UUID_RE.test(rawLast)) {
          const seqLookup = await client.query<{ event_seq_id: string }>(
            `SELECT event_seq_id::text
               FROM public.realtime_event_outbox
              WHERE tenant_id = $1::uuid AND event_id = $2::uuid
              LIMIT 1`,
            [tenantUuid, rawLast.toLowerCase()],
          );
          if (seqLookup.rows[0]) {
            afterSeq = Number(seqLookup.rows[0].event_seq_id);
          }
        }
      }

      const params: unknown[] = [tenantUuid, afterSeq];
      let topicClause = '';
      if (!isWildcardAll) {
        params.push(scopedTopic, allTopic);
        topicClause = `AND (topic = $3 OR topic = $4)`;
      }
      params.push(safeLimit);

      const res = await client.query<RealtimeOutboxEventRow>(
        `SELECT event_seq_id::text, event_id::text, tenant_id::text, topic, event_name, payload_jsonb, created_at::text
           FROM public.realtime_event_outbox
          WHERE tenant_id = $1::uuid
            AND event_seq_id > $2::bigint
            ${topicClause}
          ORDER BY event_seq_id ASC
          LIMIT $${params.length}`,
        params,
      );

      let latestSeqId = afterSeq;
      for (const row of res.rows) {
        const s = Number(row.event_seq_id);
        if (Number.isFinite(s) && s > latestSeqId) latestSeqId = s;
      }
      return { rows: res.rows, latestSeqId };
    });
  }
}
