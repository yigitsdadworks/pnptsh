import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
  CoreStaffIamRepository,
  isLiveHttpEndpointUrl,
} from '../index.js';
import {
  assertSafeOutboundHttpUrl,
  isSafeOutboundHttpUrl,
  mintSignedSessionToken,
  signBridgeEventWithHeaders,
  verifyBridgeEventSignature,
  verifySignedSessionTokenWithActiveCheckAsync,
} from '@panoptesh/kernel';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';
import { HttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_SESSION_SECRET = 'wave16-s02-session-secret-0123456789abcdef0123456789abcdef';
const TEST_BRIDGE_SECRET = 'wave16-s02-bridge-secret-fedcba9876543210fedcba9876543210';

function mintStaffToken(payload: {
  actorId: string;
  staffUserUuid: string;
  roleCode: string;
  tenantUuid: string;
  tenantId: string;
  allowedVknIds: string[];
}): string {
  const now = Date.now();
  return mintSignedSessionToken(
    {
      actorId: payload.actorId,
      staffUserUuid: payload.staffUserUuid,
      tenantUuid: payload.tenantUuid,
      tenantId: payload.tenantId,
      roleCode: payload.roleCode,
      allowedVknIds: payload.allowedVknIds,
      allowedOutletIds: ['*'],
      allowedBlockIds: [],
      sgkVerified: true,
      stationId: 'STATION-W16-S02',
      maxApprovalLimitTry: '50000.00',
      jti: crypto.randomUUID(),
      issuedAtIso: new Date(now).toISOString(),
      expiresAtIso: new Date(now + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    TEST_SESSION_SECRET,
  );
}

async function listenEphemeral(server: http.Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind ephemeral port');
  return `http://127.0.0.1:${addr.port}`;
}

describe('Wave-16 Sprint 02 — AuthZ Maker-Checker, SSRF Lockdown, Audit Immutability & Bridge Anti-Replay (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let portalServer: http.Server;
  let superAppServer: http.Server;
  let gateway: HttpRpcGateway;
  let portalUrl = '';
  let superAppUrl = '';

  const tenantUuid = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const makerUuid = crypto.randomUUID();
  const approverUuid = crypto.randomUUID();
  const cashierUuid = crypto.randomUUID();
  const downgradedUuid = crypto.randomUUID();
  const suf = crypto.randomBytes(4).toString('hex');

  const makerActorId = `w16_maker_${suf}`;
  const approverActorId = `w16_approver_${suf}`;
  const cashierActorId = `w16_cashier_${suf}`;
  const downgradedActorId = `w16_downgraded_${suf}`;

  let makerTok = '';
  let approverTok = '';
  let cashierTok = '';
  let downgradedTok = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] = TEST_BRIDGE_SECRET;
    process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = 'wave16-s02-webhook-secret-0123456789abcdef';

    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 10 });

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency, country_iso2, timezone,
           default_checkin_time, default_checkout_time
         ) VALUES (
           $1::uuid, $2, 'Wave16 Sprint02 Resort', '2026-06-15'::date,
           '03:00:00'::time, 'TRY', 'TR', 'Europe/Istanbul',
           '14:00:00'::time, '12:00:00'::time
         )`,
        [tenantUuid, `W16S02-${suf.toUpperCase()}`],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Wave16 S02 Otel A.S.', 'Bursa',
           'HOTEL_OPERATOR', 1, 1
         )`,
        [vknId, tenantUuid, `90${String(Date.now()).slice(-8)}`],
      );

      const staffRows: Array<[string, string, string, string, number, boolean]> = [
        [makerUuid, makerActorId, 'Wave16 Maker GM', 'D01_GENERAL_MANAGER', 40, true],
        [approverUuid, approverActorId, 'Wave16 Approver GM', 'D01_GENERAL_MANAGER', 40, true],
        [cashierUuid, cashierActorId, 'Wave16 Front Cashier', 'D05_FRONT_OFFICE_CASHIER', 10, false],
        [downgradedUuid, downgradedActorId, 'Wave16 Downgraded GM', 'D01_GENERAL_MANAGER', 40, true],
      ];
      for (const [uid, uname, fname, role, priv, lead] of staffRows) {
        await client.query(
          `INSERT INTO public.iam_staff_user (
             user_id, tenant_id, username, full_name, role_code, department_no,
             supervisor_override_cap, allowed_vkn_ids, is_readonly_ymm_auditor,
             is_active, privilege_tier, is_department_lead, supervised_dept_nos
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4, $5, 1,
             50000, ARRAY[$6::uuid], false,
             true, $7, $8, ARRAY[]::smallint[]
           )`,
          [uid, tenantUuid, uname, fname, role, vknId, priv, lead],
        );
      }
    });

    makerTok = mintStaffToken({
      actorId: makerActorId,
      staffUserUuid: makerUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });
    approverTok = mintStaffToken({
      actorId: approverActorId,
      staffUserUuid: approverUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });
    cashierTok = mintStaffToken({
      actorId: cashierActorId,
      staffUserUuid: cashierUuid,
      roleCode: 'D05_FRONT_OFFICE_CASHIER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });
    downgradedTok = mintStaffToken({
      actorId: downgradedActorId,
      staffUserUuid: downgradedUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });

    gateway = new HttpRpcGateway({
      poolDriver: driver,
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
      bridgeHmacSecret: TEST_BRIDGE_SECRET,
    });
    superAppServer = createGuestOwnerSuperAppServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
      bridgeHmacSecret: TEST_BRIDGE_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
    });
    portalUrl = await listenEphemeral(portalServer);
    superAppUrl = await listenEphemeral(superAppServer);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer.close(() => resolve()));
    }
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    }
    if (driver) {
      await driver.close();
    }
  });

  it('1. O-P0-2: Rejects unsigned approverActorId/x-approver-actor-id, enforces live approver role, and consumes one-time approvalNonce', async () => {
    // 1a. Plaintext approverActorId & x-approver-actor-id are REJECTED (403 MAKER_CHECKER_REQUIRED)
    const unsignedDlq = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${makerTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'x-approver-actor-id': approverActorId,
        'content-type': 'application/json',
      },
      body: {
        tenantId: tenantUuid,
        outboxId: 'NON_EXISTENT',
        approverActorId,
        checkerActorId: approverActorId,
        approvalNonce: `nonce-unsigned-${suf}`,
      },
    });
    expect(unsignedDlq.status).toBe(403);
    expect((unsignedDlq.body as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_REQUIRED');

    // 1b. SuperApp manual payment CAPTURED rejects unsigned approverActorId / x-approver-actor-id
    const unsignedPay = await fetch(`${superAppUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${makerTok.replace(/^panoptesh_session=/, '')}`,
        'x-approver-actor-id': approverActorId,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        paymentIntentId: crypto.randomUUID(),
        status: 'CAPTURED',
        bankRrnAuthCode: 'RRN-UNSIGNED',
        approverActorId,
      }),
    });
    expect(unsignedPay.status).toBe(403);
    expect(((await unsignedPay.json()) as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_REQUIRED');

    // 1c. Low-privilege cashier with signed token is REJECTED (403 APPROVER_INSUFFICIENT_ROLE)
    const lowRoleDlq = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${makerTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: {
        tenantId: tenantUuid,
        outboxId: 'NON_EXISTENT',
        approverSessionToken: cashierTok,
        approvalNonce: `nonce-lowrole-${suf}`,
      },
    });
    expect(lowRoleDlq.status).toBe(403);
    expect((lowRoleDlq.body as Record<string, unknown>)['error']).toBe('APPROVER_INSUFFICIENT_ROLE');

    // 1d. Valid signed finance approver token + unique nonce SUCCEEDS past Maker-Checker (nonce consumed),
    //     and replaying the SAME nonce is REJECTED with 403 APPROVAL_NONCE_REPLAYED!
    const oneTimeNonce = `nonce-once-${crypto.randomUUID()}`;
    const firstAttempt = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${makerTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: {
        tenantId: tenantUuid,
        outboxId: 'NON_EXISTENT_OUTBOX_ID',
        approverSessionToken: approverTok,
        approvalNonce: oneTimeNonce,
      },
    });
    // Maker-Checker passed; downstream replayFromDlqAsync reports outbox not found (404/409/400) — never 403
    expect(firstAttempt.status).not.toBe(403);
    expect(firstAttempt.status).not.toBe(401);

    // Verify row persisted in public.maker_checker_approval_nonce
    const nonceCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ approval_nonce: string; approver_actor_id: string }>(
        `SELECT approval_nonce, approver_actor_id::text
           FROM public.maker_checker_approval_nonce
          WHERE tenant_id = $1::uuid AND approval_nonce = $2`,
        [tenantUuid, oneTimeNonce],
      );
      return r.rows;
    });
    expect(nonceCheck).toHaveLength(1);
    expect(nonceCheck[0]?.approver_actor_id).toBe(approverUuid);

    // Replay the exact same nonce -> 403 APPROVAL_NONCE_REPLAYED
    const replayAttempt = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${makerTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: {
        tenantId: tenantUuid,
        outboxId: 'NON_EXISTENT_OUTBOX_ID',
        approverSessionToken: approverTok,
        approvalNonce: oneTimeNonce,
      },
    });
    expect(replayAttempt.status).toBe(403);
    expect((replayAttempt.body as Record<string, unknown>)['error']).toBe('APPROVAL_NONCE_REPLAYED');
  });

  it('2. N-P0-2 & O-P2-6: SSRF guard blocks metadata/loopback/RFC1918, rejects OTA payload endpointUrl override, and blocks mismatched Blob origin', async () => {
    // 2a. SSRF URL guard matrix
    const blockedUrls = [
      'http://169.254.169.254/latest/meta-data/',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://[fd00:ec2::254]/latest/meta-data/',
      'http://127.0.0.1:8080/internal',
      'http://localhost:3000/api',
      'http://[::1]:8080/admin',
      'http://10.0.0.1/secret',
      'http://172.16.5.4/internal',
      'http://192.168.1.1/router',
      'https://partner.invalid/webhook',
      'file:///etc/passwd',
    ];
    for (const u of blockedUrls) {
      expect(isSafeOutboundHttpUrl(u)).toBe(false);
      expect(isLiveHttpEndpointUrl(u)).toBe(false);
      expect(() => assertSafeOutboundHttpUrl(u)).toThrow();
    }
    expect(isSafeOutboundHttpUrl('https://api.booking.com/ota/v1/ari')).toBe(true);
    expect(
      isSafeOutboundHttpUrl('http://127.0.0.1:18443/hook', { allowlist: '127.0.0.1:18443' }),
    ).toBe(true);
    expect(
      isSafeOutboundHttpUrl('http://127.0.0.1:9999/hook', { allowlist: '127.0.0.1:18443' }),
    ).toBe(false);

    // 2b. OTA outbox payload-supplied endpointUrl override is REJECTED to DEAD_LETTER without fetching
    const outboxId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, target_system, idempotency_key,
           payload_jsonb, delivery_status, retry_count
         ) VALUES (
           $1::uuid, $2::uuid, 'OTA_ARI_SYNC', $3,
           $4::jsonb, 'PENDING', 0
         )`,
        [
          outboxId,
          tenantUuid,
          `ota-ssrf-${suf}`,
          JSON.stringify({
            channelCode: 'BOOKING',
            endpointUrl: 'http://169.254.169.254/latest/meta-data/iam/security-credentials/',
            roomTypeCode: 'STD',
            availableCount: 5,
          }),
        ],
      );
    });

    const adapterRepo = new ExternalIntegrationHubRepository(driver);
    const batchRes = await adapterRepo.dispatchStatutoryOutboxBatch(tenantUuid, { limit: 10 });
    expect(batchRes.deadLetter).toBeGreaterThanOrEqual(1);

    const outboxRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ delivery_status: string; last_error_detail: string | null }>(
        `SELECT delivery_status, last_error_detail
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantUuid, outboxId],
      );
      return r.rows[0];
    });
    expect(outboxRow?.delivery_status).toBe('DEAD_LETTER');
    expect(outboxRow?.last_error_detail).toContain('OTA_PAYLOAD_ENDPOINT_OVERRIDE_FORBIDDEN');

    // 2c. readGuestAttachmentBinary rejects mismatched BLOB_ENDPOINT_URL origin before attaching token
    const prevBlobEndpoint = process.env['BLOB_ENDPOINT_URL'];
    const prevBlobToken = process.env['BLOB_READ_WRITE_TOKEN'];
    process.env['BLOB_ENDPOINT_URL'] = 'https://blob.vercel-storage.com';
    process.env['BLOB_READ_WRITE_TOKEN'] = 'super-secret-vercel-blob-token';
    const attId = crypto.randomUUID();
    try {
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.guest_document_attachment (
             attachment_id, tenant_id, document_type, file_name, mime_type,
             storage_uri, sha256_checksum, signed_by_guest
           ) VALUES (
             $1::uuid, $2::uuid, 'PASSPORT_SCAN', 'evil.pdf', 'application/pdf',
             'https://attacker.example.com/steal-token', $3, false
           )`,
          [attId, tenantUuid, 'a'.repeat(64)],
        );
      });
      await expect(adapterRepo.readGuestAttachmentBinary(tenantUuid, attId)).rejects.toThrow(
        /BLOB_ORIGIN_MISMATCH/,
      );
    } finally {
      if (prevBlobEndpoint === undefined) delete process.env['BLOB_ENDPOINT_URL'];
      else process.env['BLOB_ENDPOINT_URL'] = prevBlobEndpoint;
      if (prevBlobToken === undefined) delete process.env['BLOB_READ_WRITE_TOKEN'];
      else process.env['BLOB_READ_WRITE_TOKEN'] = prevBlobToken;
    }
  });

  it('3. O-P1-2, O-P1-9, N-P1-6: Guards set-business-date, enforces audit_trail_events immutability, and serializes concurrent hash chain writes', async () => {
    // 3a. set-business-date requires Maker-Checker
    const noMcRes = await fetch(`${portalUrl}/api/core-pms/night-audit/set-business-date?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: { cookie: makerTok, 'content-type': 'application/json' },
      body: JSON.stringify({ businessDate: '2026-06-16' }),
    });
    expect(noMcRes.status).toBe(403);
    expect(((await noMcRes.json()) as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_REQUIRED');

    // 3b. Arbitrary jump (+5 days) rejected with 400 INVALID_BUSINESS_DATE_TRANSITION
    const jumpRes = await fetch(`${portalUrl}/api/core-pms/night-audit/set-business-date?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: { cookie: makerTok, 'content-type': 'application/json' },
      body: JSON.stringify({
        businessDate: '2026-06-20',
        approverSessionToken: approverTok,
        approvalNonce: `nonce-jump-${crypto.randomUUID()}`,
      }),
    });
    expect(jumpRes.status).toBe(400);
    expect(((await jumpRes.json()) as Record<string, unknown>)['error']).toBe('INVALID_BUSINESS_DATE_TRANSITION');

    // 3c. Backdate (-1 day) rejected with 400 INVALID_BUSINESS_DATE_TRANSITION
    const backRes = await fetch(`${portalUrl}/api/core-pms/night-audit/set-business-date?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: { cookie: makerTok, 'content-type': 'application/json' },
      body: JSON.stringify({
        businessDate: '2026-06-14',
        approverSessionToken: approverTok,
        approvalNonce: `nonce-back-${crypto.randomUUID()}`,
      }),
    });
    expect(backRes.status).toBe(400);
    expect(((await backRes.json()) as Record<string, unknown>)['error']).toBe('INVALID_BUSINESS_DATE_TRANSITION');

    // 3d. +1 day BEFORE currentBusinessDate is closed in night_audit_run_log is rejected
    const unclosedRes = await fetch(`${portalUrl}/api/core-pms/night-audit/set-business-date?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: { cookie: makerTok, 'content-type': 'application/json' },
      body: JSON.stringify({
        businessDate: '2026-06-16',
        approverSessionToken: approverTok,
        approvalNonce: `nonce-unclosed-${crypto.randomUUID()}`,
      }),
    });
    expect(unclosedRes.status).toBe(400);
    expect(((await unclosedRes.json()) as Record<string, unknown>)['error']).toBe('INVALID_BUSINESS_DATE_TRANSITION');

    // 3e. Close 2026-06-15 in night_audit_run_log -> +1 day with Maker-Checker SUCCEEDS and writes audit event
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance,
           logo_mahsup_pushed
         ) VALUES (
           $1::uuid, $2::uuid, '2026-06-15'::date, NOW(),
           0, 0, 0, true
         )`,
        [crypto.randomUUID(), tenantUuid],
      );
    });

    const okAdvanceRes = await fetch(`${portalUrl}/api/core-pms/night-audit/set-business-date?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: { cookie: makerTok, 'content-type': 'application/json' },
      body: JSON.stringify({
        businessDate: '2026-06-16',
        approverSessionToken: approverTok,
        approvalNonce: `nonce-ok-bd-${crypto.randomUUID()}`,
      }),
    });
    const okAdvanceJson = (await okAdvanceRes.json()) as Record<string, unknown>;
    expect(okAdvanceRes.status, JSON.stringify(okAdvanceJson)).toBe(200);
    expect(okAdvanceJson['businessDate']).toBe('2026-06-16');

    // 3f. audit_trail_events rejects UPDATE and DELETE:
    //     - under app_user (withTenantTransaction): blocked by REVOKE UPDATE, DELETE (permission denied)
    //     - under table owner (direct query): blocked by trg_audit_trail_events_append_only (AUDIT_TRAIL_APPEND_ONLY)
    await expect(
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.audit_trail_events SET reason_code = 'TAMPERED' WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
      }),
    ).rejects.toThrow(/permission denied|AUDIT_TRAIL_APPEND_ONLY/i);

    await expect(
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `DELETE FROM public.audit_trail_events WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
      }),
    ).rejects.toThrow(/permission denied|AUDIT_TRAIL_APPEND_ONLY/i);

    // Verify trg_audit_trail_events_append_only trigger is installed on public.audit_trail_events
    const trgRes = await driver.query<{ tgname: string }>(
      `SELECT tgname FROM pg_trigger
        WHERE tgrelid = 'public.audit_trail_events'::regclass
          AND tgname = 'trg_audit_trail_events_append_only'
          AND NOT tgisinternal`,
    );
    expect(trgRes.rows).toHaveLength(1);

    // Trigger also blocks UPDATE/DELETE even for table owner/superuser
    await expect(
      driver.withTransaction(async (client) => {
        await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantUuid]);
        await client.query(
          `UPDATE public.audit_trail_events SET reason_code = 'TAMPERED' WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
      }),
    ).rejects.toThrow(/AUDIT_TRAIL_APPEND_ONLY|strictly append-only/i);

    await expect(
      driver.withTransaction(async (client) => {
        await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantUuid]);
        await client.query(
          `DELETE FROM public.audit_trail_events WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
      }),
    ).rejects.toThrow(/AUDIT_TRAIL_APPEND_ONLY|strictly append-only/i);

    // Verify app_user also has no UPDATE/DELETE privileges on audit_trail_events
    const appPrivRes = await driver.query<{ can_upd: boolean; can_del: boolean }>(
      `SELECT has_table_privilege('app_user', 'public.audit_trail_events', 'UPDATE') AS can_upd,
              has_table_privilege('app_user', 'public.audit_trail_events', 'DELETE') AS can_del`,
    );
    expect(appPrivRes.rows[0]?.can_upd).toBe(false);
    expect(appPrivRes.rows[0]?.can_del).toBe(false);

    // 3g. Concurrent recordAuditEvent writes form a contiguous unbroken SHA-256 hash chain
    const opsRepo = new CorePmsOperationsRepository(driver);
    await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        opsRepo.recordAuditEvent(tenantUuid, {
          actorUsername: makerActorId,
          departmentCode: 'FIN',
          screenCode: 'PMS-10',
          actionType: `CONCURRENT_EVENT_${idx}`,
          aggregateType: 'TEST_CHAIN',
          aggregateId: crypto.randomUUID(),
          diffPayload: { seqIdx: idx },
        }),
      ),
    );

    const chainRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        shard_seq_no: string;
        prev_event_sha256: string;
        event_sha256: string;
      }>(
        `SELECT shard_seq_no::text, TRIM(prev_event_sha256) AS prev_event_sha256, TRIM(event_sha256) AS event_sha256
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND shard_id = 0
          ORDER BY shard_seq_no ASC`,
        [tenantUuid],
      );
      return r.rows;
    });
    expect(chainRows.length).toBeGreaterThanOrEqual(9); // 1 SET_BUSINESS_DATE + 8 concurrent
    for (let i = 0; i < chainRows.length; i++) {
      expect(Number(chainRows[i]!.shard_seq_no)).toBe(i + 1);
      if (i > 0) {
        expect(chainRows[i]!.prev_event_sha256).toBe(chainRows[i - 1]!.event_sha256);
      }
    }
  });

  it('4. O-P1-5, O-P2-4, O-P2-5, O-P2-7: Bridge anti-replay dedup, HKDF key separation, live DB role downgrade, and fail-closed PIN rate limit', async () => {
    // 4a. Bridge rejects missing timestamp/nonce and stale timestamp (>300s skew)
    const bridgeEventId = `evt_w16_${crypto.randomUUID()}`;
    const bridgeBody = JSON.stringify({
      eventId: bridgeEventId,
      sourceApp: 'pos-kds-terminal',
      eventType: 'POS_CHECK_OPENED',
      tenantId: tenantUuid,
      occurredAtIso: new Date().toISOString(),
      payload: { checkId: `CHK-${suf}`, tableCode: 'T-12' },
    });

    const staleHeaders = signBridgeEventWithHeaders(bridgeBody, TEST_BRIDGE_SECRET, {
      timestampSec: Math.floor(Date.now() / 1000) - 600,
    });
    expect(
      verifyBridgeEventSignature(
        bridgeBody,
        staleHeaders['x-panoptesh-bridge-signature'],
        TEST_BRIDGE_SECRET,
        staleHeaders['x-bridge-timestamp'],
        staleHeaders['x-bridge-nonce'],
      ),
    ).toBe(false);

    const staleHttpRes = await fetch(`${portalUrl}/api/bridge/cross-app-event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...staleHeaders },
      body: bridgeBody,
    });
    expect(staleHttpRes.status).toBe(401);

    // Fresh signed bridge event succeeds once
    const freshHeaders = signBridgeEventWithHeaders(bridgeBody, TEST_BRIDGE_SECRET);
    const firstBridgeRes = await fetch(`${portalUrl}/api/bridge/cross-app-event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...freshHeaders },
      body: bridgeBody,
    });
    expect(firstBridgeRes.status).toBe(200);
    const firstBridgeJson = (await firstBridgeRes.json()) as Record<string, unknown>;
    expect(firstBridgeJson['accepted']).toBe(true);
    expect(firstBridgeJson['deduplicated']).toBeUndefined();

    // Replaying the same eventId with a fresh signature/nonce is deduplicated in public.bridge_event_dedup
    const replayHeaders = signBridgeEventWithHeaders(bridgeBody, TEST_BRIDGE_SECRET);
    const replayBridgeRes = await fetch(`${portalUrl}/api/bridge/cross-app-event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...replayHeaders },
      body: bridgeBody,
    });
    expect(replayBridgeRes.status).toBe(200);
    const replayBridgeJson = (await replayBridgeRes.json()) as Record<string, unknown>;
    expect(replayBridgeJson['deduplicated']).toBe(true);

    // Verify uq_folio_ledger_entry_pos_minibar_ref index exists
    const idxRes = await driver.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'uq_folio_ledger_entry_pos_minibar_ref'`,
    );
    expect(idxRes.rows).toHaveLength(1);

    // 4b. HKDF key separation in api/index.mjs (O-P2-4)
    const apiIndexSrc = fs.readFileSync(path.resolve(process.cwd(), 'api/index.mjs'), 'utf8');
    expect(apiIndexSrc).toContain("hkdfSync('sha256', sessionHmacSecret, 'panoptesh', 'bridge-hmac-v1', 32)");
    const derivedKey = Buffer.from(
      crypto.hkdfSync('sha256', TEST_SESSION_SECRET, 'panoptesh', 'bridge-hmac-v1', 32),
    ).toString('hex');
    expect(derivedKey).not.toBe(TEST_SESSION_SECRET);

    // 4c. Live DB role hydration (O-P2-5): Downgrade GM -> Cashier in DB takes effect immediately without re-login
    const beforeDowngrade = await verifySignedSessionTokenWithActiveCheckAsync(
      downgradedTok,
      driver,
      TEST_SESSION_SECRET,
    );
    expect(beforeDowngrade.valid).toBe(true);
    expect(beforeDowngrade.payload?.['roleCode']).toBe('D01_GENERAL_MANAGER');

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.iam_staff_user
            SET role_code = 'D05_FRONT_OFFICE_CASHIER', privilege_tier = 10, is_department_lead = false
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
        [tenantUuid, downgradedUuid],
      );
    });

    const afterDowngrade = await verifySignedSessionTokenWithActiveCheckAsync(
      downgradedTok,
      driver,
      TEST_SESSION_SECRET,
    );
    expect(afterDowngrade.valid).toBe(true);
    expect(afterDowngrade.payload?.['roleCode']).toBe('D05_FRONT_OFFICE_CASHIER');

    // Portal request using the OLD unexpired GM cookie is immediately rejected as non-supervisor (403)
    const downgradedPortalRes = await fetch(
      `${portalUrl}/api/pms/check-in?tenantId=${tenantUuid}`,
      {
        method: 'POST',
        headers: { cookie: downgradedTok, 'content-type': 'application/json' },
        body: JSON.stringify({ reservationId: crypto.randomUUID(), overrideDirtyCheckIn: true }),
      },
    );
    expect(downgradedPortalRes.status).toBe(403);
    expect(((await downgradedPortalRes.json()) as Record<string, unknown>)['error']).toBe(
      'SUPERVISOR_OVERRIDE_REQUIRED',
    );

    // 4d. Fail-closed PIN rate limit (O-P2-7): Store error returns 503 RATE_LIMIT_STORE_UNAVAILABLE
    const rlSpy = vi
      .spyOn(CoreStaffIamRepository.prototype, 'checkStaffPinRateLimit')
      .mockRejectedValueOnce(new Error('SIMULATED_PG_RATE_LIMIT_OUTAGE'));
    try {
      const pinRes = await fetch(`${portalUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenantUuid,
          actorId: makerActorId,
          pinCode: '1234',
        }),
      });
      expect(pinRes.status).toBe(503);
      expect(((await pinRes.json()) as Record<string, unknown>)['error']).toBe(
        'RATE_LIMIT_STORE_UNAVAILABLE',
      );
    } finally {
      rlSpy.mockRestore();
    }
  });
});
