/**
 * Wave-7 Sprint 10b — Live PostgreSQL 17.11 Front-Office Cashiering & Advance-Deposit Portal Routes + Workbenches
 *
 * Covers W7-10.4, W7-10.5, and W7-10.6 against real PostgreSQL 17.11 via live HTTP Portal Server:
 * 1. POST /api/core-pms/cashier/shifts/open ignores body cashierUserId and binds the shift to the session actor;
 *    duplicate open returns 409 CASHIER_SHIFT_ALREADY_OPEN; missing/unknown profitCenterId returns 422.
 * 2. GET /api/core-pms/cashier/shifts returns system_expected_cash = null for OPEN shifts (blindness rule).
 * 3. POST /api/core-pms/cashier/shifts/:shiftId/close-blind succeeds (200) for actor with FIN_AUDIT_VERIFY,
 *    returns 409 CASHIER_SHIFT_ALREADY_CLOSED on re-close, and 404 CASHIER_SHIFT_NOT_FOUND on unknown id.
 *    (Note: see STOP-ITEM in sprint 10b report regarding FIN_AUDIT_VERIFY role bitmask in action-registry.ts.)
 * 4. Advance deposit routes: POST deposits/advance (PNR resolution + tender GL), GET deposits/balances,
 *    POST deposits/apply, and POST deposits/refund (missing reasonCode -> 422 DEPOSIT_REFUND_REASON_REQUIRED;
 *    valid reasonCode -> 200).
 * 5. POST /api/core-pms/folio/payment without a tender -> 422 PAYMENT_TENDER_REQUIRED.
 * 6. Generic CRUD POST /api/domain/records/cashier_shift_session -> 403 USE_DOMAIN_WORKFLOW_ENDPOINT (readOnly: true).
 * 7. SSR workbenches on PMS-06-CLS / PMS-06 (LiveFoCashierShiftWorkbench with blind OPEN rows) and
 *    PMS-02-DEP (LiveAdvanceDepositWorkbench with active tenders from DB & required refund reasonCode).
 */

import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  PostgresPoolSqlDriver,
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

