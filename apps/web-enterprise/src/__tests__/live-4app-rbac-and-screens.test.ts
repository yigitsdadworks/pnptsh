import crypto from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SCREEN_CATALOGUE } from '@panoptesh/contracts';
import {
  CoreStaffIamRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { SCREEN_PG_TABLE_MAP } from '../screens/screen-pg-table-map.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const PORTS = {
  portal: Number(process.env['PANOPTESH_PORTAL_PORT'] ?? 4100),
  pos: Number(process.env['PANOPTESH_POS_PORT'] ?? 4101),
  staff: Number(process.env['PANOPTESH_STAFF_PORT'] ?? 4102),
  guest: Number(process.env['PANOPTESH_GUEST_PORT'] ?? 4103),
};

const BASE = {
  portal: `http://127.0.0.1:${PORTS.portal}`,
  pos: `http://127.0.0.1:${PORTS.pos}`,
  staff: `http://127.0.0.1:${PORTS.staff}`,
  guest: `http://127.0.0.1:${PORTS.guest}`,
};

async function isPortUp(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(1500) });
    return res.status >= 200 && res.status < 500;
  } catch {
    return false;
  }
}

async function allFourAppsUp(): Promise<boolean> {
  const results = await Promise.all([
    isPortUp(`${BASE.portal}/login`),
    isPortUp(`${BASE.pos}/login`),
    isPortUp(`${BASE.staff}/login`),
    isPortUp(`${BASE.guest}/login`),
  ]);
  return results.every(Boolean);
}

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Live 4-App Cluster: 192/192 ERP Screens, RBAC & Cross-App Ticket APIs', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  const iamRepo = new CoreStaffIamRepository(driver);
  const defaultTenantUuid = toDeterministicUuid('tenant', 'default-tenant');

  const runSuffix = crypto.randomBytes(4).toString('hex');
  const adminUsername = `test_s8_admin_${runSuffix}`;
  const adminPin = '7391';
  const hkUsername = `test_s8_hk_${runSuffix}`;
  const hkPin = '4826';

  let spawnedCluster: ChildProcess | null = null;
  let adminCookie = '';
  let hkCookie = '';
  const createdStaffIds: string[] = [];
  const createdTicketIds: string[] = [];

  beforeAll(async () => {
    // 1. Reuse live 4-app cluster if running, else boot start-alpha-cluster.mjs
    if (!(await allFourAppsUp())) {
      const __filename = fileURLToPath(import.meta.url);
      const repoRoot = path.resolve(path.dirname(__filename), '../../../..');
      const childEnv: NodeJS.ProcessEnv = {
        ...process.env,
        DATABASE_URL: DB_URL,
        PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT: 'true',
        PANOPTES_PCI_VAULT_KEK:
          process.env['PANOPTES_PCI_VAULT_KEK'] ||
          crypto.randomBytes(32).toString('hex'),
        PANOPTESH_SESSION_HMAC_SECRET:
          process.env['PANOPTESH_SESSION_HMAC_SECRET'] ||
          crypto.randomBytes(32).toString('hex'),
      };
      delete childEnv['VITEST'];
      spawnedCluster = spawn(process.execPath, [path.join(repoRoot, 'scripts/start-alpha-cluster.mjs')], {
        cwd: repoRoot,
        env: childEnv,
        stdio: 'ignore',
      });

      const deadline = Date.now() + 25_000;
      while (Date.now() < deadline) {
        if (await allFourAppsUp()) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      if (!(await allFourAppsUp())) {
        throw new Error('4-app cluster failed to become ready within 25s');
      }
    }

    // 2. Ensure default-tenant campus row exists and seed temporary test staff accounts in PostgreSQL public.iam_staff_user (scrypt PINs)
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, 'DEFAULT_TEST', 'Default Test Campus', CURRENT_DATE)
         ON CONFLICT (tenant_id) DO NOTHING`,
        [defaultTenantUuid],
      );
    });

    const adminUser = await iamRepo.upsertStaffUser('default-tenant', {
      username: adminUsername,
      fullName: 'Sprint 8 SuperAdmin Verifier',
      roleCode: 'SUPER_ADMIN',
      departmentNo: 1,
      pinCode: adminPin,
      isActive: true,
    });
    createdStaffIds.push(adminUser.user_id);

    const hkUser = await iamRepo.upsertStaffUser('default-tenant', {
      username: hkUsername,
      fullName: 'Sprint 8 Room Attendant Verifier',
      roleCode: 'ROOM_ATTENDANT',
      departmentNo: 7,
      pinCode: hkPin,
      isActive: true,
    });
    createdStaffIds.push(hkUser.user_id);

    // 3. Authenticate both users via real POST /api/session/switch-badge to obtain signed cookies
    const adminLoginRes = await fetch(`${BASE.portal}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: adminUsername, pinCode: adminPin }),
    });
    expect(adminLoginRes.status).toBe(200);
    adminCookie = extractSessionCookie(adminLoginRes.headers.get('set-cookie'));
    expect(adminCookie).toMatch(/^panoptesh_session=/);

    const hkLoginRes = await fetch(`${BASE.portal}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: hkUsername, pinCode: hkPin }),
    });
    expect(hkLoginRes.status).toBe(200);
    hkCookie = extractSessionCookie(hkLoginRes.headers.get('set-cookie'));
    expect(hkCookie).toMatch(/^panoptesh_session=/);
  }, 30_000);

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        if (createdTicketIds.length > 0) {
          await client.query(
            `DELETE FROM public.service_ticket_escalation_log WHERE tenant_id = $1::uuid AND ticket_id = ANY($2::uuid[])`,
            [defaultTenantUuid, createdTicketIds],
          );
          await client.query(
            `DELETE FROM public.service_ticket_event WHERE tenant_id = $1::uuid AND ticket_id = ANY($2::uuid[])`,
            [defaultTenantUuid, createdTicketIds],
          );
          await client.query(
            `DELETE FROM public.service_ticket WHERE tenant_id = $1::uuid AND ticket_id = ANY($2::uuid[])`,
            [defaultTenantUuid, createdTicketIds],
          );
        }
        if (createdStaffIds.length > 0) {
          await client.query(
            `DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = ANY($2::uuid[])`,
            [defaultTenantUuid, createdStaffIds],
          );
        }
      });
    } finally {
      await driver.close();
      if (spawnedCluster) {
        spawnedCluster.kill('SIGTERM');
      }
    }
  });

  it('verifies SCREEN_PG_TABLE_MAP parity (catalogue + documented legacy aliases + valid PG tableKeys) and all 192/192 ERP screens render HTTP 200 with zero fallback markers', async () => {
    expect(SCREEN_CATALOGUE.length).toBe(192);

    const catalogueCodes = new Set(SCREEN_CATALOGUE.map((s) => s.code.toUpperCase()));
    const documentedLegacyAliases = new Set([
      'PMS-05A',
      'OPS-05-HAK',
      'RMS-01',
      'RMS-01A',
      'RMS-02',
      'RMS-03',
      'PMS-12-CHL',
      'PMS-11-LOG',
      'SYS-01',
      'CRM-05',
      'TECH-01',
      'TECH-02',
      'TECH-03',
      'TECH-04',
      'ENG-01',
      'WMS-09',
      'HR-03',
      'HR-06',
    ]);
    const unmappedPgKeys = Object.keys(SCREEN_PG_TABLE_MAP).filter(
      (k) => !catalogueCodes.has(k.toUpperCase()) && !documentedLegacyAliases.has(k.toUpperCase()),
    );
    expect(unmappedPgKeys).toEqual([]);

    const invalidTableKeys = Object.entries(SCREEN_PG_TABLE_MAP)
      .filter(([, binding]) => !DYNAMIC_DOMAIN_TABLE_REGISTRY[binding.tableKey])
      .map(([k, binding]) => `${k} -> ${binding.tableKey}`);
    expect(invalidTableKeys).toEqual([]);

    const failures: string[] = [];
    const batchSize = 16;
    for (let i = 0; i < SCREEN_CATALOGUE.length; i += batchSize) {
      const batch = SCREEN_CATALOGUE.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (screen) => {
          const url = `${BASE.portal}/?screen=${encodeURIComponent(screen.code)}`;
          const res = await fetch(url, {
            headers: { Cookie: adminCookie },
            redirect: 'manual',
          });
          if (res.status !== 200) {
            failures.push(`${screen.code}: HTTP ${res.status}`);
            return;
          }
          const html = await res.text();
          const bodyHtmlWithoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
          if (html.includes('ALPHA MODULE')) {
            failures.push(`${screen.code}: contains "ALPHA MODULE"`);
          }
          if (bodyHtmlWithoutScripts.includes('Unregistered')) {
            failures.push(`${screen.code}: contains "Unregistered"`);
          }
          if (html.includes('storage.local')) {
            failures.push(`${screen.code}: contains "storage.local"`);
          }
        }),
      );
    }

    expect(failures).toEqual([]);
  }, 60_000);

  it('enforces RBAC: 401 unauthenticated report-export, 403 low-privilege Night Audit & Facility Delete, 401/403 invalid Guest PNR', async () => {
    // 1. Unauthenticated /api/documents/report-export -> 401
    const unauthExport = await fetch(
      `${BASE.portal}/api/documents/report-export?code=RPT-01&format=csv`,
      { redirect: 'manual' },
    );
    expect(unauthExport.status).toBe(401);

    // 2. Low-privilege ROOM_ATTENDANT calling Night Audit rollover -> 403
    const lowPrivNightAudit = await fetch(`${BASE.portal}/api/core-pms/night-audit/rollover`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: hkCookie,
      },
      body: JSON.stringify({}),
    });
    expect(lowPrivNightAudit.status).toBe(403);

    // 3. Low-privilege ROOM_ATTENDANT calling Admin Facility Delete -> 403
    const lowPrivFacilityDel = await fetch(
      `${BASE.portal}/api/admin/facility/units/00000000-0000-0000-0000-000000000001`,
      {
        method: 'DELETE',
        headers: { Cookie: hkCookie },
      },
    );
    expect(lowPrivFacilityDel.status).toBe(403);

    // 4. Unauthenticated / invalid Guest PNR on :4103 /api/superapp/tickets and /api/superapp/auth/guest-login
    const unauthSuperappTickets = await fetch(`${BASE.guest}/api/superapp/tickets`, {
      redirect: 'manual',
    });
    expect([401, 403]).toContain(unauthSuperappTickets.status);

    const invalidPnrLogin = await fetch(`${BASE.guest}/api/superapp/auth/guest-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pnr: 'PNR-NONEXISTENT-99999',
        lastName: 'InvalidGuest',
      }),
    });
    expect([401, 403]).toContain(invalidPnrLogin.status);
  });

  it('verifies live ticket API endpoints and pages across :4100 (/api/tickets), :4101 (/pos), :4102 (/hk), and :4103 (/guest)', async () => {
    // 1. :4100 Portal — POST /api/tickets, GET /api/tickets, GET /api/tickets/kpi
    const createRes = await fetch(`${BASE.portal}/api/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        inboundChannel: 'FRONT_DESK',
        categoryCode: 'HOUSEKEEPING',
        priorityCode: 'NORMAL',
        subject: `Sprint 8 Live Cluster Ticket ${runSuffix}`,
        descriptionText: 'Automated live verification ticket across 4-app cluster.',
        targetDepartmentNo: 7,
        visibilityScope: 'DEPARTMENT_ALL',
      }),
    });
    expect(createRes.status).toBe(201);
    const createBody = (await createRes.json()) as { ok: boolean; ticket?: { ticket_id: string } };
    expect(createBody.ok).toBe(true);
    expect(createBody.ticket?.ticket_id).toBeTruthy();
    if (createBody.ticket?.ticket_id) {
      createdTicketIds.push(createBody.ticket.ticket_id);
    }

    const listRes = await fetch(`${BASE.portal}/api/tickets?limit=50`, {
      headers: { Cookie: adminCookie },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { ok: boolean; tickets?: Array<{ ticket_id: string }> };
    expect(listBody.ok).toBe(true);
    expect(listBody.tickets?.some((t) => t.ticket_id === createBody.ticket?.ticket_id)).toBe(true);

    const kpiRes = await fetch(`${BASE.portal}/api/tickets/kpi`, {
      headers: { Cookie: adminCookie },
    });
    expect(kpiRes.status).toBe(200);

    // 2. :4101 POS KDS — GET /pos & POST /api/pos/report-dissatisfaction
    const posPageRes = await fetch(`${BASE.pos}/pos`, {
      headers: { Cookie: adminCookie },
      redirect: 'manual',
    });
    expect(posPageRes.status).toBe(200);

    const posTicketRes = await fetch(`${BASE.pos}/api/pos/report-dissatisfaction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        subject: `Sprint 8 POS Dissatisfaction ${runSuffix}`,
        descriptionText: 'Live POS dissatisfaction escalation verification.',
        targetDepartmentNo: 9,
      }),
    });
    expect(posTicketRes.status).toBe(201);
    const posTicketBody = (await posTicketRes.json()) as {
      ok: boolean;
      ticket?: { ticket_id: string; visibility_scope: string };
    };
    expect(posTicketBody.ok).toBe(true);
    expect(posTicketBody.ticket?.visibility_scope).toBe('DEPT_LEAD_ONLY');
    if (posTicketBody.ticket?.ticket_id) {
      createdTicketIds.push(posTicketBody.ticket.ticket_id);
    }

    // 3. :4102 Staff Mobile PWA — GET /hk & GET /api/staff/tickets
    const hkPageRes = await fetch(`${BASE.staff}/hk`, {
      headers: { Cookie: hkCookie },
      redirect: 'manual',
    });
    expect(hkPageRes.status).toBe(200);

    const staffTicketsRes = await fetch(`${BASE.staff}/api/staff/tickets`, {
      headers: { Cookie: hkCookie },
    });
    expect(staffTicketsRes.status).toBe(200);
    const staffTicketsBody = (await staffTicketsRes.json()) as {
      ok: boolean;
      tickets?: Array<{ ticket_id: string }>;
    };
    expect(staffTicketsBody.ok).toBe(true);
    // Dept 7 HK attendant sees the Dept 7 DEPARTMENT_ALL ticket, NOT the Dept 9 DEPT_LEAD_ONLY POS ticket
    expect(staffTicketsBody.tickets?.some((t) => t.ticket_id === createBody.ticket?.ticket_id)).toBe(true);
    expect(staffTicketsBody.tickets?.some((t) => t.ticket_id === posTicketBody.ticket?.ticket_id)).toBe(false);

    // 4. :4103 Guest Owner SuperApp — GET /guest & GET /api/superapp/tickets
    const guestPageRes = await fetch(`${BASE.guest}/guest`, {
      headers: { Cookie: adminCookie },
      redirect: 'manual',
    });
    expect(guestPageRes.status).toBe(200);

    const superappTicketsRes = await fetch(`${BASE.guest}/api/superapp/tickets`, {
      headers: { Cookie: adminCookie },
    });
    expect(superappTicketsRes.status).toBe(200);
  });
});
