import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
  TEST_STAFF_PINS,
} from '@panoptesh/kernel/testing';
import { getSharedPostgresPoolDriver } from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  createPosKdsTerminalServer,
  resetLivePosKdsStore,
  type PosKdsTerminalServer,
} from '../index.js';

describe('Wave 60 — POS Interactive Floorplan, Zero-Residual Split-Check & Fiscal Adisyon PDF', () => {
  let posServer: PosKdsTerminalServer;
  let posBaseUrl: string;
  let cookieHeader: { Cookie: string };
  let authJsonHeaders: Record<string, string>;
  const emittedBridgeEvents: Array<{ eventType: string; payload: Record<string, unknown> }> = [];

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    const sessionCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
    cookieHeader = { Cookie: sessionCookie };
    authJsonHeaders = { 'Content-Type': 'application/json', Cookie: sessionCookie };
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'wave60-pos-test');
    resetLivePosKdsStore('wave60-pos-test');
    posServer = createPosKdsTerminalServer({
      tenantId: 'wave60-pos-test',
      sessionHmacSecret: authEnv.sessionHmacSecret,
      onCrossAppMutation: (evt) => {
        emittedBridgeEvents.push({ eventType: evt.eventType, payload: evt.payload });
      },
    });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      posServer.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('renders interactive floorplan, split-by-seat, split-equal, and split-check preview panel on GET /pos', async () => {
    const res = await fetch(`${posBaseUrl}/pos`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('data-testid="pos-interactive-floorplan"');
    expect(html).toContain('data-table-select="TBL-12"');
    expect(html).toContain('data-testid="pos-split-by-seat-btn"');
    expect(html).toContain('data-testid="pos-split-equal-btn"');
    expect(html).toContain('data-testid="pos-split-check-panel"');
    expect(html).toContain('data-testid="pos-download-adisyon-pdf-btn"');
    expect(html).toContain('data-testid="pos-modifier-and-void-bar"');
    expect(html).toContain('data-testid="pos-manager-void-btn"');
  });

  it('splits 100.00 TRY 3-ways into 33.34, 33.33, 33.33 with zero kuruş residual via POST /api/pos/split-check', async () => {
    const res = await fetch(`${posBaseUrl}/api/pos/split-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-100-WATERFALL',
        splitMode: 'EQUAL_N_WAYS',
        splitCount: 3,
        totalTry: '100.00',
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      checkId: string;
      splitMode: string;
      originalTotalTry: string;
      zeroResidualVerified: boolean;
      subChecks: Array<{ subCheckId: string; shareIndex: number; amountTry: string }>;
    };

    expect(body.ok).toBe(true);
    expect(body.checkId).toBe('CHK-100-WATERFALL');
    expect(body.splitMode).toBe('EQUAL_N_WAYS');
    expect(body.originalTotalTry).toBe('100.00');
    expect(body.zeroResidualVerified).toBe(true);
    expect(body.subChecks).toEqual([
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S1',
        shareIndex: 1,
        amountTry: '33.34',
      }),
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S2',
        shareIndex: 2,
        amountTry: '33.33',
      }),
      expect.objectContaining({
        subCheckId: 'CHK-100-WATERFALL-S3',
        shareIndex: 3,
        amountTry: '33.33',
      }),
    ]);

    expect(emittedBridgeEvents.some((e) => e.eventType === 'POS_CHECK_SPLIT')).toBe(true);
  });

  it('streams binary Fiscal Adisyon PDF with %PDF-1.4 and WINANSI_TR_ISO8859_9_DIFFERENCES on GET /api/pos/adisyon-pdf', async () => {
    const res = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=CHK-100-WATERFALL`, {
      headers: cookieHeader,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/pdf');
    expect(res.headers.get('x-panoptesh-pdf-encoding')).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');

    const text = await res.text();
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('WINANSI_TR_ISO8859_9_DIFFERENCES');
    expect(text).toContain('/Differences [ 208 /Gbreve 221 /Idotaccent');
    expect(text).toContain('CHK-100-WATERFALL');
    expect(text).toContain('xref\n0 7\n0000000000 65535 f \n');
    expect(text).toContain('startxref\n');

    const chk101Res = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=CHK-101`, {
      headers: cookieHeader,
    });
    expect(chk101Res.status).toBe(200);
    const chk101Pdf = await chk101Res.text();
    expect(chk101Pdf).toContain('xref\n0 7\n0000000000 65535 f \n');
    expect(chk101Pdf).toContain('startxref\n');
    expect(chk101Pdf).toContain('%%EOF');
  });

  it('enforces manager PIN on POST /api/pos/void-or-comp-item (401 on 0000, 200 exact Money deduction on registered supervisor PIN)', async () => {
    const unauthorizedRes = await fetch(`${posBaseUrl}/api/pos/void-or-comp-item`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-101',
        itemCode: 'PLU-101',
        itemName: 'Kıymalı Narven Pidesi',
        amountTry: '250.00',
        operation: 'MANAGER_VOID',
        managerActorId: 'ACTOR-POS-CAPTAIN-01',
        managerPin: '0000',
        reasonCode: 'KITCHEN_MISFIRE',
        seatNumber: 2,
        modifiers: ['Medium-Rare', 'No-Garlic'],
      }),
    });
    expect(unauthorizedRes.status).toBe(401);
    const unauthorizedBody = (await unauthorizedRes.json()) as { ok: boolean; error: string };
    expect(unauthorizedBody.ok).toBe(false);
    expect(unauthorizedBody.error).toBe('INVALID_MANAGER_PIN');

    const authorizedRes = await fetch(`${posBaseUrl}/api/pos/void-or-comp-item`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-101',
        itemCode: 'PLU-101',
        itemName: 'Kıymalı Narven Pidesi',
        amountTry: '250.00',
        operation: 'VIP_COMP_TREAT',
        managerActorId: 'ACTOR-POS-CAPTAIN-01',
        managerPin: TEST_STAFF_PINS['ACTOR-POS-CAPTAIN-01']!,
        reasonCode: 'VIP_EXECUTIVE_COMP',
        seatNumber: 2,
        modifiers: ['Medium-Rare', 'Extra-Kaymak'],
      }),
    });
    expect(authorizedRes.status).toBe(200);
    const authorizedBody = (await authorizedRes.json()) as {
      ok: boolean;
      checkId: string;
      operation: string;
      deductedTry: string;
      newCheckTotalTry: string;
      reasonCode: string;
      seatNumber: number;
      modifiers: string[];
    };
    expect(authorizedBody.ok).toBe(true);
    expect(authorizedBody.checkId).toBe('CHK-101');
    expect(authorizedBody.operation).toBe('VIP_COMP_TREAT');
    expect(authorizedBody.deductedTry).toBe('250.00');
    expect(authorizedBody.newCheckTotalTry).toBe('650.00');
    expect(authorizedBody.reasonCode).toBe('VIP_EXECUTIVE_COMP');
    expect(authorizedBody.seatNumber).toBe(2);
    expect(authorizedBody.modifiers).toEqual(['Medium-Rare', 'Extra-Kaymak']);

    expect(
      emittedBridgeEvents.some(
        (e) =>
          e.eventType === 'POS_ITEM_VOIDED_OR_COMPED' &&
          e.payload['checkId'] === 'CHK-101' &&
          e.payload['newCheckTotalTry'] === '650.00',
      ),
    ).toBe(true);
  });

  it('appends new items with seat & modifier pills on POST /api/pos/open-check, accumulates check total with Money, and enforces TouchPosTerminalController.validatePluOrderLine (HTTP 422 on TAPDK minor/zone violation)', async () => {
    // 1. Append item with Seat 2 & modifiers to existing check CHK-102 (initial total 500.00 TRY, 1 item)
    const appendRes = await fetch(`${posBaseUrl}/api/pos/open-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-102',
        tableCode: 'Table 08 (Garden)',
        itemName: 'Afyon Kaymaklı Ekmek Kadayıfı',
        unitPriceTry: '210.00',
        seatNumber: 2,
        modifiers: ['Extra-Kaymak', 'Gluten-Free'],
      }),
    });
    expect(appendRes.status).toBe(200);
    const appendData = (await appendRes.json()) as {
      ok: boolean;
      check: {
        checkId: string;
        totalTry: string;
        totalTryFormatted: string;
        items: Array<{ name: string; seatNumber?: number; modifiers?: string[] }>;
      };
    };
    expect(appendData.ok).toBe(true);
    expect(appendData.check.items.length).toBe(2);
    expect(appendData.check.totalTry).toBe('710.00');
    expect(appendData.check.totalTryFormatted).toBe('710.00 TRY');
    expect(appendData.check.items[1]?.seatNumber).toBe(2);
    expect(appendData.check.items[1]?.modifiers).toEqual(['Extra-Kaymak', 'Gluten-Free']);

    // 2. Law 4250 TAPDK Minor Guard: guestCompletedMonths < 216 ordering alcoholic beverage -> HTTP 422
    const minorAlcoholRes = await fetch(`${posBaseUrl}/api/pos/open-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-102',
        itemName: 'Yeni Rakı Ala 35cl (TAPDK 18+)',
        unitPriceTry: '650.00',
        isAlcoholicBeverage: true,
        kdvRatePercent: 20,
        guestCompletedMonths: 192, // 16 years old (< 216 months)
      }),
    });
    expect(minorAlcoholRes.status).toBe(422);
    const minorErr = (await minorAlcoholRes.json()) as { ok: boolean; error: string; message: string };
    expect(minorErr.ok).toBe(false);
    expect(minorErr.error).toBe('TAPDK_ALCOHOL_GUARD_REJECTED');
    expect(minorErr.message).toContain('TAPDK_MINOR_ALCOHOL_FORBIDDEN');
  });

  it('merges live fired KDS tickets into data-testid="kds-tickets-grid" and records corridor timestamps on POST /api/kds/bump-ticket', async () => {
    const fireRes = await fetch(`${posBaseUrl}/api/pos/fire-course`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-101',
        ticketId: 'TKT-SPRINT06-909',
        tableCode: 'Table 14 (Terrace)',
        courseNumber: 2,
        station: 'KDS-HOT-LINE',
        itemName: 'Bolu Mengen Kuzu İncik',
        quantity: 2,
      }),
    });
    expect(fireRes.status).toBe(200);

    const kdsHtmlRes = await fetch(`${posBaseUrl}/kds`);
    const kdsHtml = await kdsHtmlRes.text();
    expect(kdsHtml).toContain('data-testid="kds-ticket-TKT-SPRINT06-909"');
    expect(kdsHtml).toContain('data-testid="kds-bump-btn-TKT-SPRINT06-909"');

    const bumpRes = await fetch(`${posBaseUrl}/api/kds/bump-ticket`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ ticketId: 'TKT-SPRINT06-909' }),
    });
    expect(bumpRes.status).toBe(200);
    const bumpData = (await bumpRes.json()) as {
      ok: boolean;
      ticket: {
        ticketId: string;
        status: string;
        firedAtIso?: string;
        prepStartedAtIso?: string;
        expoReadyAtIso?: string;
        tableDeliveredAtIso?: string;
      };
    };
    expect(bumpData.ok).toBe(true);
    expect(bumpData.ticket.status).toBe('BUMPED');
    expect(bumpData.ticket.firedAtIso).toBeDefined();
    expect(bumpData.ticket.prepStartedAtIso).toBeDefined();
    expect(bumpData.ticket.expoReadyAtIso).toBeDefined();
    expect(bumpData.ticket.tableDeliveredAtIso).toBeDefined();
  });
});
