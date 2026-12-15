/**
 * Wave-15 Sprint 01 — Outbox Integrity, Single Dispatcher, RBAC & SuperApp Security/KVKK
 *
 * Zero-mock live PostgreSQL 17.11 integration test suite covering all 13 findings:
 * O-P0-1, O-P0-3, O-P0-4, O-P0-7, N-P0-2, N-P0-3, O-P1-6, O-P1-7,
 * N-P1-3, N-P1-7, O-P2-13, O-P2-14, N-P2-5.
 */
import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  TransactionalOutboxWorker,
  decryptProfileIdentityFieldTx,
  encryptProfileIdentityFieldsTx,
  computeIdentityDocBlindIndex,
} from '../index.js';
import {
  mintSignedSessionToken,
  verifySignedSessionTokenWithActiveCheckAsync,
} from '@panoptesh/kernel';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.tsx';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
  verifyGuestOrOwnerSubjectToken,
  revokeSubjectTokenAsync,
  upsertOwnerCredentialAsync,
} from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.tsx';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const TEST_SESSION_SECRET = 'wave15-sprint01-test-hmac-secret-32chars!';
const TEST_WEBHOOK_SECRET = 'wave15-sprint01-webhook-secret-32chars!';

function mintStaffToken(opts: {
  actorId: string;
  roleCode: string;
  tenantUuid: string;
  tenantId: string;
  staffUserUuid?: string;
}): string {
  const now = Date.now();
  return mintSignedSessionToken(
    {
      actorId: opts.actorId,
      ...(opts.staffUserUuid ? { staffUserUuid: opts.staffUserUuid } : {}),
      tenantUuid: opts.tenantUuid,
      tenantId: opts.tenantId,
      roleCode: opts.roleCode,
      allowedVknIds: ['*'],
      allowedOutletIds: ['*'],
      allowedBlockIds: [],
      sgkVerified: true,
      stationId: 'STATION-W15-S01',
      maxApprovalLimitTry: '50000.00',
      jti: crypto.randomUUID(),
      issuedAtIso: new Date(now).toISOString(),
      expiresAtIso: new Date(now + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    TEST_SESSION_SECRET,
  );
}

describe('Wave-15 Sprint 01 — Outbox Integrity, Single Dispatcher, RBAC & SuperApp Security/KVKK (Live PG)', () => {
  let driver: PostgresPoolSqlDriver;
  let gateway: EdgeHttpRpcGateway;
  let superAppServer: http.Server;
  let superAppUrl: string;
  let portalServer: http.Server;
  let portalUrl: string;

  const suf = crypto.randomBytes(4).toString('hex');
  const tenantUuid = crypto.randomUUID();
  const tenantBUuid = crypto.randomUUID();
  const campusCode = `W15S1-${suf}`.slice(0, 24);
  const campusBCode = `W15S1B-${suf}`.slice(0, 24);
  const vknId = crypto.randomUUID();
  const vknBId = crypto.randomUUID();
  const ownerProfileId = crypto.randomUUID();
  const guestProfileId = crypto.randomUUID();
  const deactivatedStaffUuid = crypto.randomUUID();
  const activeApproverUuid = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const ownerId = `OWNER-W15-${suf}`;
  const targetPnr = `W15-${suf.toUpperCase()}`.slice(0, 16);

  const prevEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    for (const key of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_PAYMENT_WEBHOOK_SECRET',
      'PANOPTES_PII_BLIND_INDEX_KEY',
      'PANOPTES_KVKK_KMS_MASTER_KEY',
    ]) {
      prevEnv[key] = process.env[key];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = TEST_WEBHOOK_SECRET;
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = 'wave15-sprint01-pii-blind-index-key-32chars!';
    process.env['PANOPTES_KVKK_KMS_MASTER_KEY'] = 'wave15-sprint01-kvkk-kms-master-key-32chars!';

    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });

    // Seed Tenant A and Tenant B
    await driver.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, 'Wave15 Sprint01 Resort A', '2026-10-15'),
              ($3::uuid, $4, 'Wave15 Sprint01 Resort B', '2026-10-15')
       ON CONFLICT (tenant_id) DO NOTHING`,
      [tenantUuid, campusCode, tenantBUuid, campusBCode],
    );

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, entity_role, vkn_tax_number, legal_title, tax_office_name, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', $3, 'Wave15 Hotel A.S.', 'Bolu VD', '001', '01')`,
        [vknId, tenantUuid, `91${suf.replace(/[^0-9]/g, '1').padEnd(8, '7').slice(0, 8)}`],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name, email_address, mobile_phone_e164)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Owner', 'WaveFifteen', $3, '+905301112233'),
                ($4::uuid, $2::uuid, 'TR', 'Guest', 'WaveFifteen', $5, '+905304445566')`,
        [ownerProfileId, tenantUuid, `owner-${suf}@test.local`, guestProfileId, `guest-${suf}@test.local`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           password_argon2_hash, is_active
         ) VALUES
           ($1::uuid, $2::uuid, $3, 'Deactivated Staff', 'D01_GENERAL_MANAGER', 1, 'argon2id$test', true),
           ($4::uuid, $2::uuid, $5, 'Active Checker', 'D01_PLATFORM_SYSTEM_ADMINISTRATOR', 1, 'argon2id$test', true),
           ($6::uuid, $2::uuid, $7, 'Active Clerk', 'D05_FRONT_DESK_CASHIER', 5, 'argon2id$test', true),
           ($8::uuid, $2::uuid, $9, 'Active Admin', 'D01_PLATFORM_SYSTEM_ADMINISTRATOR', 1, 'argon2id$test', true)`,
        [
          deactivatedStaffUuid,
          tenantUuid,
          `deact_${suf}`,
          activeApproverUuid,
          `checker_${suf}`,
          crypto.randomUUID(),
          `clerk_${suf}`,
          crypto.randomUUID(),
          `admin_${suf}`,
        ],
      );
    });

    await driver.withTenantTransaction(tenantBUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, entity_role, vkn_tax_number, legal_title, tax_office_name, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', $3, 'Wave15 Hotel B A.S.', 'Bolu VD', '002', '01')`,
        [vknBId, tenantBUuid, `92${suf.replace(/[^0-9]/g, '2').padEnd(8, '8').slice(0, 8)}`],
      );
    });

    gateway = new EdgeHttpRpcGateway({ sessionHmacSecret: TEST_SESSION_SECRET });

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantUuid,
      pgDriver: driver,
    });
    await new Promise<void>((resolve) => superAppServer.listen(0, '127.0.0.1', resolve));
    superAppUrl = `http://127.0.0.1:${(superAppServer.address() as AddressInfo).port}`;

    portalServer = createPanopteshPortalServer();
    await new Promise<void>((resolve) => portalServer.listen(0, '127.0.0.1', resolve));
    portalUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;
  }, 30_000);

  afterAll(async () => {
    if (superAppServer) await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    if (portalServer) await new Promise<void>((resolve) => portalServer.close(() => resolve()));

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`DELETE FROM panoptesh_iam.owner_credential WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.subject_token_revocation WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }).catch(() => undefined);
    await driver.withTenantTransaction(tenantBUuid, async (client) => {
      await client.query(`DELETE FROM panoptesh_iam.owner_credential WHERE tenant_id = $1::uuid`, [tenantBUuid]);
    }).catch(() => undefined);

    await driver
      .query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
        tenantUuid,
        tenantBUuid,
      ])
      .catch(() => undefined);
    await driver.close();

    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }, 30_000);

  it('1. O-P0-1 & O-P0-3: outbox:enqueue removed, ON CONFLICT DO NOTHING, processBatchAsync retired, DB trigger & canonical CHECK enforced', async () => {
    const adminTok = mintStaffToken({
      actorId: `checker_${suf}`,
      staffUserUuid: activeApproverUuid,
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      tenantUuid,
      tenantId: tenantUuid,
    });

    // 1a. HTTP /api/v1/outbox/enqueue is permanently removed (404)
    const enqueueRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/enqueue',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: { topic: 'LOGO_ERP', payload: { forged: true } },
    });
    expect(enqueueRes.status).toBe(404);
    expect((enqueueRes.body as Record<string, unknown>)['error']).toBe('OUTBOX_ROUTE_NOT_FOUND');

    // 1b. TransactionalOutboxWorker.enqueueAsync is ON CONFLICT DO NOTHING & processBatchAsync is retired
    const worker = new TransactionalOutboxWorker({ driver });
    const idemKey = `w15-idem-${suf}`;
    await worker.enqueueAsync({
      outboxId: idemKey,
      tenantId: tenantUuid,
      topic: 'LOGO_ERP',
      payload: { original: 'v1' },
    });
    await worker.enqueueAsync({
      outboxId: idemKey,
      tenantId: tenantUuid,
      topic: 'LOGO_ERP',
      payload: { tampered: 'v2' },
    });

    const savedPayload = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ payload_jsonb: Record<string, unknown>; delivery_status: string }>(
        `SELECT payload_jsonb, delivery_status FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantUuid, idemKey],
      );
      return r.rows[0];
    });
    expect(savedPayload?.payload_jsonb).toEqual({ original: 'v1' });
    expect(savedPayload?.delivery_status).toBe('PENDING');

    await expect(worker.processBatchAsync(async () => ({ ok: true }), { tenantId: tenantUuid })).rejects.toThrow(
      /OUTBOX_DISPATCHER_RETIRED/,
    );

    // 1c. Strict canonical CHECK constraint rejects legacy statuses (23514)
    for (const legacyStatus of ['PUBLISHED', 'RETRY_SCHEDULED', 'DEAD_LETTER_QUEUE', 'DELIVERED']) {
      await expect(
        driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `UPDATE public.integration_transactional_outbox
                SET delivery_status = $3
              WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
            [tenantUuid, idemKey, legacyStatus],
          );
        }),
      ).rejects.toThrow(/chk_integration_transactional_outbox_delivery_status|violates check constraint/i);
    }

    // 1d. BEFORE UPDATE trigger blocks payload_jsonb mutation once OLD.delivery_status <> 'PENDING'
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.integration_transactional_outbox
            SET delivery_status = 'IN_FLIGHT'
          WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantUuid, idemKey],
      );
    });

    await expect(
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.integration_transactional_outbox
              SET payload_jsonb = '{"tampered":true}'::jsonb
            WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
          [tenantUuid, idemKey],
        );
      }),
    ).rejects.toThrow(/OUTBOX_PAYLOAD_IMMUTABLE_AFTER_PENDING/);

    // Narrow KVKK redaction escape hatch allows redaction when app.kvkk_redaction_active = 'true'
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`SET LOCAL app.kvkk_redaction_active = 'true'`);
      await client.query(
        `UPDATE public.integration_transactional_outbox
            SET payload_jsonb = '{"redacted":true}'::jsonb
          WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantUuid, idemKey],
      );
    });
  });

  it('2. O-P0-7, O-P1-6, O-P1-7, O-P2-13: Granular RBAC splits FO_FOLIO_POST, Maker-Checker enforced, Portal overrides blocked, deactivated staff rejected', async () => {
    const clerkTok = mintStaffToken({
      actorId: `clerk_${suf}`,
      roleCode: 'D05_FRONT_DESK_CASHIER',
      tenantUuid,
      tenantId: tenantUuid,
    });
    const adminTok = mintStaffToken({
      actorId: `admin_${suf}`,
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      tenantUuid,
      tenantId: tenantUuid,
    });
    const checkerTok = mintStaffToken({
      actorId: `checker_${suf}`,
      staffUserUuid: activeApproverUuid,
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      tenantUuid,
      tenantId: tenantUuid,
    });

    // 2a. Front-desk clerk (FO_FOLIO_POST) DENIED on Night Audit, Cutover, Outbox Admin
    for (const path of [
      '/api/v1/pms/night-audit-action',
      '/api/v1/hardware/run-elektra-pipeline',
      '/api/v1/outbox/dispatch-pending',
      '/api/v1/outbox/replay-dlq',
    ]) {
      const r = await gateway.handleRpcRequest({
        method: 'POST',
        path,
        headers: {
          authorization: `Bearer ${clerkTok.replace(/^panoptesh_session=/, '')}`,
          'x-tenant-id': tenantUuid,
          'content-type': 'application/json',
        },
        body: { tenantId: tenantUuid },
      });
      expect(r.status).toBe(403);
    }

    // 2b. Maker-checker enforced on outbox:replay-dlq and hardware:run-elektra-pipeline
    const dlqNoApprover = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: { tenantId: tenantUuid, outboxId: 'NON_EXISTENT' },
    });
    expect(dlqNoApprover.status).toBe(403);
    expect((dlqNoApprover.body as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_REQUIRED');

    const dlqSelfApprove = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/outbox/replay-dlq',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: { tenantId: tenantUuid, outboxId: 'NON_EXISTENT', approverSessionToken: adminTok, approvalNonce: `nonce-self-${suf}` },
    });
    expect(dlqSelfApprove.status).toBe(403);
    expect((dlqSelfApprove.body as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_SELF_APPROVAL_FORBIDDEN');

    const cutoverNoApprover = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/v1/hardware/run-elektra-pipeline',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
        'content-type': 'application/json',
      },
      body: { tenantId: tenantUuid },
    });
    expect(cutoverNoApprover.status).toBe(403);
    expect(String((cutoverNoApprover.body as Record<string, unknown>)['error'] ?? '')).toMatch(/MAKER_CHECKER/);

    // 2c. Portal check-in / check-out / cancel reject privileged overrides for non-supervisor clerk
    const dirtyRes = await fetch(`${portalUrl}/api/pms/check-in?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: {
        cookie: clerkTok,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ reservationId: crypto.randomUUID(), overrideDirtyCheckIn: true }),
    });
    expect(dirtyRes.status).toBe(403);
    expect((await dirtyRes.json() as Record<string, unknown>)['error']).toBe('SUPERVISOR_OVERRIDE_REQUIRED');

    const openBalRes = await fetch(`${portalUrl}/api/pms/check-out?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: {
        cookie: clerkTok,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ reservationId: crypto.randomUUID(), allowOpenBalance: true }),
    });
    expect(openBalRes.status).toBe(403);
    expect((await openBalRes.json() as Record<string, unknown>)['error']).toBe('SUPERVISOR_OVERRIDE_REQUIRED');

    const penaltyRes = await fetch(`${portalUrl}/api/pms/cancel?tenantId=${tenantUuid}`, {
      method: 'POST',
      headers: {
        cookie: clerkTok,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ reservationId: crypto.randomUUID(), cancellationPenaltyTry: 0 }),
    });
    expect(penaltyRes.status).toBe(403);
    expect((await penaltyRes.json() as Record<string, unknown>)['error']).toBe('SUPERVISOR_OVERRIDE_REQUIRED');

    // 2d. SuperApp manual payment CAPTURED without valid PSP signature requires dual-control Maker-Checker
    const singleCaptureRes = await fetch(`${superAppUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        paymentIntentId: crypto.randomUUID(),
        status: 'CAPTURED',
        bankRrnAuthCode: 'RRN-MANUAL-1',
      }),
    });
    expect(singleCaptureRes.status).toBe(403);
    expect((await singleCaptureRes.json() as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_REQUIRED');

    const selfCaptureRes = await fetch(`${superAppUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        paymentIntentId: crypto.randomUUID(),
        status: 'CAPTURED',
        bankRrnAuthCode: 'RRN-MANUAL-2',
        approverSessionToken: adminTok,
        approvalNonce: `nonce-pay-self-${suf}`,
      }),
    });
    expect(selfCaptureRes.status).toBe(403);
    expect((await selfCaptureRes.json() as Record<string, unknown>)['error']).toBe('MAKER_CHECKER_SELF_APPROVAL_FORBIDDEN');

    // 2e. Per-request is_active = true check immediately rejects deactivated staff
    const staffTok = mintStaffToken({
      actorId: `deact_${suf}`,
      staffUserUuid: deactivatedStaffUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
    });
    const beforeDeact = await verifySignedSessionTokenWithActiveCheckAsync(staffTok, driver, TEST_SESSION_SECRET);
    expect(beforeDeact.valid).toBe(true);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.iam_staff_user SET is_active = false WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
        [tenantUuid, deactivatedStaffUuid],
      );
    });

    const afterDeact = await verifySignedSessionTokenWithActiveCheckAsync(staffTok, driver, TEST_SESSION_SECRET);
    expect(afterDeact.valid).toBe(false);
    expect(afterDeact.reason).toBe('STAFF_USER_DEACTIVATED');

    const gwAfterDeact = await gateway.handleRpcRequest({
      method: 'GET',
      path: '/api/v1/outbox/status',
      headers: {
        authorization: `Bearer ${staffTok.replace(/^panoptesh_session=/, '')}`,
        'x-tenant-id': tenantUuid,
      },
    });
    expect(gwAfterDeact.status).toBe(401);
    expect((gwAfterDeact.body as Record<string, unknown>)['error']).toBe('STAFF_USER_DEACTIVATED');

    // Verify active checker token still works
    const activeCheckerVerify = await verifySignedSessionTokenWithActiveCheckAsync(
      checkerTok,
      driver,
      TEST_SESSION_SECRET,
    );
    expect(activeCheckerVerify.valid).toBe(true);
  });

  it('3. N-P0-2: panoptesh_iam.owner_credential has Forced RLS, no tckn column, and works under app_user', async () => {
    const meta = await driver.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT c.relrowsecurity, c.relforcerowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'panoptesh_iam' AND c.relname = 'owner_credential'`,
    );
    expect(meta.rows[0]?.relrowsecurity).toBe(true);
    expect(meta.rows[0]?.relforcerowsecurity).toBe(true);

    const cols = await driver.query<{ column_name: string; data_type: string; is_nullable: string }>(
      `SELECT column_name, data_type, is_nullable
         FROM information_schema.columns
        WHERE table_schema = 'panoptesh_iam' AND table_name = 'owner_credential'`,
    );
    const colMap = new Map(cols.rows.map((r) => [r.column_name, r]));
    expect(colMap.has('tckn')).toBe(false);
    expect(colMap.get('tenant_id')?.data_type).toBe('uuid');
    expect(colMap.get('profile_id')?.data_type).toBe('uuid');
    expect(colMap.get('profile_id')?.is_nullable).toBe('NO');
    expect(colMap.has('identity_doc_blind_index')).toBe(true);
    expect(colMap.has('password_updated_at')).toBe(true);

    // Upsert via helper (uses withTenantTransaction + blind index)
    await upsertOwnerCredentialAsync(driver, {
      ownerId,
      tenantId: tenantUuid,
      profileId: ownerProfileId,
      fullName: 'Wave15 Co-Owner',
      email: `owner-${suf}@test.local`,
      tckn: '10000000146',
      phoneE164: '+905301112233',
      passwordPlaintext: 'StrongPass#2026!',
    });

    // Verify SELECT under SET LOCAL ROLE app_user with Tenant A vs Tenant B
    const tenantACount = await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`SET LOCAL ROLE app_user`);
      const r = await client.query<{ owner_id: string; identity_doc_blind_index: string | null }>(
        `SELECT owner_id, identity_doc_blind_index FROM panoptesh_iam.owner_credential WHERE owner_id = $1`,
        [ownerId],
      );
      expect(r.rows[0]?.identity_doc_blind_index).toBe(computeIdentityDocBlindIndex('10000000146'));
      return r.rows.length;
    });
    expect(tenantACount).toBe(1);

    const tenantBCount = await driver.withTenantTransaction(tenantBUuid, async (client) => {
      await client.query(`SET LOCAL ROLE app_user`);
      const r = await client.query<{ owner_id: string }>(
        `SELECT owner_id FROM panoptesh_iam.owner_credential WHERE owner_id = $1`,
        [ownerId],
      );
      return r.rows.length;
    });
    expect(tenantBCount).toBe(0);
  });

  it('4. N-P0-3, O-P0-4, N-P1-7, N-P1-3, N-P2-5, O-P2-14: pg-stay IDOR/200+ PNR, bridge/events RBAC+PII, token revocation & read-only PII decrypt', async () => {
    // Seed 205 reservations so targetPnr sits strictly past the old 200-row listReservations cap
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const targetResId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, reservation_status, arrival_date, departure_date,
           primary_profile_id, channel_source_code, agreed_total_try
         ) VALUES ($1::uuid, $2::uuid, $3, 'CONFIRMED', '2026-10-15', '2026-10-17', $4::uuid, 'DIRECT_WEB', 5000.00)`,
        [targetResId, tenantUuid, targetPnr, guestProfileId],
      );
      // Bulk insert 205 newer reservations so targetPnr is outside the top 200 by created_at DESC
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, reservation_status, arrival_date, departure_date,
           primary_profile_id, channel_source_code, agreed_total_try, created_at
         )
         SELECT gen_random_uuid(), $1::uuid, 'B' || g::text || '-' || $2, 'CONFIRMED',
                '2026-11-01', '2026-11-02', $3::uuid, 'DIRECT_WEB', 1000.00, NOW() + (g * INTERVAL '1 second')
           FROM generate_series(1, 205) AS g`,
        [tenantUuid, suf, guestProfileId],
      );
    });

    const ownerTok = mintGuestOrOwnerSubjectToken('owner', ownerId, TEST_SESSION_SECRET, {
      tenantUuid,
    });
    const guestTok = mintGuestOrOwnerSubjectToken('guest', targetPnr, TEST_SESSION_SECRET, {
      tenantUuid,
    });
    const adminTok = mintStaffToken({
      actorId: `checker_${suf}`,
      staffUserUuid: activeApproverUuid,
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      tenantUuid,
      tenantId: tenantUuid,
    });

    // 4a. Authenticated owner receives 403 on /api/superapp/pg-stay?pnr=<other>
    const ownerStayRes = await fetch(
      `${superAppUrl}/api/superapp/pg-stay?pnr=${encodeURIComponent(targetPnr)}`,
      { headers: { 'x-owner-deed-token': ownerTok } },
    );
    expect(ownerStayRes.status).toBe(403);

    // 4b. Authenticated guest succeeds on own PNR even past 200 rows
    const guestStayRes = await fetch(
      `${superAppUrl}/api/superapp/pg-stay?pnr=${encodeURIComponent(targetPnr)}`,
      { headers: { 'x-guest-stay-token': guestTok } },
    );
    expect(guestStayRes.status).toBe(200);
    const guestStayBody = (await guestStayRes.json()) as { reservation?: { pnr_code?: string } };
    expect(guestStayBody.reservation?.pnr_code).toBe(targetPnr);

    // 4c. Authenticated owner receives 403 on /api/bridge/events; IT_ADMIN receives 200
    const ownerBridgeRes = await fetch(`${superAppUrl}/api/bridge/events`, {
      headers: { 'x-owner-deed-token': ownerTok },
    });
    expect(ownerBridgeRes.status).toBe(403);

    const adminBridgeRes = await fetch(`${superAppUrl}/api/bridge/events`, {
      headers: { authorization: `Bearer ${adminTok.replace(/^panoptesh_session=/, '')}` },
    });
    expect(adminBridgeRes.status).toBe(200);

    // 4d. Token without mandatory exp fails verification; revoked jti fails auth
    const noExpPayloadB64 = Buffer.from(
      JSON.stringify({ subjectType: 'owner', subjectId: ownerId, jti: crypto.randomUUID(), tenantUuid }),
      'utf8',
    ).toString('base64url');
    const noExpSig = crypto.createHmac('sha256', TEST_SESSION_SECRET).update(noExpPayloadB64).digest('hex');
    const noExpCheck = verifyGuestOrOwnerSubjectToken(
      `${noExpPayloadB64}.${noExpSig}`,
      'owner',
      TEST_SESSION_SECRET,
      tenantUuid,
    );
    expect(noExpCheck.valid).toBe(false);
    expect(noExpCheck.reason).toBe('SUBJECT_TOKEN_MISSING_EXP');

    const verifiedGuest = verifyGuestOrOwnerSubjectToken(guestTok, 'guest', TEST_SESSION_SECRET, tenantUuid);
    expect(verifiedGuest.valid).toBe(true);
    expect(verifiedGuest.jti).toBeTruthy();

    await revokeSubjectTokenAsync(driver, {
      tenantId: tenantUuid,
      jti: verifiedGuest.jti!,
      subjectType: 'guest',
      subjectId: targetPnr,
      reason: 'TEST_REVOKE',
    });

    const revokedGuestStayRes = await fetch(
      `${superAppUrl}/api/superapp/pg-stay?pnr=${encodeURIComponent(targetPnr)}`,
      { headers: { 'x-guest-stay-token': guestTok } },
    );
    expect(revokedGuestStayRes.status).toBe(401);

    // 4e. N-P1-3: decryptProfileIdentityFieldTx does NOT write to subject_encryption_keys when DEK absent
    const orphanProfileId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Orphan', 'NoDek')`,
        [orphanProfileId, tenantUuid],
      );
      const decrypted = await decryptProfileIdentityFieldTx(driver, client, {
        profileId: orphanProfileId,
        tenantId: tenantUuid,
        tcknEncrypted: 'enc:pii:v1:deadbeef:deadbeef:deadbeef',
        passportEncrypted: null,
      });
      expect(decrypted).toBeNull();

      const keyCount = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.subject_encryption_keys WHERE profile_id = $1::uuid`,
        [orphanProfileId],
      );
      expect(keyCount.rows[0]?.cnt).toBe(0);

      // Also verify tampered AES-GCM ciphertext returns null cleanly when DEK exists
      const enc = await encryptProfileIdentityFieldsTx(driver, client, {
        profileId: guestProfileId,
        tenantId: tenantUuid,
        rawDocument: '10000000146',
      });
      const tampered = enc.tcknEncrypted!.slice(0, -4) + 'ffff';
      const tamperedDecrypted = await decryptProfileIdentityFieldTx(driver, client, {
        profileId: guestProfileId,
        tenantId: tenantUuid,
        tcknEncrypted: tampered,
        passportEncrypted: null,
      });
      expect(tamperedDecrypted).toBeNull();
    });
  });
});
