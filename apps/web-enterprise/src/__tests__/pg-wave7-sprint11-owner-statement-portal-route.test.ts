/**
 * Wave-7 Sprint 11 (W7-11.5) — Live PostgreSQL 17.11 Portal Owner Statement Route & TS-10 Launcher Tests
 *
 * Covers:
 * - Actor without TS_AIDAT_READ -> 403.
 * - Actor with TS_AIDAT_READ + contractNo resolves the right owner (200 JSON & 200 HTML with no-store).
 * - Missing from/to -> 422 OWNER_STATEMENT_PERIOD_INVALID.
 * - Missing ownerProfileId and contractNo -> 422 OWNER_REFERENCE_REQUIRED.
 * - TS-10 screen SSR includes LiveTsOwnerStatementLauncher.
 */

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

describe('Wave-7 Sprint 11 — Portal GET /api/core-pms/timeshare/owner-statement & TS-10 Panel (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w7s11_pt_${suf}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const businessDate = '2026-06-30';

  const ownerProfileId = crypto.randomUUID();
  const contractId = crypto.randomUUID();
  const contractNo = `TS-PT-${suf.toUpperCase()}`;

  const allowedUsername = `w7s11_fin_${suf}`;
  const allowedPin = '519283';
  const deniedUsername = `w7s11_hk_${suf}`;
  const deniedPin = '628394';

  const sessionSecret = 'wave7-sprint11-portal-session-hmac-secret-64chars-testing-1122';
  const savedEnv: Record<string, string | undefined> = {};

  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let allowedCookie = '';
  let deniedCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);

      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           holds_tr_ykn_residence, first_name, last_name
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKN', '61928374650', 'TR', false, 'Selin', 'Acar'
         )`,
        [ownerProfileId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           buyer_profile_id, contract_currency, total_contract_price, signed_at,
           cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D', $5::uuid,
           8, 15, 1, 24, $6::uuid, 'TRY', 450000.00, '2025-01-20T10:00:00Z',
           '2025-02-03T10:00:00Z', 'ACTIVE'
         )`,
        [contractId, tenantUuid, base.vknUuid, contractNo, base.unitUuid, ownerProfileId],
      );

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try,
           paid_delay_comp_try, accrual_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-04-15', 1200.00, 0.00, 0.00, 0.00, 'OPEN'
         )`,
        [crypto.randomUUID(), tenantUuid, base.vknUuid, base.hoaBudgetUuid, contractId],
      );
    });

    await iamRepo.upsertStaffUser(tenantUuid, {
      username: allowedUsername,
      fullName: 'Sprint 11 Finance Cashier',
      roleCode: 'FRONT_DESK_CASHIER',
      departmentNo: 5,
      pinCode: allowedPin,
      isActive: true,
    });

    await iamRepo.upsertStaffUser(tenantUuid, {
      username: deniedUsername,
      fullName: 'Sprint 11 Housekeeping Attendant',
      roleCode: 'HOUSEKEEPING_ATTENDANT',
      departmentNo: 7,
      pinCode: deniedPin,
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

    allowedCookie = await loginUser(allowedUsername, allowedPin);
    deniedCookie = await loginUser(deniedUsername, deniedPin);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
        tenantUuid,
      ]);
    });
    await driver.close();
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('1. denies actor without TS_AIDAT_READ with 403', async () => {
    const res = await fetch(
      `${portalBaseUrl}/api/core-pms/timeshare/owner-statement?contractNo=${contractNo}&from=2026-03-01&to=2026-06-30`,
      {
        headers: { Cookie: deniedCookie },
      },
    );
    expect(res.status).toBe(403);
  });

  it('2. resolves owner by contractNo and returns JSON and printable HTML with no-store', async () => {
    const jsonRes = await fetch(
      `${portalBaseUrl}/api/core-pms/timeshare/owner-statement?contractNo=${contractNo}&from=2026-03-01&to=2026-06-30&format=json`,
      {
        headers: { Cookie: allowedCookie },
      },
    );
    expect(jsonRes.status).toBe(200);
    const json = (await jsonRes.json()) as {
      ok: boolean;
      statement: {
        header: { ownerProfileId: string; ownerFirstName: string; ownerLastName: string };
        aidatPrincipal: { periodChargesTry: string };
      };
    };
    expect(json.ok).toBe(true);
    expect(json.statement.header.ownerProfileId).toBe(ownerProfileId);
    expect(json.statement.header.ownerFirstName).toBe('Selin');
    expect(json.statement.aidatPrincipal.periodChargesTry).toBe('1200.00');

    const htmlRes = await fetch(
      `${portalBaseUrl}/api/core-pms/timeshare/owner-statement?contractNo=${contractNo}&from=2026-03-01&to=2026-06-30&format=html&lang=en`,
      {
        headers: { Cookie: allowedCookie },
      },
    );
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('content-type')).toContain('text/html');
    expect(htmlRes.headers.get('cache-control')).toBe('no-store');
    const html = await htmlRes.text();
    expect(html).toContain('Timeshare Owner Account Statement');
    expect(html).toContain('Selin Acar');
    expect(html).not.toContain('61928374650');
  });

  it('3. returns 422 when from/to or owner reference is missing, and TS-10 SSR renders LiveTsOwnerStatementLauncher', async () => {
    const missingDates = await fetch(
      `${portalBaseUrl}/api/core-pms/timeshare/owner-statement?contractNo=${contractNo}`,
      {
        headers: { Cookie: allowedCookie },
      },
    );
    expect(missingDates.status).toBe(422);
    const missingDatesJson = (await missingDates.json()) as { ok: boolean; error: string };
    expect(missingDatesJson.error).toBe('OWNER_STATEMENT_PERIOD_INVALID');

    const missingRef = await fetch(
      `${portalBaseUrl}/api/core-pms/timeshare/owner-statement?from=2026-03-01&to=2026-06-30`,
      {
        headers: { Cookie: allowedCookie },
      },
    );
    expect(missingRef.status).toBe(422);
    const missingRefJson = (await missingRef.json()) as { ok: boolean; error: string };
    expect(missingRefJson.error).toBe('OWNER_REFERENCE_REQUIRED');

    const ts10Res = await fetch(`${portalBaseUrl}/portal?screen=TS-10`, {
      headers: { Cookie: allowedCookie },
    });
    expect(ts10Res.status).toBe(200);
    const ts10Html = await ts10Res.text();
    expect(ts10Html).toContain('data-testid="ts-owner-statement-launcher"');
    expect(ts10Html).toContain('action="/api/core-pms/timeshare/owner-statement"');
  });
});
