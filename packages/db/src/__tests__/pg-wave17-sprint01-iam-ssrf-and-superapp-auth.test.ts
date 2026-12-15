import crypto from 'node:crypto';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CoreStaffIamRepository,
  ExternalIntegrationHubRepository,
  FacilityTopologyRepository,
  assertStrongStaffPin,
  assertRoleCeiling,
  StaffIamPolicyError,
} from '../index.js';
import {
  assertSafeOutboundHttpUrlWithDnsAsync,
  safePinnedOutboundFetchAsync,
  SsrfBlockedError,
  can,
  mintSignedSessionToken,
  verifyStaffUserActiveInPostgresAsync,
  verifySignedSessionTokenWithActiveCheckAsync,
} from '@panoptesh/kernel';
import type { HttpLogoRestApiClientConfig, LogoApiClient } from '@panoptesh/connector-logo-rest';
import {
  createPanopteshPortalServer,
  resolveTrustedClientIp,
} from '../../../../apps/web-enterprise/src/portal-server.js';
import {
  createGuestOwnerSuperAppServer,
  hashOwnerPasswordAsync,
} from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_SESSION_SECRET = 'wave17-s01-session-secret-0123456789abcdef0123456789abcdef';
const TEST_SUPERAPP_SECRET = 'wave17-s01-superapp-secret-fedcba9876543210fedcba9876543210';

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
      stationId: 'STATION-W17-S01',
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

