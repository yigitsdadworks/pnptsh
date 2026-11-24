/**
 * @panoptesh/pos-kds-terminal & @panoptesh/staff-mobile-pwa
 *
 * HTTP/PWA Integration Test Suite for:
 * 1. createPosKdsTerminalServer():
 *    - GET / & GET /pos: Server-rendered TouchPosTerminalScreen HTML with live checks,
 *      interactive RPC forms (data-rpc-form="true"), and Service Worker registration.
 *    - GET /kds: Server-rendered CoursePacedKdsScreen HTML with live tickets & bump form.
 *    - GET /manifest.webmanifest: Standalone Web App Manifest.
 *    - GET /sw.js: Offline cache-first Service Worker with background sync hooks.
 *    - GET /api/pos/live-state: JSON telemetry snapshot.
 *    - POST /api/pos/open-check: Creates/updates live checks.
 *    - POST /api/pos/fire-course: Fires course to KDS and creates ticket.
 *    - POST /api/pos/settle-check: Settles check via Room Charge or ÖKC GMP-3.
 *    - POST /api/kds/bump-ticket: Bumps KDS ticket to BUMPED.
 *    - Verifies subsequent GET /pos and GET /kds HTML reflects the mutated check and ticket!
 *
 * 2. createStaffMobilePwaServer():
 *    - GET / & GET /hk: Server-rendered MaidRoomTurnoverScreen HTML with live turnovers & forms.
 *    - GET /valet & GET /pool-plant: Server-rendered ValetAndPoolPlantScreen HTML with valet & pool plant.
 *    - GET /manifest.webmanifest: Standalone Web App Manifest for staff.
 *    - GET /sw.js: Offline Service Worker for maid rooms & pool logging.
 *    - GET /api/staff/live-state: JSON telemetry snapshot.
 *    - POST /api/staff/hk-room-status: Updates room condition to INSPECTED.
 *    - POST /api/staff/minibar-post: Appends minibar consumption posting.
 *    - POST /api/staff/pool-telemetry: Logs pool readings and validates Ministry of Health standards.
 *    - POST /api/staff/valet-dispatch: Dispatches valet vehicle to DELIVERED.
 *    - Verifies subsequent GET /hk and GET /valet HTML reflects the mutated records!
 */

import type { AddressInfo } from 'node:net';
import { createHash, createHmac } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
  TEST_ESCROW_HMAC_SECRET,
  TEST_STAFF_PINS,
} from '@panoptesh/kernel/testing';
import { Gmp3SimulatorTcpServer } from '../../../../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';
import {
  getSharedPostgresPoolDriver,
  PostgresPoolSqlDriver,
} from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  createPosKdsTerminalServer,
  resetLivePosKdsStore,
  type PosKdsTerminalServer,
} from '../index.js';
import {
  createStaffMobilePwaServer,
  resetLiveStaffMobileStore,
  type StaffMobilePwaServer,
} from '../../../staff-mobile-pwa/src/index.js';

