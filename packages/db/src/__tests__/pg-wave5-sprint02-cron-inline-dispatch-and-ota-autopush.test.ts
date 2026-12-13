import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  ExternalIntegrationHubRepository,
  OtaChannelManagerRepository,
  PostgresPoolSqlDriver,
  ServiceTicketRepository,
  toDeterministicUuid,
} from '../index.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_CRON_SECRET = 'w5s02-cron-secret-0123456789abcdef';
const TEST_SESSION_SECRET = 'w5s02-portal-session-secret-0123456789abcdef';

interface CapturedWebhookRequest {
  readonly path: string;
  readonly targetSystem: string | null;
  readonly idempotencyKey: string | null;
  readonly contentType: string | null;
  readonly body: string;
}

describe('Wave-5 Sprint 02 — Live PG 17.11 High-Frequency Crons, Inline Statutory KBS/GİB Dispatch & Auto OTA_ARI Push', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const otaRepo = new OtaChannelManagerRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);

  const tenantKey = `w5s02_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-10-10';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const gmUserId = crypto.randomUUID();
  const channelId = crypto.randomUUID();

  let receiverServer: http.Server | null = null;
  let receiverBaseUrl = '';
  const capturedRequests: CapturedWebhookRequest[] = [];
  let receiverMode: 'OK' | 'FAIL_503' = 'OK';

  let portalServer: ReturnType<typeof createPanopteshPortalServer> | null = null;
  let portalBaseUrl = '';
  let gmAuthToken = '';

  const prevCronSecret = process.env['CRON_SECRET'];
  const prevOtaEnv = process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];
  const prevKbsEnv = process.env['PANOPTES_KBS_ENDPOINT_URL'];
  const prevGibEnv = process.env['PANOPTES_GIB_ENDPOINT_URL'];
  const prevMaliPrivEnv = process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
  const prevMaliPubEnv = process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'];
  const prevMaliCertEnv = process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'];

  beforeAll(async () => {
    process.env['CRON_SECRET'] = TEST_CRON_SECRET;
    delete process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];
    delete process.env['PANOPTES_KBS_ENDPOINT_URL'];
    delete process.env['PANOPTES_GIB_ENDPOINT_URL'];

    // Generate ephemeral test RSA-2048 keypair + X.509 v3 DER cert for Mali Mühür XMLDSig tests
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const derTag = (tag: number, content: Buffer): Buffer => {
      const len = content.length;
      const lenBuf =
        len < 0x80
          ? Buffer.from([len])
          : len < 0x100
            ? Buffer.from([0x81, len])
            : Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
      return Buffer.concat([Buffer.from([tag]), lenBuf, content]);
    };
    const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
    const oidSha256Rsa = Buffer.from('06092a864886f70d01010b0500', 'hex');
    const algId = derTag(0x30, oidSha256Rsa);
    const cnOid = Buffer.from('0603550403', 'hex');
    const rdn = derTag(0x31, derTag(0x30, Buffer.concat([cnOid, derTag(0x0c, Buffer.from('PanopteshTest', 'utf8'))])));
    const dn = derTag(0x30, rdn);
    const utcNow = Buffer.from('260101000000Z', 'ascii');
    const utcExp = Buffer.from('351231235959Z', 'ascii');
    const validity = derTag(0x30, Buffer.concat([derTag(0x17, utcNow), derTag(0x17, utcExp)]));
    const tbsCert = derTag(
      0x30,
      Buffer.concat([
        derTag(0xa0, derTag(0x02, Buffer.from([0x02]))),
        derTag(0x02, Buffer.from([0x01])),
        algId,
        dn,
        validity,
        dn,
        spkiDer,
      ]),
    );
    const tbsSig = crypto.sign('sha256', tbsCert, privateKey);
    const x509Der = derTag(0x30, Buffer.concat([tbsCert, algId, derTag(0x03, Buffer.concat([Buffer.from([0x00]), tbsSig]))]));
    process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = privateKey;
    process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'] = publicKey;
    process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'] = x509Der.toString('base64');

    // 1. Start a real local HTTP receiver for OTA_ARI, KBS, GİB, and Logo webhooks
    receiverServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const path = req.url ?? '/';
        capturedRequests.push({
          path,
          targetSystem: typeof req.headers['x-panoptes-target-system'] === 'string' ? req.headers['x-panoptes-target-system'] : null,
          idempotencyKey: typeof req.headers['x-idempotency-key'] === 'string' ? req.headers['x-idempotency-key'] : null,
          contentType: typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : null,
          body,
        });
        if (receiverMode === 'FAIL_503' || path.includes('/offline-503')) {
          res.writeHead(503, { 'Content-Type': 'text/plain' });
          res.end('GATEWAY_TEMPORARILY_UNAVAILABLE');
          return;
        }
        const ackRef = `LIVE-ACK-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        if (path.includes('/kbs')) {
          res.writeHead(200, {
            'Content-Type': 'application/soap+xml; charset=utf-8',
            'x-provider-ack-ref': ackRef,
          });
          res.end(`<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope"><soap:Body><BildirimResponse><ResultCode>0</ResultCode><AckRef>${ackRef}</AckRef></BildirimResponse></soap:Body></soap:Envelope>`);
          return;
        }
        if (path.includes('/gib')) {
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'x-provider-ack-ref': ackRef,
          });
          res.end(JSON.stringify({ ok: true, envelopeCode: '1200', statusCode: '1200', integratorAckId: ackRef }));
          return;
        }
        if (path.includes('/logo')) {
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'x-provider-ack-ref': ackRef,
          });
          res.end(JSON.stringify({ ok: true, LOGICALREF: 981001, ackRef }));
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'x-provider-ack-ref': ackRef,
        });
        res.end(JSON.stringify({ ok: true, ackRef }));
      });
    });
    await new Promise<void>((resolve, reject) => {
      receiverServer!.once('error', reject);
      receiverServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const recvAddr = receiverServer.address() as AddressInfo;
    receiverBaseUrl = `http://127.0.0.1:${recvAddr.port}`;

    // 2. Seed isolated tenant topology, rate plan, and active OTA channel in live PG 17.11
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W502_${suf}`, `Wave5 Sprint02 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Sprint02 Turizm AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `86${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Thermal Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BW5_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, is_composite_parent, max_adults, max_children, hk_departure_credits)
         VALUES ($1::uuid, $2::uuid, $3, 'King Thermal Suite', false, 3, 2, 1.50)`,
        [categoryId, tenantId, `KNG5_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, '101', $4::uuid, 1, 'SEC-A', $5::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, '102', $4::uuid, 1, 'SEC-A', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unit101Id, unit102Id, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Kemal GM', 'GENERAL_MANAGER', 1, 40, true)`,
        [gmUserId, tenantId, `gm5_${suf}`],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Oda Kahvalti')`,
        [packageId, tenantId, `BB5_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 2, 'FIRST_NIGHT', 1)`,
        [cancelPolicyId, tenantId, `CP5_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, currency_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Flexible BAR', $4::uuid, $5::uuid, 'TRY')`,
        [ratePlanId, tenantId, `BAR5_${suf.slice(0, 4)}`, packageId, cancelPolicyId],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, category_id, rate_plan_id, stay_date, single_rate, double_rate, extra_adult_rate, stop_sell, closed_to_arrival_cta, closed_to_departure_ctd, min_los_nights, max_los_nights)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, '2026-10-10'::date, 4000.00, 5500.00, 1500.00, false, false, false, 1, 14),
           ($1::uuid, $2::uuid, $3::uuid, '2026-10-11'::date, 4000.00, 5500.00, 1500.00, false, false, false, 1, 14),
           ($1::uuid, $2::uuid, $3::uuid, '2026-10-12'::date, 4000.00, 5500.00, 1500.00, false, false, false, 1, 14)`,
        [tenantId, categoryId, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Booking.com AutoPush', $4, 15.00, true)`,
        [channelId, tenantId, `BKG5_${suf.slice(0, 5).toUpperCase()}`, `${receiverBaseUrl}/ota-ari-channel`],
      );
    });

    await otaRepo.upsertSkuMapping(tenantKey, {
      channelId,
      categoryId,
      ratePlanId,
      externalRoomCode: 'EXT-KNG-5',
      externalRateCode: 'EXT-BAR-5',
      rateMultiplierPct: 100,
    });

    // 3. Register GM staff member & mint a real signed Bearer session token for /api/core-pms/*
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: gmUserId,
      displayName: 'Kemal GM',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: [],
      maxApprovalLimitTry: '100000.00',
      mifareBadgeUidHex: `04C5D6E7${gmUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${gmUserId}`,
      plainPinCode: '7391',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    gmAuthToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: gmUserId,
        displayName: 'Kemal GM',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: toDeterministicUuid('tenant', tenantKey),
        tenantId: tenantKey,
        stationId: 'PMS-W5S02',
        allowedVknIds: [vknId],
        allowedOutletIds: [],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      TEST_SESSION_SECRET,
    );

    // 4. Start real web-enterprise portal server
    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve, reject) => {
      portalServer!.once('error', reject);
      portalServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const pAddr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${pAddr.port}`;
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    if (receiverServer) {
      await new Promise<void>((resolve) => receiverServer!.close(() => resolve()));
    }
    if (prevCronSecret !== undefined) process.env['CRON_SECRET'] = prevCronSecret;
    else delete process.env['CRON_SECRET'];
    if (prevOtaEnv !== undefined) process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'] = prevOtaEnv;
    else delete process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];
    if (prevMaliPrivEnv !== undefined) process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'] = prevMaliPrivEnv;
    else delete process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM'];
    if (prevMaliPubEnv !== undefined) process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'] = prevMaliPubEnv;
    else delete process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM'];
    if (prevMaliCertEnv !== undefined) process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'] = prevMaliCertEnv;
    else delete process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64'];
    if (prevKbsEnv !== undefined) process.env['PANOPTES_KBS_ENDPOINT_URL'] = prevKbsEnv;
    else delete process.env['PANOPTES_KBS_ENDPOINT_URL'];
    if (prevGibEnv !== undefined) process.env['PANOPTES_GIB_ENDPOINT_URL'] = prevGibEnv;
    else delete process.env['PANOPTES_GIB_ENDPOINT_URL'];
    await driver.close();
  });

  const countOtaAriOutboxRows = async (): Promise<Array<{ outbox_id: string; delivery_status: string; idempotency_key: string }>> => {
    return driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ outbox_id: string; delivery_status: string; idempotency_key: string }>(
        `SELECT outbox_id::text, delivery_status, idempotency_key
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND target_system = 'OTA_ARI'
         ORDER BY created_at ASC`,
        [tenantId],
      );
      return r.rows;
    });
  };

  it('W5-2.3 (1): POST rates/bulk-upsert, POST reservations, and POST reservations/:id/status each auto-enqueue & dispatch OTA_ARI outbox rows', async () => {
    expect(process.env['PANOPTES_OTA_ARI_ENDPOINT_URL']).toBeUndefined();
    const beforeCount = (await countOtaAriOutboxRows()).length;

    // 1a. POST /api/core-pms/rates/bulk-upsert
    const rateRes = await fetch(
      `${portalBaseUrl}/api/core-pms/rates/bulk-upsert?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({
          ratePlanId,
          categoryId,
          startDate: '2026-10-10',
          endDate: '2026-10-12',
          singleRate: 4400,
          doubleRate: 6100,
          extraAdultRate: 1600,
          stopSell: false,
        }),
      },
    );
    expect(rateRes.status).toBe(200);
    const afterRateRows = await countOtaAriOutboxRows();
    expect(afterRateRows.length).toBeGreaterThan(beforeCount);
    expect(afterRateRows[afterRateRows.length - 1]?.delivery_status).toBe('ACK_CONFIRMED');

    // 1b. POST /api/core-pms/reservations
    const resCreateResp = await fetch(
      `${portalBaseUrl}/api/core-pms/reservations?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({
          guestFirstName: 'Ayse',
          guestLastName: 'OtaAutoPush',
          citizenshipCountry: 'TR',
          tcknOrPassport: '10000000146',
          guestBirthDate: '1988-05-14',
          categoryId,
          ratePlanId,
          unitId: unit101Id,
          arrivalDate: '2026-10-10',
          departureDate: '2026-10-12',
          adultCount: 2,
          boardBasisCode: 'BB',
          agreedTotalTry: 12200,
        }),
      },
    );
    expect(resCreateResp.status).toBe(201);
    const resCreateBody = (await resCreateResp.json()) as { ok: boolean; reservationId: string };
    expect(resCreateBody.ok).toBe(true);
    const afterResRows = await countOtaAriOutboxRows();
    expect(afterResRows.length).toBeGreaterThan(afterRateRows.length);
    expect(afterResRows[afterResRows.length - 1]?.delivery_status).toBe('ACK_CONFIRMED');

    // 1c. POST /api/core-pms/reservations/:id/status (CANCELLED -> frees inventory & auto-pushes OTA_ARI)
    const statusResp = await fetch(
      `${portalBaseUrl}/api/core-pms/reservations/${encodeURIComponent(resCreateBody.reservationId)}/status?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({ status: 'CANCELLED', waivePenalty: true, cancellationReason: 'Guest changed plans' }),
      },
    );
    expect(statusResp.status).toBe(200);
    const afterStatusRows = await countOtaAriOutboxRows();
    expect(afterStatusRows.length).toBeGreaterThan(afterResRows.length);
    expect(afterStatusRows[afterStatusRows.length - 1]?.delivery_status).toBe('ACK_CONFIRMED');
  });

  it('W5-2.3 (2): pushAriInventoryUpdate immediately dispatches via channel_manager_connection.endpoint_url OR system_integration_credential.endpoint_url when env is unset', async () => {
    delete process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'];

    // 2a. Active channel_manager_connection.endpoint_url (no system_integration_credential row)
    const beforeReqCount = capturedRequests.length;
    const directPush = await otaRepo.pushAriInventoryUpdate(tenantKey, channelId, {
      startDate: businessDate,
      days: 2,
    });
    expect(directPush.immediateDispatch).not.toBeNull();
    expect(directPush.immediateDispatch?.ackConfirmed).toBeGreaterThanOrEqual(1);
    expect(capturedRequests.length).toBeGreaterThan(beforeReqCount);
    expect(capturedRequests[capturedRequests.length - 1]?.path).toBe('/ota-ari-channel');

    // 2b. Channel has unroutable RFC 2606 .invalid URL, but system_integration_credential (OTA_ARI) has live URL
    const credChannelId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Expedia Via Cred', 'https://unconfigured.example.invalid/ari', 18.00, true)`,
        [credChannelId, tenantId, `EXP5_${suf.slice(0, 5).toUpperCase()}`],
      );
    });
    await otaRepo.upsertSkuMapping(tenantKey, {
      channelId: credChannelId,
      categoryId,
      ratePlanId,
      externalRoomCode: 'EXP-KNG-5',
      externalRateCode: 'EXP-BAR-5',
      rateMultiplierPct: 100,
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'OTA_ARI',
      providerName: 'HotelRunner ARI Hub',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${receiverBaseUrl}/ota-ari-credential`,
      connectionStatus: 'VERIFIED',
    });

    const credPush = await otaRepo.pushAriInventoryUpdate(tenantKey, credChannelId, {
      startDate: businessDate,
      days: 2,
    });
    expect(credPush.immediateDispatch).not.toBeNull();
    expect(credPush.immediateDispatch?.ackConfirmed).toBeGreaterThanOrEqual(1);
    expect(capturedRequests[capturedRequests.length - 1]?.path).toBe('/ota-ari-credential');

    // Clean up credential so subsequent tests start clean
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.system_integration_credential WHERE tenant_id = $1::uuid AND integration_code = 'OTA_ARI'`,
        [tenantId],
      );
      await client.query(
        `UPDATE public.channel_manager_connection SET is_active = false WHERE tenant_id = $1::uuid AND channel_id = $2::uuid`,
        [tenantId, credChannelId],
      );
    });
  });

  it('W5-2.3 (3): /api/cron/tick enforces CRON_SECRET auth (401 on invalid) and executes both SLA escalation sweep and outbox dispatch via x-cron-secret and Bearer', async () => {
    // 3a. Unauthorized call -> 401
    const unauthRes = await fetch(`${portalBaseUrl}/api/cron/tick?tenantId=${encodeURIComponent(tenantKey)}`);
    expect(unauthRes.status).toBe(401);

    const wrongSecretRes = await fetch(`${portalBaseUrl}/api/cron/tick?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: { 'x-cron-secret': 'wrong-secret' },
    });
    expect(wrongSecretRes.status).toBe(401);

    // 3b. Seed an overdue service_ticket (created 90 minutes ago, HIGH priority -> L1 breach)
    //     and a PENDING LOGO_REST outbox row with a configured live credential
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'LOGO',
      providerName: 'Logo Tiger REST',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${receiverBaseUrl}/logo-cron-tick`,
      connectionStatus: 'VERIFIED',
    });
    const cronOutboxId = crypto.randomUUID();
    const ticketRepo = new ServiceTicketRepository(driver);
    const createdTicket = await ticketRepo.createTicket(
      {
        tenantId,
        actorUserUuid: gmUserId,
        actorRoleCode: 'GENERAL_MANAGER',
        actorKind: 'STAFF',
        departmentNo: 1,
        privilegeTier: 40,
      },
      {
        inboundChannel: 'FRONT_DESK',
        categoryCode: 'HOUSEKEEPING',
        priorityCode: 'HIGH',
        subject: 'Urgent AC Leak',
        descriptionText: 'Overdue SLA ticket for cron tick verification',
        targetDepartmentNo: 7,
        visibilityScope: 'DEPARTMENT_ALL',
      },
    );
    await driver.withTransaction(async (client) => {
      await client.query(
        `UPDATE public.service_ticket
            SET created_at = NOW() - INTERVAL '90 minutes',
                sla_due_at = NOW() - INTERVAL '60 minutes',
                frt_due_at = NOW() - INTERVAL '75 minutes'
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
        [tenantId, createdTicket.ticket_id],
      );
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, $5::jsonb, 'PENDING'
         )`,
        [
          cronOutboxId,
          tenantId,
          vknId,
          `LOGO_CRON_TICK_${suf}`,
          JSON.stringify({
            voucherType: 'GL_VOUCHER',
            totalDebitTry: '1500.00',
            totalCreditTry: '1500.00',
            lines: [
              { GL_ACCOUNT: '100.01.001', ENTRY_DIRECTION: 'D', DEBIT: '1500.00', CREDIT: '0.00', DESCRIPTION: 'Cash clearing' },
              { GL_ACCOUNT: '600.01.001', ENTRY_DIRECTION: 'C', DEBIT: '0.00', CREDIT: '1500.00', DESCRIPTION: 'Room revenue' },
            ],
          }),
        ],
      );
    });

    // 3c. POST /api/cron/tick with x-cron-secret header
    const tickRes = await fetch(`${portalBaseUrl}/api/cron/tick?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'POST',
      headers: { 'x-cron-secret': TEST_CRON_SECRET },
    });
    expect(tickRes.status).toBe(200);
    const tickBody = (await tickRes.json()) as {
      ok: boolean;
      job: string;
      processed: number;
      acked: number;
      failedRetry: number;
      escalated: number;
      durationMs: number;
    };
    expect(tickBody.ok).toBe(true);
    expect(tickBody.job).toBe('tick');
    expect(tickBody.escalated).toBeGreaterThanOrEqual(1);
    expect(tickBody.processed).toBeGreaterThanOrEqual(1);
    expect(tickBody.acked).toBeGreaterThanOrEqual(1);
    expect(tickBody.durationMs).toBeGreaterThanOrEqual(0);

    // Verify PG outbox row is now ACK_CONFIRMED
    const outboxAfter = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, cronOutboxId],
      );
      return r.rows[0];
    });
    expect(outboxAfter?.delivery_status).toBe('ACK_CONFIRMED');

    // 3d. Also verify GET /api/cron/tick with Authorization: Bearer
    const bearerRes = await fetch(`${portalBaseUrl}/api/cron/tick?tenantId=${encodeURIComponent(tenantKey)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${TEST_CRON_SECRET}` },
    });
    expect(bearerRes.status).toBe(200);
  });

  it('W5-2.3 (4): Inline KBS/GİB dispatch runs immediately when credentials are configured and preserves FAILED_RETRY/PENDING safely when offline or unconfigured', async () => {
    // Configure live DB credentials for KBS and GİB
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'KBS',
      providerName: 'EGM KBS 1774 Gateway',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${receiverBaseUrl}/kbs-live`,
      accountOrMerchantId: '10000000146',
      secretPlaintext: 'kbs-operator-secret',
      connectionStatus: 'VERIFIED',
    });
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'GIB',
      providerName: 'GIB e-Arsiv Integrator',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${receiverBaseUrl}/gib-live`,
      connectionStatus: 'VERIFIED',
    });

    // Create a fresh reservation on unit 102
    const createRes = await fetch(
      `${portalBaseUrl}/api/core-pms/reservations?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({
          guestFirstName: 'Mehmet',
          guestLastName: 'StatutoryLive',
          citizenshipCountry: 'TR',
          tcknOrPassport: '10000000146',
          guestBirthDate: '1985-03-20',
          categoryId,
          ratePlanId,
          unitId: unit102Id,
          arrivalDate: '2026-10-10',
          departureDate: '2026-10-11',
          adultCount: 2,
          boardBasisCode: 'BB',
          agreedTotalTry: 6100,
        }),
      },
    );
    expect(createRes.status).toBe(201);
    const { reservationId } = (await createRes.json()) as { reservationId: string };

    // 4a. Check-in -> immediately dispatches KBS_EGM XML to /kbs-live -> ACK_CONFIRMED
    const checkinRes = await fetch(
      `${portalBaseUrl}/api/core-pms/reservations/${encodeURIComponent(reservationId)}/status?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({
          status: 'CHECKED_IN',
          tcknOrPassport: '10000000146',
          citizenshipCountry: 'TR',
          birthDate: '1985-03-20',
          gender: 'M',
          fatherName: 'Hasan',
        }),
      },
    );
    expect(checkinRes.status).toBe(200);

    const kbsArrivalRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string; provider_ack_ref: string | null; generated_payload_text: string | null }>(
        `SELECT delivery_status, provider_ack_ref, generated_payload_text
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-GIRIS-${reservationId}`],
      );
      return r.rows[0];
    });
    expect(kbsArrivalRow?.delivery_status).toBe('ACK_CONFIRMED');
    expect(kbsArrivalRow?.provider_ack_ref).toContain('LIVE-ACK-');
    expect(kbsArrivalRow?.generated_payload_text).toContain('KbsKonaklamaBildirim');

    // 4b. Issue E_ARSIV folio invoice -> enqueues LOGO_SALES_INVOICE with NULL legal number (D7)
    const invRes = await fetch(
      `${portalBaseUrl}/api/core-pms/folio/${encodeURIComponent(reservationId)}/issue-invoice?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({ windowNumber: 1, documentType: 'E_ARSIV' }),
      },
    );
    expect(invRes.status).toBe(201);
    const invBody = (await invRes.json()) as {
      ok: boolean;
      invoice: { invoice_id: string; gib_invoice_number: string | null; logo_sync_status: string };
    };
    expect(invBody.invoice.gib_invoice_number).toBeNull();
    expect(invBody.invoice.logo_sync_status).toBe('QUEUED');
    const logoInvRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ target_system: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT target_system, payload_jsonb
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `LOGO_INV:${invBody.invoice.invoice_id}`],
      );
      return r.rows[0];
    });
    expect(logoInvRow?.target_system).toBe('LOGO_SALES_INVOICE');
    expect(logoInvRow?.payload_jsonb).toEqual({ invoiceId: invBody.invoice.invoice_id });

    // 4c. Point KBS credential to offline 503 endpoint & check out -> checkout still succeeds (200),
    //     and KBS_CIKIS row is durably preserved as FAILED_RETRY with retry_count = 1
    await hubRepo.upsertEncryptedCredential(tenantKey, {
      integrationCode: 'KBS',
      providerName: 'EGM KBS 1774 Gateway',
      environmentMode: 'PRODUCTION',
      endpointUrl: `${receiverBaseUrl}/kbs/offline-503`,
      connectionStatus: 'VERIFIED',
    });

    const checkoutRes = await fetch(
      `${portalBaseUrl}/api/core-pms/reservations/${encodeURIComponent(reservationId)}/status?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({ status: 'CHECKED_OUT' }),
      },
    );
    expect(checkoutRes.status).toBe(200);

    const kbsDepartureRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string; retry_count: number; last_error_detail: string | null }>(
        `SELECT delivery_status, retry_count, last_error_detail
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-CIKIS-${reservationId}`],
      );
      return r.rows[0];
    });
    expect(kbsDepartureRow?.delivery_status).toBe('FAILED_RETRY');
    expect(kbsDepartureRow?.retry_count).toBe(1);
    expect(kbsDepartureRow?.last_error_detail).toContain('HTTP_503');

    // 4d. Remove GİB credential (unconfigured) & issue second invoice -> stays PENDING cleanly
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `DELETE FROM public.system_integration_credential WHERE tenant_id = $1::uuid AND integration_code IN ('GIB', 'LOGO')`,
        [tenantId],
      );
    });
    const invUnconfRes = await fetch(
      `${portalBaseUrl}/api/core-pms/folio/${encodeURIComponent(reservationId)}/issue-invoice?tenantId=${encodeURIComponent(tenantKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gmAuthToken}`,
        },
        body: JSON.stringify({ windowNumber: 1, documentType: 'E_ARSIV' }),
      },
    );
    expect(invUnconfRes.status).toBe(201);
    const invUnconfBody = (await invUnconfRes.json()) as { ok: boolean; invoice: { invoice_id: string } };
    const gibPendingRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string; target_system: string }>(
        `SELECT delivery_status, target_system FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `LOGO_INV:${invUnconfBody.invoice.invoice_id}`],
      );
      return r.rows[0];
    });
    expect(gibPendingRow?.target_system).toBe('LOGO_SALES_INVOICE');
    expect(gibPendingRow?.delivery_status).toBe('PENDING');
  });
});