describe('Wave-7 Sprint 10b — Cashier Shift & Advance Deposit Portal Routes + Workbenches', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w7s10b_rt_${suf}`;
  const businessDate = '2026-11-12';

  let tenantUuid = '';
  let profitCenterUuid = '';
  let reservationUuid = '';
  let reservationPnr = '';
  let cashierAUserUuid = '';
  let cashierBUserUuid = '';
  let auditorUserUuid = '';

  const cashierAUsername = `w7s10b_ca_${suf}`;
  const cashierAPin = '419283';
  const cashierBUsername = `w7s10b_cb_${suf}`;
  const cashierBPin = '528394';
  const auditorUsername = `w7s10b_aud_${suf}`;
  const auditorPin = '639405';

  const sessionSecret = 'wave7-sprint10b-hmac-session-secret-64chars-testing-only-998877';

  const savedEnv: Record<string, string | undefined> = {};
  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let cashierACookie = '';
  let auditorCookie = '';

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

    await driver.withTransaction(async (client) => {
      const base = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
      tenantUuid = base.tenantUuid;
      profitCenterUuid = base.profitCenterUuid;
      reservationUuid = base.resUuid;

      const pnrRes = await client.query<{ pnr_code: string }>(
        `SELECT pnr_code FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
        [tenantUuid, reservationUuid],
      );
      reservationPnr = pnrRes.rows[0]!.pnr_code;
    });

    const cashierA = await iamRepo.upsertStaffUser(tenantUuid, {
      username: cashierAUsername,
      fullName: 'Sprint 10b Cashier A',
      roleCode: 'FRONT_DESK_CASHIER',
      departmentNo: 5,
      pinCode: cashierAPin,
      isActive: true,
    });
    cashierAUserUuid = cashierA.user_id;

    const cashierB = await iamRepo.upsertStaffUser(tenantUuid, {
      username: cashierBUsername,
      fullName: 'Sprint 10b Cashier B',
      roleCode: 'FRONT_DESK_CASHIER',
      departmentNo: 5,
      pinCode: cashierBPin,
      isActive: true,
    });
    cashierBUserUuid = cashierB.user_id;

    const auditor = await iamRepo.upsertStaffUser(tenantUuid, {
      username: auditorUsername,
      fullName: 'Sprint 10b Finance Auditor',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: auditorPin,
      isActive: true,
    });
    auditorUserUuid = auditor.user_id;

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

    cashierACookie = await loginUser(cashierAUsername, cashierAPin);
    auditorCookie = await loginUser(auditorUsername, auditorPin);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    if (tenantUuid) {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantUuid]);
        await client.query(`DELETE FROM public.cashier_shift_session WHERE tenant_id = $1::uuid`, [tenantUuid]);
      });
    }
    await driver.close();
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('POST cashier/shifts/open ignores body cashierUserId and binds shift to session actor; duplicate open -> 409 CASHIER_SHIFT_ALREADY_OPEN', async () => {
    // Missing profitCenterId -> 422 PROFIT_CENTER_REQUIRED
    const missingPcRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({ openingFloatTry: 500 }),
    });
    const missingPcJson = (await missingPcRes.json()) as Record<string, unknown>;
    expect(missingPcRes.status, JSON.stringify(missingPcJson)).toBe(422);
    expect(missingPcJson['error']).toBe('PROFIT_CENTER_REQUIRED');

    // Unknown profitCenterId -> 422 PROFIT_CENTER_NOT_FOUND
    const badPcRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        profitCenterId: crypto.randomUUID(),
        openingFloatTry: 500,
      }),
    });
    const badPcJson = (await badPcRes.json()) as Record<string, unknown>;
    expect(badPcRes.status, JSON.stringify(badPcJson)).toBe(422);
    expect(badPcJson['error']).toBe('PROFIT_CENTER_NOT_FOUND');

    // Attempt to spoof cashierUserId as cashierB -> must bind to cashierA (session actor)
    const openRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        cashierUserId: cashierBUserUuid,
        profitCenterId: profitCenterUuid,
        openingFloatTry: 500,
      }),
    });
    const openJson = (await openRes.json()) as {
      ok: boolean;
      shift?: { shift_session_id: string; cashier_user_id: string; shift_status: string };
    };
    expect(openRes.status, JSON.stringify(openJson)).toBe(201);
    expect(openJson.ok).toBe(true);
    expect(openJson.shift?.cashier_user_id).toBe(cashierAUserUuid);
    expect(openJson.shift?.cashier_user_id).not.toBe(cashierBUserUuid);
    expect(openJson.shift?.shift_status).toBe('OPEN');

    // Second open for same cashier -> 409 CASHIER_SHIFT_ALREADY_OPEN
    const dupRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        profitCenterId: profitCenterUuid,
        openingFloatTry: 250,
      }),
    });
    const dupJson = (await dupRes.json()) as Record<string, unknown>;
    expect(dupRes.status, JSON.stringify(dupJson)).toBe(409);
    expect(dupJson['error']).toBe('CASHIER_SHIFT_ALREADY_OPEN');

    // GET cashier/shifts -> OPEN row must have system_expected_cash === null (blindness)
    const listRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts?status=OPEN`, {
      method: 'GET',
      headers: { Cookie: cashierACookie },
    });
    const listJson = (await listRes.json()) as {
      ok: boolean;
      shifts: Array<{ shift_session_id: string; system_expected_cash: string | null; shift_status: string }>;
    };
    expect(listRes.status, JSON.stringify(listJson)).toBe(200);
    const openRow = listJson.shifts.find(
      (s) => s.shift_session_id === openJson.shift!.shift_session_id,
    );
    expect(openRow).toBeDefined();
    expect(openRow?.system_expected_cash).toBeNull();
  });

  it('POST deposits/advance (PNR resolution), GET deposits/balances, POST deposits/apply, and POST deposits/refund (reasonCode guard)', async () => {
    // Record cash advance deposit using PNR (Cashier A has an OPEN shift from previous test)
    const advRes = await fetch(`${portalBaseUrl}/api/core-pms/deposits/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        reservationId: reservationPnr,
        amountTry: 1000,
        tenderCode: 'CASH',
        referenceNo: `DEP-${suf}`,
      }),
    });
    const advJson = (await advRes.json()) as {
      ok: boolean;
      result?: { amountTry: string; remainingDepositBalanceTry: string };
    };
    expect(advRes.status, JSON.stringify(advJson)).toBe(201);
    expect(advJson.ok).toBe(true);
    expect(advJson.result?.remainingDepositBalanceTry).toBe('1000.00');

    // GET deposits/balances reflects the 1000.00 balance
    const balRes = await fetch(`${portalBaseUrl}/api/core-pms/deposits/balances`, {
      method: 'GET',
      headers: { Cookie: cashierACookie },
    });
    const balJson = (await balRes.json()) as {
      ok: boolean;
      balances: Array<{ reservation_id: string; pnr_code: string; deposit_balance_try: string }>;
    };
    expect(balRes.status, JSON.stringify(balJson)).toBe(200);
    const balRow = balJson.balances.find((b) => b.reservation_id === reservationUuid);
    expect(balRow?.deposit_balance_try).toBe('1000.00');

    // Apply partial 400.00 to stay folio
    const applyRes = await fetch(`${portalBaseUrl}/api/core-pms/deposits/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        reservationId: reservationUuid,
        amountTry: 400,
      }),
    });
    const applyJson = (await applyRes.json()) as {
      ok: boolean;
      result?: { remainingDepositBalanceTry: string };
    };
    expect(applyRes.status, JSON.stringify(applyJson)).toBe(200);
    expect(applyJson.result?.remainingDepositBalanceTry).toBe('600.00');

    // Refund without reasonCode -> 422 DEPOSIT_REFUND_REASON_REQUIRED
    const noReasonRes = await fetch(`${portalBaseUrl}/api/core-pms/deposits/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        reservationId: reservationUuid,
        amountTry: 200,
        tenderCode: 'CASH',
      }),
    });
    const noReasonJson = (await noReasonRes.json()) as Record<string, unknown>;
    expect(noReasonRes.status, JSON.stringify(noReasonJson)).toBe(422);
    expect(noReasonJson['error']).toBe('DEPOSIT_REFUND_REASON_REQUIRED');

    // Refund with reasonCode -> 200 and remaining balance drops to 400.00
    const refundRes = await fetch(`${portalBaseUrl}/api/core-pms/deposits/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        reservationId: reservationUuid,
        amountTry: 200,
        tenderCode: 'CASH',
        reasonCode: 'GUEST_EARLY_DEPARTURE',
      }),
    });
    const refundJson = (await refundRes.json()) as {
      ok: boolean;
      result?: { remainingDepositBalanceTry: string };
    };
    expect(refundRes.status, JSON.stringify(refundJson)).toBe(200);
    expect(refundJson.result?.remainingDepositBalanceTry).toBe('400.00');
  });

  it('POST folio/payment without a tender -> 422 PAYMENT_TENDER_REQUIRED', async () => {
    const res = await fetch(`${portalBaseUrl}/api/core-pms/folio/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cashierACookie },
      body: JSON.stringify({
        reservationId: reservationUuid,
        amountTry: 100,
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status, JSON.stringify(json)).toBe(422);
    expect(json['error']).toBe('PAYMENT_TENDER_REQUIRED');
  });

  it('SSR workbenches render LiveFoCashierShiftWorkbench (blind OPEN rows) on PMS-06-CLS and LiveAdvanceDepositWorkbench on PMS-02-DEP', async () => {
    const clsRes = await fetch(`${portalBaseUrl}/?screen=PMS-06-CLS`, {
      method: 'GET',
      headers: { Cookie: cashierACookie },
    });
    expect(clsRes.status).toBe(200);
    const clsHtml = await clsRes.text();
    expect(clsHtml).toContain('data-testid="live-fo-cashier-shift-workbench"');
    expect(clsHtml).toContain('data-pg-endpoint="/api/core-pms/cashier/shifts/open"');
    expect(clsHtml).toContain('data-testid="form-cashier-shift-close-blind"');
    // Cashier A has float 500 + 1000 deposit - 200 refund = 1300.00 expected; OPEN row must NOT expose 1300.00
    expect(clsHtml).not.toContain('1300.00');

    const depRes = await fetch(`${portalBaseUrl}/?screen=PMS-02-DEP`, {
      method: 'GET',
      headers: { Cookie: cashierACookie },
    });
    expect(depRes.status).toBe(200);
    const depHtml = await depRes.text();
    expect(depHtml).toContain('data-testid="live-advance-deposit-workbench"');
    expect(depHtml).toContain('data-pg-endpoint="/api/core-pms/deposits/advance"');
    expect(depHtml).toContain('data-pg-endpoint="/api/core-pms/deposits/apply"');
    expect(depHtml).toContain('data-pg-endpoint="/api/core-pms/deposits/refund"');
    expect(depHtml).toContain(reservationPnr);
    expect(depHtml).toContain('400.00');
    expect(depHtml).toContain('name="reasonCode"');
    // Active tenders loaded from folio_tender_gl_account
    expect(depHtml).toContain('100.01.001');
    expect(depHtml).toContain('108.01.001');
  });

  it('POST cashier/shifts/:shiftId/close-blind succeeds for FIN_AUDIT_VERIFY actor, rejects re-close (409) and unknown id (404)', async () => {
    // Unknown shift id -> 404 CASHIER_SHIFT_NOT_FOUND
    const unknownRes = await fetch(
      `${portalBaseUrl}/api/core-pms/cashier/shifts/${crypto.randomUUID()}/close-blind`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: auditorCookie },
        body: JSON.stringify({ blindDeclaredCashTry: 0 }),
      },
    );
    const unknownJson = (await unknownRes.json()) as Record<string, unknown>;
    expect(unknownRes.status, JSON.stringify(unknownJson)).toBe(404);
    expect(unknownJson['error']).toBe('CASHIER_SHIFT_NOT_FOUND');

    // Fetch Cashier A's open shift
    const listRes = await fetch(`${portalBaseUrl}/api/core-pms/cashier/shifts?status=OPEN`, {
      method: 'GET',
      headers: { Cookie: auditorCookie },
    });
    const listJson = (await listRes.json()) as {
      ok: boolean;
      shifts: Array<{ shift_session_id: string; cashier_user_id: string }>;
    };
    const shiftA = listJson.shifts.find((s) => s.cashier_user_id === cashierAUserUuid);
    expect(shiftA).toBeDefined();

    // Auditor (GENERAL_MANAGER holding FIN_AUDIT_VERIFY, not the shift owner) closes Cashier A's shift -> 200
    // Expected = float 500 + deposit 1000 - refund 200 = 1300.00
    const closeRes = await fetch(
      `${portalBaseUrl}/api/core-pms/cashier/shifts/${shiftA!.shift_session_id}/close-blind`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: auditorCookie },
        body: JSON.stringify({ blindDeclaredCashTry: 1300 }),
      },
    );
    const closeJson = (await closeRes.json()) as {
      ok: boolean;
      shift?: {
        shift_status: string;
        system_expected_cash: string;
        blind_declared_cash: string;
        over_short_variance_try: string;
      };
    };
    expect(closeRes.status, JSON.stringify(closeJson)).toBe(200);
    expect(closeJson.shift?.shift_status).toBe('CLOSED');
    expect(closeJson.shift?.system_expected_cash).toBe('1300.00');
    expect(closeJson.shift?.blind_declared_cash).toBe('1300.00');
    expect(closeJson.shift?.over_short_variance_try).toBe('0.00');
    expect(auditorUserUuid).toBeTruthy();

    // Re-closing already-closed shift -> 409 CASHIER_SHIFT_ALREADY_CLOSED
    const reCloseRes = await fetch(
      `${portalBaseUrl}/api/core-pms/cashier/shifts/${shiftA!.shift_session_id}/close-blind`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: auditorCookie },
        body: JSON.stringify({ blindDeclaredCashTry: 1300 }),
      },
    );
    const reCloseJson = (await reCloseRes.json()) as Record<string, unknown>;
    expect(reCloseRes.status, JSON.stringify(reCloseJson)).toBe(409);
    expect(reCloseJson['error']).toBe('CASHIER_SHIFT_ALREADY_CLOSED');
  });

  it('Generic CRUD insert to cashier_shift_session is rejected by readOnly: true (403 USE_DOMAIN_WORKFLOW_ENDPOINT)', async () => {
    expect(DYNAMIC_DOMAIN_TABLE_REGISTRY['cashier_shift_session']?.readOnly).toBe(true);

    const res = await fetch(`${portalBaseUrl}/api/domain/records/cashier_shift_session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: auditorCookie },
      body: JSON.stringify({
        business_date: businessDate,
        opening_float_try: 500,
        shift_status: 'OPEN',
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status, JSON.stringify(json)).toBe(403);
    expect(json['error']).toBe('USE_DOMAIN_WORKFLOW_ENDPOINT');
  });
});