describe('Wave 36 Plan 11 — POS/KDS & Staff Mobile PWA Servers Suite', () => {
  let posServer: PosKdsTerminalServer;
  let posBaseUrl: string;

  let staffServer: StaffMobilePwaServer;
  let staffBaseUrl: string;
  let gmp3Server: Gmp3SimulatorTcpServer;
  let gmp3Port: number;
  let sessionHmacSecret: string;
  let cookieHeader: { Cookie: string };
  let authJsonHeaders: Record<string, string>;

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    sessionHmacSecret = authEnv.sessionHmacSecret;
    const gmCookie = mintSignedTestStaffSession({}, sessionHmacSecret);
    cookieHeader = { Cookie: gmCookie };
    authJsonHeaders = { 'Content-Type': 'application/json', Cookie: gmCookie };

    gmp3Server = new Gmp3SimulatorTcpServer();
    gmp3Port = await gmp3Server.start('127.0.0.1', 0);

    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'test-tenant');
    // 1. Initialize & bind POS/KDS server
    resetLivePosKdsStore('test-tenant');
    posServer = createPosKdsTerminalServer({
      tenantId: 'test-tenant',
      sessionHmacSecret,
      escrowHmacSecret: TEST_ESCROW_HMAC_SECRET,
      gmp3Host: '127.0.0.1',
      gmp3Port,
    });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // 2. Initialize & bind Staff Mobile PWA server
    resetLiveStaffMobileStore('test-tenant');
    staffServer = createStaffMobilePwaServer({
      tenantId: 'test-tenant',
      sessionHmacSecret,
    });
    await new Promise<void>((resolve) => {
      staffServer.listen(0, '127.0.0.1', () => {
        const addr = staffServer.address() as AddressInfo;
        staffBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      posServer.close((err) => (err ? reject(err) : resolve()));
    });
    await new Promise<void>((resolve, reject) => {
      staffServer.close((err) => (err ? reject(err) : resolve()));
    });
    await gmp3Server.stop();
  });

  // ==========================================================================
  // PART A: Touch POS & Kitchen KDS Terminal Server
  // ==========================================================================
  describe('Part A: createPosKdsTerminalServer()', () => {
    it('serves GET /pos and GET / with server-rendered HTML, live checks, and SW script', async () => {
      const res = await fetch(`${posBaseUrl}/pos`, { headers: cookieHeader });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const html = await res.text();
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('data-testid="fnb-01-pos-terminal"');
      expect(html).toContain('data-testid="pos-terminal-live-checks"');
      expect(html).toContain('data-rpc-form="true"');
      expect(html).toContain('/manifest.webmanifest');
      expect(html).toContain('/sw.js');
      expect(html).toContain('Touch POS');

      // GET / serves the same default POS view
      const rootRes = await fetch(`${posBaseUrl}/`, { headers: cookieHeader });
      expect(rootRes.status).toBe(200);
      const rootHtml = await rootRes.text();
      expect(rootHtml).toContain('data-testid="fnb-01-pos-terminal"');
    });

    it('serves GET /kds with server-rendered CoursePacedKdsScreen and bump form', async () => {
      const res = await fetch(`${posBaseUrl}/kds`, { headers: cookieHeader });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const html = await res.text();
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('data-testid="fnb-02-kds-board"');
      expect(html).toContain('data-testid="kds-screen-live-tickets"');
      expect(html).toContain('data-rpc-form="true"');
      expect(html).toContain('BUMP KDS TICKET');
      expect(html).toContain('/sw.js');
    });

    it('serves GET /manifest.webmanifest with valid standalone PWA metadata', async () => {
      const res = await fetch(`${posBaseUrl}/manifest.webmanifest`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/manifest+json');

      const manifest = (await res.json()) as Record<string, unknown>;
      expect(manifest['name']).toBe('Panoptesh Touch POS & Course KDS');
      expect(manifest['display']).toBe('standalone');
      expect(manifest['start_url']).toBe('/pos');
      expect(manifest['theme_color']).toBe('#0284c7');
    });

    it('serves GET /sw.js with offline cache-first logic and background sync tag', async () => {
      const res = await fetch(`${posBaseUrl}/sw.js`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/javascript');

      const sw = await res.text();
      expect(sw).toContain('panoptesh-pos-kds-v1');
      expect(sw).toContain("addEventListener('fetch'");
      expect(sw).toContain('pos-outbox-sync');
    });

    it('serves GET /api/pos/live-state returning current store snapshot', async () => {
      const res = await fetch(`${posBaseUrl}/api/pos/live-state`, {
        headers: cookieHeader,
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');

      const state = (await res.json()) as {
        openChecks: unknown[];
        kdsTickets: unknown[];
        revision: number;
      };
      expect(Array.isArray(state.openChecks)).toBe(true);
      expect(Array.isArray(state.kdsTickets)).toBe(true);
      expect(typeof state.revision).toBe('number');
      expect(state.revision).toBeGreaterThan(0);
    });

    it('handles POST /api/pos/open-check and creates a new live check', async () => {
      const checkPayload = {
        checkId: 'CHK-LIVE-301',
        tableCode: 'Table 24 (VIP Balcony)',
        outletCode: 'OUTLET_FNB_BAR_01',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        covers: 6,
        itemName: 'Kuzu Gerdan (Braised Neck)',
        unitPriceTry: '420.00',
        totalTryFormatted: '420.00 TRY',
      };

      const res = await fetch(`${posBaseUrl}/api/pos/open-check`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify(checkPayload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        check: { checkId: string; tableCode: string; status: string };
        revision: number;
      };
      expect(data.ok).toBe(true);
      expect(data.check.checkId).toBe('CHK-LIVE-301');
      expect(data.check.tableCode).toBe('Table 24 (VIP Balcony)');
      expect(data.check.status).toBe('OPEN');
    });

    it('handles POST /api/pos/fire-course and sends ticket to KDS', async () => {
      const firePayload = {
        checkId: 'CHK-LIVE-301',
        ticketId: 'TKT-LIVE-301',
        tableCode: 'Table 24 (VIP Balcony)',
        courseNumber: 1,
        station: 'KDS-HOT-LINE',
        itemName: 'Kuzu Gerdan (Braised Neck)',
        quantity: 2,
      };

      const res = await fetch(`${posBaseUrl}/api/pos/fire-course`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify(firePayload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        ticket: { ticketId: string; checkId: string; status: string };
        revision: number;
      };
      expect(data.ok).toBe(true);
      expect(data.ticket.ticketId).toBe('TKT-LIVE-301');
      expect(data.ticket.checkId).toBe('CHK-LIVE-301');
      expect(data.ticket.status).toBe('FIRED');
    });

    it('handles POST /api/pos/settle-check with Room Charge and ÖKC GMP-3', async () => {
      // 1. Settle CHK-LIVE-301 via ROOM_CHARGE
      const settleRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          checkId: 'CHK-LIVE-301',
          settlementType: 'ROOM_CHARGE',
        }),
      });

      expect(settleRes.status).toBe(200);
      const settleData = (await settleRes.json()) as {
        ok: boolean;
        check: { checkId: string; status: string };
      };
      expect(settleData.ok).toBe(true);
      expect(settleData.check.status).toBe('SETTLED_ROOM_CHARGE');

      // 2. Settle CHK-101 via OKC_FISCAL
      const okcRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          checkId: 'CHK-101',
          settlementType: 'SETTLED_OKC_FISCAL',
        }),
      });

      expect(okcRes.status).toBe(200);
      const okcData = (await okcRes.json()) as {
        ok: boolean;
        check: { checkId: string; status: string };
      };
      expect(okcData.ok).toBe(true);
      expect(okcData.check.status).toBe('SETTLED_OKC_FISCAL');
    });

    it('handles POST /api/kds/bump-ticket and transitions ticket status to BUMPED', async () => {
      const bumpRes = await fetch(`${posBaseUrl}/api/kds/bump-ticket`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({ ticketId: 'TKT-LIVE-301' }),
      });

      expect(bumpRes.status).toBe(200);
      const bumpData = (await bumpRes.json()) as {
        ok: boolean;
        ticket: { ticketId: string; status: string };
      };
      expect(bumpData.ok).toBe(true);
      expect(bumpData.ticket.ticketId).toBe('TKT-LIVE-301');
      expect(bumpData.ticket.status).toBe('BUMPED');
    });

    it('verifies that subsequent GET /pos and GET /kds HTML documents reflect mutated checks and tickets', async () => {
      // 1. Subsequent GET /pos HTML must contain the settled check and item name
      const posRes = await fetch(`${posBaseUrl}/pos`, { headers: cookieHeader });
      const posHtml = await posRes.text();
      expect(posHtml).toContain('CHK-LIVE-301');
      expect(posHtml).toContain('Kuzu Gerdan (Braised Neck)');
      expect(posHtml).toContain('SETTLED_ROOM_CHARGE');

      // 2. Subsequent GET /kds HTML must contain the bumped ticket
      const kdsRes = await fetch(`${posBaseUrl}/kds`, { headers: cookieHeader });
      const kdsHtml = await kdsRes.text();
      expect(kdsHtml).toContain('TKT-LIVE-301');
      expect(kdsHtml).toContain('BUMPED');
    });

    it('executes POST /api/pos/split-check with Hamilton-Hare allocateKurusWaterfall (100.00 TRY -> 33.34, 33.33, 33.33) and serves GET /api/pos/adisyon-pdf', async () => {
      const splitRes = await fetch(`${posBaseUrl}/api/pos/split-check`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          checkId: 'CHK-SPLIT-100',
          splitMode: 'EQUAL_N_WAYS',
          splitCount: 3,
          totalTry: '100.00',
        }),
      });
      expect(splitRes.status).toBe(200);
      const splitData = (await splitRes.json()) as {
        ok: boolean;
        checkId: string;
        splitMode: string;
        originalTotalTry: string;
        zeroResidualVerified: boolean;
        subChecks: Array<{ subCheckId: string; shareIndex: number; amountTry: string }>;
      };
      expect(splitData.ok).toBe(true);
      expect(splitData.checkId).toBe('CHK-SPLIT-100');
      expect(splitData.originalTotalTry).toBe('100.00');
      expect(splitData.zeroResidualVerified).toBe(true);
      expect(splitData.subChecks.map((s) => s.amountTry)).toEqual(['33.34', '33.33', '33.33']);

      const pdfRes = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=CHK-SPLIT-100`, {
        headers: cookieHeader,
      });
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers.get('content-type')).toContain('application/pdf');
      expect(pdfRes.headers.get('x-panoptesh-pdf-encoding')).toBe(
        'WINANSI_TR_ISO8859_9_DIFFERENCES',
      );
      const pdfText = await pdfRes.text();
      expect(pdfText).toContain('%PDF-1.4');
      expect(pdfText).toContain('WINANSI_TR_ISO8859_9_DIFFERENCES');

      const posResAfterSplit = await fetch(`${posBaseUrl}/pos`, { headers: cookieHeader });
      const posHtmlAfterSplit = await posResAfterSplit.text();
      expect(posHtmlAfterSplit).toContain('data-testid="pos-interactive-floorplan"');
      expect(posHtmlAfterSplit).toContain('data-table-select="TBL-12"');
      expect(posHtmlAfterSplit).toContain('data-testid="pos-split-by-seat-btn"');
      expect(posHtmlAfterSplit).toContain('data-testid="pos-split-equal-btn"');
      expect(posHtmlAfterSplit).toContain('data-testid="pos-split-check-panel"');
      expect(posHtmlAfterSplit).toContain('CHK-SPLIT-100-S1');
      expect(posHtmlAfterSplit).toContain('33.34 TRY');
    });
  });

  // ==========================================================================
  // PART B: Staff Mobile PWA Standalone Server
  // ==========================================================================
  describe('Part B: createStaffMobilePwaServer()', () => {
    it('serves GET /hk and GET / with server-rendered MaidRoomTurnoverScreen and live turnovers', async () => {
      const res = await fetch(`${staffBaseUrl}/hk`, { headers: cookieHeader });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const html = await res.text();
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('data-testid="ops-02-maid-turnover"');
      expect(html).toContain('data-testid="staff-mobile-live-turnovers"');
      expect(html).toContain('data-rpc-form="true"');
      expect(html).toContain('/manifest.webmanifest');
      expect(html).toContain('/sw.js');
      expect(html).toContain('Housekeeping &amp; Turnover');

      // GET / serves the same default HK view
      const rootRes = await fetch(`${staffBaseUrl}/`, { headers: cookieHeader });
      expect(rootRes.status).toBe(200);
      const rootHtml = await rootRes.text();
      expect(rootHtml).toContain('data-testid="ops-02-maid-turnover"');
    });

    it('serves GET /valet and GET /pool-plant with server-rendered ValetAndPoolPlantScreen', async () => {
      const res = await fetch(`${staffBaseUrl}/valet`, { headers: cookieHeader });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const html = await res.text();
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('data-testid="pms-08-bellboy-valet"');
      expect(html).toContain('data-testid="ops-05-pool-telemetry"');
      expect(html).toContain('data-testid="staff-mobile-live-pool-valet"');
      expect(html).toContain('data-rpc-form="true"');
      expect(html).toContain('/sw.js');

      // GET /pool-plant alias
      const poolRes = await fetch(`${staffBaseUrl}/pool-plant`, { headers: cookieHeader });
      expect(poolRes.status).toBe(200);
      const poolHtml = await poolRes.text();
      expect(poolHtml).toContain('data-testid="ops-05-pool-telemetry"');
    });

    it('serves GET /manifest.webmanifest with valid staff PWA metadata', async () => {
      const res = await fetch(`${staffBaseUrl}/manifest.webmanifest`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/manifest+json');

      const manifest = (await res.json()) as Record<string, unknown>;
      expect(manifest['name']).toBe('Panoptesh Staff Mobile PWA');
      expect(manifest['display']).toBe('standalone');
      expect(manifest['start_url']).toBe('/hk');
      expect(manifest['theme_color']).toBe('#0d9488');
    });

    it('serves GET /sw.js with offline service worker script', async () => {
      const res = await fetch(`${staffBaseUrl}/sw.js`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/javascript');

      const sw = await res.text();
      expect(sw).toContain('panoptesh-staff-mobile-v1');
      expect(sw).toContain("addEventListener('fetch'");
      expect(sw).toContain('staff-outbox-sync');
    });

    it('serves GET /api/staff/live-state returning current store snapshot', async () => {
      const res = await fetch(`${staffBaseUrl}/api/staff/live-state`, {
        headers: cookieHeader,
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');

      const state = (await res.json()) as {
        roomTurnovers: unknown[];
        minibarPostings: unknown[];
        poolReadings: unknown[];
        valetTickets: unknown[];
        revision: number;
      };
      expect(Array.isArray(state.roomTurnovers)).toBe(true);
      expect(Array.isArray(state.minibarPostings)).toBe(true);
      expect(Array.isArray(state.poolReadings)).toBe(true);
      expect(Array.isArray(state.valetTickets)).toBe(true);
      expect(typeof state.revision).toBe('number');
    });

    it('handles POST /api/staff/hk-room-status and marks room INSPECTED', async () => {
      const res = await fetch(`${staffBaseUrl}/api/staff/hk-room-status`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          roomNumber: 'Room 304 (Deluxe Thermal)',
          hkCondition: 'INSPECTED',
          assignedMaidId: 'HK-MAID-12',
          linenKitScanned: true,
        }),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        room: { roomNumber: string; hkCondition: string };
        revision: number;
      };
      expect(data.ok).toBe(true);
      expect(data.room.roomNumber).toBe('Room 304 (Deluxe Thermal)');
      expect(data.room.hkCondition).toBe('INSPECTED');
    });

    it('handles POST /api/staff/minibar-post and appends consumption entry', async () => {
      const res = await fetch(`${staffBaseUrl}/api/staff/minibar-post`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          postingId: 'MB-POST-LIVE-99',
          roomNumber: 'Room 304 (Deluxe Thermal)',
          itemCode: 'MB-CHOC',
          amountTryFormatted: '95.00 TRY',
        }),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        posting: { postingId: string; roomNumber: string; itemCode: string };
        revision: number;
      };
      expect(data.ok).toBe(true);
      expect(data.posting.postingId).toBe('MB-POST-LIVE-99');
      expect(data.posting.itemCode).toBe('MB-CHOC');
    });

    it('handles POST /api/staff/pool-telemetry and evaluates Ministry of Health compliance', async () => {
      // 1. Compliant reading: pH 7.30, Free Cl 1.80
      const compRes = await fetch(`${staffBaseUrl}/api/staff/pool-telemetry`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          poolId: 'POOL-THERMAL-MAIN',
          freeChlorinePpm: '1.80',
          phLevel: '7.30',
          tempCelsius: '38.5',
        }),
      });

      expect(compRes.status).toBe(200);
      const compData = (await compRes.json()) as {
        ok: boolean;
        compliant: boolean;
        reading: { poolId: string; compliant: boolean };
      };
      expect(compData.ok).toBe(true);
      expect(compData.compliant).toBe(true);
      expect(compData.reading.compliant).toBe(true);

      // 2. Non-compliant reading: pH 8.40 (exceeds 7.8 MOH threshold)
      const nonCompRes = await fetch(`${staffBaseUrl}/api/staff/pool-telemetry`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          poolId: 'POOL-SPA-KIDS',
          freeChlorinePpm: '1.50',
          phLevel: '8.40',
          tempCelsius: '32.0',
        }),
      });

      expect(nonCompRes.status).toBe(200);
      const nonCompData = (await nonCompRes.json()) as {
        ok: boolean;
        compliant: boolean;
      };
      expect(nonCompData.ok).toBe(true);
      expect(nonCompData.compliant).toBe(false);
    });

    it('handles POST /api/staff/valet-dispatch and updates valet status', async () => {
      const res = await fetch(`${staffBaseUrl}/api/staff/valet-dispatch`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          ticketId: 'VALET-101',
          status: 'DELIVERED',
        }),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        ticket: { ticketId: string; status: string };
      };
      expect(data.ok).toBe(true);
      expect(data.ticket.ticketId).toBe('VALET-101');
      expect(data.ticket.status).toBe('DELIVERED');
    });

    it('verifies that subsequent GET /hk and GET /valet HTML documents reflect mutated staff records', async () => {
      // 1. Subsequent GET /hk reflects INSPECTED room condition and MB-POST-LIVE-99
      const hkRes = await fetch(`${staffBaseUrl}/hk`, { headers: cookieHeader });
      const hkHtml = await hkRes.text();
      expect(hkHtml).toContain('INSPECTED');
      expect(hkHtml).toContain('MB-POST-LIVE-99');
      expect(hkHtml).toContain('MB-CHOC');

      // 2. Subsequent GET /valet reflects DELIVERED valet ticket and MOH compliance
      const valetRes = await fetch(`${staffBaseUrl}/valet`, { headers: cookieHeader });
      const valetHtml = await valetRes.text();
      expect(valetHtml).toContain('VALET-101');
      expect(valetHtml).toContain('DELIVERED');
      expect(valetHtml).toContain('MOH COMPLIANT');
    });
  });

  describe('SPOT 6 & 9 Hardening — Sister Apps (:4101 POS/KDS & :4102 Staff Mobile PWA)', () => {
    it('6.1 removes pre-filled PIN in TouchPosTerminalScreen DOM, validates supervisor PIN via StaffIamAuthenticator, enforces unconditional auth & ABAC 403 on :4101 & :4102', async () => {
      const posHtml = await (await fetch(`${posBaseUrl}/pos`, { headers: cookieHeader })).text();
      expect(posHtml).toContain('data-testid="pos-manager-pin-input"');
      expect(posHtml).not.toMatch(/data-testid="pos-manager-pin-input"[^>]*value="1234"/);

      // Invalid PIN rejected (401)
      const badVoidRes = await fetch(`${posBaseUrl}/api/pos/void-or-comp-item`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          checkId: 'CHK-101',
          itemName: 'Kıymalı Narven Pidesi',
          deductedTry: '50.00',
          managerActorId: 'ACTOR-POS-CAPTAIN-01',
          managerPin: '9999',
        }),
      });
      expect(badVoidRes.status).toBe(401);

      // Authenticated registered supervisor PIN accepted via PBKDF2-SHA256 directory
      const goodVoidRes = await fetch(`${posBaseUrl}/api/pos/void-or-comp-item`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          checkId: 'CHK-101',
          itemName: 'Kıymalı Narven Pidesi',
          deductedTry: '50.00',
          managerActorId: 'ACTOR-POS-CAPTAIN-01',
          managerPin: TEST_STAFF_PINS['ACTOR-POS-CAPTAIN-01']!,
        }),
      });
      expect(goodVoidRes.status).toBe(200);

      // ABAC negative check on :4101 — HK attendant cannot settle POS check (403)
      const hkCookie = mintSignedTestStaffSession(
        {
          actorId: 'ACTOR-HK-01',
          roleCode: 'D07_HOUSEKEEPING_ATTENDANT',
          allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
        },
        sessionHmacSecret,
      );
      const hkPosForbidden = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: hkCookie },
        body: JSON.stringify({ checkId: 'CHK-101', settlementType: 'ROOM_CHARGE' }),
      });
      expect(hkPosForbidden.status).toBe(403);

      // ABAC negative check on :4102 — Front-Desk Cashier cannot create CMMS defect ticket (403)
      const cashierCookie = mintSignedTestStaffSession(
        {
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
          allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
        },
        sessionHmacSecret,
      );
      const cashierStaffForbidden = await fetch(`${staffBaseUrl}/api/staff/create-cmms-ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cashierCookie },
        body: JSON.stringify({
          unitId: 'UNIT-304',
          roomNumber: 'Room 304',
          defectCategory: 'HVAC_GEOTHERMAL',
          description: 'Unauthorized role check',
        }),
      });
      expect(cashierStaffForbidden.status).toBe(403);

      // Auth-enforced POS server (:4101) — fail-closed even when requireAuth is omitted
      const authPosServer = createPosKdsTerminalServer({
        tenantId: 'auth-tenant',
        sessionHmacSecret,
      });
      await new Promise<void>((resolve) => authPosServer.listen(0, '127.0.0.1', () => resolve()));
      const authPosPort = (authPosServer.address() as AddressInfo).port;
      try {
        const unauthRes = await fetch(`http://127.0.0.1:${authPosPort}/api/pos/live-state`);
        expect(unauthRes.status).toBe(401);

        const sessionCookie = mintSignedSessionToken(
          {
            actorId: 'ACTOR-POS-CAPTAIN-01',
            roleCode: 'FB_OUTLET_CAPTAIN',
            allowedVknIds: ['VKN_HOTEL_OPCO_01'],
            stationId: 'POS-TERM-01',
            issuedAtIso: new Date().toISOString(),
            expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
            authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
          },
          sessionHmacSecret,
        );
        const authedRes = await fetch(`http://127.0.0.1:${authPosPort}/api/pos/live-state`, {
          headers: { cookie: sessionCookie },
        });
        expect(authedRes.status).toBe(200);
      } finally {
        await new Promise<void>((resolve, reject) =>
          authPosServer.close((err) => (err ? reject(err) : resolve())),
        );
      }

      // Auth-enforced Staff PWA server (:4102)
      const authStaffServer = createStaffMobilePwaServer({
        tenantId: 'auth-tenant',
        sessionHmacSecret,
      });
      await new Promise<void>((resolve) => authStaffServer.listen(0, '127.0.0.1', () => resolve()));
      const authStaffPort = (authStaffServer.address() as AddressInfo).port;
      try {
        const unauthStaff = await fetch(`http://127.0.0.1:${authStaffPort}/api/staff/live-state`);
        expect(unauthStaff.status).toBe(401);

        const sessionCookie = mintSignedSessionToken(
          {
            actorId: 'ACTOR-GM-PORTAL-01',
            roleCode: 'GENERAL_MANAGER',
            allowedVknIds: ['VKN_HOTEL_OPCO_01'],
            stationId: 'STAFF-PWA-01',
            issuedAtIso: new Date().toISOString(),
            expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
            authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
          },
          sessionHmacSecret,
        );
        const authedStaff = await fetch(`http://127.0.0.1:${authStaffPort}/api/staff/live-state`, {
          headers: { authorization: `Bearer ${sessionCookie}` },
        });
        expect(authedStaff.status).toBe(200);
      } finally {
        await new Promise<void>((resolve, reject) =>
          authStaffServer.close((err) => (err ? reject(err) : resolve())),
        );
      }
    });

    it('6.2 wires POST /api/pos/settle-check via TouchPosTerminalController (TIP_LIABILITY separation, 250 TRY offline escrow cap, and BOM FEFO depletion)', async () => {
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'settle-tenant');
      resetLivePosKdsStore('settle-tenant');
      const settleServer = createPosKdsTerminalServer({
        tenantId: 'settle-tenant',
        sessionHmacSecret,
        escrowHmacSecret: TEST_ESCROW_HMAC_SECRET,
        gmp3Host: '127.0.0.1',
        gmp3Port,
      });
      await new Promise<void>((resolve) => settleServer.listen(0, '127.0.0.1', () => resolve()));
      const port = (settleServer.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      try {
        // 1. Open check with 1x Pide (250 TRY) and 1x Kuzu Incik (580 TRY) -> 830.00 TRY
        await fetch(`${base}/api/pos/open-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-620-TEST',
            items: [
              {
                lineId: 'L-PIDE',
                name: 'Kıymalı Narven Pidesi',
                quantity: 1,
                unitPriceTry: '250.00',
                grossTry: '250.00 TRY',
                kdvPercent: 10,
              },
              {
                lineId: 'L-KUZU',
                name: 'Bolu Mengen Kuzu İncik',
                quantity: 1,
                unitPriceTry: '580.00',
                grossTry: '580.00 TRY',
                kdvPercent: 10,
              },
            ],
          }),
        });

        // 2. Tender mismatch (800 vs 830) must return 400 TENDER_BALANCE_ERROR
        const mismatchRes = await fetch(`${base}/api/pos/settle-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-620-TEST',
            tenders: [{ tenderType: 'CASH', amountTry: '800.00' }],
          }),
        });
        expect(mismatchRes.status).toBe(400);

        // 3. Split tender + non-taxable TIP_LIABILITY (830 + 70 tip = 900 TRY) depletes BOM FEFO lots
        const okRes = await fetch(`${base}/api/pos/settle-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-620-TEST',
            settlementType: 'SETTLED_OKC_FISCAL',
            tipLiabilityTry: '70.00',
            tenders: [
              { tenderType: 'CASH', amountTry: '400.00' },
              { tenderType: 'CREDIT_CARD', amountTry: '500.00' },
            ],
          }),
        });
        expect(okRes.status).toBe(200);
        const okJson = (await okRes.json()) as {
          ok: boolean;
          settlement: {
            totalTaxableGrossTry: string;
            tipLiabilityTry: string;
            grandTotalPaidTry: string;
            settlementMode: string;
          };
          bomDepleted: Array<{ skuCode: string; lotId: string; depletedQty: string }>;
        };
        expect(okJson.settlement.totalTaxableGrossTry).toBe('830.00');
        expect(okJson.settlement.tipLiabilityTry).toBe('70.00');
        expect(okJson.settlement.grandTotalPaidTry).toBe('900.00');
        expect(okJson.settlement.settlementMode).toBe('ONLINE_GMP3');
        expect(okJson.bomDepleted.length).toBeGreaterThanOrEqual(2);
        expect(okJson.bomDepleted.some((d) => d.skuCode === 'SKU-DANA-KIYMA')).toBe(true);
        expect(okJson.bomDepleted.some((d) => d.skuCode === 'SKU-MENGEN-KUZU-INCIK')).toBe(true);

        // 4. Offline wristband check > 250 TRY fails closed (422 EXCEEDS_OFFLINE_ESCROW_CAP)
        await fetch(`${base}/api/pos/open-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-OFFLINE-OVER',
            items: [
              {
                lineId: 'L-1',
                name: 'Kıymalı Narven Pidesi',
                quantity: 2,
                unitPriceTry: '200.00',
                grossTry: '400.00 TRY',
                kdvPercent: 10,
              },
            ],
          }),
        });
        const masterKey = createHash('sha256')
          .update(TEST_ESCROW_HMAC_SECRET)
          .digest();
        const expiresAtIso = new Date(Date.now() + 3600_000).toISOString();
        const nonce = 'nonce-620';
        const sigData = `WB-304|stay_304|25000|TRY|${nonce}|${expiresAtIso}`;
        const sigHex = createHmac('sha256', masterKey).update(sigData).digest('hex');

        const overCapRes = await fetch(`${base}/api/pos/settle-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-OFFLINE-OVER',
            tenderType: 'WRISTBAND',
            isNetworkOnline: false,
            offlineEscrowPayload: {
              wristbandUid: 'WB-304',
              stayId: 'stay_304',
              offlinePocketCapKurus: '25000',
              currency: 'TRY',
              nonce,
              expiresAtIso,
              signatureHex: sigHex,
            },
          }),
        });
        expect(overCapRes.status).toBe(422);
        const overCapJson = (await overCapRes.json()) as { ok: boolean; error: string };
        expect(overCapJson.ok).toBe(false);
        expect(overCapJson.error).toBe('EXCEEDS_OFFLINE_ESCROW_CAP');
      } finally {
        await new Promise<void>((resolve, reject) =>
          settleServer.close((err) => (err ? reject(err) : resolve())),
        );
      }
    });

    it('6.3 executes real mutations on /api/staff/offline-outbox-sync and creates P1 Legionella CMMS work order when hot-water loop < 50.0°C', async () => {
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'spot63-tenant');
      resetLiveStaffMobileStore('spot63-tenant');
      const s = createStaffMobilePwaServer({
        tenantId: 'spot63-tenant',
        sessionHmacSecret,
      });
      await new Promise<void>((resolve) => s.listen(0, '127.0.0.1', () => resolve()));
      const port = (s.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      try {
        // 1. Offline outbox replay mutates store.roomTurnovers and store.minibarPostings
        const syncRes = await fetch(`${base}/api/staff/offline-outbox-sync`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            isOffline: true,
            drainOutbox: true,
            mutations: [
              {
                id: 'MUT-HK-701',
                idempotencyKey: 'IDEM-HK-701',
                actorId: 'HK-MAID-22',
                actorRole: 'MAID',
                mutationType: 'HK_ROOM_STATUS',
                payload: {
                  roomNumber: 'Room 305 (Thermal Suite)',
                  newCondition: 'INSPECTED',
                },
              },
              {
                id: 'MUT-MB-702',
                idempotencyKey: 'IDEM-MB-702',
                actorId: 'HK-MAID-22',
                actorRole: 'MAID',
                mutationType: 'MINIBAR_CHARGE',
                payload: {
                  postingId: 'MB-OFFLINE-702',
                  roomNumber: 'Room 305 (Thermal Suite)',
                  itemCode: 'MB-SODA',
                  amountTry: '45.00',
                },
              },
            ],
          }),
        });
        expect(syncRes.status).toBe(200);
        const syncJson = (await syncRes.json()) as {
          ok: boolean;
          syncReport: { syncedCount: number; failedCount: number };
        };
        expect(syncJson.ok).toBe(true);
        expect(syncJson.syncReport.syncedCount).toBe(2);
        expect(syncJson.syncReport.failedCount).toBe(0);

        const stateAfterSync = (await (
          await fetch(`${base}/api/staff/live-state`, { headers: cookieHeader })
        ).json()) as {
          roomTurnovers: Array<{ roomNumber: string; hkCondition: string }>;
          minibarPostings: Array<{ postingId: string; amountTryFormatted: string }>;
        };
        expect(
          stateAfterSync.roomTurnovers.find((r) => r.roomNumber === 'Room 305 (Thermal Suite)')
            ?.hkCondition,
        ).toBe('INSPECTED');
        expect(
          stateAfterSync.minibarPostings.some((m) => m.postingId === 'MB-OFFLINE-702'),
        ).toBe(true);

        // 2. Geothermal hot water loop < 50.0°C creates emergency P1 Legionella CMMS work order
        const legRes = await fetch(`${base}/api/staff/pool-telemetry`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            loopId: 'LOOP-DHW-NORTH-01',
            poolName: 'North Villa Geothermal Hot Water Return',
            freeChlorinePpm: '1.60',
            phLevel: '7.40',
            tempCelsius: '47.5',
          }),
        });
        expect(legRes.status).toBe(200);
        const legJson = (await legRes.json()) as {
          ok: boolean;
          compliant: boolean;
          legionellaChecked: boolean;
          legionellaCompliant: boolean;
          cmmsWorkOrder?: { workOrderId: string; description: string; defectCategory: string };
        };
        expect(legJson.ok).toBe(true);
        expect(legJson.legionellaChecked).toBe(true);
        expect(legJson.legionellaCompliant).toBe(false);
        expect(legJson.compliant).toBe(false);
        expect(legJson.cmmsWorkOrder?.description).toContain('LEGIONELLA_THERMAL_SHOCK');

        const stateAfterLeg = (await (
          await fetch(`${base}/api/staff/live-state`, { headers: cookieHeader })
        ).json()) as {
          cmmsWorkOrders: Array<{ workOrderId: string; description: string }>;
        };
        expect(
          stateAfterLeg.cmmsWorkOrders.some((w) =>
            w.description.includes('LEGIONELLA_THERMAL_SHOCK_70C'),
          ),
        ).toBe(true);
      } finally {
        await new Promise<void>((resolve, reject) =>
          s.close((err) => (err ? reject(err) : resolve())),
        );
      }
    });

    it('6.4 persists :4101 POS/KDS & :4102 Staff PWA state in PostgreSQL across server restarts and fails closed (503 POSTGRES_PERSISTENCE_UNAVAILABLE) when DB is unreachable', async () => {
      const durableTenant = 'spot6a-durable-tenant';
      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), durableTenant);
      resetLivePosKdsStore(durableTenant);
      resetLiveStaffMobileStore(durableTenant);

      // 1. Write POS & Staff mutations on Instance 1
      const pos1 = createPosKdsTerminalServer({
        tenantId: durableTenant,
        sessionHmacSecret,
        gmp3Host: '127.0.0.1',
        gmp3Port,
      });
      const staff1 = createStaffMobilePwaServer({
        tenantId: durableTenant,
        sessionHmacSecret,
      });
      await Promise.all([
        new Promise<void>((resolve) => pos1.listen(0, '127.0.0.1', () => resolve())),
        new Promise<void>((resolve) => staff1.listen(0, '127.0.0.1', () => resolve())),
      ]);
      const pos1Url = `http://127.0.0.1:${(pos1.address() as AddressInfo).port}`;
      const staff1Url = `http://127.0.0.1:${(staff1.address() as AddressInfo).port}`;

      try {
        const openRes = await fetch(`${pos1Url}/api/pos/open-check`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            checkId: 'CHK-DURABLE-777',
            tableCode: 'VIP Table 9',
            itemName: 'Kuzu İncik',
            unitPriceTry: '580.00',
          }),
        });
        expect(openRes.status).toBe(200);

        const hkRes = await fetch(`${staff1Url}/api/staff/hk-room-status`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            roomNumber: 'Room 304 (Deluxe Thermal)',
            hkCondition: 'INSPECTED',
            effortCredits: 2.5,
          }),
        });
        expect(hkRes.status).toBe(200);
        const hkBody = (await hkRes.json()) as { completedEffortCredits: number };
        expect(hkBody.completedEffortCredits).toBe(2.5);
      } finally {
        await Promise.all([
          new Promise<void>((resolve, reject) => pos1.close((err) => (err ? reject(err) : resolve()))),
          new Promise<void>((resolve, reject) => staff1.close((err) => (err ? reject(err) : resolve()))),
        ]);
      }

      // Wipe RAM stores to simulate process restart, then boot Instance 2
      resetLivePosKdsStore(durableTenant);
      resetLiveStaffMobileStore(durableTenant);

      const pos2 = createPosKdsTerminalServer({
        tenantId: durableTenant,
        sessionHmacSecret,
        gmp3Host: '127.0.0.1',
        gmp3Port,
      });
      const staff2 = createStaffMobilePwaServer({
        tenantId: durableTenant,
        sessionHmacSecret,
      });
      await Promise.all([
        new Promise<void>((resolve) => pos2.listen(0, '127.0.0.1', () => resolve())),
        new Promise<void>((resolve) => staff2.listen(0, '127.0.0.1', () => resolve())),
      ]);
      const pos2Url = `http://127.0.0.1:${(pos2.address() as AddressInfo).port}`;
      const staff2Url = `http://127.0.0.1:${(staff2.address() as AddressInfo).port}`;

      try {
        const posState = (await (
          await fetch(`${pos2Url}/api/pos/live-state`, { headers: cookieHeader })
        ).json()) as {
          openChecks: Array<{ checkId: string; totalTryFormatted: string }>;
        };
        expect(posState.openChecks.some((c) => c.checkId === 'CHK-DURABLE-777')).toBe(true);

        const staffState = (await (
          await fetch(`${staff2Url}/api/staff/live-state`, { headers: cookieHeader })
        ).json()) as {
          roomTurnovers: Array<{ roomNumber: string; hkCondition: string }>;
          completedEffortCredits: number;
        };
        expect(
          staffState.roomTurnovers.find((r) => r.roomNumber === 'Room 304 (Deluxe Thermal)')
            ?.hkCondition,
        ).toBe('INSPECTED');
        expect(staffState.completedEffortCredits).toBe(2.5);
      } finally {
        await Promise.all([
          new Promise<void>((resolve, reject) => pos2.close((err) => (err ? reject(err) : resolve()))),
          new Promise<void>((resolve, reject) => staff2.close((err) => (err ? reject(err) : resolve()))),
        ]);
      }

      // 2. Unreachable PostgreSQL fails closed with 503 POSTGRES_PERSISTENCE_UNAVAILABLE (zero silent RAM fallback)
      const downDriver = new PostgresPoolSqlDriver({ host: '127.0.0.1', port: 59999 });
      const posDown = createPosKdsTerminalServer({
        tenantId: 'down-pos-tenant',
        pgDriver: downDriver,
        sessionHmacSecret,
        gmp3Host: '127.0.0.1',
        gmp3Port,
      });
      const staffDown = createStaffMobilePwaServer({
        tenantId: 'down-staff-tenant',
        pgDriver: downDriver,
        sessionHmacSecret,
      });
      await Promise.all([
        new Promise<void>((resolve) => posDown.listen(0, '127.0.0.1', () => resolve())),
        new Promise<void>((resolve) => staffDown.listen(0, '127.0.0.1', () => resolve())),
      ]);
      try {
        const posFailRes = await fetch(
          `http://127.0.0.1:${(posDown.address() as AddressInfo).port}/api/pos/open-check`,
          {
            method: 'POST',
            headers: authJsonHeaders,
            body: JSON.stringify({ checkId: 'CHK-FAIL-503', itemName: 'Test', unitPriceTry: '100.00' }),
          },
        );
        expect(posFailRes.status).toBe(503);
        const posFailBody = (await posFailRes.json()) as { ok: boolean; error: string };
        expect(posFailBody.ok).toBe(false);
        expect(posFailBody.error).toBe('POSTGRES_PERSISTENCE_UNAVAILABLE');

        const staffFailRes = await fetch(
          `http://127.0.0.1:${(staffDown.address() as AddressInfo).port}/api/staff/hk-room-status`,
          {
            method: 'POST',
            headers: authJsonHeaders,
            body: JSON.stringify({ roomNumber: '101', hkCondition: 'INSPECTED' }),
          },
        );
        expect(staffFailRes.status).toBe(503);
        const staffFailBody = (await staffFailRes.json()) as { ok: boolean; error: string };
        expect(staffFailBody.ok).toBe(false);
        expect(staffFailBody.error).toBe('POSTGRES_PERSISTENCE_UNAVAILABLE');
      } finally {
        await Promise.all([
          new Promise<void>((resolve, reject) => posDown.close((err) => (err ? reject(err) : resolve()))),
          new Promise<void>((resolve, reject) => staffDown.close((err) => (err ? reject(err) : resolve()))),
        ]);
        await downDriver.close();
      }
    });
  });
});
