import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';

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

describe('Wave-3 Sprint 02 — Vercel Single-Domain Routing, Serverless Lifecycle & Authenticated Cron', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);
  const integrationHub = new ExternalIntegrationHubRepository(driver);

  const tenantKey = `w3s02_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w3s02_admin_${suf}`;
  const adminPin = '246810';
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const outboxId = crypto.randomUUID();
  const bridgeSecret = 'wave3-sprint02-bridge-hmac-secret-32chars!!';
  const sessionSecret = 'wave3-sprint02-session-hmac-secret-32chars!';
  const cronSecret = 'wave3-sprint02-cron-bearer-secret-999';

  const savedEnv: Record<string, string | undefined> = {};
  let unifiedHttpServer: http.Server | null = null;
  let unifiedBaseUrl = '';
  let apiIndexMod: {
    default: (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;
    selectTargetServer: (
      urlPath: string,
      servers: {
        portalServer: unknown;
        posKdsServer: unknown;
        staffPwaServer: unknown;
        guestSuperAppServer: unknown;
      },
    ) => unknown;
  };

  beforeAll(async () => {
    for (const key of [
      'DATABASE_URL',
      'VERCEL',
      'CRON_SECRET',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_BRIDGE_HMAC_SECRET',
      'PG_POOL_MAX',
      'PANOPTESH_PG_POOL_MAX',
      'BLOB_READ_WRITE_TOKEN',
      'BLOB_API_TOKEN',
    ]) {
      savedEnv[key] = process.env[key];
    }

    process.env['DATABASE_URL'] = DB_URL;
    process.env['VERCEL'] = '1';
    process.env['CRON_SECRET'] = cronSecret;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] = bridgeSecret;

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-10-12'::date)`,
        [tenantId, `W3S02_${suf}`, `Wave3 Sprint02 Resort ${suf}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave3 Sprint02 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `92${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave3 S02 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W3B2_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Standard', 2, 2)`,
        [catId, tenantId, `STD2_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, '501', $4::uuid, 5, 'SEC-5', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, vknId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.integration_transactional_outbox
           (outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status, next_retry_at)
         VALUES ($1::uuid, $2::uuid, 'OTA_ARI', $3, $4::jsonb, 'PENDING', NOW() - INTERVAL '1 minute')`,
        [
          outboxId,
          tenantId,
          `ota-ari-w3s02-${suf}`,
          JSON.stringify({
            channelCode: 'BOOKING_COM',
            roomTypeCode: `STD2_${suf}`,
            businessDate: '2026-10-12',
            allotment: 12,
            rateTry: 3500,
          }),
        ],
      );
    });

    const defaultTenantUuid = toDeterministicUuid('tenant', 'default-tenant');
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, 'DEFAULT_TEST', 'Default Test Campus', CURRENT_DATE)
         ON CONFLICT (tenant_id) DO NOTHING`,
        [defaultTenantUuid],
      );
    });

    await iamRepo.upsertStaffUser('default-tenant', {
      username: adminUsername,
      fullName: 'Wave3 Sprint02 GM',
      roleCode: 'SUPER_ADMIN',
      departmentNo: 1,
      pinCode: adminPin,
      isActive: true,
    });

    // Import api/index.mjs with cwd temporarily at repo root so it resolves apps/*/dist/index.js
    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    try {
      const apiIndexPath = pathToFileURL(path.join(REPO_ROOT, 'api/index.mjs')).href;
      apiIndexMod = (await import(/* @vite-ignore */ apiIndexPath)) as typeof apiIndexMod;
      unifiedHttpServer = http.createServer((req, res) => {
        void apiIndexMod.default(req, res);
      });
      await new Promise<void>((resolve) => {
        unifiedHttpServer!.listen(0, '127.0.0.1', () => resolve());
      });
      const addr = unifiedHttpServer.address() as AddressInfo;
      unifiedBaseUrl = `http://127.0.0.1:${addr.port}`;
    } finally {
      process.chdir(prevCwd);
    }
  });

  afterAll(async () => {
    if (unifiedHttpServer) {
      await new Promise<void>((resolve) => unifiedHttpServer!.close(() => resolve()));
      unifiedHttpServer = null;
    }

    await driver.withTransaction(async (client) => {
      await client.query(`DELETE FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.iam_staff_user WHERE username = $1`, [adminUsername]);
      await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });

    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }

    await driver.close();
  });

  it('W3-2.1a: api/index.mjs routes all 12+ single-domain paths to the exact right server (0 ERP fall-throughs)', async () => {
    const markers = {
      portalServer: 'PORTAL',
      posKdsServer: 'POS_KDS',
      staffPwaServer: 'STAFF_PWA',
      guestSuperAppServer: 'GUEST_SUPERAPP',
    };

    expect(apiIndexMod.selectTargetServer('/login', markers)).toBe('PORTAL');
    expect(apiIndexMod.selectTargetServer('/', markers)).toBe('PORTAL');
    expect(apiIndexMod.selectTargetServer('/api/cron/sla-escalations', markers)).toBe('PORTAL');
    expect(apiIndexMod.selectTargetServer('/api/cron/outbox-dispatch', markers)).toBe('PORTAL');

    expect(apiIndexMod.selectTargetServer('/pos', markers)).toBe('POS_KDS');
    expect(apiIndexMod.selectTargetServer('/pos/tables', markers)).toBe('POS_KDS');
    expect(apiIndexMod.selectTargetServer('/kds', markers)).toBe('POS_KDS');
    expect(apiIndexMod.selectTargetServer('/kds/expo', markers)).toBe('POS_KDS');

    expect(apiIndexMod.selectTargetServer('/hk', markers)).toBe('STAFF_PWA');
    expect(apiIndexMod.selectTargetServer('/pool-plant', markers)).toBe('STAFF_PWA');
    expect(apiIndexMod.selectTargetServer('/pool-plant/telemetry', markers)).toBe('STAFF_PWA');

    for (const guestPath of [
      '/guest',
      '/guest/login',
      '/thermal-spa',
      '/thermal-spa/book',
      '/owner-portal',
      '/rci-exchange',
      '/rci-exchange/deposit',
      '/rci',
      '/rci/weeks',
      '/general-assembly',
      '/general-assembly/vote',
      '/genel-kurul',
      '/genel-kurul/2026',
      '/change-password',
      '/change-password/confirm',
    ]) {
      expect(apiIndexMod.selectTargetServer(guestPath, markers), `route ${guestPath}`).toBe('GUEST_SUPERAPP');
    }

    // Live HTTP verification through the unified Vercel handler (VERCEL=1)
    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    try {
      const erpLogin = await fetch(`${unifiedBaseUrl}/login`, { redirect: 'manual' });
      expect(erpLogin.status).toBe(200);
      const erpLoginHtml = await erpLogin.text();
      expect(erpLoginHtml).not.toContain('form-guest-login');

      const guestLogin = await fetch(`${unifiedBaseUrl}/guest/login`, { redirect: 'manual' });
      expect(guestLogin.status).toBe(200);
      const guestLoginHtml = await guestLogin.text();
      expect(guestLoginHtml).toContain('form-guest-login');

      // Unauthenticated guest routes redirect to /guest/login?returnTo=... (NOT /login)
      for (const p of ['/guest', '/thermal-spa', '/owner-portal', '/rci-exchange', '/general-assembly']) {
        const res = await fetch(`${unifiedBaseUrl}${p}`, { redirect: 'manual' });
        expect(res.status, `status for ${p}`).toBe(302);
        expect(res.headers.get('location'), `location for ${p}`).toBe(
          `/guest/login?returnTo=${encodeURIComponent(p)}`,
        );
      }

      // Unauthenticated /change-password hits guestSuperAppServer and redirects to /guest/login
      const cpRes = await fetch(`${unifiedBaseUrl}/change-password`, { redirect: 'manual' });
      expect(cpRes.status).toBe(302);
      expect(cpRes.headers.get('location')).toBe('/guest/login');

      // Unauthenticated POS / KDS / HK / Pool-Plant redirect to staff /login (never 200 ERP wall)
      for (const p of ['/pos', '/kds', '/hk', '/pool-plant']) {
        const res = await fetch(`${unifiedBaseUrl}${p}`, { redirect: 'manual' });
        expect(res.status, `status for ${p}`).toBe(302);
        expect(res.headers.get('location'), `location for ${p}`).toContain(`/login?returnTo=${encodeURIComponent(p)}`);
      }
    } finally {
      process.chdir(prevCwd);
    }
  });

  it('W3-2.1b & W3-2.2c: With VERCEL=1, auth cookies include Secure and Guest SuperApp nav links scope My Stay to /guest', async () => {
    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    try {
      const loginRes = await fetch(`${unifiedBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: adminUsername,
          pinCode: adminPin,
        }),
      });
      expect(loginRes.status).toBe(200);
      const setCookies = getSetCookies(loginRes);
      expect(setCookies.length).toBeGreaterThan(0);
      expect(setCookies.some((c) => /;\s*Secure\b/i.test(c))).toBe(true);

      const staffCookie = extractCookieValue(setCookies, 'panoptesh_session');
      expect(staffCookie).toContain('panoptesh_session=');

      // Render Guest SuperApp with VERCEL=1 and verify "My Stay" href is /guest (never /)
      const guestPageRes = await fetch(`${unifiedBaseUrl}/guest`, {
        headers: { Cookie: staffCookie },
        redirect: 'manual',
      });
      expect(guestPageRes.status).toBe(200);
      const guestHtml = await guestPageRes.text();
      expect(guestHtml).toContain('data-testid="nav-link-home"');
      expect(guestHtml).toMatch(/href="\/guest"[^>]*data-testid="nav-link-home"|data-testid="nav-link-home"[^>]*href="\/guest"/);
      expect(guestHtml).not.toMatch(/href="\/"[^>]*data-testid="nav-link-home"/);
      expect(guestHtml).toContain('data-login-path="/guest/login"');

      // SuperApp logout returns Secure clear-cookies and loginPath="/guest/login"
      const logoutRes = await fetch(`${unifiedBaseUrl}/api/superapp/auth/logout`, {
        method: 'POST',
        headers: { Cookie: staffCookie },
      });
      expect(logoutRes.status).toBe(200);
      const logoutCookies = getSetCookies(logoutRes);
      expect(logoutCookies.length).toBeGreaterThanOrEqual(2);
      for (const c of logoutCookies) {
        expect(c).toMatch(/;\s*Secure\b/i);
      }
      const logoutJson = (await logoutRes.json()) as { ok: boolean; loginPath: string };
      expect(logoutJson.ok).toBe(true);
      expect(logoutJson.loginPath).toBe('/guest/login');
    } finally {
      process.chdir(prevCwd);
    }
  });

  it('W3-2.2a/b/d: Vercel PG pool caps at max=3, uploadGuestAttachment throws BLOB_STORAGE_NOT_CONFIGURED_ON_SERVERLESS, and bridge awaits PG write-back using eventTenantId', async () => {
    // 1. Pool max cap on VERCEL=1
    delete process.env['PG_POOL_MAX'];
    delete process.env['PANOPTESH_PG_POOL_MAX'];
    process.env['VERCEL'] = '1';
    const vercelDriver = new PostgresPoolSqlDriver({ connectionString: DB_URL });
    const poolMax = (vercelDriver as unknown as { pool: { options: { max?: number } } }).pool.options.max;
    expect(poolMax).toBe(3);
    await vercelDriver.close();

    // 2. Blob storage serverless guard
    delete process.env['BLOB_READ_WRITE_TOKEN'];
    delete process.env['BLOB_API_TOKEN'];
    await expect(
      integrationHub.uploadGuestAttachment(tenantId, {
        documentType: 'PASSPORT_SCAN',
        fileName: 'passport.png',
        mimeType: 'image/png',
        contentBase64: Buffer.from('fake-png-bytes').toString('base64'),
      }),
    ).rejects.toThrow(/BLOB_STORAGE_NOT_CONFIGURED_ON_SERVERLESS/);

    // 3. Bridge event awaits PG CMMS work order write-back with eventTenantId before HTTP 200
    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    try {
      const bridgePayload = JSON.stringify({
        eventId: `evt-w3s02-cmms-${suf}`,
        sourceApp: 'staff-mobile-pwa',
        eventType: 'STAFF_CMMS_WORK_ORDER_CREATED',
        tenantId,
        occurredAtIso: new Date().toISOString(),
        payload: {
          unitId,
          roomNumber: '501',
          severity: 'HIGH',
          defectCategory: 'HVAC_VALVE',
          description: `Wave3 Sprint02 awaited bridge WO ${suf}`,
        },
      });
      const sig = crypto.createHmac('sha256', bridgeSecret).update(bridgePayload).digest('hex');
      const bridgeRes = await fetch(`${unifiedBaseUrl}/api/bridge/cross-app-event`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Panoptesh-Bridge-Signature': sig,
        },
        body: bridgePayload,
      });
      expect(bridgeRes.status).toBe(200);

      // Immediately query PG with zero sleep — must already be committed because bridge awaited it!
      const woRows = await driver.query<{ wo_id: string; issue_description: string }>(
        `SELECT wo_id::text, issue_description
         FROM public.cmms_engineering_work_order
         WHERE tenant_id = $1::uuid AND issue_description = $2`,
        [tenantId, `Wave3 Sprint02 awaited bridge WO ${suf}`],
      );
      expect(woRows.rowCount).toBe(1);
    } finally {
      process.chdir(prevCwd);
    }
  });

  it('W3-2.3: Vercel Cron endpoints enforce CRON_SECRET Bearer auth (401/200), execute real PG batch queries, and are registered in vercel.json', async () => {
    // 1. vercel.json registers both crons
    const vercelJson = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8'),
    ) as { crons?: Array<{ path: string; schedule: string }> };
    expect(Array.isArray(vercelJson.crons)).toBe(true);
    const cronPaths = (vercelJson.crons ?? []).map((c) => c.path);
    expect(cronPaths).toContain('/api/cron/sla-escalations');
    expect(cronPaths).toContain('/api/cron/outbox-dispatch');

    const prevCwd = process.cwd();
    process.chdir(REPO_ROOT);
    try {
      // 2. Unauthorized requests return 401
      for (const ep of ['/api/cron/sla-escalations', '/api/cron/outbox-dispatch']) {
        const noAuth = await fetch(`${unifiedBaseUrl}${ep}`);
        expect(noAuth.status, `${ep} without auth`).toBe(401);

        const badAuth = await fetch(`${unifiedBaseUrl}${ep}`, {
          headers: { Authorization: 'Bearer wrong-secret' },
        });
        expect(badAuth.status, `${ep} with wrong auth`).toBe(401);
      }

      // 3. Valid Bearer secret executes real PG SLA escalation batch
      const slaOk = await fetch(`${unifiedBaseUrl}/api/cron/sla-escalations`, {
        headers: { Authorization: `Bearer ${cronSecret}` },
      });
      expect(slaOk.status).toBe(200);
      const slaJson = (await slaOk.json()) as {
        ok: boolean;
        job: string;
        tenantsProcessed: number;
      };
      expect(slaJson.ok).toBe(true);
      expect(slaJson.job).toBe('sla-escalations');
      expect(slaJson.tenantsProcessed).toBeGreaterThanOrEqual(1);

      // 4. Valid Bearer secret executes real PG Outbox dispatch batch (including OTA_ARI)
      const outboxOk = await fetch(`${unifiedBaseUrl}/api/cron/outbox-dispatch`, {
        headers: { Authorization: `Bearer ${cronSecret}` },
      });
      expect(outboxOk.status).toBe(200);
      const outboxJson = (await outboxOk.json()) as {
        ok: boolean;
        job: string;
        tenantsProcessed: number;
        totals: { processed: number };
      };
      expect(outboxJson.ok).toBe(true);
      expect(outboxJson.job).toBe('outbox-dispatch');
      expect(outboxJson.tenantsProcessed).toBeGreaterThanOrEqual(1);
      expect(outboxJson.totals.processed).toBeGreaterThanOrEqual(1);

      // Verify our OTA_ARI outbox row in PG was picked up and processed
      const outboxRow = await driver.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.integration_transactional_outbox WHERE outbox_id = $1::uuid`,
        [outboxId],
      );
      expect(outboxRow.rowCount).toBe(1);
      expect(outboxRow.rows[0]?.delivery_status).not.toBe('PENDING');
    } finally {
      process.chdir(prevCwd);
    }
  });
});
