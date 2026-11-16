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
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

  beforeAll(async () => {
    // 1. Initialize & bind POS/KDS server
    resetLivePosKdsStore('test-tenant');
    posServer = createPosKdsTerminalServer({ tenantId: 'test-tenant' });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // 2. Initialize & bind Staff Mobile PWA server
    resetLiveStaffMobileStore('test-tenant');
    staffServer = createStaffMobilePwaServer({ tenantId: 'test-tenant' });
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
  });

  // ==========================================================================
  // PART A: Touch POS & Kitchen KDS Terminal Server
  // ==========================================================================
  describe('Part A: createPosKdsTerminalServer()', () => {
    it('serves GET /pos and GET / with server-rendered HTML, live checks, and SW script', async () => {
      const res = await fetch(`${posBaseUrl}/pos`);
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
      const rootRes = await fetch(`${posBaseUrl}/`);
      expect(rootRes.status).toBe(200);
      const rootHtml = await rootRes.text();
      expect(rootHtml).toContain('data-testid="fnb-01-pos-terminal"');
    });

    it('serves GET /kds with server-rendered CoursePacedKdsScreen and bump form', async () => {
      const res = await fetch(`${posBaseUrl}/kds`);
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
      const res = await fetch(`${posBaseUrl}/api/pos/live-state`);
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
      const posRes = await fetch(`${posBaseUrl}/pos`);
      const posHtml = await posRes.text();
      expect(posHtml).toContain('CHK-LIVE-301');
      expect(posHtml).toContain('Kuzu Gerdan (Braised Neck)');
      expect(posHtml).toContain('SETTLED_ROOM_CHARGE');

      // 2. Subsequent GET /kds HTML must contain the bumped ticket
      const kdsRes = await fetch(`${posBaseUrl}/kds`);
      const kdsHtml = await kdsRes.text();
      expect(kdsHtml).toContain('TKT-LIVE-301');
      expect(kdsHtml).toContain('BUMPED');
    });

    it('executes POST /api/pos/split-check with Hamilton-Hare allocateKurusWaterfall (100.00 TRY -> 33.34, 33.33, 33.33) and serves GET /api/pos/adisyon-pdf', async () => {
      const splitRes = await fetch(`${posBaseUrl}/api/pos/split-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

      const pdfRes = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=CHK-SPLIT-100`);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers.get('content-type')).toContain('application/pdf');
      expect(pdfRes.headers.get('x-panoptesh-pdf-encoding')).toBe(
        'WINANSI_TR_ISO8859_9_DIFFERENCES',
      );
      const pdfText = await pdfRes.text();
      expect(pdfText).toContain('%PDF-1.4');
      expect(pdfText).toContain('WINANSI_TR_ISO8859_9_DIFFERENCES');

      const posResAfterSplit = await fetch(`${posBaseUrl}/pos`);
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
      const res = await fetch(`${staffBaseUrl}/hk`);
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
      const rootRes = await fetch(`${staffBaseUrl}/`);
      expect(rootRes.status).toBe(200);
      const rootHtml = await rootRes.text();
      expect(rootHtml).toContain('data-testid="ops-02-maid-turnover"');
    });

    it('serves GET /valet and GET /pool-plant with server-rendered ValetAndPoolPlantScreen', async () => {
      const res = await fetch(`${staffBaseUrl}/valet`);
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
      const poolRes = await fetch(`${staffBaseUrl}/pool-plant`);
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
      const res = await fetch(`${staffBaseUrl}/api/staff/live-state`);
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
      const hkRes = await fetch(`${staffBaseUrl}/hk`);
      const hkHtml = await hkRes.text();
      expect(hkHtml).toContain('INSPECTED');
      expect(hkHtml).toContain('MB-POST-LIVE-99');
      expect(hkHtml).toContain('MB-CHOC');

      // 2. Subsequent GET /valet reflects DELIVERED valet ticket and MOH compliance
      const valetRes = await fetch(`${staffBaseUrl}/valet`);
      const valetHtml = await valetRes.text();
      expect(valetHtml).toContain('VALET-101');
      expect(valetHtml).toContain('DELIVERED');
      expect(valetHtml).toContain('MOH COMPLIANT');
    });
  });
});
