/**
 * Wave-7 Sprint 11 (W7-11.5) — Live PostgreSQL 17.11 SuperApp Owner Statement Route Tests
 *
 * Covers:
 * - An owner token for A with ?ownerProfileId=<B> returns A's statement (query parameter ignored).
 * - Guest token (no owner token) -> 403 OWNER_DEED_TOKEN_REQUIRED; unauthenticated (no token) -> 401 UNAUTHORIZED.
 * - format=html -> text/html; charset=utf-8 and Cache-Control: no-store, no TCKN leakage.
 * - Missing from/to -> 422 OWNER_STATEMENT_PERIOD_INVALID.
 * - Owner portal SSR includes the Account Statement card form.
 */

import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresPoolSqlDriver, toDeterministicUuid } from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET = 'wave7-sprint11-superapp-session-hmac-secret-32chars!';

async function listen(srv: http.Server): Promise<string> {
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

describe('Wave-7 Sprint 11 — SuperApp GET /api/superapp/owner-statement (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantSlug = `w7s11_sa_${suf}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const businessDate = '2026-06-30';

  const ownerAProfileId = crypto.randomUUID();
  const ownerBProfileId = crypto.randomUUID();
  const ownerATckn = '47291038462';
  const contractAId = crypto.randomUUID();
  const contractANo = `TS-SA-A-${suf.toUpperCase()}`;
  const contractBId = crypto.randomUUID();
  const contractBNo = `TS-SA-B-${suf.toUpperCase()}`;

  let server: http.Server;
  let baseUrl = '';
  let ownerACookie = '';
  let guestCookie = '';

  beforeAll(async () => {
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);

      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           holds_tr_ykn_residence, first_name, last_name
         ) VALUES
           ($1::uuid, $3::uuid, 'TCKN', $4, 'TR', false, 'Ayse', 'Demir'),
           ($2::uuid, $3::uuid, 'TCKN', '82910384756', 'TR', false, 'Can', 'Ozturk')`,
        [ownerAProfileId, ownerBProfileId, tenantUuid, ownerATckn],
      );

      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           buyer_profile_id, contract_currency, total_contract_price, signed_at,
           cooling_off_ends_at, contract_status
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, 'KMK_634_DEED_MIN_15D', $6::uuid, 10, 15, 1, 24, $7::uuid, 'TRY', 400000.00, '2025-01-15T10:00:00Z', '2025-01-29T10:00:00Z', 'ACTIVE'),
           ($2::uuid, $3::uuid, $4::uuid, $8, 'KMK_634_DEED_MIN_15D', $6::uuid, 11, 15, 1, 24, $9::uuid, 'TRY', 420000.00, '2025-02-15T10:00:00Z', '2025-03-01T10:00:00Z', 'ACTIVE')`,
        [
          contractAId,
          contractBId,
          tenantUuid,
          base.vknUuid,
          contractANo,
          base.unitUuid,
          ownerAProfileId,
          contractBNo,
          ownerBProfileId,
        ],
      );

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try,
           paid_delay_comp_try, accrual_status
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-04-15', 1000.00, 0.00, 0.00, 0.00, 'OPEN'),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $7::uuid, '2026-04-15', 7777.00, 0.00, 0.00, 0.00, 'OPEN')`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenantUuid,
          base.vknUuid,
          base.hoaBudgetUuid,
          contractAId,
          contractBId,
        ],
      );
    });

    server = createGuestOwnerSuperAppServer({
      sessionHmacSecret: SESSION_SECRET,
      tenantId: tenantSlug,
    });
    baseUrl = await listen(server);

    const ownerToken = mintGuestOrOwnerSubjectToken('owner', ownerAProfileId, SESSION_SECRET);
    ownerACookie = `panoptesh_owner_session=${ownerToken}`;

    const guestToken = mintGuestOrOwnerSubjectToken('guest', 'RES-GUEST-ONLY', SESSION_SECRET);
    guestCookie = `panoptesh_guest_session=${guestToken}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await driver.withTransaction(async (client) => {
      await client.query(`SET LOCAL session_replication_role = 'replica'`);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
        tenantUuid,
      ]);
    });
    await driver.close();
  });

  it('1. owner token for A with ?ownerProfileId=<B> ignores the query parameter and returns A statement only', async () => {
    const res = await fetch(
      `${baseUrl}/api/superapp/owner-statement?ownerProfileId=${ownerBProfileId}&contractNo=${contractBNo}&from=2026-03-01&to=2026-06-30&format=json`,
      {
        headers: {
          Cookie: ownerACookie,
          'x-tenant-id': tenantSlug,
        },
      },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      statement: {
        header: { ownerProfileId: string; ownerFirstName: string; ownerLastName: string };
        contracts: Array<{ contractNo: string }>;
        aidatPrincipal: { periodChargesTry: string };
      };
    };
    expect(json.ok).toBe(true);
    expect(json.statement.header.ownerProfileId).toBe(ownerAProfileId);
    expect(json.statement.header.ownerFirstName).toBe('Ayse');
    expect(json.statement.contracts.map((c) => c.contractNo)).toEqual([contractANo]);
    expect(json.statement.aidatPrincipal.periodChargesTry).toBe('1000.00');
  });

  it('2. rejects missing owner token: guest token -> 403 OWNER_DEED_TOKEN_REQUIRED, no token -> 401 UNAUTHORIZED', async () => {
    // Guest session without owner token -> 403 OWNER_DEED_TOKEN_REQUIRED
    const guestRes = await fetch(
      `${baseUrl}/api/superapp/owner-statement?from=2026-03-01&to=2026-06-30`,
      {
        headers: {
          Cookie: guestCookie,
          'x-tenant-id': tenantSlug,
        },
      },
    );
    expect(guestRes.status).toBe(403);
    const guestJson = (await guestRes.json()) as { ok: boolean; error: string };
    expect(guestJson.ok).toBe(false);
    expect(guestJson.error).toBe('OWNER_DEED_TOKEN_REQUIRED');

    // No token at all -> 401 UNAUTHORIZED (global SuperApp /api/ auth gate)
    const noTokenRes = await fetch(
      `${baseUrl}/api/superapp/owner-statement?from=2026-03-01&to=2026-06-30`,
      {
        headers: { 'x-tenant-id': tenantSlug },
      },
    );
    expect(noTokenRes.status).toBe(401);
  });

  it('3. format=html returns text/html with Cache-Control: no-store and no TCKN', async () => {
    const res = await fetch(
      `${baseUrl}/api/superapp/owner-statement?from=2026-03-01&to=2026-06-30&format=html&lang=tr`,
      {
        headers: {
          Cookie: ownerACookie,
          'x-tenant-id': tenantSlug,
        },
      },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const html = await res.text();
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain(contractANo);
    expect(html).toContain('Ayse Demir');
    expect(html).not.toContain(ownerATckn);
    expect(html).not.toContain(contractBNo);
  });

  it('4. returns 422 OWNER_STATEMENT_PERIOD_INVALID when from/to are missing, and renders statement card on /owner-portal', async () => {
    const missingDatesRes = await fetch(
      `${baseUrl}/api/superapp/owner-statement?format=json`,
      {
        headers: {
          Cookie: ownerACookie,
          'x-tenant-id': tenantSlug,
        },
      },
    );
    expect(missingDatesRes.status).toBe(422);
    const json = (await missingDatesRes.json()) as { ok: boolean; error: string };
    expect(json.error).toBe('OWNER_STATEMENT_PERIOD_INVALID');

    const portalRes = await fetch(`${baseUrl}/owner-portal`, {
      headers: {
        Cookie: ownerACookie,
        'x-tenant-id': tenantSlug,
      },
    });
    expect(portalRes.status).toBe(200);
    const portalHtml = await portalRes.text();
    expect(portalHtml).toContain('data-testid="owner-account-statement-card"');
    expect(portalHtml).toContain('action="/api/superapp/owner-statement"');
  });
});
