/**
 * @panoptesh/web-enterprise — Live Stateful Workbench Hydration & Interactive Form Binding Tests
 *
 * Verifies Wave 22:
 * 1. Rendering PMS-01 Tape Chart includes live stateful workbench, interactive RPC form, and revision badge.
 * 2. Executing live mutation via POST /api/screen-action increments liveStateRevision and visibly reflects
 *    in subsequent GET /?screen=PMS-01 HTML responses.
 * 3. Cross-screen live HTML propagation: PMS-03 Check-In and FNB-01 POS check settlement update HTML
 *    rendered on PMS-05 (Folio Billing) and EXEC-06A (Outbox).
 * 4. Contextual drawer overlay rendering for ?screen=PMS-01&drawer=PMS-02-RES&entityId=RES-1001
 *    and cataloged DRAWER screens.
 * 5. GET /api/live-state returns 200 OK with liveStateRevision and resortDbSummary.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import {
  renderPortalDocumentHtml,
  createPanopteshPortalServer,
  resolveDefaultRpcForScreen,
  queryLiveScreenStateSnapshot,
  type PanopteshPortalServer,
  type ScreenActionResponse,
} from '../portal-server.js';
import { SCREEN_CATALOGUE } from '@panoptesh/contracts';
import {
  resetAllLiveRouterState,
  getRouterStateSynchronizer,
} from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  getTestGmActor,
  mintSignedTestStaffSession,
} from '@panoptesh/kernel/testing';

describe('Wave 22: Live Stateful Workbench Hydrator & Interactive Form Binding', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let authCookie: string;

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    authCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
    server = createPanopteshPortalServer({
      sessionHmacSecret: authEnv.sessionHmacSecret,
      bridgeHmacSecret: authEnv.bridgeHmacSecret,
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  beforeEach(() => {
    resetAllLiveRouterState();
  });

  // ==========================================================================
  // Test 1: Rendering PMS-01 includes workbench, interactive form, and revision badge
  // ==========================================================================
  it('1. renders PMS-01 with live workbench, interactive RPC form, and revision badge', () => {
    const html = renderPortalDocumentHtml({ screenId: 'PMS-01', actor: getTestGmActor() });

    expect(html).toContain('data-testid="portal-live-stateful-workbench"');
    expect(html).toContain('data-testid="portal-interactive-rpc-form"');
    expect(html).toContain('data-testid="live-state-revision-badge"');
    expect(html).toContain('data-testid="live-business-date-badge"');
    expect(html).toContain('data-testid="live-router-state-table"');
    expect(html).toContain('data-testid="portal-submit-rpc-form-btn"');
    expect(html).toContain('data-testid="rpc-field-reservationId"');
    expect(html).toContain('data-testid="rpc-field-targetUnitId"');
    expect(html).toContain('data-testid="rpc-field-hkConditionStatus"');
    expect(html).toContain('Revision #');
    expect(html).toContain('Business Date:');
  });

  // ==========================================================================
  // Test 2: Executing live mutation via POST /api/screen-action updates subsequent HTML
  // ==========================================================================
  it('2. increments live revision and reflects mutation in subsequent GET /?screen=PMS-01 HTML', async () => {
    // Initial fetch to observe starting state
    const initialRes = await fetch(`${baseUrl}/?screen=PMS-01`, {
      headers: { Cookie: authCookie },
    });
    expect(initialRes.status).toBe(200);
    const initialHtml = await initialRes.text();
    expect(initialHtml).toContain('data-testid="live-state-revision-badge"');

    const initialRevision = getRouterStateSynchronizer('default-tenant').liveStateRevision;

    // Execute live mutation via /api/screen-action
    const mutationPayload = {
      screenCode: 'PMS-01',
      actionType: 'MUTATION',
      payload: {
        reservationId: 'RES-LIVE-999',
        targetUnitId: 'UNIT-CH-100A',
        hkConditionStatus: 'INSPECTED',
      },
    };

    const actionRes = await fetch(`${baseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify(mutationPayload),
    });

    expect(actionRes.status).toBe(200);
    const actionData = (await actionRes.json()) as ScreenActionResponse;
    expect(actionData.ok).toBe(true);
    expect(actionData.screenCode).toBe('PMS-01');
    expect(actionData.router).toBe('pmsTapeChart');
    expect(actionData.procedure).toBe('assignRoomAllocation');

    const currentRevision = getRouterStateSynchronizer('default-tenant').liveStateRevision;
    expect(currentRevision).toBeGreaterThan(initialRevision);

    // Subsequent GET /?screen=PMS-01 must contain the mutated reservationId and updated badge
    const subsequentRes = await fetch(`${baseUrl}/?screen=PMS-01`, {
      headers: { Cookie: authCookie },
    });
    expect(subsequentRes.status).toBe(200);
    const subsequentHtml = await subsequentRes.text();

    expect(subsequentHtml).toContain('RES-LIVE-999');
    expect(subsequentHtml).toContain(`Revision #${currentRevision}`);
  });

  // ==========================================================================
  // Test 3: Cross-Screen Live HTML Propagation (PMS-03 & FNB-01 -> PMS-05 & EXEC-06A)
  // ==========================================================================
  it('3. cross-screen propagation: Check-In on PMS-03 updates PMS-05 and EXEC-06A; POS on FNB-01 updates PMS-05', async () => {
    // 3A. Execute Check-In on PMS-03 (frontDeskCheckIn.executeFrontDeskCheckIn)
    const checkInPayload = {
      screenCode: 'PMS-03',
      actionType: 'MUTATION',
      payload: {
        reservationId: 'RES-ARR-901',
        stayId: 'STAY-WB-HYD-901',
        assignedUnitId: 'UNIT-STD-101',
        arrivalDate: '2027-06-10',
        departureDate: '2027-06-13',
        guestFullName: 'Kerem Kaya',
        tcknOrPassport: '24681357994',
        jurisdiction: 'EGM_POLIS',
      },
    };

    const checkInRes = await fetch(`${baseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify(checkInPayload),
    });
    expect(checkInRes.status).toBe(200);
    const checkInData = (await checkInRes.json()) as ScreenActionResponse;
    expect(checkInData.ok).toBe(true);

    // Subsequent GET /?screen=PMS-05 (Folio Billing) must reflect the opened folio for RES-ARR-901
    const folioRes = await fetch(`${baseUrl}/?screen=PMS-05`, {
      headers: { Cookie: authCookie },
    });
    expect(folioRes.status).toBe(200);
    const folioHtml = await folioRes.text();
    expect(folioHtml).toContain('FOL-RES-ARR-901');

    // Subsequent GET /?screen=EXEC-06A (Outbox) must reflect the statutory KBS GIRIS_BILDIRIMI event
    const outboxRes = await fetch(`${baseUrl}/?screen=EXEC-06A`, {
      headers: { Cookie: authCookie },
    });
    expect(outboxRes.status).toBe(200);
    const outboxHtml = await outboxRes.text();
    expect(outboxHtml).toContain('OUTBOX-KBS-RES-ARR-901');

    // 3B. Execute POS Check Settlement on FNB-01 (posTouchTerminal.closeAdisyonCheckToFolio)
    const posPayload = {
      screenCode: 'FNB-01',
      actionType: 'MUTATION',
      payload: {
        checkId: 'CHK-DINING-707',
        grossAmountTry: '2400.00',
        outletId: 'OUTLET-MAIN-REST',
      },
    };

    const posRes = await fetch(`${baseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify(posPayload),
    });
    expect(posRes.status).toBe(200);
    const posData = (await posRes.json()) as ScreenActionResponse;
    expect(posData.ok).toBe(true);

    // Subsequent GET /?screen=PMS-05 must reflect the settled POS check line item
    const updatedFolioRes = await fetch(`${baseUrl}/?screen=PMS-05`, {
      headers: { Cookie: authCookie },
    });
    expect(updatedFolioRes.status).toBe(200);
    const updatedFolioHtml = await updatedFolioRes.text();
    expect(updatedFolioHtml).toContain('CHK-DINING-707');
  });

  // ==========================================================================
  // Test 4: Contextual Drawer Overlay Rendering
  // ==========================================================================
  it('4. renders contextual drawer overlay when drawerId is provided or screen is a cataloged DRAWER', async () => {
    // 4A. Query param with drawer and entityId
    const drawerUrl = `${baseUrl}/?screen=PMS-01&drawer=PMS-02-RES&entityId=RES-1001`;
    const drawerRes = await fetch(drawerUrl, {
      headers: { Cookie: authCookie },
    });
    expect(drawerRes.status).toBe(200);
    const drawerHtml = await drawerRes.text();

    expect(drawerHtml).toContain('data-testid="portal-contextual-drawer-overlay"');
    expect(drawerHtml).toContain('data-drawer-code="PMS-02-RES"');
    expect(drawerHtml).toContain('RES-1001');

    // 4B. Directly visiting a cataloged DRAWER screen (e.g. EXEC-06B)
    const catalogDrawerRes = await fetch(`${baseUrl}/?screen=EXEC-06B`, {
      headers: { Cookie: authCookie },
    });
    expect(catalogDrawerRes.status).toBe(200);
    const catalogDrawerHtml = await catalogDrawerRes.text();

    expect(catalogDrawerHtml).toContain('data-testid="portal-contextual-drawer-overlay"');
    expect(catalogDrawerHtml).toContain('data-drawer-code="EXEC-06B"');
  });

  // ==========================================================================
  // Test 5: GET /api/live-state Endpoint
  // ==========================================================================
  it('5. GET /api/live-state returns 200 OK with liveStateRevision and resortDbSummary', async () => {
    const res = await fetch(`${baseUrl}/api/live-state`, {
      headers: { Cookie: authCookie },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');

    const data = (await res.json()) as {
      liveStateRevision: number;
      businessDate: string;
      routerState: Record<string, unknown>;
      resortDbSummary: {
        departments: Record<string, unknown>;
      };
    };

    expect(data.liveStateRevision).toBeDefined();
    expect(typeof data.liveStateRevision).toBe('number');
    expect(data.liveStateRevision).toBeGreaterThanOrEqual(1);

    expect(data.businessDate).toBeDefined();
    expect(typeof data.businessDate).toBe('string');

    expect(data.routerState).toBeDefined();
    expect(typeof data.routerState).toBe('object');

    expect(data.resortDbSummary).toBeDefined();
    expect(data.resortDbSummary.departments).toBeDefined();
  });

  it('6. explicitly maps 100% of 192 SCREEN_CATALOGUE screens + RPT-01..32 and rejects unknown screens cleanly', async () => {
    for (const screen of SCREEN_CATALOGUE) {
      const mapped = resolveDefaultRpcForScreen(screen.code);
      expect(mapped.router).toBeTruthy();
      expect(mapped.queryProc).toBeTruthy();
      expect(mapped.mutationProc).toBeTruthy();
    }

    for (let i = 1; i <= 32; i++) {
      const rptCode = `RPT-${String(i).padStart(2, '0')}`;
      const mapped = resolveDefaultRpcForScreen(rptCode);
      expect(mapped.queryProc).toBe('executeCanonicalReportView');
    }

    const rptSnap = queryLiveScreenStateSnapshot('RPT-01');
    expect(rptSnap.queryProcedure).toBe('executeCanonicalReportView');
    expect(rptSnap.liveRouterData['reportCode']).toBe('RPT-01');
    expect(Array.isArray(rptSnap.liveRouterData['reportRows'])).toBe(true);

    expect(() => resolveDefaultRpcForScreen('UNMAPPED-XYZ-999')).toThrow(/UNMAPPED_WORKSPACE_SCREEN/);

    const badRes = await fetch(`${baseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ screenCode: 'UNMAPPED-XYZ-999', actionType: 'MUTATION', payload: {} }),
    });
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { ok: boolean; error: string };
    expect(badJson.ok).toBe(false);
    expect(badJson.error).toBe('UNMAPPED_WORKSPACE_SCREEN');
  });
});
