import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '../../../../packages/db/src/testing/index.js';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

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

describe('Wave-7 Sprint 09 — RMS Pace & BAR Portal Routes + Daily Cron', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w7s09_rt_${suf}`;
  const businessDate = '2026-11-12';

  let tenantUuid = '';
  let categoryUuid = '';
  let ratePlanUuid = '';
  let gmUserUuid = '';

  const gmUsername = `w7s09_gm_${suf}`;
  const gmPin = '837461';
  const hkUsername = `w7s09_hk_${suf}`;
  const hkPin = '294815';

  const sessionSecret = 'wave7-sprint09-hmac-session-secret-64chars-testing-only-112233';
  const cronSecret = 'wave7-sprint09-cron-secret-998877';

  const savedEnv: Record<string, string | undefined> = {};
  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let gmCookie = '';
  let hkCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
      'CRON_SECRET',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;
    process.env['CRON_SECRET'] = cronSecret;

    await driver.withTransaction(async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
      tenantUuid = base.tenantUuid;
      categoryUuid = base.categoryUuid;
      ratePlanUuid = toDeterministicUuid(`rp:${tenantUuid}`, 'BAR_STANDARD');
    });

    const gm = await iamRepo.upsertStaffUser(tenantUuid, {
      username: gmUsername,
      fullName: 'Sprint 09 Revenue GM',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmPin,
      isActive: true,
    });
    gmUserUuid = gm.user_id;

    await iamRepo.upsertStaffUser(tenantUuid, {
      username: hkUsername,
      fullName: 'Sprint 09 Housekeeping Staff',
      roleCode: 'HOUSEKEEPING_ATTENDANT',
      departmentNo: 5,
      pinCode: hkPin,
      isActive: true,
    });

    portalServer = createPanopteshPortalServer({ sessionHmacSecret: sessionSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    const loginUser = async (username: string, pinCode: string): Promise<string> => {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, pinCode }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      expect(res.status, `login status for ${username}: ${JSON.stringify(json)}`).toBe(200);
      const cookie = extractCookieValue(getSetCookies(res), 'panoptesh_session');
      expect(cookie).toMatch(/^panoptesh_session=/);
      return cookie;
    };

    gmCookie = await loginUser(gmUsername, gmPin);
    hkCookie = await loginUser(hkUsername, hkPin);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
      portalServer = null;
    }
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        if (tenantUuid) {
          await client.query(`DELETE FROM public.rms_bar_threshold_rule WHERE tenant_id = $1::uuid`, [tenantUuid]);
          await client.query(`DELETE FROM public.rms_pace_forecast_snapshot WHERE tenant_id = $1::uuid`, [tenantUuid]);
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantUuid]);
        }
      });
    } finally {
      await driver.close();
    }
  });

  it('rejects RMS_DOMAIN_WRITE routes with 403 for roles without RMS_DOMAIN_WRITE', async () => {
    const capRes = await fetch(`${portalBaseUrl}/api/core-pms/rms/pace/capture`, {
      method: 'POST',
      headers: { Cookie: hkCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(capRes.status).toBe(403);

    const ruleRes = await fetch(`${portalBaseUrl}/api/core-pms/rms/bar-rules`, {
      method: 'POST',
      headers: { Cookie: hkCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: categoryUuid,
        ratePlanId: ratePlanUuid,
        occupancyFromPct: 0,
        occupancyToPct: 50,
        singleRate: 2000,
        doubleRate: 2500,
      }),
    });
    expect(ruleRes.status).toBe(403);
  });

  it('POST rms/bar-rules ignores spoofed createdByUserId in body and records session actor user_id', async () => {
    const spoofedUserId = crypto.randomUUID();
    const res = await fetch(`${portalBaseUrl}/api/core-pms/rms/bar-rules`, {
      method: 'POST',
      headers: { Cookie: gmCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: categoryUuid,
        ratePlanId: ratePlanUuid,
        occupancyFromPct: 0,
        occupancyToPct: 50,
        singleRate: 2400,
        doubleRate: 3000,
        createdByUserId: spoofedUserId,
      }),
    });
    const json = (await res.json()) as { ok: boolean; rule?: { createdByUserId?: string; ruleId?: string } };
    expect(res.status).toBe(201);
    expect(json.ok).toBe(true);
    expect(json.rule?.createdByUserId).toBe(gmUserUuid);
    expect(json.rule?.createdByUserId).not.toBe(spoofedUserId);
  });

  it('captures live pace snapshot, serves GET rms/pace?horizonDays=7, and validates stayDate on segments', async () => {
    const capRes = await fetch(`${portalBaseUrl}/api/core-pms/rms/pace/capture`, {
      method: 'POST',
      headers: { Cookie: gmCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const capJson = (await capRes.json()) as { ok: boolean; snapshotDate?: string; rowsWritten?: number };
    expect(capRes.status).toBe(200);
    expect(capJson.ok).toBe(true);
    expect(capJson.snapshotDate).toBe(businessDate);

    const paceRes = await fetch(`${portalBaseUrl}/api/core-pms/rms/pace?horizonDays=7`, {
      headers: { Cookie: gmCookie },
    });
    const paceJson = (await paceRes.json()) as {
      ok: boolean;
      snapshotDate: string;
      rows: { stayDate: string; otbRooms: number }[];
    };
    expect(paceRes.status).toBe(200);
    expect(paceJson.ok).toBe(true);
    expect(paceJson.snapshotDate).toBe(businessDate);
    expect(paceJson.rows.length).toBe(7);

    // Emit sample JSON for Sprint 09 report verification
    console.log('SPRINT09_SAMPLE_GET_RMS_PACE_7D=' + JSON.stringify(paceJson));

    // Missing stayDate -> 422 RMS_STAY_DATE_REQUIRED
    const badSegRes = await fetch(`${portalBaseUrl}/api/core-pms/rms/pace/segments`, {
      headers: { Cookie: gmCookie },
    });
    const badSegJson = (await badSegRes.json()) as { ok: boolean; error: string };
    expect(badSegRes.status).toBe(422);
    expect(badSegJson.error).toBe('RMS_STAY_DATE_REQUIRED');
  });

  it('daily cron /api/cron/sla-escalations includes rmsPaceSnapshots counts', async () => {
    const cronRes = await fetch(`${portalBaseUrl}/api/cron/sla-escalations`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    const cronJson = (await cronRes.json()) as {
      ok: boolean;
      job: string;
      rmsPaceSnapshots?: { ok: number; failed: number };
      rmsPaceDeferred?: number;
    };
    expect(cronRes.status).toBe(200);
    expect(cronJson.ok).toBe(true);
    expect(cronJson.job).toBe('sla-escalations');
    expect(cronJson.rmsPaceSnapshots).toBeDefined();
    expect(cronJson.rmsPaceSnapshots!.ok).toBeGreaterThanOrEqual(1);
    expect(typeof cronJson.rmsPaceSnapshots!.failed).toBe('number');
    expect(typeof cronJson.rmsPaceDeferred).toBe('number');
  });

  it('PMS-12-FC renders LiveRmsPacePanel without the static 0 Rooms stub', async () => {
    const pageRes = await fetch(`${portalBaseUrl}/?screen=PMS-12-FC`, {
      headers: { Cookie: gmCookie },
    });
    const html = await pageRes.text();
    expect(pageRes.status).toBe(200);
    expect(html).toContain('data-testid="live-rms-pace-panel"');
    expect(html).toContain('OTB revenue (valued at current grid double rate)');
    expect(html).not.toContain('No live pickup records in database');
  });
});
