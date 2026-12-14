/**
 * Wave-7 Sprint 06 — Outbox Lease Ownership, Time Budget & Append-Only Revision Log
 *
 * Zero-mock live PostgreSQL 17.11 integration tests covering:
 * 1. Lease lost (stale KBS/LOGO_REST lease transitions to UNCERTAIN_DELIVERY;
 *    batch 1 Phase 3 reports leaseLost: 1 and does not overwrite UNCERTAIN_DELIVERY;
 *    resolveOutboxFinalStatus CONFIRMED_FINAL & REQUEUE).
 * 2. Time budget / deadlineAtMs (1 of 3 dispatched, 2 deferredByDeadline back to
 *    PENDING with locked_by IS NULL and delivery_attempt_count unchanged).
 * 3. No hot row (concurrent tenant writes & FOR UPDATE on resort_tenant_campus do
 *    not block each other; commits complete in < 1000 ms).
 * 4. Tenant revision isolation (MAX(rev_id) for tenant A increases on tenant A write
 *    and is unchanged on tenant B write).
 */

import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DynamicDomainTableRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  type StatutoryOutboxTransport,
} from '../index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function makeDeferred<T = void>() {
  let resolve!: (val: T | PromiseLike<T>) => void;
  let reject!: (err?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Wave-7 Sprint 06: Outbox Lease Ownership, Time Budget & Tenant Revision Event Log', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 10 });
  const hub = new ExternalIntegrationHubRepository(driver);
  const dynamicRepo = new DynamicDomainTableRepository(driver);

  const tenantIdA = crypto.randomUUID();
  const tenantIdB = crypto.randomUUID();
  const sufA = tenantIdA.slice(0, 8);
  const sufB = tenantIdB.slice(0, 8);

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES
           ($1::uuid, $2, 'W7S06 Campus A', '2026-12-14'::date),
           ($3::uuid, $4, 'W7S06 Campus B', '2026-12-14'::date)`,
        [tenantIdA, `W7S06A_${sufA}`, tenantIdB, `W7S06B_${sufB}`],
      );
    });
  });

  afterAll(async () => {
    await driver
      .withTransaction(async (client) => {
        await client.query(`DELETE FROM public.tenant_revision_event WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantIdA,
          tenantIdB,
        ]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantIdA,
          tenantIdB,
        ]);
      })
      .catch(() => {});
    await driver.close();
  });

  it('W7-06.8 #1: stale statutory lease transitions to UNCERTAIN_DELIVERY, batch 1 reports leaseLost: 1 without overwriting, and resolveOutboxFinalStatus works', async () => {
    const outboxId = crypto.randomUUID();
    const kbsPayload = {
      facilityCode: '149981',
      eventType: 'CIKIS',
      eventTimestampIso: '2026-12-14T10:00:00Z',
      pnrCode: `PNR-${sufA}`,
      roomNumber: '101',
      guestFirstName: 'Ayse',
      guestLastName: 'Yilmaz',
      citizenshipCountry: 'TR',
      tcknOrPassport: '10000000146',
      birthDate: '1990-05-15',
      gender: 'F',
      arrivalDate: '2026-12-14',
      departureDate: '2026-12-16',
    };

    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb,
           delivery_status, retry_count, next_retry_at
         ) VALUES (
           $1::uuid, $2::uuid, 'KBS_POLIS', $3, $4::jsonb,
           'PENDING', 0, NOW() - INTERVAL '1 minute'
         )`,
        [outboxId, tenantIdA, `W7S06-KBS-${sufA}`, JSON.stringify(kbsPayload)],
      );
    });

    const batch1Entered = makeDeferred<void>();
    const releaseBatch1 = makeDeferred<void>();

    const blockingTransport: StatutoryOutboxTransport = {
      async dispatch() {
        batch1Entered.resolve();
        await releaseBatch1.promise;
        return { ok: true, ackRef: 'KBS-LATE-ACK-001' };
      },
    };

    // Start batch 1 — it claims the row (IN_FLIGHT + locked_by) and blocks in Phase 2
    const batch1Promise = hub.dispatchStatutoryOutboxBatch(tenantIdA, {
      targetSystems: ['KBS_POLIS'],
      transport: blockingTransport,
      limit: 5,
    });

    await batch1Entered.promise;

    // Simulate lease expiry (> 5 minutes old) while batch 1 is still blocked in Phase 2
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      const checkBefore = await client.query<{
        delivery_status: string;
        locked_by: string | null;
        delivery_attempt_count: number;
      }>(
        `SELECT delivery_status, locked_by::text, delivery_attempt_count
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantIdA, outboxId],
      );
      expect(checkBefore.rows[0]?.delivery_status).toBe('IN_FLIGHT');
      expect(checkBefore.rows[0]?.locked_by).toBeTruthy();
      expect(checkBefore.rows[0]?.delivery_attempt_count).toBe(1);

      await client.query(
        `UPDATE public.integration_transactional_outbox
         SET locked_at = NOW() - INTERVAL '6 minutes'
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantIdA, outboxId],
      );
    });

    // Run batch 2 — stale KBS row must become UNCERTAIN_DELIVERY and must NOT be dispatched
    let batch2DispatchCalls = 0;
    const batch2Transport: StatutoryOutboxTransport = {
      async dispatch() {
        batch2DispatchCalls += 1;
        return { ok: true, ackRef: 'SHOULD-NOT-DISPATCH' };
      },
    };

    const batch2Result = await hub.dispatchStatutoryOutboxBatch(tenantIdA, {
      targetSystems: ['KBS_POLIS'],
      transport: batch2Transport,
      limit: 5,
    });
    expect(batch2DispatchCalls).toBe(0);
    expect(batch2Result.processed).toBe(0);

    // Verify DB state is UNCERTAIN_DELIVERY
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      const rowRes = await client.query<{
        delivery_status: string;
        locked_at: string | null;
        locked_by: string | null;
        last_error_detail: string | null;
      }>(
        `SELECT delivery_status, locked_at::text, locked_by::text, last_error_detail
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantIdA, outboxId],
      );
      expect(rowRes.rows[0]?.delivery_status).toBe('UNCERTAIN_DELIVERY');
      expect(rowRes.rows[0]?.locked_at).toBeNull();
      expect(rowRes.rows[0]?.locked_by).toBeNull();
      expect(rowRes.rows[0]?.last_error_detail).toBe('LEASE_EXPIRED_AFTER_POSSIBLE_TRANSMISSION');
    });

    const summaryBeforeResolve = await hub.getOutboxQueueSummary(tenantIdA);
    expect(summaryBeforeResolve.uncertainDeliveryCount).toBe(1);

    // Release batch 1 — its Phase 3 must detect lease loss and NOT overwrite UNCERTAIN_DELIVERY
    releaseBatch1.resolve();
    const batch1Result = await batch1Promise;
    expect(batch1Result.leaseLost).toBe(1);
    expect(batch1Result.ackConfirmed).toBe(0);

    await driver.withTenantTransaction(tenantIdA, async (client) => {
      const rowRes = await client.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantIdA, outboxId],
      );
      expect(rowRes.rows[0]?.delivery_status).toBe('UNCERTAIN_DELIVERY');
    });

    // resolveOutboxFinalStatus validation & CONFIRMED_FINAL
    await expect(
      hub.resolveOutboxFinalStatus(tenantIdA, outboxId, {
        resolution: 'CONFIRMED_FINAL',
        evidenceRef: 'ab',
        actorId: 'ACTOR-AUDITOR-01',
      }),
    ).rejects.toThrow('OUTBOX_RESOLUTION_EVIDENCE_REQUIRED');

    const resolved = await hub.resolveOutboxFinalStatus(tenantIdA, outboxId, {
      resolution: 'CONFIRMED_FINAL',
      evidenceRef: 'KBS-PORTAL-REF-9912',
      actorId: 'ACTOR-AUDITOR-01',
    });
    expect(resolved.delivery_status).toBe('ACK_CONFIRMED');
    expect(resolved.last_error_detail).toBe('FINAL_CONFIRMED_BY:ACTOR-AUDITOR-01:KBS-PORTAL-REF-9912');

    await expect(
      hub.resolveOutboxFinalStatus(tenantIdA, outboxId, {
        resolution: 'REQUEUE',
        evidenceRef: 'RETRY-CHECK-01',
        actorId: 'ACTOR-AUDITOR-01',
      }),
    ).rejects.toThrow('OUTBOX_NOT_UNCERTAIN');

    // Also verify REQUEUE path on a fresh UNCERTAIN_DELIVERY row
    const requeueId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb,
           delivery_status, retry_count, next_retry_at
         ) VALUES (
           $1::uuid, $2::uuid, 'LOGO_REST_GL', $3, '{}'::jsonb,
           'UNCERTAIN_DELIVERY', 1, NOW()
         )`,
        [requeueId, tenantIdA, `W7S06-LOGO-REQ-${sufA}`],
      );
    });
    const requeued = await hub.resolveOutboxFinalStatus(tenantIdA, requeueId, {
      resolution: 'REQUEUE',
      evidenceRef: 'VERIFIED-NOT-IN-LOGO',
      actorId: 'ACTOR-AUDITOR-01',
    });
    expect(requeued.delivery_status).toBe('PENDING');
  });

  it('W7-06.8 #2: time budget dispatches 1 of 3 pending rows and releases 2 as deferredByDeadline back to PENDING with attempt count unchanged', async () => {
    const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      for (let i = 0; i < ids.length; i++) {
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb,
             delivery_status, retry_count, delivery_attempt_count, next_retry_at, created_at
           ) VALUES (
             $1::uuid, $2::uuid, 'OTA_ARI', $3, $4::jsonb,
             'PENDING', 0, 0, NOW() - INTERVAL '1 minute', NOW() + make_interval(secs => $5)
           )`,
          [
            ids[i],
            tenantIdA,
            `W7S06-DEADLINE-${i}-${sufA}`,
            JSON.stringify({ channelCode: 'BOOKING', inventoryDelta: i + 1 }),
            i,
          ],
        );
      }
    });

    const slowTransport: StatutoryOutboxTransport = {
      async dispatch(req) {
        await new Promise((r) => setTimeout(r, 600));
        return { ok: true, ackRef: `OTA-ACK-${req.outboxId.slice(0, 6)}` };
      },
    };

    const result = await hub.dispatchStatutoryOutboxBatch(tenantIdA, {
      targetSystems: ['OTA_ARI'],
      transport: slowTransport,
      limit: 10,
      requestTimeoutMs: 1000,
      deadlineAtMs: Date.now() + 1500,
    });

    expect(result.processed).toBe(1);
    expect(result.ackConfirmed).toBe(1);
    expect(result.deferredByDeadline).toBe(2);
    expect(result.leaseLost).toBe(0);

    await driver.withTenantTransaction(tenantIdA, async (client) => {
      const rows = await client.query<{
        outbox_id: string;
        delivery_status: string;
        locked_at: string | null;
        locked_by: string | null;
        delivery_attempt_count: number;
      }>(
        `SELECT outbox_id::text, delivery_status, locked_at::text, locked_by::text, delivery_attempt_count
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = ANY($2::uuid[])`,
        [tenantIdA, ids],
      );
      const byId = new Map(rows.rows.map((r) => [r.outbox_id, r]));
      expect(byId.get(ids[0]!)?.delivery_status).toBe('ACK_CONFIRMED');
      expect(byId.get(ids[0]!)?.delivery_attempt_count).toBe(1);

      for (const deferredId of [ids[1]!, ids[2]!]) {
        const d = byId.get(deferredId);
        expect(d?.delivery_status).toBe('PENDING');
        expect(d?.locked_at).toBeNull();
        expect(d?.locked_by).toBeNull();
        expect(d?.delivery_attempt_count).toBe(0);
      }
    });
  });

  it('W7-06.8 #3: no hot-row contention — concurrent tenant writes and FOR UPDATE on resort_tenant_campus do not block writes', async () => {
    const client1Inserted = makeDeferred<void>();
    const releaseClient1 = makeDeferred<void>();
    const client3Locked = makeDeferred<void>();
    const releaseClient3 = makeDeferred<void>();

    let client1Promise: Promise<void> | undefined;
    let client3Promise: Promise<void> | undefined;

    try {
      // Client 1: open TX inserting into a tenant table (guest_concierge_request) and hold open
      client1Promise = driver.withTenantTransaction(tenantIdA, async (client) => {
        await client.query(
          `INSERT INTO public.guest_concierge_request (
             request_id, tenant_id, source_channel, request_category, description_text, sla_due_at, request_status
           ) VALUES ($1::uuid, $2::uuid, 'WHATSAPP', 'HOUSEKEEPING', 'Open TX hold test', NOW() + INTERVAL '30 minutes', 'OPEN')`,
          [crypto.randomUUID(), tenantIdA],
        );
        client1Inserted.resolve();
        await releaseClient1.promise;
      });

      await client1Inserted.promise;

      // Client 2 (first): insert into a different tenant table while Client 1 is still open -> < 1000 ms
      const cmsId = crypto.randomUUID();
      const t0 = Date.now();
      await driver.withTenantTransaction(tenantIdA, async (client) => {
        await client.query(
          `INSERT INTO public.cms_iptv_content_item (
             content_id, tenant_id, channel_code, title
           ) VALUES ($1::uuid, $2::uuid, 'CH-CONC-1', 'Concurrent Write 1')`,
          [cmsId, tenantIdA],
        );
      });
      const elapsedWhileClient1Open = Date.now() - t0;
      expect(elapsedWhileClient1Open).toBeLessThan(1000);

      // Release Client 1 before Client 3 acquires FOR UPDATE on resort_tenant_campus
      // (Client 1's FK insert holds FOR KEY SHARE on resort_tenant_campus until commit).
      releaseClient1.resolve();
      await client1Promise;

      // Client 3: hold FOR UPDATE lock on resort_tenant_campus for tenantIdA
      client3Promise = driver.withTenantTransaction(tenantIdA, async (client) => {
        await client.query(
          `SELECT tenant_id FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid FOR UPDATE`,
          [tenantIdA],
        );
        client3Locked.resolve();
        await releaseClient3.promise;
      });

      await client3Locked.promise;

      // Client 2 (second): write to a tenant table while Client 3 holds FOR UPDATE on resort_tenant_campus -> < 1000 ms
      // (Note: child INSERTs with FK->resort_tenant_campus acquire Postgres FOR KEY SHARE on the parent row;
      // UPDATEs on child tables and INSERTs on tables without that FK do not touch resort_tenant_campus at all
      // now that the hot-row revision trigger is replaced by public.tenant_revision_event.)
      const t1 = Date.now();
      await driver.withTenantTransaction(tenantIdA, async (client) => {
        await client.query(
          `UPDATE public.cms_iptv_content_item
              SET title = 'Concurrent Update Under Campus Lock'
            WHERE tenant_id = $1::uuid AND content_id = $2::uuid`,
          [tenantIdA, cmsId],
        );
      });
      const elapsedWhileCampusLocked = Date.now() - t1;
      expect(elapsedWhileCampusLocked).toBeLessThan(1000);
    } finally {
      releaseClient1.resolve();
      releaseClient3.resolve();
      await Promise.allSettled([client1Promise, client3Promise]);
    }
  });

  it('W7-06.8 #4: MAX(rev_id) for tenant A increases on tenant A write and does not change on tenant B write', async () => {
    const revA0 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdA));
    const revB0 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdB));

    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.cms_iptv_content_item (content_id, tenant_id, channel_code, title)
         VALUES ($1::uuid, $2::uuid, 'CH-REV-A', 'Revision A Write')`,
        [crypto.randomUUID(), tenantIdA],
      );
    });

    const revA1 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdA));
    const revB1 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdB));
    expect(revA1).toBeGreaterThan(revA0);
    expect(revB1).toBe(revB0);

    await driver.withTenantTransaction(tenantIdB, async (client) => {
      await client.query(
        `INSERT INTO public.cms_iptv_content_item (content_id, tenant_id, channel_code, title)
         VALUES ($1::uuid, $2::uuid, 'CH-REV-B', 'Revision B Write')`,
        [crypto.randomUUID(), tenantIdB],
      );
    });

    const revA2 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdA));
    const revB2 = BigInt(await dynamicRepo.queryTenantRevisionToken(tenantIdB));
    expect(revA2).toBe(revA1);
    expect(revB2).toBeGreaterThan(revB1);
  });
});