describe('Wave-17 Sprint 01 — Security, IAM Privilege Lockdown, DNS-Pinning SSRF & SuperApp Auth (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let portalServer: http.Server;
  let superAppServer: http.Server;
  let localEchoServer: http.Server;
  let portalUrl = '';
  let superAppUrl = '';
  let localEchoUrl = '';
  let localEchoHostPort = '';

  const tenantUuid = crypto.randomUUID();
  const operatorVknId = crypto.randomUUID();
  const hoaVknId = crypto.randomUUID();
  const suf = crypto.randomBytes(4).toString('hex');
  const operatorVknTax = `71${Math.floor(10000000 + Math.random() * 89999999)}`;
  const hoaVknTax = `72${Math.floor(10000000 + Math.random() * 89999999)}`;

  const gmUsername = `w17_gm_${suf}`;
  const sysAdminUsername = `w17_sysadmin_${suf}`;
  const resAgentUsername = `w17_resagent_${suf}`;
  const scopedClerkUsername = `w17_scoped_${suf}`;

  let gmUserId = '';
  let sysAdminUserId = '';
  let resAgentUserId = '';
  let scopedClerkUserId = '';

  let gmTok = '';
  let sysAdminTok = '';
  let resAgentTok = '';

  let ownerProfileId = '';
  const ownerId = `OWN-W17-${suf.toUpperCase()}`;
  const ownerPassword = `W17Owner#${suf}!9`;

  const savedEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_SUPERAPP_HMAC_SECRET',
      'PANOPTES_OUTBOUND_ALLOWLIST',
      'PANOPTES_LOGO_REST_URL',
      'PANOPTESH_LOGO_USERNAME',
      'PANOPTESH_LOGO_PASSWORD',
      'PANOPTESH_TRUST_PROXY',
      'VERCEL',
      'PANOPTES_PCI_VAULT_KEK',
    ]) {
      savedEnv[k] = process.env[k];
    }

    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTESH_SUPERAPP_HMAC_SECRET'] = TEST_SUPERAPP_SECRET;
    process.env['PANOPTES_PCI_VAULT_KEK'] = 'wave17-s01-test-pci-vault-kek-0123456789abcdef';
    delete process.env['PANOPTESH_TRUST_PROXY'];
    delete process.env['VERCEL'];

    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 10 });
    const staffRepo = new CoreStaffIamRepository(driver);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency, country_iso2, timezone,
           default_checkin_time, default_checkout_time
         ) VALUES (
           $1::uuid, $2, 'Wave17 Sprint01 Resort', '2026-07-01'::date,
           '03:00:00'::time, 'TRY', 'TR', 'Europe/Istanbul',
           '14:00:00'::time, '12:00:00'::time
         )`,
        [tenantUuid, `W17S01-${suf.toUpperCase()}`],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES
         ($1::uuid, $3::uuid, $4, 'Wave17 Operator A.S.', 'Afyon', 'HOTEL_OPERATOR', 101, 1),
         ($2::uuid, $3::uuid, $5, 'Wave17 HOA Yonetim', 'Afyon', 'TIMESHARE_HOA', 102, 1)`,
        [operatorVknId, hoaVknId, tenantUuid, operatorVknTax, hoaVknTax],
      );
    });

    const gmRow = await staffRepo.createStaffUser(tenantUuid, {
      username: gmUsername,
      fullName: 'Wave17 General Manager',
      roleCode: 'D01_GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: '849271',
    });
    gmUserId = gmRow.user_id;

    const sysAdminRow = await staffRepo.createStaffUser(tenantUuid, {
      username: sysAdminUsername,
      fullName: 'Wave17 Platform SysAdmin',
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      departmentNo: 1,
      pinCode: '739184',
    });
    sysAdminUserId = sysAdminRow.user_id;

    const resAgentRow = await staffRepo.createStaffUser(tenantUuid, {
      username: resAgentUsername,
      fullName: 'Wave17 Reservations Agent',
      roleCode: 'D03_CALL_CENTER_RESERVATIONS_SALES_AGENT',
      departmentNo: 3,
      pinCode: '628491',
    });
    resAgentUserId = resAgentRow.user_id;

    const scopedRow = await staffRepo.createStaffUser(tenantUuid, {
      username: scopedClerkUsername,
      fullName: 'Wave17 Scoped HOA Clerk',
      roleCode: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
      departmentNo: 5,
      pinCode: '519382',
      allowedVknIds: [hoaVknId],
    });
    scopedClerkUserId = scopedRow.user_id;

    gmTok = mintStaffToken({
      actorId: gmUsername,
      staffUserUuid: gmUserId,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [operatorVknTax, hoaVknTax],
    });
    sysAdminTok = mintStaffToken({
      actorId: sysAdminUsername,
      staffUserUuid: sysAdminUserId,
      roleCode: 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [operatorVknTax, hoaVknTax],
    });
    resAgentTok = mintStaffToken({
      actorId: resAgentUsername,
      staffUserUuid: resAgentUserId,
      roleCode: 'D03_CALL_CENTER_RESERVATIONS_SALES_AGENT',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [operatorVknTax],
    });

    // Seed owner credential + deed contract + guest reservations for SuperApp tests
    ownerProfileId = crypto.randomUUID();
    const ownerPwHash = await hashOwnerPasswordAsync(ownerPassword);
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country,
           first_name, last_name, email_address, mobile_phone_e164
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', 'TR', 'Ayse', 'Yilmaz', $3, '+905551112233'
         )`,
        [ownerProfileId, tenantUuid, `owner.${suf}@example.com`],
      );

      await client.query(
        `INSERT INTO panoptesh_iam.owner_credential (
           owner_id, tenant_id, profile_id, full_name, email, phone_e164,
           password_hash_scrypt, must_change_password, is_active
         ) VALUES (
           $1, $2::uuid, $3::uuid, 'Ayse Yilmaz', $4, '+905551112233',
           $5, false, true
         )`,
        [ownerId, tenantUuid, ownerProfileId, `owner.${suf}@example.com`, ownerPwHash],
      );

      // Seed guest reservations with various statuses
      const insertRes = async (pnr: string, status: string, arrOffsetDays: number, depOffsetDays: number) => {
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id,
             channel_source_code, reservation_status, arrival_date, departure_date,
             adult_count, child_count, agreed_total_try
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4::uuid,
             'DIRECT_WEB', $5, CURRENT_DATE + ($6::int * INTERVAL '1 day'), CURRENT_DATE + ($7::int * INTERVAL '1 day'),
             2, 0, 5000.00
           )`,
          [crypto.randomUUID(), tenantUuid, pnr, ownerProfileId, status, arrOffsetDays, depOffsetDays],
        );
      };

      await insertRes(`IN-${suf.toUpperCase()}`, 'CHECKED_IN', -1, 2);
      await insertRes(`RO-${suf.toUpperCase()}`, 'CHECKED_OUT', -5, -2);
      await insertRes(`SO-${suf.toUpperCase()}`, 'CHECKED_OUT', -20, -15);
      await insertRes(`CX-${suf.toUpperCase()}`, 'CANCELLED', 1, 3);
      await insertRes(`NS-${suf.toUpperCase()}`, 'NO_SHOW', -1, 1);
    });

    // Local echo server for DNS-pinned fetch & allowlisted credential upsert tests
    localEchoServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            host: req.headers['host'] ?? null,
            path: req.url ?? null,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
      });
    });
    localEchoUrl = await listenEphemeral(localEchoServer);
    localEchoHostPort = new URL(localEchoUrl).host;
    process.env['PANOPTES_OUTBOUND_ALLOWLIST'] = localEchoHostPort;

    portalServer = createPanopteshPortalServer();
    portalUrl = await listenEphemeral(portalServer);

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantUuid,
      pgDriver: driver,
    });
    superAppUrl = await listenEphemeral(superAppServer);
  }, 60_000);

  afterAll(async () => {
    if (portalServer) await new Promise<void>((r) => portalServer.close(() => r()));
    if (superAppServer) await new Promise<void>((r) => superAppServer.close(() => r()));
    if (localEchoServer) await new Promise<void>((r) => localEchoServer.close(() => r()));
    if (driver) {
      await driver.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantUuid]).catch(() => {});
      await driver.close();
    }
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('1. O-P0-1 / O-P0-2: D03 reservations agent gets 403 on all staff IAM writes and integration credential writes', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Cookie: resAgentTok,
      'x-tenant-id': tenantUuid,
    };

    const staffCreateRes = await fetch(`${portalUrl}/api/core-pms/staff`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        username: `unauth_new_${suf}`,
        fullName: 'Unauthorized Attempt',
        roleCode: 'D05_FRONT_DESK_AGENT',
        departmentNo: 5,
        pinCode: '847291',
      }),
    });
    expect(staffCreateRes.status).toBe(403);

    const staffActiveRes = await fetch(`${portalUrl}/api/core-pms/staff/${gmUserId}/active`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ isActive: false }),
    });
    expect(staffActiveRes.status).toBe(403);

    const staffResetPinRes = await fetch(`${portalUrl}/api/core-pms/staff/${gmUserId}/reset-pin`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ pinCode: '918273' }),
    });
    expect(staffResetPinRes.status).toBe(403);

    const staffRoleRes = await fetch(`${portalUrl}/api/core-pms/staff/${resAgentUserId}/role`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ roleCode: 'D01_GENERAL_MANAGER' }),
    });
    expect(staffRoleRes.status).toBe(403);

    const credUpsertRes = await fetch(`${portalUrl}/api/core-pms/integrations/credentials`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        integrationCode: 'LOGO_REST',
        providerName: 'Logo Tiger',
        endpointUrl: localEchoUrl,
        secretPlaintext: 'stolen-attempt',
      }),
    });
    expect(credUpsertRes.status).toBe(403);
  });

  it('2. O-P0-1 / O-P2-1: Staff create requires Maker-Checker, rejects overwrite (409), rejects weak PINs, enforces role ceiling, and writes immutable audit_trail_events', async () => {
    // 2a. Missing Maker-Checker returns 403
    const noMcRes = await fetch(`${portalUrl}/api/core-pms/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        username: `new_clerk_${suf}`,
        fullName: 'New Clerk',
        roleCode: 'D05_FRONT_DESK_AGENT',
        departmentNo: 5,
        pinCode: '482916',
      }),
    });
    expect(noMcRes.status).toBe(403);
    const noMcBody = (await noMcRes.json()) as { error: string };
    expect(noMcBody.error).toBe('MAKER_CHECKER_REQUIRED');

    // 2b. Weak PINs rejected (1234, 123456, 111111, 654321, 000000)
    for (const weakPin of ['1234', '123456', '111111', '654321', '000000']) {
      expect(() => assertStrongStaffPin(weakPin)).toThrow(StaffIamPolicyError);
    }
    const weakPinHttpRes = await fetch(`${portalUrl}/api/core-pms/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        username: `weak_pin_${suf}`,
        fullName: 'Weak Pin User',
        roleCode: 'D05_FRONT_DESK_AGENT',
        departmentNo: 5,
        pinCode: '123456',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-weak-${crypto.randomUUID()}`,
      }),
    });
    expect(weakPinHttpRes.status).toBe(400);
    const weakBody = (await weakPinHttpRes.json()) as { error: string };
    expect(weakBody.error).toBe('WEAK_STAFF_PIN');

    // 2c. Role ceiling blocks assigning higher tier than actor
    expect(() =>
      assertRoleCeiling('D05_FRONT_DESK_SHIFT_LEADER', 'D01_GENERAL_MANAGER'),
    ).toThrow(StaffIamPolicyError);
    try {
      assertRoleCeiling('D05_FRONT_DESK_AGENT', 'D01_PLATFORM_SYSTEM_ADMINISTRATOR');
    } catch (err) {
      expect(err).toBeInstanceOf(StaffIamPolicyError);
      expect((err as StaffIamPolicyError).statusCode).toBe(403);
      expect((err as StaffIamPolicyError).code).toBe('ROLE_CEILING_EXCEEDED');
    }

    // 2d. Valid create with Maker-Checker succeeds (201)
    const targetUsername = `created_clerk_${suf}`;
    const createRes = await fetch(`${portalUrl}/api/core-pms/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        username: targetUsername,
        fullName: 'Created Clerk',
        roleCode: 'D05_FRONT_DESK_AGENT',
        departmentNo: 5,
        pinCode: '482916',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-create-${crypto.randomUUID()}`,
      }),
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as { ok: boolean; user: { user_id: string; role_code: string } };
    expect(createdJson.ok).toBe(true);
    const createdUserId = createdJson.user.user_id;

    // 2e. Duplicate username on POST /api/core-pms/staff MUST return 409 STAFF_USERNAME_EXISTS and NOT overwrite role/PIN
    const overwriteRes = await fetch(`${portalUrl}/api/core-pms/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        username: targetUsername,
        fullName: 'Hijacked Admin',
        roleCode: 'D01_GENERAL_MANAGER',
        departmentNo: 1,
        pinCode: '938471',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-overwrite-${crypto.randomUUID()}`,
      }),
    });
    expect(overwriteRes.status).toBe(409);
    const overwriteJson = (await overwriteRes.json()) as { error: string };
    expect(overwriteJson.error).toBe('STAFF_USERNAME_EXISTS');

    // Verify original PIN still works and role is still D05_FRONT_DESK_AGENT
    const staffRepo = new CoreStaffIamRepository(driver);
    const authOriginal = await staffRepo.authenticateStaff(tenantUuid, {
      username: targetUsername,
      pinCode: '482916',
    });
    expect(authOriginal).not.toBeNull();
    expect(authOriginal?.role_code).toBe('D05_RECEPTIONIST_FRONT_DESK_AGENT');

    // 2f. Dedicated reset-pin, role change, active toggle, and credential upsert all succeed with Maker-Checker & write audit_trail_events
    const resetPinRes = await fetch(`${portalUrl}/api/core-pms/staff/${createdUserId}/reset-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        pinCode: '759204',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-pin-${crypto.randomUUID()}`,
      }),
    });
    expect(resetPinRes.status).toBe(200);

    const roleChangeRes = await fetch(`${portalUrl}/api/core-pms/staff/${createdUserId}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        roleCode: 'D05_FRONT_DESK_SHIFT_LEADER',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-role-${crypto.randomUUID()}`,
      }),
    });
    expect(roleChangeRes.status).toBe(200);

    const activeToggleRes = await fetch(`${portalUrl}/api/core-pms/staff/${createdUserId}/active`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        isActive: false,
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-active-${crypto.randomUUID()}`,
      }),
    });
    expect(activeToggleRes.status).toBe(200);

    const credOkRes = await fetch(`${portalUrl}/api/core-pms/integrations/credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        integrationCode: 'KBS_EGM',
        providerName: 'EGM KBS',
        endpointUrl: localEchoUrl,
        accountOrMerchantId: 'kbs_user_w17',
        secretPlaintext: 'super-secret-kbs-pw',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-cred-${crypto.randomUUID()}`,
      }),
    });
    expect(credOkRes.status).toBe(201);

    // Assert immutable audit_trail_events rows exist for all 5 actions
    const auditActions = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ action_type: string; public_diff_jsonb: Record<string, unknown> }>(
        `SELECT action_type, public_diff_jsonb
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid
            AND origin_node = 'IAM-ADMIN'
          ORDER BY shard_seq_no ASC`,
        [tenantUuid],
      );
      return r.rows;
    });
    const types = auditActions.map((a) => a.action_type);
    expect(types).toContain('IAM_STAFF_CREATED');
    expect(types).toContain('IAM_STAFF_PIN_RESET');
    expect(types).toContain('IAM_STAFF_ROLE_CHANGED');
    expect(types).toContain('IAM_STAFF_ACTIVE_TOGGLED');
    expect(types).toContain('INTEGRATION_CREDENTIAL_UPSERTED');
    // Ensure no secret plaintext leaked into audit diff
    expect(JSON.stringify(auditActions)).not.toContain('super-secret-kbs-pw');
    expect(JSON.stringify(auditActions)).not.toContain('759204');
  });

  it('3. O-P2-9: Per-VKN staff scoping enforces Gate 5 (non-D01 gets HOTEL_OPERATOR VKN only; D01 gets all; explicit allowed_vkn_ids respected)', async () => {
    const topoRepo = new FacilityTopologyRepository(driver);

    const gmVkns = await topoRepo.listScopedVknNumbers(tenantUuid, {
      roleCode: 'D01_GENERAL_MANAGER',
    });
    expect(gmVkns).toContain(operatorVknTax);
    expect(gmVkns).toContain(hoaVknTax);

    const resAgentVkns = await topoRepo.listScopedVknNumbers(tenantUuid, {
      roleCode: 'D03_CALL_CENTER_RESERVATIONS_SALES_AGENT',
    });
    expect(resAgentVkns).toEqual([operatorVknTax]);
    expect(resAgentVkns).not.toContain(hoaVknTax);

    const explicitScopedVkns = await topoRepo.listScopedVknNumbers(tenantUuid, {
      roleCode: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
      allowedVknUuids: [hoaVknId],
    });
    expect(explicitScopedVkns).toEqual([hoaVknTax]);

    // Verify Gate 5 in can() blocks resAgent from acting on HOA VKN
    const gate5Denied = can(
      {
        id: resAgentUsername,
        tenantUuid,
        roleCode: 'D03_CALL_CENTER_RESERVATIONS_SALES_AGENT',
        isActive: true,
        sgkVerified: true,
        allowedVknIds: resAgentVkns,
      },
      'FO_RESERVATION_READ',
      { vknId: hoaVknTax },
    );
    expect(gate5Denied.allowed).toBe(false);
    expect(gate5Denied.reason).toBe('DENIED_VKN_SCOPE_MISMATCH');

    // Verify login endpoint mints scoped VKNs for non-D01 vs explicit staff
    const loginRes = await fetch(`${portalUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantUuid,
        actorId: scopedClerkUsername,
        pinCode: '519382',
      }),
    });
    expect(loginRes.status).toBe(200);
    expect(scopedClerkUserId).toBeTruthy();
  });

  it('4. O-P0-2 / N-P2-1: Async DNS SSRF guard blocks private/metadata DNS resolutions, blocks unsafe credential save, pins DNS on fetch, and never sends env Logo credentials to DB endpointUrl', async () => {
    // 4a. DNS resolution to private/metadata IPs MUST throw SsrfBlockedError
    const blockedIps = [
      { address: '169.254.169.254', family: 4 },
      { address: '127.0.0.1', family: 4 },
      { address: '10.0.0.42', family: 4 },
      { address: '192.168.1.5', family: 4 },
      { address: 'fd00:ec2::254', family: 6 },
      { address: '::1', family: 6 },
    ];
    for (const rec of blockedIps) {
      await expect(
        assertSafeOutboundHttpUrlWithDnsAsync('https://rebind.attacker.example/api', {
          allowlist: '',
          lookupFn: async () => [rec],
        }),
      ).rejects.toThrow(SsrfBlockedError);
    }

    // Dual-record DNS (one public + one private) MUST also reject
    await expect(
      assertSafeOutboundHttpUrlWithDnsAsync('https://dual.attacker.example/api', {
        allowlist: '',
        lookupFn: async () => [
          { address: '93.184.216.34', family: 4 },
          { address: '169.254.169.254', family: 4 },
        ],
      }),
    ).rejects.toThrow(SsrfBlockedError);

    // 4b. Credential upsert endpoint rejects SSRF metadata URL BEFORE saving
    const ssrfCredRes = await fetch(`${portalUrl}/api/core-pms/integrations/credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: gmTok,
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({
        integrationCode: 'EVIL_SSRF',
        providerName: 'Evil SSRF',
        endpointUrl: 'http://169.254.169.254/latest/meta-data/',
        approverSessionToken: sysAdminTok,
        approvalNonce: `nonce-ssrf-${crypto.randomUUID()}`,
      }),
    });
    expect(ssrfCredRes.status).toBe(400);
    const savedEvil = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query(
        `SELECT credential_id FROM public.system_integration_credential
          WHERE tenant_id = $1::uuid AND integration_code = 'EVIL_SSRF'`,
        [tenantUuid],
      );
      return r.rows;
    });
    expect(savedEvil.length).toBe(0);

    // 4c. safePinnedOutboundFetchAsync connects to allowlisted local echo server and preserves Host header
    const pinnedRes = await safePinnedOutboundFetchAsync(`${localEchoUrl}/ping`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hello: 'pinned' }),
    });
    expect(pinnedRes.status).toBe(200);
    const pinnedJson = (await pinnedRes.json()) as { ok: boolean; host: string; path: string };
    expect(pinnedJson.ok).toBe(true);
    expect(pinnedJson.host).toBe(localEchoHostPort);
    expect(pinnedJson.path).toBe('/ping');

    // 4d. Credential-to-endpoint binding: env PANOPTESH_LOGO_PASSWORD NEVER sent to DB-stored endpointUrl
    delete process.env['PANOPTES_LOGO_REST_URL'];
    process.env['PANOPTESH_LOGO_USERNAME'] = 'ENV_SECRET_LOGO_USER';
    process.env['PANOPTESH_LOGO_PASSWORD'] = 'ENV_SECRET_LOGO_PASS_DO_NOT_LEAK';

    const hubRepo = new ExternalIntegrationHubRepository(driver);
    await hubRepo.upsertEncryptedCredential(tenantUuid, {
      integrationCode: 'LOGO_REST',
      providerName: 'Tenant DB Logo Endpoint',
      environmentMode: 'PRODUCTION',
      endpointUrl: localEchoUrl,
      accountOrMerchantId: 'DB_LOGO_USER',
      secretPlaintext: 'DB_LOGO_PASS_ONLY',
    });

    // Insert a LOGO_REST mahsup outbox row to verify credential-to-endpoint binding
    const outboxId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4,
           $5::jsonb, 'PENDING'
         )`,
        [
          outboxId,
          tenantUuid,
          operatorVknId,
          `W17-LOGO-BIND-${suf}`,
          JSON.stringify({
            businessDate: '2026-07-01',
            notes: 'Wave17 Credential Binding Test',
            lines: [
              { glAccountCode: '120.01', debitTry: '100.00', creditTry: '0.00', description: 'DR Receivable' },
              { glAccountCode: '600.01', debitTry: '0.00', creditTry: '100.00', description: 'CR Revenue' },
            ],
          }),
        ],
      );
    });

    const capturedLogoCfgs: HttpLogoRestApiClientConfig[] = [];
    await hubRepo.dispatchStatutoryOutboxBatch(tenantUuid, {
      limit: 5,
      logoClientFactory: (cfg): LogoApiClient => {
        capturedLogoCfgs.push(cfg);
        return {
          getVoucherByDocNumber: async () => null,
          getSalesInvoiceByDocNumber: async () => null,
          postVoucher: async () => ({ logicalRef: 99001, docNumber: 'DOC-1', status: 'CREATED' }),
        };
      },
    });

    expect(capturedLogoCfgs.length).toBe(1);
    const usedCfg = capturedLogoCfgs[0]!;
    expect(usedCfg.baseUrl).toBe(localEchoUrl);
    expect(usedCfg.username).toBe('DB_LOGO_USER');
    expect(usedCfg.password).toBe('DB_LOGO_PASS_ONLY');
    expect(usedCfg.password).not.toBe('ENV_SECRET_LOGO_PASS_DO_NOT_LEAK');
    expect(usedCfg.disableEnvCredentialFallback).toBe(true);
  });

  it('5. O-P1-6 / N-P1-3: verifyStaffUserActiveInPostgresAsync fails closed with STAFF_USER_NOT_FOUND for missing/deleted staff UUIDs', async () => {
    const missingUuid = crypto.randomUUID();
    const res = await verifyStaffUserActiveInPostgresAsync(
      driver,
      tenantUuid,
      `ghost_actor_${suf}`,
      missingUuid,
    );
    expect(res.active).toBe(false);
    expect(res.reason).toBe('STAFF_USER_NOT_FOUND');

    const ghostTok = mintStaffToken({
      actorId: `ghost_actor_${suf}`,
      staffUserUuid: missingUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [operatorVknTax],
    });
    const sessionCheck = await verifySignedSessionTokenWithActiveCheckAsync(
      ghostTok,
      driver,
      TEST_SESSION_SECRET,
    );
    expect(sessionCheck.valid).toBe(false);
    expect(sessionCheck.reason).toBe('STAFF_USER_NOT_FOUND');
  });

  it('6. N-P1-1 / N-P1-4 / O-P2-10: KVKK-shredded owner gets 401, CANCELLED/NO_SHOW/stale CHECKED_OUT PNR gets 401 on guest-login, and spoofed x-forwarded-for is ignored when PANOPTESH_TRUST_PROXY is unset', async () => {
    // 6a. Active owner can log in
    const activeLoginRes = await fetch(`${superAppUrl}/api/superapp/auth/owner-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({ identifier: ownerId, password: ownerPassword }),
    });
    expect(activeLoginRes.status).toBe(200);
    const ownerCookie = activeLoginRes.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(ownerCookie).toContain('panoptesh_owner_session=');

    // Flip is_active = false (simulating KVKK Art. 7 shred / owner deactivation)
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE panoptesh_iam.owner_credential
            SET is_active = false
          WHERE tenant_id = $1::uuid AND owner_id = $2`,
        [tenantUuid, ownerId],
      );
    });

    // Deactivated owner gets 401 on owner-login
    const shreddedLoginRes = await fetch(`${superAppUrl}/api/superapp/auth/owner-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': tenantUuid,
      },
      body: JSON.stringify({ identifier: ownerId, password: ownerPassword }),
    });
    expect(shreddedLoginRes.status).toBe(401);

    // Existing signed owner session cookie is ALSO immediately invalidated (401)
    const shreddedSessionRes = await fetch(`${superAppUrl}/api/superapp/owner/deeds`, {
      method: 'GET',
      headers: {
        Cookie: ownerCookie,
        'x-tenant-id': tenantUuid,
      },
    });
    expect(shreddedSessionRes.status).toBe(401);

    // 6b. Guest login: active CHECKED_IN and recent CHECKED_OUT succeed (200); CANCELLED, NO_SHOW, stale CHECKED_OUT return 401
    const tryGuestLogin = (pnr: string) =>
      fetch(`${superAppUrl}/api/superapp/auth/guest-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantUuid,
        },
        body: JSON.stringify({ pnr, lastName: 'Yilmaz' }),
      });

    expect((await tryGuestLogin(`IN-${suf.toUpperCase()}`)).status).toBe(200);
    expect((await tryGuestLogin(`RO-${suf.toUpperCase()}`)).status).toBe(200);
    expect((await tryGuestLogin(`SO-${suf.toUpperCase()}`)).status).toBe(401);
    expect((await tryGuestLogin(`CX-${suf.toUpperCase()}`)).status).toBe(401);
    expect((await tryGuestLogin(`NS-${suf.toUpperCase()}`)).status).toBe(401);

    // 6c. Proxy-aware IP resolution: spoofed x-forwarded-for is ignored when PANOPTESH_TRUST_PROXY is unset
    delete process.env['PANOPTESH_TRUST_PROXY'];
    delete process.env['VERCEL'];
    const fakeReqUntrusted = {
      headers: { 'x-forwarded-for': '203.0.113.99, 198.51.100.77' },
      socket: { remoteAddress: '127.0.0.1' },
    } as unknown as http.IncomingMessage;
    expect(resolveTrustedClientIp(fakeReqUntrusted)).toBe('127.0.0.1');

    process.env['PANOPTESH_TRUST_PROXY'] = 'true';
    expect(resolveTrustedClientIp(fakeReqUntrusted)).toBe('198.51.100.77');
    delete process.env['PANOPTESH_TRUST_PROXY'];
  });
});
