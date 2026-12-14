/**
 * Wave-7 Sprint 05 — Live PostgreSQL 17.11 Generic CRUD Read-Only & Workflow-Owned Columns Tests
 *
 * Proves W7-05.3 & W7-05.4 against real PostgreSQL 17.11 via live HTTP Portal Server:
 * 1. Gift card insert with `initial_amount_try: 5000`, `remaining_balance_try: 99999`
 *    stores `remaining_balance_try = 5000`; PATCH of `remaining_balance_try` -> 403 `WORKFLOW_OWNED_COLUMN`.
 * 2. Petty-cash voucher created by User A -> stored `approval_status = 'PENDING'`.
 *    User A PATCHes `approval_status = 'APPROVED'` -> 403 `MAKER_CHECKER_SAME_ACTOR`.
 *    User B PATCHes `approval_status = 'APPROVED'` -> 200.
 *    User B PATCHes again (`'REJECTED'`) -> 409 `RECORD_FINALIZED`.
 * 3. POST to `promissory_senet_note` via CRUD -> 403 `USE_DOMAIN_WORKFLOW_ENDPOINT`.
 * 4. All 8 workflow-owned tables in W7-05.3 are marked `readOnly: true` in the registry.
 */

import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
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

describe('Wave-7 Sprint 05 — Generic CRUD Workflow-Owned Tables & Columns', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w7s05crud_${suf}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const vknId = crypto.randomUUID();

  const userAName = `w7s05_fin_a_${suf}`;
  const userAPin = '418273';
  const userBName = `w7s05_fin_b_${suf}`;
  const userBPin = '529384';

  const sessionSecret = 'wave7-sprint05-crud-hmac-session-secret-64chars-testing-123456';
  const savedEnv: Record<string, string | undefined> = {};

  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let userACookie = '';
  let userBCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
      'PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';

    const bizDate = '2026-10-15';
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `W7S05_${suf}`, `Wave7 Sprint05 Tenant ${suf}`, bizDate],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Wave7 S05 Hospitality AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantUuid, `75${Math.floor(10000000 + Math.random() * 89999999)}`],
      );
    });

    await iamRepo.upsertStaffUser(tenantUuid, {
      username: userAName,
      fullName: 'Finance Maker A',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: userAPin,
      isActive: true,
    });
    await iamRepo.upsertStaffUser(tenantUuid, {
      username: userBName,
      fullName: 'Finance Checker B',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: userBPin,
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
      expect(res.status, `login ${username}: ${JSON.stringify(json)}`).toBe(200);
      const cookie = extractCookieValue(getSetCookies(res), 'panoptesh_session');
      expect(cookie).toContain('panoptesh_session=');
      return cookie;
    };

    userACookie = await loginUser(userAName, userAPin);
    userBCookie = await loginUser(userBName, userBPin);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    await driver.close();
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('W7-05.3: workflow-owned tables are readOnly and POST to promissory_senet_note returns 403 USE_DOMAIN_WORKFLOW_ENDPOINT', async () => {
    const expectedReadOnlyTables = [
      'wms_three_way_match_voucher',
      'promissory_senet_note',
      'city_ledger_ar_settlement',
      'hoa_aidat_installment_accrual',
      'rental_pool_consignment_payout',
      'wms_stock_movement_ledger',
      'ts_qa_and_commission_ledger',
      'payment_card_preauth',
    ] as const;

    for (const key of expectedReadOnlyTables) {
      expect(DYNAMIC_DOMAIN_TABLE_REGISTRY[key]?.readOnly, `table ${key} readOnly`).toBe(true);
    }

    const res = await fetch(`${portalBaseUrl}/api/domain/records/promissory_senet_note`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: userACookie,
      },
      body: JSON.stringify({
        installment_seq_no: 1,
        total_installments: 12,
        due_date: '2026-12-01',
        amount_try: 10000,
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status, JSON.stringify(json)).toBe(403);
    expect(json['ok']).toBe(false);
    expect(json['error']).toBe('USE_DOMAIN_WORKFLOW_ENDPOINT');
  });

  it('W7-05.4(a): gift card insert forces remaining_balance_try = initial_amount_try and PATCH returns 403 WORKFLOW_OWNED_COLUMN', async () => {
    const createRes = await fetch(
      `${portalBaseUrl}/api/domain/records/gift_card_stored_value_voucher`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({
          voucher_code_qr: `GC-W7S05-${suf}`,
          initial_amount_try: 5000,
          remaining_balance_try: 99999,
          expires_on_date: '2027-12-31',
        }),
      },
    );
    const createJson = (await createRes.json()) as {
      ok: boolean;
      row?: { voucher_id: string; initial_amount_try: string | number; remaining_balance_try: string | number };
    };
    expect(createRes.status, JSON.stringify(createJson)).toBe(201);
    expect(createJson.ok).toBe(true);
    expect(Number(createJson.row?.initial_amount_try)).toBe(5000);
    expect(Number(createJson.row?.remaining_balance_try)).toBe(5000);

    const voucherId = createJson.row!.voucher_id;
    const patchRes = await fetch(
      `${portalBaseUrl}/api/domain/records/gift_card_stored_value_voucher/${voucherId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({
          remaining_balance_try: 99999,
        }),
      },
    );
    const patchJson = (await patchRes.json()) as Record<string, unknown>;
    expect(patchRes.status, JSON.stringify(patchJson)).toBe(403);
    expect(patchJson['ok']).toBe(false);
    expect(patchJson['error']).toBe('WORKFLOW_OWNED_COLUMN');
  });

  it('W7-05.4(b): petty-cash voucher enforces maker-checker approval_status transition and finalization', async () => {
    // User A creates voucher (attempting to self-approve on insert -> forced to PENDING)
    const createRes = await fetch(
      `${portalBaseUrl}/api/domain/records/finance_petty_cash_voucher`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({
          voucher_no: `PCV-W7S05-${suf}`,
          custodian_name: 'Kasa Sorumlusu A',
          expense_category: 'OPERATIONAL_MISC',
          amount_try: 1250,
          voucher_date: '2026-10-15',
          approval_status: 'APPROVED',
        }),
      },
    );
    const createJson = (await createRes.json()) as {
      ok: boolean;
      row?: { voucher_id: string; approval_status: string };
    };
    expect(createRes.status, JSON.stringify(createJson)).toBe(201);
    expect(createJson.row?.approval_status).toBe('PENDING');

    const voucherId = createJson.row!.voucher_id;

    // User A attempts to approve own voucher -> 403 MAKER_CHECKER_SAME_ACTOR
    const selfApproveRes = await fetch(
      `${portalBaseUrl}/api/domain/records/finance_petty_cash_voucher/${voucherId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({ approval_status: 'APPROVED' }),
      },
    );
    const selfApproveJson = (await selfApproveRes.json()) as Record<string, unknown>;
    expect(selfApproveRes.status, JSON.stringify(selfApproveJson)).toBe(403);
    expect(selfApproveJson['error']).toBe('MAKER_CHECKER_SAME_ACTOR');

    // User B approves -> 200
    const checkerApproveRes = await fetch(
      `${portalBaseUrl}/api/domain/records/finance_petty_cash_voucher/${voucherId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userBCookie,
        },
        body: JSON.stringify({ approval_status: 'APPROVED' }),
      },
    );
    const checkerApproveJson = (await checkerApproveRes.json()) as {
      ok: boolean;
      row?: { approval_status: string };
    };
    expect(checkerApproveRes.status, JSON.stringify(checkerApproveJson)).toBe(200);
    expect(checkerApproveJson.ok).toBe(true);
    expect(checkerApproveJson.row?.approval_status).toBe('APPROVED');

    // User B tries to transition again -> 409 RECORD_FINALIZED
    const reTransitionRes = await fetch(
      `${portalBaseUrl}/api/domain/records/finance_petty_cash_voucher/${voucherId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userBCookie,
        },
        body: JSON.stringify({ approval_status: 'REJECTED' }),
      },
    );
    const reTransitionJson = (await reTransitionRes.json()) as Record<string, unknown>;
    expect(reTransitionRes.status, JSON.stringify(reTransitionJson)).toBe(409);
    expect(reTransitionJson['error']).toBe('RECORD_FINALIZED');
  });

  it('W7-05.4(c): crm_loyalty_member_tier forces points_balance = 0 on insert and rejects PATCH with 403 WORKFLOW_OWNED_COLUMN', async () => {
    const createRes = await fetch(
      `${portalBaseUrl}/api/domain/records/crm_loyalty_member_tier`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({
          member_code: `LOY-W7S05-${suf}`,
          guest_name: 'Ayse Yilmaz',
          tier_level: 'GOLD',
          points_balance: 50000,
        }),
      },
    );
    const createJson = (await createRes.json()) as {
      ok: boolean;
      row?: { member_id: string; points_balance: number };
    };
    expect(createRes.status, JSON.stringify(createJson)).toBe(201);
    expect(Number(createJson.row?.points_balance)).toBe(0);

    const memberId = createJson.row!.member_id;
    const patchRes = await fetch(
      `${portalBaseUrl}/api/domain/records/crm_loyalty_member_tier/${memberId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: userACookie,
        },
        body: JSON.stringify({ points_balance: 9999 }),
      },
    );
    const patchJson = (await patchRes.json()) as Record<string, unknown>;
    expect(patchRes.status, JSON.stringify(patchJson)).toBe(403);
    expect(patchJson['error']).toBe('WORKFLOW_OWNED_COLUMN');
  });
});
