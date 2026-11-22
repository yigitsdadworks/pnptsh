/**
 * @panoptesh/web-enterprise — 192-Screen Competitor Parity & Live Server Audit Suite
 *
 * Verifies that all 5 Competitive Audit Gaps (Waves 21–25) are 100% resolved:
 * 1. All 192 Screens Hydrated with Live Workbench & Interactive Forms:
 *    - Every screen in SCREEN_CATALOGUE renders live stateful workbench,
 *      interactive RPC form, input/select fields, RPC action button, and live state table.
 * 2. All 63 Contextual Drawers Slide-Over Overlay Verification:
 *    - verifyAll63DrawersMappedToParentWorkspaces() confirms 63 drawers mapped to valid pages.
 *    - Sample drawer rendering confirms contextual overlay and parent workspace data attributes.
 * 3. Live Multi-Step Cross-Department Ripple via Portal HTTP Server (startPanopteshPortalCli):
 *    - Step A: POST /api/screen-action on CRS-01 (create reservation) -> GET /api/live-state revision increments.
 *    - Step B: POST /api/screen-action on PMS-03 (check-in) -> GET /?screen=PMS-01 and EXEC-06A reflect state.
 *    - Step C: POST /api/screen-action on FNB-01 (settle POS check) -> GET /?screen=PMS-05 reflects posted charge.
 *    - Step D: POST /api/screen-action on OPS-01 (mark room INSPECTED) -> GET /?screen=PMS-07 reflects card activation.
 * 4. Multi-Suite Navigation & Shell Parity:
 *    - All 4 app suites (web-enterprise, pos-kds, staff-mobile, guest-superapp) resolve cleanly.
 * 5. Full Manifest & Healthz Telemetry:
 *    - GET /api/screens returns 192 screens and 32 report families.
 *    - GET /api/healthz returns edge health and autonomous lease state.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { SCREEN_CATALOGUE, REPORT_CATALOGUE } from '@panoptesh/contracts';
import {
  ensureTestAuthEnvironment,
  getTestGmActor,
  mintSignedTestStaffSession,
} from '@panoptesh/kernel/testing';
import {
  renderPortalDocumentHtml,
  type ScreenActionResponse,
} from '../portal-server.js';
import {
  verifyAll63DrawersMappedToParentWorkspaces,
  DRAWER_TO_PARENT_WORKSPACE_MAP,
} from '../drawer-overlay-engine.js';
import {
  startPanopteshPortalCli,
  type StartedPanopteshPortalInstance,
} from '../start-portal.js';

describe('Wave 25: Live Portal Server & 192-Screen Competitor Parity Audit Suite', () => {
  let portalInstance: StartedPanopteshPortalInstance;
  let baseUrl: string;
  let authCookie: string;

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    authCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
    portalInstance = await startPanopteshPortalCli({ port: 0, silent: true });
    baseUrl = portalInstance.baseUrl;
  });

  afterAll(async () => {
    if (portalInstance) {
      await portalInstance.close();
    }
  });

  // ==========================================================================
  // GAP 1: All 192 Screens Hydrated with Live Workbench & Interactive Forms
  // ==========================================================================
  describe('Gap 1: All 192 Screens Live Stateful Workbench & RPC Forms Hydration', () => {
    it('confirms SCREEN_CATALOGUE contains exactly 192 screens partitioned into 129 WORKSPACE and 63 DRAWER', () => {
      expect(SCREEN_CATALOGUE.length).toBe(192);
      const workspaces = SCREEN_CATALOGUE.filter((s) => s.type === 'WORKSPACE');
      const drawers = SCREEN_CATALOGUE.filter((s) => s.type === 'DRAWER');
      expect(workspaces.length).toBe(129);
      expect(drawers.length).toBe(63);
    });

    it('hydrates 100% of all 192 screens with Live Workbench, Interactive Form, Form Controls, Submit Button & State Table', () => {
      const missingWorkbench: string[] = [];
      const missingRpcForm: string[] = [];
      const missingInputOrSelect: string[] = [];
      const missingRpcActionBtn: string[] = [];
      const missingStateTable: string[] = [];

      const testGmActor = getTestGmActor();
      for (const screen of SCREEN_CATALOGUE) {
        const html = renderPortalDocumentHtml({
          screenId: screen.code,
          actor: testGmActor,
        });

        // 1. Live stateful workbench
        if (!html.includes('data-testid="portal-live-stateful-workbench"')) {
          missingWorkbench.push(screen.code);
        }

        // 2. Interactive RPC form
        if (
          !html.includes('data-testid="portal-interactive-rpc-form"') ||
          !html.includes('data-rpc-form="true"')
        ) {
          missingRpcForm.push(screen.code);
        }

        // 3. Input or select fields
        if (!html.includes('<input') && !html.includes('<select')) {
          missingInputOrSelect.push(screen.code);
        }

        // 4. Submit button with data-rpc-action="true"
        if (!html.includes('data-rpc-action="true"')) {
          missingRpcActionBtn.push(screen.code);
        }

        // 5. Live router query state inspector table
        if (!html.includes('data-testid="live-router-state-table"')) {
          missingStateTable.push(screen.code);
        }
      }

      expect(missingWorkbench).toEqual([]);
      expect(missingRpcForm).toEqual([]);
      expect(missingInputOrSelect).toEqual([]);
      expect(missingRpcActionBtn).toEqual([]);
      expect(missingStateTable).toEqual([]);
    });
  });

  // ==========================================================================
  // GAP 2: All 63 Contextual Drawers Slide-Over Overlay Verification
  // ==========================================================================
  describe('Gap 2: All 63 Contextual Drawers Slide-Over Overlay Verification', () => {
    it('verifies verifyAll63DrawersMappedToParentWorkspaces() reports totalDrawers: 63 and allMappedToValidPages: true', () => {
      const verification = verifyAll63DrawersMappedToParentWorkspaces();

      expect(verification.totalDrawers).toBe(63);
      expect(verification.mappedDrawers).toBe(63);
      expect(verification.allMappedToValidPages).toBe(true);
      expect(verification.unmapped).toEqual([]);
    });

    it('verifies master DRAWER_TO_PARENT_WORKSPACE_MAP contains entries for all 63 drawer screens', () => {
      const drawerScreens = SCREEN_CATALOGUE.filter((s) => s.type === 'DRAWER');
      for (const drawer of drawerScreens) {
        const parentCode = DRAWER_TO_PARENT_WORKSPACE_MAP[drawer.code.toUpperCase()];
        expect(parentCode).toBeDefined();
        expect(typeof parentCode).toBe('string');
      }
    });

    it('renders contextual slide-over drawer overlay with data attributes across cross-department drawer sample', () => {
      const sampleDrawers = [
        'PMS-04',
        'PMS-06',
        'FNB-11',
        'SPA-03',
        'TS-04-CAY',
        'FIN-07-KF',
      ];

      const testGmActor = getTestGmActor();
      for (const drawerCode of sampleDrawers) {
        const html = renderPortalDocumentHtml({
          screenId: drawerCode,
          actor: testGmActor,
        });

        expect(html).toContain('data-testid="portal-contextual-drawer-overlay"');
        expect(html).toContain('data-parent-workspace=');
        expect(html).toContain(`data-drawer-code="${drawerCode}"`);
        expect(html).toContain('data-testid="portal-close-drawer-btn"');
      }
    });
  });

  // ==========================================================================
  // GAP 3: Live Multi-Step Cross-Department Ripple via Portal HTTP Server
  // ==========================================================================
  describe('Gap 3: Live Multi-Step Cross-Department Ripple via Portal HTTP Server', () => {
    it('Step A: POST /api/screen-action on CRS-01 creates reservation and increments liveStateRevision', async () => {
      // 1. Read initial live revision
      const initRes = await fetch(`${baseUrl}/api/live-state`, {
        headers: { Cookie: authCookie },
      });
      expect(initRes.status).toBe(200);
      const initData = (await initRes.json()) as { liveStateRevision: number };
      const initialRevision = initData.liveStateRevision;

      // 2. Execute reservation creation mutation on CRS-01
      const actionRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'CRS-01',
          actionType: 'MUTATION',
          payload: {
            arrivalDate: '2026-11-12',
            departureDate: '2026-11-15',
            adultCount: 2,
            baseContractRate: '8000.00',
            categoryCode: 'STD_ROOM_A',
            guestFullName: 'Ahmet Yilmaz',
          },
        }),
      });

      expect(actionRes.status).toBe(200);
      const actionData = (await actionRes.json()) as ScreenActionResponse;
      expect(actionData.ok).toBe(true);
      expect(actionData.screenCode).toBe('CRS-01');
      expect(actionData.router).toBe('reservationCrs');
      expect(actionData.procedure).toBe('createReservationBooking');

      // 3. Verify live state revision incremented
      const updatedRes = await fetch(`${baseUrl}/api/live-state`, {
        headers: { Cookie: authCookie },
      });
      expect(updatedRes.status).toBe(200);
      const updatedData = (await updatedRes.json()) as { liveStateRevision: number };
      expect(updatedData.liveStateRevision).toBeGreaterThan(initialRevision);
    });

    it('Step B: POST /api/screen-action on PMS-03 executes check-in and ripples to PMS-01 and EXEC-06A', async () => {
      const checkInRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'PMS-03',
          actionType: 'MUTATION',
          payload: {
            reservationId: 'RES-TAPE-101',
            assignedUnitId: 'UNIT-STD-101',
            guestFullName: 'Ahmet Yilmaz',
            tcknOrPassport: '24681357994',
            jurisdiction: 'EGM_POLIS',
          },
        }),
      });

      expect(checkInRes.status).toBe(200);
      const checkInData = (await checkInRes.json()) as ScreenActionResponse;
      expect(checkInData.ok).toBe(true);
      expect(checkInData.screenCode).toBe('PMS-03');
      expect(checkInData.router).toBe('frontDeskCheckIn');
      expect(checkInData.procedure).toBe('executeFrontDeskCheckIn');

      // Verify PMS-01 (Tape Chart) reflects the newly occupied unit and reservation
      const pms01Res = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: authCookie },
      });
      expect(pms01Res.status).toBe(200);
      const pms01Html = await pms01Res.text();
      expect(pms01Html).toContain('data-testid="portal-live-stateful-workbench"');
      expect(pms01Html.includes('OCCUPIED') || pms01Html.includes('RES-TAPE-101')).toBe(true);

      // Verify EXEC-06A (Integration Hub / Outbox) reflects the statutory KBS notification event
      const exec06aRes = await fetch(`${baseUrl}/?screen=EXEC-06A`, {
        headers: { Cookie: authCookie },
      });
      expect(exec06aRes.status).toBe(200);
      const exec06aHtml = await exec06aRes.text();
      expect(exec06aHtml).toContain('data-testid="portal-live-stateful-workbench"');
      expect(
        exec06aHtml.includes('OUTBOX-KBS-RES-TAPE-101') ||
          exec06aHtml.includes('RES-TAPE-101') ||
          exec06aHtml.includes('GIRIS_BILDIRIMI'),
      ).toBe(true);
    });

    it('Step C: POST /api/screen-action on FNB-01 settles POS check and ripples to PMS-05 Folio', async () => {
      const posRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'FNB-01',
          actionType: 'MUTATION',
          payload: {
            checkId: 'CHK-POS-999',
            grossAmountTry: '1850.00',
            outletId: 'OUTLET-MAIN-REST',
          },
        }),
      });

      expect(posRes.status).toBe(200);
      const posData = (await posRes.json()) as ScreenActionResponse;
      expect(posData.ok).toBe(true);
      expect(posData.screenCode).toBe('FNB-01');
      expect(posData.router).toBe('posTouchTerminal');
      expect(posData.procedure).toBe('closeAdisyonCheckToFolio');

      // Verify PMS-05 (Folio Billing) reflects the posted F&B charge line item
      const pms05Res = await fetch(`${baseUrl}/?screen=PMS-05`, {
        headers: { Cookie: authCookie },
      });
      expect(pms05Res.status).toBe(200);
      const pms05Html = await pms05Res.text();
      expect(pms05Html).toContain('data-testid="portal-live-stateful-workbench"');
      expect(pms05Html).toContain('CHK-POS-999');
    });

    it('Step D: POST /api/screen-action on OPS-01 marks room INSPECTED and ripples to PMS-07 Queue Room', async () => {
      const opsRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'OPS-01',
          actionType: 'MUTATION',
          payload: {
            roomNumber: 'ROOM-204',
          },
        }),
      });

      expect(opsRes.status).toBe(200);
      const opsData = (await opsRes.json()) as ScreenActionResponse;
      expect(opsData.ok).toBe(true);
      expect(opsData.screenCode).toBe('OPS-01');
      expect(opsData.router).toBe('hkEffortCredit');
      expect(opsData.procedure).toBe('updateRoomHousekeepingStatus');

      // Verify PMS-07 (Queue Room) reflects keycard activation for the inspected room
      const pms07Res = await fetch(`${baseUrl}/?screen=PMS-07`, {
        headers: { Cookie: authCookie },
      });
      expect(pms07Res.status).toBe(200);
      const pms07Html = await pms07Res.text();
      expect(pms07Html).toContain('data-testid="portal-live-stateful-workbench"');
      expect(pms07Html.includes('ACTIVE') || pms07Html.includes('ROOM-204')).toBe(true);
    });
  });

  // ==========================================================================
  // GAP 4: Multi-Suite Navigation & Shell Parity
  // ==========================================================================
  describe('Gap 4: Multi-Suite Navigation & Shell Parity', () => {
    it('serves dedicated views for all 4 App Suites', async () => {
      // Suite 1: Web Enterprise
      const webRes = await fetch(`${baseUrl}/?app=web-enterprise&screen=PMS-01`, {
        headers: { Cookie: authCookie },
      });
      expect(webRes.status).toBe(200);
      const webHtml = await webRes.text();
      expect(webHtml).toContain('data-testid="suite-tab-web-enterprise"');
      expect(webHtml).toContain('data-suite="web-enterprise"');

      // Suite 2: POS & Course KDS
      const posRes = await fetch(`${baseUrl}/?app=pos-kds&screen=FNB-01`, {
        headers: { Cookie: authCookie },
      });
      expect(posRes.status).toBe(200);
      const posHtml = await posRes.text();
      expect(posHtml).toContain('data-testid="suite-tab-pos-kds"');

      // Suite 3: Staff Mobile PWA
      const staffRes = await fetch(`${baseUrl}/?app=staff-mobile&screen=OPS-02`, {
        headers: { Cookie: authCookie },
      });
      expect(staffRes.status).toBe(200);
      const staffHtml = await staffRes.text();
      expect(staffHtml).toContain('data-testid="suite-tab-staff-mobile"');

      // Suite 4: Guest & Owner SuperApp
      const guestRes = await fetch(`${baseUrl}/?app=guest-superapp&screen=APP-01`, {
        headers: { Cookie: authCookie },
      });
      expect(guestRes.status).toBe(200);
      const guestHtml = await guestRes.text();
      expect(guestHtml).toContain('data-testid="suite-tab-guest-superapp"');
    });
  });

  // ==========================================================================
  // GAP 5: Full Manifest & Healthz Telemetry
  // ==========================================================================
  describe('Gap 5: Full Manifest & Healthz Telemetry', () => {
    it('GET /api/screens returns all 192 screens and 32 report families', async () => {
      const res = await fetch(`${baseUrl}/api/screens`, {
        headers: { Cookie: authCookie },
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        totalScreens: number;
        totalReportFamilies: number;
        screens: unknown[];
        reports: unknown[];
      };

      expect(data.totalScreens).toBe(SCREEN_CATALOGUE.length);
      expect(data.totalReportFamilies).toBe(REPORT_CATALOGUE.length);
      expect(data.screens.length).toBe(SCREEN_CATALOGUE.length);
      expect(data.reports.length).toBe(REPORT_CATALOGUE.length);
    });

    it('GET /api/healthz returns edge autonomous lease telemetry', async () => {
      const res = await fetch(`${baseUrl}/api/healthz`);
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        status: string;
        edgeLease: Record<string, unknown>;
      };

      expect(data.ok).toBe(true);
      expect(data.status).toBe('HEALTHY');
      expect(data.edgeLease).toBeDefined();
      expect(data.edgeLease.leaseId).toBe('lease-edge-lan-primary');
    });

    it('GET /api/live-state returns current live resort state revision and business date', async () => {
      const res = await fetch(`${baseUrl}/api/live-state`, {
        headers: { Cookie: authCookie },
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        liveStateRevision: number;
        businessDate: string;
        routerState: Record<string, unknown>;
        resortDbSummary: Record<string, unknown>;
      };

      expect(typeof data.liveStateRevision).toBe('number');
      expect(typeof data.businessDate).toBe('string');
      expect(data.routerState).toBeDefined();
      expect(data.resortDbSummary).toBeDefined();
    });
  });
});
