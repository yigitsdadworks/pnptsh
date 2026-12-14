import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  can,
  grantServerVerifiedCheckerApproval,
  mintSignedActorContextHeaders,
  mintSignedSessionToken,
  signActorSessionContext,
  signSessionPayloadHmacHex,
  verifyActorSessionHeader,
  verifySignedSessionToken,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  CoreStaffIamRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { startStationUsbBridgeDaemon, TcpPcscBridgeTransport, type StationUsbBridgeDaemonHandle } from '@panoptesh/station-usb-bridge';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

function extractCookieValue(setCookies: string[], cookieName: string): string {
  for (const header of setCookies) {
    const match = header.match(new RegExp(`${cookieName}=([^;\\s]+)`));
    if (match?.[1]) {
      return `${cookieName}=${match[1]}`;
    }
  }
  return '';
}

function getSetCookies(res: Response): string[] {
  const headersAny = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof headersAny.getSetCookie === 'function') {
    return headersAny.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

describe('Wave-6 Sprint 01 — Tenant Session Binding, Domain CRUD Lockdown, Server Maker-Checker & Secret Hardening', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantAKey = `w6s01a_${suf}`;
  const tenantBKey = `w6s01b_${suf}`;
  const tenantAId = toDeterministicUuid('tenant', tenantAKey);
  const tenantBId = toDeterministicUuid('tenant', tenantBKey);

  const vknAId = crypto.randomUUID();
  const vknBId = crypto.randomUUID();
  const blockAId = crypto.randomUUID();
  const catAId = crypto.randomUUID();
  const unitAId = crypto.randomUUID();
  const makerApprovalId = crypto.randomUUID();
  const settlementId = crypto.randomUUID();
  const invoiceId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const profileId = crypto.randomUUID();

  const gmAUsername = `w6_gma_${suf}`;
  const gmAPin = '918273';
  const accAUsername = `w6_acca_${suf}`;
  const accAPin = '647382';
  const hkAUsername = `w6_hka_${suf}`;
  const hkAPin = '554433';
  const throttleUsername = `w6_thr_${suf}`;
  const throttlePin = '314159';
  const gmBUsername = `w6_gmb_${suf}`;
  const gmBPin = '192837';

  let gmAUserUuid = '';
  let accAUserUuid = '';
  let hkAUserUuid = '';
  let gmBUserUuid = '';

  const sessionSecret = 'wave6-sprint01-hmac-session-secret-64chars-testing-only-123456';
  const downtimeKek = 'wave6-sprint01-master-downtime-kek-testing-only-1234567890abcd';
  const cronSecret = 'wave6-sprint01-cron-secret-987654';
  const usbToken = 'wave6-sprint01-usb-hardware-token';

  const savedEnv: Record<string, string | undefined> = {};
  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let usbBridge: StationUsbBridgeDaemonHandle | null = null;
  let gmACookie = '';
  let accACookie = '';
  let hkACookie = '';
  let gmBCookie = '';

  const createdTemplateIds: string[] = [];

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
      'PANOPTES_DOWNTIME_KEK',
      'PANOPTESH_DOWNTIME_KEY_HEX',
      'CRON_SECRET',
      'PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT',
      'PANOPTESH_HARDWARE_SERVICE_TOKEN',
      'NODE_ENV',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTES_DOWNTIME_KEK'] = downtimeKek;
    delete process.env['PANOPTESH_DOWNTIME_KEY_HEX'];
    process.env['CRON_SECRET'] = cronSecret;
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';
    process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] = usbToken;

    const bizDate = '2026-10-15';
    await driver.withTransaction(async (client) => {
      // Seed Tenant A and Tenant B
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date), ($5::uuid, $6, $7, $8::date)`,
        [
          tenantAId,
          `W6A_${suf}`,
          `Wave6 Tenant A ${suf}`,
          bizDate,
          tenantBId,
          `W6B_${suf}`,
          `Wave6 Tenant B ${suf}`,
          bizDate,
        ],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01'),
                ($2::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($2::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantAId, tenantBId],
      );

      // Legal Entities & Tax Numbers
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Tenant A Hospitality AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1),
           ($4::uuid, $5::uuid, $6, 'Tenant B Thermal AS', 'Ankara VD', 'OPERATOR_RESORT', 1, 1)`,
        [
          vknAId,
          tenantAId,
          `77${crypto.randomInt(10000000, 99999999)}`,
          vknBId,
          tenantBId,
          `88${crypto.randomInt(10000000, 99999999)}`,
        ],
      );

      // Facility topology on Tenant A for maker-checker & settlement FK setup
      await client.query(
        `INSERT INTO public.campus_building_block
           (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, 'BLKA', 'Wave6 Block A', 'HOTEL', 'JANDARMA')`,
        [blockAId, tenantAId],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, base_occupancy_adults, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe King', 2, 2, 1)`,
        [catAId, tenantAId, `W6_CAT_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, '801', $4::uuid, 8, 'SEC-8', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unitAId, tenantAId, vknAId, blockAId, catAId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
         VALUES ($1::uuid, $2::uuid, 'Can', 'Demir', 'TR')`,
        [profileId, tenantAId],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title)
         VALUES ($1::uuid, $2::uuid, 'AGENCY', $3, '1234567890', 'Wave6 Agency AS')`,
        [cariId, tenantAId, `CARI_${suf}`],
      );
      await client.query(
        `INSERT INTO public.e_document_invoice
           (invoice_id, tenant_id, seller_vkn_id, buyer_cari_id, gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts, business_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'E_FATURA', $6, NOW(), $7::date)`,
        [invoiceId, tenantAId, vknAId, cariId, crypto.randomUUID(), `EFA2026${suf.slice(0, 6).toUpperCase()}`, bizDate],
      );
      await client.query(
        `INSERT INTO public.city_ledger_ar_settlement
           (settlement_id, tenant_id, invoice_id, cari_id, logo_bank_voucher_ref, invoice_fx_rate, payment_fx_rate,
            settled_fx_amount, realized_kur_farki_try, pro_rata_kdv_01_try, pro_rata_kdv_10_try, pro_rata_kdv_20_try,
            exempt_00_try, konaklama_vergisi_excluded_try, open_balance_try, settlement_status, invoice_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 99001, 1.0000, 1.0000,
                 500.00, 0.00, 0.00, 50.00, 0.00,
                 0.00, 10.00, 620.00, 'PARTIAL', $5::date)`,
        [settlementId, tenantAId, invoiceId, cariId, bizDate],
      );
    });

    // Seed real PostgreSQL scrypt staff accounts across Tenant A and Tenant B
    const gmA = await iamRepo.upsertStaffUser(tenantAId, {
      username: gmAUsername,
      fullName: 'Tenant A General Manager',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmAPin,
      isActive: true,
    });
    gmAUserUuid = gmA.user_id;

    const accA = await iamRepo.upsertStaffUser(tenantAId, {
      username: accAUsername,
      fullName: 'Tenant A Accountant',
      roleCode: 'D16_CHIEF_ACCOUNTANT',
      departmentNo: 16,
      pinCode: accAPin,
      isActive: true,
    });
    accAUserUuid = accA.user_id;

    const hkA = await iamRepo.upsertStaffUser(tenantAId, {
      username: hkAUsername,
      fullName: 'Tenant A Room Attendant',
      roleCode: 'D07_ROOM_ATTENDANT',
      departmentNo: 7,
      pinCode: hkAPin,
      isActive: true,
    });
    hkAUserUuid = hkA.user_id;

    await iamRepo.upsertStaffUser(tenantAId, {
      username: throttleUsername,
      fullName: 'Tenant A Throttle Target',
      roleCode: 'FRONT_DESK_AGENT',
      departmentNo: 5,
      pinCode: throttlePin,
      isActive: true,
    });

    const gmB = await iamRepo.upsertStaffUser(tenantBId, {
      username: gmBUsername,
      fullName: 'Tenant B General Manager',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmBPin,
      isActive: true,
    });
    gmBUserUuid = gmB.user_id;

    // Seed pending Maker-Checker request by Accountant A on Tenant A
    await driver.withTenantTransaction(tenantAId, async (client) => {
      await client.query(
        `INSERT INTO public.maker_checker_approval_request
           (approval_id, tenant_id, screen_code, action_code, target_aggregate_type, target_aggregate_id,
            maker_user_id, maker_reason_code, maker_notes, financial_impact_try, before_state_jsonb, proposed_after_jsonb, approval_status)
         VALUES
           ($1::uuid, $2::uuid, 'FIN-01', 'FIN_REBATE_POST', 'FOLIO_WINDOW', $3::uuid,
            $4::uuid, 'GUEST_RECOVERY', 'Wave6 test rebate', 25000.00, '{}'::jsonb, '{"rebateTry":25000}'::jsonb, 'PENDING')`,
        [makerApprovalId, tenantAId, unitAId, accAUserUuid],
      );
    });

    // Boot live Portal Server + Gateway
    portalServer = createPanopteshPortalServer({ sessionHmacSecret: sessionSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    // Boot live Station USB Bridge (no hardware card reader transport -> strict fail-closed)
    usbBridge = await startStationUsbBridgeDaemon({
      port: 0,
      host: '127.0.0.1',
      serviceAuthToken: usbToken,
      masterKeyHex: crypto.randomBytes(32).toString('hex'),
    });

    expect(hkAUserUuid).toBeTruthy();
    expect(gmBUserUuid).toBeTruthy();

    // Helper login via real POST /api/session/switch-badge WITHOUT sending default-tenant
    const loginUser = async (username: string, pinCode: string, expectedTenantUuid: string): Promise<string> => {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, pinCode }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      expect(res.status, `login status for ${username}: ${JSON.stringify(json)}`).toBe(200);
      expect(json['authSource']).toBe('POSTGRESQL_IAM_STAFF_USER');
      expect(json['tenantUuid']).toBe(expectedTenantUuid);
      const cookie = extractCookieValue(getSetCookies(res), 'panoptesh_session');
      expect(cookie).toMatch(/^panoptesh_session=/);
      return cookie;
    };

    gmACookie = await loginUser(gmAUsername, gmAPin, tenantAId);
    accACookie = await loginUser(accAUsername, accAPin, tenantAId);
    hkACookie = await loginUser(hkAUsername, hkAPin, tenantAId);
    gmBCookie = await loginUser(gmBUsername, gmBPin, tenantBId);
  }, 45_000);

  afterAll(async () => {
    if (usbBridge) {
      await usbBridge.stop();
      usbBridge = null;
    }
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
      portalServer = null;
    }

    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.audit_trail_events WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.superapp_rate_limit_bucket WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.maker_checker_approval_request WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.city_ledger_ar_settlement WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.e_document_invoice WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.b2b_cari_account WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.guest_message_template WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.golden_profile WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.physical_unit WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.unit_category WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
      });
    } finally {
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await driver.close();
    }
  });

  it('W6-1.1a: Resolves tenant strictly from authenticated iam_staff_user session and blocks all cross-tenant Tenant-B access with 403 TENANT_CONTEXT_MISMATCH', async () => {
    const portalCrossReads = [
      `${portalBaseUrl}/api/live-state?tenantId=${tenantBId}`,
      `${portalBaseUrl}/api/domain/records/guest_message_template?tenantId=${tenantBId}`,
    ];
    for (const url of portalCrossReads) {
      const r1 = await fetch(url, { headers: { Cookie: gmACookie } });
      expect(r1.status).toBe(403);
      const b1 = (await r1.json()) as Record<string, unknown>;
      expect(b1['error']).toBe('TENANT_CONTEXT_MISMATCH');

      const r2 = await fetch(url.split('?')[0]!, {
        headers: { Cookie: gmACookie, 'x-tenant-id': tenantBId },
      });
      expect(r2.status).toBe(403);
      const b2 = (await r2.json()) as Record<string, unknown>;
      expect(b2['error']).toBe('TENANT_CONTEXT_MISMATCH');
    }

    const portalCrossWrite = await fetch(`${portalBaseUrl}/api/domain/records/guest_message_template`, {
      method: 'POST',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantBId,
        template_code: 'PRE_ARRIVAL',
        locale_code: 'tr',
        channel_type: 'EMAIL',
        subject_line: 'Cross Tenant Probe',
        body_template: 'Must be blocked',
      }),
    });
    expect(portalCrossWrite.status).toBe(403);
    expect(((await portalCrossWrite.json()) as Record<string, unknown>)['error']).toBe('TENANT_CONTEXT_MISMATCH');

    // Edge Gateway direct cross-tenant probes with signed Tenant-A actor header
    const gmAActor: ActorContext = {
      id: gmAUsername,
      staffUserUuid: gmAUserUuid,
      tenantUuid: tenantAId,
      tenantId: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [vknAId],
    };

    const gwReportMismatch = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: `/reports/SUMMARY?tenantId=${tenantBId}`,
      headers: mintSignedActorContextHeaders(gmAActor, sessionSecret),
      body: { tenantId: tenantBId },
    });
    expect(gwReportMismatch.status).toBe(403);
    expect((gwReportMismatch.body as Record<string, unknown>)['error']).toBe('TENANT_CONTEXT_MISMATCH');

    const gwOfflineMismatch = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/offline/downtime-pack',
      headers: mintSignedActorContextHeaders(gmAActor, sessionSecret),
      body: { tenantId: tenantBId, deviceId: 'DEV-X' },
    });
    expect(gwOfflineMismatch.status).toBe(403);
    expect((gwOfflineMismatch.body as Record<string, unknown>)['error']).toBe('TENANT_CONTEXT_MISMATCH');
  });

  it('W6-1.1b: Rejects tokens/headers with missing/expired expiresAtIso, missing tenantUuid, or replayed jti', async () => {
    expect(() =>
      mintSignedSessionToken(
        {
          actorId: gmAUsername,
          tenantUuid: tenantAId,
          roleCode: 'GENERAL_MANAGER',
          expiresAtIso: '',
        },
        sessionSecret,
      ),
    ).toThrow(/SESSION_EXPIRY_REQUIRED/);

    // Construct legacy/crafted tokens lacking expiresAtIso or tenantUuid
    const craftToken = (payloadObj: Record<string, unknown>): string => {
      const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
      const sig = signSessionPayloadHmacHex(encoded, sessionSecret);
      return `${encoded}.${sig}`;
    };

    const missingExpiryTok = craftToken({
      actorId: gmAUsername,
      tenantUuid: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      jti: crypto.randomUUID(),
    });
    expect(verifySignedSessionToken(missingExpiryTok, sessionSecret)).toMatchObject({
      valid: false,
      reason: 'SESSION_TOKEN_MISSING_EXPIRY',
    });

    const missingTenantTok = craftToken({
      actorId: gmAUsername,
      roleCode: 'GENERAL_MANAGER',
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      jti: crypto.randomUUID(),
    });
    expect(verifySignedSessionToken(missingTenantTok, sessionSecret)).toMatchObject({
      valid: false,
      reason: 'SESSION_TOKEN_MISSING_TENANT',
    });

    const expiredTok = craftToken({
      actorId: gmAUsername,
      tenantUuid: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      expiresAtIso: new Date(Date.now() - 60_000).toISOString(),
      jti: crypto.randomUUID(),
    });
    expect(verifySignedSessionToken(expiredTok, sessionSecret)).toMatchObject({
      valid: false,
      reason: 'SESSION_TOKEN_EXPIRED',
    });

    // Reject expired & missing-tenant cookies over live HTTP
    const httpExpired = await fetch(`${portalBaseUrl}/api/live-state`, {
      headers: { Cookie: `panoptesh_session=${expiredTok}` },
    });
    expect(httpExpired.status).toBe(401);

    const httpMissingTenant = await fetch(`${portalBaseUrl}/api/live-state`, {
      headers: { Cookie: `panoptesh_session=${missingTenantTok}` },
    });
    expect(httpMissingTenant.status).toBe(401);

    // Single-use jti replay & exp verification on signed actor context headers
    const gmAActor: ActorContext = {
      id: gmAUsername,
      staffUserUuid: gmAUserUuid,
      tenantUuid: tenantAId,
      tenantId: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [vknAId],
    };
    const headersOnce = mintSignedActorContextHeaders(gmAActor, sessionSecret, 60_000);
    const firstCheck = verifyActorSessionHeader(
      headersOnce['x-actor-context'],
      headersOnce['x-actor-signature'],
      sessionSecret,
    );
    expect(firstCheck.valid).toBe(true);

    const replayCheck = verifyActorSessionHeader(
      headersOnce['x-actor-context'],
      headersOnce['x-actor-signature'],
      sessionSecret,
    );
    expect(replayCheck.valid).toBe(false);
    expect(replayCheck.reason).toBe('ACTOR_HEADER_REPLAYED');

    // Replay over HTTP gateway returns 401
    const gwReplayHeaders = mintSignedActorContextHeaders(gmAActor, sessionSecret, 60_000);
    const gwFirst = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/reports/SUMMARY',
      headers: gwReplayHeaders,
      body: { tenantId: tenantAId },
    });
    expect(gwFirst.status).toBe(200);
    const gwReplay = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/reports/SUMMARY',
      headers: gwReplayHeaders,
      body: { tenantId: tenantAId },
    });
    expect(gwReplay.status).toBe(401);
    expect((gwReplay.body as Record<string, unknown>)['error']).toBe('ACTOR_HEADER_REPLAYED');

    const expiredActorPayload = JSON.stringify({
      ...gmAActor,
      tenantUuid: tenantAId,
      exp: Date.now() - 5_000,
      jti: crypto.randomUUID(),
    });
    const expiredActorHeaders = {
      'x-actor-context': expiredActorPayload,
      'x-actor-signature': signActorSessionContext(expiredActorPayload, sessionSecret),
    };
    const gwExpired = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/reports/SUMMARY',
      headers: expiredActorHeaders,
      body: { tenantId: tenantAId },
    });
    expect(gwExpired.status).toBe(401);
    expect((gwExpired.body as Record<string, unknown>)['error']).toBe('ACTOR_HEADER_EXPIRED');
  });

  it('W6-1.2a: Allows reads on readOnly tables for authorized roles, enforces per-table permissions, and blocks generic POST/PATCH/DELETE on workflow-exclusive tables', async () => {
    // 1. Authorized role can read readOnly ledger, invoice, audit, and clinical tables cleanly
    for (const readableReadOnlyKey of [
      'folio_ledger_entry',
      'e_document_invoice',
      'audit_trail_events',
      'spa_health_intake_form',
    ]) {
      const res = await fetch(`${portalBaseUrl}/api/domain/records/${readableReadOnlyKey}`, {
        headers: { Cookie: gmACookie },
      });
      expect(res.status, `GET ${readableReadOnlyKey} must succeed 200`).toBe(200);
      const body = (await res.json()) as { ok: boolean; rows: unknown[] };
      expect(body.ok).toBe(true);
      expect(Array.isArray(body.rows)).toBe(true);
    }

    // 2. Unauthorized ROOM_ATTENDANT cannot read CRM, Finance, Audit, or Clinical tables via generic CRUD
    for (const restrictedKey of [
      'guest_message_template',
      'folio_ledger_entry',
      'audit_trail_events',
      'spa_health_intake_form',
    ]) {
      const res = await fetch(`${portalBaseUrl}/api/domain/records/${restrictedKey}`, {
        headers: { Cookie: hkACookie },
      });
      expect(res.status, `ROOM_ATTENDANT GET ${restrictedKey} must fail 403`).toBe(403);
    }

    // 3. Direct POST, PATCH, and DELETE on ALL 19 readOnly tables fail closed with 403 USE_DOMAIN_WORKFLOW_ENDPOINT / AUDIT_TRAIL_APPEND_ONLY_FORBIDDEN
    const readOnlyTables = Object.values(DYNAMIC_DOMAIN_TABLE_REGISTRY).filter((t) => t.readOnly);
    expect(readOnlyTables.map((t) => t.key).sort()).toEqual([
      'audit_trail_events',
      'city_ledger_ar_settlement',
      'e_document_invoice',
      'folio_ledger_entry',
      'ftr_clinical_cure_session',
      'hk_room_cleaning_task',
      'hoa_aidat_installment_accrual',
      'infirmary_and_muster_log',
      'maker_checker_approval_request',
      'medical_insurance_gop_guarantee',
      'payment_card_preauth',
      'promissory_senet_note',
      'rental_pool_consignment_payout',
      'spa_health_intake_form',
      'system_integration_credential',
      'timeshare_deed_contract',
      'ts_qa_and_commission_ledger',
      'wms_stock_movement_ledger',
      'wms_three_way_match_voucher',
    ]);

    for (const def of readOnlyTables) {
      const expectedCode =
        def.tableName === 'audit_trail_events'
          ? 'AUDIT_TRAIL_APPEND_ONLY_FORBIDDEN'
          : 'USE_DOMAIN_WORKFLOW_ENDPOINT';

      const postRes = await fetch(`${portalBaseUrl}/api/domain/records/${def.key}`, {
        method: 'POST',
        headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: tenantAId }),
      });
      expect(postRes.status, `POST ${def.key}`).toBe(403);
      expect(((await postRes.json()) as Record<string, unknown>)['error']).toBe(expectedCode);

      const patchRes = await fetch(`${portalBaseUrl}/api/dynamic-domain/${def.key}/${crypto.randomUUID()}/update`, {
        method: 'POST',
        headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: tenantAId }),
      });
      expect(patchRes.status, `PATCH alias ${def.key}`).toBe(403);
      expect(((await patchRes.json()) as Record<string, unknown>)['error']).toBe(expectedCode);

      const delRes = await fetch(`${portalBaseUrl}/api/domain/records/${def.key}/${crypto.randomUUID()}`, {
        method: 'DELETE',
        headers: { Cookie: gmACookie },
      });
      expect(delRes.status, `DELETE ${def.key}`).toBe(403);
      expect(((await delRes.json()) as Record<string, unknown>)['error']).toBe(expectedCode);
    }
  });

  it('W6-1.2b: Enforces optimistic concurrency (409), soft-cancel instead of DELETE, HARD_DELETE_FORBIDDEN on financial tables, and SHA-256 hash-chained audit_trail_events', async () => {
    // 1. Insert editable CRM template
    const createRes = await fetch(`${portalBaseUrl}/api/domain/records/guest_message_template`, {
      method: 'POST',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template_code: 'PRE_ARRIVAL',
        locale_code: 'en',
        channel_type: 'EMAIL',
        subject_line: 'Welcome to Wave6 Thermal Resort',
        body_template: 'Initial template body',
      }),
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as { ok: boolean; row: Record<string, unknown> };
    expect(createdJson.ok).toBe(true);
    const templateId = String(createdJson.row['template_id']);
    const initialUpdatedAt = String(createdJson.row['updated_at']);
    expect(templateId).toBeTruthy();
    expect(initialUpdatedAt).toBeTruthy();
    createdTemplateIds.push(templateId);

    // 2. Patch with matching expectedUpdatedAt succeeds & bumps updated_at
    const patchOk = await fetch(`${portalBaseUrl}/api/domain/records/guest_message_template/${templateId}`, {
      method: 'PATCH',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject_line: 'Updated Wave6 Welcome',
        expectedUpdatedAt: initialUpdatedAt,
      }),
    });
    expect(patchOk.status).toBe(200);
    const patchOkJson = (await patchOk.json()) as { ok: boolean; row: Record<string, unknown> };
    expect(patchOkJson.row['subject_line']).toBe('Updated Wave6 Welcome');

    // 3. Re-patching with stale expectedUpdatedAt returns 409 CONCURRENT_MODIFICATION_CONFLICT
    const patchStale = await fetch(`${portalBaseUrl}/api/domain/records/guest_message_template/${templateId}`, {
      method: 'PATCH',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject_line: 'Stale Overwrite Attempt',
        expectedUpdatedAt: initialUpdatedAt,
      }),
    });
    expect(patchStale.status).toBe(409);
    expect(((await patchStale.json()) as Record<string, unknown>)['error']).toBe('CONCURRENT_MODIFICATION_CONFLICT');

    // 4. DELETE performs soft-cancel (is_active = false) without deleting PG row
    const softDelRes = await fetch(`${portalBaseUrl}/api/domain/records/guest_message_template/${templateId}`, {
      method: 'DELETE',
      headers: { Cookie: gmACookie },
    });
    expect(softDelRes.status).toBe(200);
    const softDelJson = (await softDelRes.json()) as { ok: boolean; softCancelled: boolean; row: Record<string, unknown> };
    expect(softDelJson.softCancelled).toBe(true);
    expect(softDelJson.row['is_active']).toBe(false);

    const dbTemplateCheck = await driver.withTenantTransaction(tenantAId, (c) =>
      c.query<{ template_id: string; is_active: boolean }>(
        `SELECT template_id::text, is_active FROM public.guest_message_template WHERE tenant_id = $1::uuid AND template_id = $2::uuid`,
        [tenantAId, templateId],
      ),
    );
    expect(dbTemplateCheck.rows.length).toBe(1);
    expect(dbTemplateCheck.rows[0]!.is_active).toBe(false);

    // 5. Financial table with hardDeleteForbidden (and not readOnly) rejects DELETE with 403 HARD_DELETE_FORBIDDEN
    const hardDelForbiddenRes = await fetch(
      `${portalBaseUrl}/api/domain/records/finance_petty_cash_voucher/${settlementId}`,
      {
        method: 'DELETE',
        headers: { Cookie: gmACookie },
      },
    );
    expect(hardDelForbiddenRes.status).toBe(403);
    expect(((await hardDelForbiddenRes.json()) as Record<string, unknown>)['error']).toBe('HARD_DELETE_FORBIDDEN');

    // 6. Verify immutable SHA-256 hash-chained audit_trail_events rows appended inside same TX
    const auditRes = await driver.withTenantTransaction(tenantAId, (c) =>
      c.query<{
        shard_seq_no: string;
        action_type: string;
        prev_event_sha256: string;
        event_sha256: string;
      }>(
        `SELECT shard_seq_no::text, action_type, prev_event_sha256, event_sha256
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND origin_node = 'DOMAIN_CRUD' AND aggregate_id = $2::uuid
          ORDER BY shard_seq_no ASC`,
        [tenantAId, templateId],
      ),
    );
    expect(auditRes.rows.map((r) => r.action_type)).toEqual([
      'DOMAIN_CRUD_INSERT',
      'DOMAIN_CRUD_UPDATE',
      'DOMAIN_CRUD_SOFT_CANCEL',
    ]);
    expect(auditRes.rows[0]!.event_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(auditRes.rows[1]!.prev_event_sha256).toBe(auditRes.rows[0]!.event_sha256);
    expect(auditRes.rows[2]!.prev_event_sha256).toBe(auditRes.rows[1]!.event_sha256);
  });

  it('W6-1.3a: Throttles failed PIN logins via public.superapp_rate_limit_bucket returning 429 TOO_MANY_ATTEMPTS + Retry-After, and clears bucket on valid login', async () => {
    let lockedResponse: Response | null = null;
    for (let i = 0; i < 7; i++) {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: throttleUsername,
          tenantId: tenantAId,
          pinCode: '000000',
        }),
      });
      if (res.status === 429) {
        lockedResponse = res;
        break;
      }
      expect(res.status).toBe(401);
    }

    expect(lockedResponse).not.toBeNull();
    expect(lockedResponse!.status).toBe(429);
    const retryAfter = Number(lockedResponse!.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThan(0);
    const lockBody = (await lockedResponse!.json()) as Record<string, unknown>;
    expect(lockBody['error']).toBe('TOO_MANY_ATTEMPTS');

    // Verify PostgreSQL bucket row recorded the lock
    const bucketRows = await driver.withTenantTransaction(tenantAId, (c) =>
      c.query<{ attempt_count: number; locked_until: string | null }>(
        `SELECT attempt_count, locked_until::text FROM public.superapp_rate_limit_bucket
          WHERE tenant_id = $1::uuid AND bucket_key LIKE $2`,
        [tenantAId, `STAFF_PIN:${tenantAId}:%`],
      ),
    );
    expect(bucketRows.rows.some((r) => r.attempt_count >= 5 && Boolean(r.locked_until))).toBe(true);

    // Once bucket lock expires (simulated in PG by resetting locked_until to past), valid login succeeds & clears failure count
    await driver.withTenantTransaction(tenantAId, (c) =>
      c.query(
        `UPDATE public.superapp_rate_limit_bucket SET locked_until = NULL WHERE tenant_id = $1::uuid`,
        [tenantAId],
      ),
    );
    const goodRes = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: throttleUsername, pinCode: throttlePin }),
    });
    expect(goodRes.status).toBe(200);
  });

  it('W6-1.3b: Blocks /api/live-state for unauthorized roles (403), prevents /reports liveState spoofing, and enforces server-side Maker-Checker (self-approval forbidden)', async () => {
    // 1. ROOM_ATTENDANT cannot access /api/live-state
    const liveDenied = await fetch(`${portalBaseUrl}/api/live-state`, {
      headers: { Cookie: hkACookie },
    });
    expect(liveDenied.status).toBe(403);

    const liveAllowed = await fetch(`${portalBaseUrl}/api/live-state`, {
      headers: { Cookie: gmACookie },
    });
    expect(liveAllowed.status).toBe(200);

    // 2. /reports ignores caller-supplied liveState override
    const gmAActor: ActorContext = {
      id: gmAUsername,
      staffUserUuid: gmAUserUuid,
      tenantUuid: tenantAId,
      tenantId: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [vknAId],
    };
    const rptBaseline = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/reports/SUMMARY',
      headers: mintSignedActorContextHeaders(gmAActor, sessionSecret),
      body: { tenantId: tenantAId },
    });
    expect(rptBaseline.status).toBe(200);

    const rptTampered = await portalServer!.gateway.handleRpcRequest({
      method: 'POST',
      path: '/reports/SUMMARY',
      headers: mintSignedActorContextHeaders(gmAActor, sessionSecret),
      body: {
        tenantId: tenantAId,
        liveState: {
          trialBalanceDebitTry: '999999999.00',
          folioDebitTotalTry: '999999999.00',
          reservationsCount: 99999,
          arrivals: [{ reservationId: 'SPOOF', guestName: 'Spoof' }],
        },
      },
    });
    expect(rptTampered.status).toBe(200);
    expect((rptTampered.body as Record<string, unknown>)['reportFamilies']).toEqual(
      (rptBaseline.body as Record<string, unknown>)['reportFamilies'],
    );

    // 3. can() Gate 10 ignores JSON-supplied checkerApprovedByActorId unless server symbol granted
    const spoofedPolicy = can(gmAActor, 'FIN_REBATE_POST', {
      financialImpactTry: 50000,
      checkerApprovedByActorId: 'spoofed-other-gm',
    });
    expect(spoofedPolicy.allowed).toBe(false);
    expect(spoofedPolicy.reason).toBe('REQUIRES_MAKER_CHECKER');

    // Self-approval denied immediately by grantServerVerifiedCheckerApproval
    expect(() =>
      grantServerVerifiedCheckerApproval(gmAActor, gmAActor.id, {
        financialImpactTry: 50000,
      }),
    ).toThrow(/SELF_APPROVAL_FORBIDDEN/);

    // Distinct checker symbol succeeds
    const validCheckerCtx = grantServerVerifiedCheckerApproval(gmAActor, accAUsername, {
      financialImpactTry: 50000,
    });
    const distinctEval = can(gmAActor, 'FIN_REBATE_POST', validCheckerCtx);
    expect(distinctEval.allowed).toBe(true);

    // HTTP Maker-Checker: same maker (accA) cannot self-approve even by spoofing checkerApprovedByActorId / approverActor
    const selfSpoofHttp = await fetch(`${portalBaseUrl}/api/maker-checker/${makerApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: accACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        checkerApprovedByActorId: gmAUsername,
        approverActor: { id: gmAUsername, roleCode: 'GENERAL_MANAGER', tenantUuid: tenantAId },
      }),
    });
    expect(selfSpoofHttp.status).toBe(403);
    expect(((await selfSpoofHttp.json()) as Record<string, unknown>)['error']).toBe('CLIENT_APPROVER_OVERRIDE_FORBIDDEN');

    const selfDirectHttp = await fetch(`${portalBaseUrl}/api/maker-checker/${makerApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: accACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkerApprovedByActorId: gmAUsername }),
    });
    expect(selfDirectHttp.status).toBe(403);
    expect(((await selfDirectHttp.json()) as Record<string, unknown>)['error']).toBe('SELF_APPROVAL_FORBIDDEN');

    // Tenant B GM cannot approve Tenant A's proposal
    const crossTenantApprove = await fetch(`${portalBaseUrl}/api/maker-checker/${makerApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: gmBCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect([403, 404]).toContain(crossTenantApprove.status);

    // Distinct Tenant-A Checker GM approves successfully via authenticated session
    const checkerApproveHttp = await fetch(`${portalBaseUrl}/api/maker-checker/${makerApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'Verified dual-control approval' }),
    });
    expect(checkerApproveHttp.status).toBe(200);
    const approveJson = (await checkerApproveHttp.json()) as Record<string, unknown>;
    expect(approveJson['ok']).toBe(true);
    expect(approveJson['checkerApprovedByActorId']).toBe(gmAUsername);

    const dbMcCheck = await driver.withTenantTransaction(tenantAId, (c) =>
      c.query<{ approval_status: string }>(
        `SELECT approval_status FROM public.maker_checker_approval_request WHERE tenant_id = $1::uuid AND approval_id = $2::uuid`,
        [tenantAId, makerApprovalId],
      ),
    );
    expect(dbMcCheck.rows[0]!.approval_status).toBe('APPROVED');
  });

  it('W6-1.3c: Strips sensitive telemetry from unauthenticated /healthz, enforces HKDF downtime keys without default key or client key, redacts USB bridge keys, and returns opaque 500s', async () => {
    // 1. /healthz unauthenticated vs authenticated
    const unauthHealth = await portalServer!.gateway.handleRpcRequest({
      method: 'GET',
      path: '/healthz',
      headers: {},
    });
    expect(unauthHealth.status).toBe(200);
    const unauthBody = unauthHealth.body as Record<string, unknown>;
    expect(unauthBody['status']).toBeDefined();
    expect(unauthBody['dbReadiness']).toBeUndefined();
    expect(unauthBody['outboxDepth']).toBeUndefined();
    expect(unauthBody['edgeLease']).toBeUndefined();

    const cronHealth = await portalServer!.gateway.handleRpcRequest({
      method: 'GET',
      path: '/healthz',
      headers: { authorization: `Bearer ${cronSecret}` },
    });
    expect(cronHealth.status).toBe(200);
    const cronBody = cronHealth.body as Record<string, unknown>;
    expect(cronBody['dbReadiness']).toBeDefined();
    expect(cronBody['outboxDepth']).toBeDefined();
    expect(cronBody['edgeLease']).toBeDefined();

    // 2. Downtime pack rejects client passphraseKeyHex, derives HKDF key per device, fails closed in production without KEK
    const clientKeyRes = await fetch(`${portalBaseUrl}/api/offline/downtime-pack`, {
      method: 'POST',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: 'POS-TERM-01',
        passphraseKeyHex: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      }),
    });
    expect(clientKeyRes.status).toBe(400);
    expect(((await clientKeyRes.json()) as Record<string, unknown>)['error']).toBe('CLIENT_PASSPHRASE_KEY_FORBIDDEN');

    const hkdfPack1 = await fetch(`${portalBaseUrl}/api/offline/downtime-pack`, {
      method: 'POST',
      headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'POS-TERM-01' }),
    });
    expect(hkdfPack1.status).toBe(200);
    const pack1Json = (await hkdfPack1.json()) as Record<string, unknown>;
    expect(pack1Json['keyDerivationMethod']).toBe('HKDF_SHA256_DEVICE_KEY');
    expect(JSON.stringify(pack1Json)).not.toContain(downtimeKek);
    expect(JSON.stringify(pack1Json)).not.toContain('keyHex');

    const prevNodeEnv = process.env['NODE_ENV'];
    const prevKek = process.env['PANOPTES_DOWNTIME_KEK'];
    try {
      process.env['NODE_ENV'] = 'production';
      delete process.env['PANOPTES_DOWNTIME_KEK'];
      const prodNoKek = await fetch(`${portalBaseUrl}/api/offline/downtime-pack`, {
        method: 'POST',
        headers: { Cookie: gmACookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: 'POS-TERM-02' }),
      });
      expect(prodNoKek.status).toBe(500);
    } finally {
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
      if (prevKek === undefined) delete process.env['PANOPTES_DOWNTIME_KEK'];
      else process.env['PANOPTES_DOWNTIME_KEK'] = prevKek;
    }

    // 3. Station USB Bridge: without connected reader -> 503 CARD_READER_NOT_PRESENT; with TCP PC/SC bridge but no cardUidHex -> 503 READER_CARD_NOT_DETECTED (no 04A1B2C3D4E5F6 fallback); with explicit UID -> 200 without exposing raw DESFire keys/APDU frames
    const disconnectedRes = await fetch(`${usbBridge!.url}/api/usb/kale-encode`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hardware-service-token': usbToken,
      },
      body: JSON.stringify({ stayId: 'STAY-W6-1', primaryDoorAddr: 'A-801' }),
    });
    expect(disconnectedRes.status).toBe(503);
    const disconnectedJson = (await disconnectedRes.json()) as Record<string, unknown>;
    expect(disconnectedJson['error']).toBe('CARD_READER_NOT_PRESENT');
    expect(JSON.stringify(disconnectedJson)).not.toContain('04A1B2C3D4E5F6');

    // Start real localhost TCP PC/SC responder socket and verify connected bridge behavior
    const pcscTcpServer = net.createServer((sock) => {
      sock.on('data', () => {
        sock.end(
          JSON.stringify({
            sw1: 0x90,
            sw2: 0x00,
            readerName: 'ACR122U-LOCAL-TCP',
            atrHex: '3B8F8001804F0CA000000306030001000000006A',
          }),
        );
      });
    });
    await new Promise<void>((resolve) => pcscTcpServer.listen(0, '127.0.0.1', () => resolve()));
    const pcscAddr = pcscTcpServer.address() as AddressInfo;
    usbBridge!.kaleEncoder.setCardReaderTransport(
      new TcpPcscBridgeTransport({ host: '127.0.0.1', port: pcscAddr.port }),
    );
    try {
      const noUidRes = await fetch(`${usbBridge!.url}/api/usb/kale-encode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hardware-service-token': usbToken,
        },
        body: JSON.stringify({ stayId: 'STAY-W6-1', primaryDoorAddr: 'A-801' }),
      });
      expect(noUidRes.status).toBe(503);
      const noUidJson = (await noUidRes.json()) as Record<string, unknown>;
      expect(noUidJson['error']).toBe('READER_CARD_NOT_DETECTED');
      expect(JSON.stringify(noUidJson)).not.toContain('04A1B2C3D4E5F6');

      const withUidRes = await fetch(`${usbBridge!.url}/api/usb/kale-encode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hardware-service-token': usbToken,
        },
        body: JSON.stringify({
          stayId: 'STAY-W6-2',
          primaryDoorAddr: 'A-801',
          cardUidHex: '04998877665544',
        }),
      });
      expect(withUidRes.status).toBe(200);
      const withUidJson = (await withUidRes.json()) as Record<string, unknown>;
      expect(withUidJson['writeSuccess']).toBe(true);
      expect(withUidJson['diversifiedKeySector1Hex']).toBeUndefined();
      expect(withUidJson['diversifiedKeySector2Hex']).toBeUndefined();
      expect(withUidJson['apduFrames']).toBeUndefined();
    } finally {
      pcscTcpServer.closeAllConnections?.();
      await new Promise<void>((resolve) => pcscTcpServer.close(() => resolve()));
    }

    // 4. Unified api/index.mjs handler returns opaque 500 Internal server error without stack or internal message
    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    let brokenServer: http.Server | null = null;
    try {
      const apiIndexMod = (await import(
        /* @vite-ignore */ pathToFileURL(path.join(REPO_ROOT, 'api/index.mjs')).href
      )) as {
        default: (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;
      };
      brokenServer = http.createServer((req, res) => {
        let threwOnce = false;
        Object.defineProperty(req, 'url', {
          get() {
            if (!threwOnce) {
              threwOnce = true;
              throw new Error('SENSITIVE_PG_SECRET_CONNECTION_LEAK_XYZ');
            }
            return '/login';
          },
        });
        void apiIndexMod.default(req, res);
      });
      await new Promise<void>((resolve) => brokenServer!.listen(0, '127.0.0.1', () => resolve()));
      const brokenAddr = brokenServer.address() as AddressInfo;
      const errRes = await fetch(`http://127.0.0.1:${brokenAddr.port}/login`);
      expect(errRes.status).toBe(500);
      const errJson = (await errRes.json()) as Record<string, unknown>;
      expect(errJson['error']).toBe('INTERNAL_SERVER_ERROR');
      expect(errJson['message']).toBe('Internal server error');
      expect(typeof errJson['requestId']).toBe('string');
      expect(JSON.stringify(errJson)).not.toContain('SENSITIVE_PG_SECRET_CONNECTION_LEAK_XYZ');
      expect(errJson['stack']).toBeUndefined();
    } finally {
      if (brokenServer) {
        brokenServer.closeAllConnections?.();
        await new Promise<void>((resolve) => brokenServer!.close(() => resolve()));
      }
      process.chdir(prevCwd);
    }
  }, 45_000);
});
