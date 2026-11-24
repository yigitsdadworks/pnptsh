/**
 * @panoptesh/web-enterprise — Unified Browser Portal & HTTP Server Test Suite
 *
 * Verifies:
 * 1. resolveDedicatedScreenVNode:
 *    - Maps canonical screens across all 20 departments to rich dedicated .tsx screens.
 *    - Fallback to UniversalScreenWorkspace across all 192 screens in SCREEN_CATALOGUE.
 *    - Maps appSuites (pos-kds, staff-mobile, guest-superapp) cleanly.
 * 2. PanopteshUnifiedPortalApp & renderPortalDocumentHtml:
 *    - Complete enterprise shell with top suite switcher, WAN partition status,
 *      Cmd+K omnibox jumper, left sidebar, and active screen viewport.
 *    - High-contrast dark theme and client-side shortcut enhancer.
 * 3. Live node:http Server (bound on port 0):
 *    - Serves HTML documents for GET /, GET /?screen=..., GET /?app=...
 *    - Handles GET /api/healthz returning healthy edge lease status.
 *    - Handles GET /api/screens returning 192 screens and 32 reports.
 *    - Handles POST /api/workflows/express-checkin forwarding to EdgeHttpRpcGateway.
 *    - Handles POST /api/workflows/folio-waterfall-post forwarding to EdgeHttpRpcGateway.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import { h, Fragment, type VNode, type FC, queryByTestId, renderToHtml } from '@panoptesh/ui';
import { SCREEN_CATALOGUE, REPORT_CATALOGUE } from '@panoptesh/contracts';
import { EdgeHttpRpcGateway } from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  getTestGmActor,
  mintSignedTestStaffSession,
  mintSignedTestBridgeHeaders,
  TEST_STAFF_PINS,
} from '@panoptesh/kernel/testing';
import {
  resolveDedicatedScreenVNode,
  resolveScreenToRpc,
  PanopteshUnifiedPortalApp,
  renderPortalDocumentHtml,
  createPanopteshPortalServer,
  type PanopteshPortalServer,
  type SwitchBadgeResponse,
  type ScreenActionResponse,
} from '../portal-server.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
export type TestNode = VNode;
export type TestComponent = FC;

describe('Panoptesh ERP Unified Portal & Server Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let authCookie: string;
  let testActor = getTestGmActor();

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    testActor = getTestGmActor();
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

  // ==========================================================================
  // 1. Dedicated Screen Resolver & 192-Screen Catalogue Completeness
  // ==========================================================================
  describe('resolveDedicatedScreenVNode', () => {
    it('resolves Front Office & Reception screens (PMS-01, PMS-03, PMS-05, PMS-10)', () => {
      const pms01 = resolveDedicatedScreenVNode('PMS-01');
      expect(queryByTestId(pms01, 'pms-01-tape-chart')).toBeDefined();

      const pms02 = resolveDedicatedScreenVNode('PMS-02');
      expect(queryByTestId(pms02, 'pms-01-tape-chart')).toBeDefined();

      const pms03 = resolveDedicatedScreenVNode('PMS-03');
      expect(queryByTestId(pms03, 'pms-03-express-checkin')).toBeDefined();

      const pms07 = resolveDedicatedScreenVNode('PMS-07');
      expect(queryByTestId(pms07, 'pms-03-express-checkin')).toBeDefined();

      const pms05 = resolveDedicatedScreenVNode('PMS-05');
      expect(queryByTestId(pms05, 'pms-05-folio-studio')).toBeDefined();

      const pms10 = resolveDedicatedScreenVNode('PMS-10');
      expect(queryByTestId(pms10, 'pms-10-night-audit')).toBeDefined();
    });

    it('resolves Executive Management & Governance screens (EXEC-01B, EXEC-02, EXEC-04C, EXEC-06B, EXEC-08)', () => {
      const exec01b = resolveDedicatedScreenVNode('EXEC-01B');
      expect(queryByTestId(exec01b, 'exec-01b-god-view')).toBeDefined();

      const exec02 = resolveDedicatedScreenVNode('EXEC-02');
      expect(queryByTestId(exec02, 'bi-studio-and-copilot')).toBeDefined();

      const exec04c = resolveDedicatedScreenVNode('EXEC-04C');
      expect(queryByTestId(exec04c, 'exec-04c-policy-toggles')).toBeDefined();

      const exec06b = resolveDedicatedScreenVNode('EXEC-06B');
      expect(queryByTestId(exec06b, 'exec-06b-elektra-cutover')).toBeDefined();

      const exec10 = resolveDedicatedScreenVNode('EXEC-10');
      expect(queryByTestId(exec10, 'exec-06b-elektra-cutover')).toBeDefined();

      const exec08 = resolveDedicatedScreenVNode('EXEC-08');
      expect(queryByTestId(exec08, 'step6-report-studio')).toBeDefined();

      const rptStudio = resolveDedicatedScreenVNode('RPT-STUDIO');
      expect(queryByTestId(rptStudio, 'step6-report-studio')).toBeDefined();
    });

    it('resolves Finance, Statutory & GIB screens (FIN-01, FIN-04, FIN-09)', () => {
      const fin01 = resolveDedicatedScreenVNode('FIN-01');
      expect(queryByTestId(fin01, 'fin-01-multi-vkn-ledger')).toBeDefined();

      const fin04 = resolveDedicatedScreenVNode('FIN-04');
      expect(queryByTestId(fin04, 'fin-04-logo-sync')).toBeDefined();

      const fin09 = resolveDedicatedScreenVNode('FIN-09');
      expect(queryByTestId(fin09, 'fnb-09-retail-leasing')).toBeDefined();
    });

    it('resolves Commercial, MICE & CRM screens (RMS-01, MICE-01, HR-01)', () => {
      const rms01 = resolveDedicatedScreenVNode('RMS-01');
      expect(queryByTestId(rms01, 'rms-01-channel-grid')).toBeDefined();

      const mice01 = resolveDedicatedScreenVNode('MICE-01');
      expect(queryByTestId(mice01, 'mice-01-beo-studio')).toBeDefined();

      const hr01 = resolveDedicatedScreenVNode('HR-01');
      expect(queryByTestId(hr01, 'hr-01-pdks-roster')).toBeDefined();
    });

    it('resolves Medical, Recreation & Retail screens (MED-01, REC-01, FNB-09)', () => {
      const med01 = resolveDedicatedScreenVNode('MED-01');
      expect(queryByTestId(med01, 'med-01-ftr-clinic')).toBeDefined();

      const rec01 = resolveDedicatedScreenVNode('REC-01');
      expect(queryByTestId(rec01, 'rec-01-kids-club')).toBeDefined();

      const fnb09 = resolveDedicatedScreenVNode('FNB-09');
      expect(queryByTestId(fnb09, 'fnb-09-retail-leasing')).toBeDefined();
    });

    it('resolves Engineering, Security & Operations screens (ENG-01, OPS-04, SEC-01, SPA-01)', () => {
      const eng01 = resolveDedicatedScreenVNode('ENG-01');
      expect(queryByTestId(eng01, 'eng-01-cmms-board')).toBeDefined();

      const ops04 = resolveDedicatedScreenVNode('OPS-04');
      expect(queryByTestId(ops04, 'ops-04-industrial-laundry')).toBeDefined();

      const sec01 = resolveDedicatedScreenVNode('SEC-01');
      expect(queryByTestId(sec01, 'sec-01-main-gate-anpr')).toBeDefined();

      const spa01 = resolveDedicatedScreenVNode('SPA-01');
      expect(queryByTestId(spa01, 'department-hub-screens')).toBeDefined();
    });

    it('resolves App Suite overrides (pos-kds, staff-mobile, guest-superapp)', () => {
      // POS & KDS
      const posSuite = resolveDedicatedScreenVNode(undefined, 'pos-kds');
      expect(queryByTestId(posSuite, 'fnb-01-pos-terminal')).toBeDefined();

      const kdsSuite = resolveDedicatedScreenVNode('FNB-02', 'pos-kds');
      expect(queryByTestId(kdsSuite, 'fnb-02-kds-board')).toBeDefined();

      // Staff Mobile
      const staffSuite = resolveDedicatedScreenVNode(undefined, 'staff-mobile');
      expect(queryByTestId(staffSuite, 'ops-02-maid-turnover')).toBeDefined();

      const valetSuite = resolveDedicatedScreenVNode('OPS-05', 'staff-mobile');
      expect(queryByTestId(valetSuite, 'pms-08-bellboy-valet')).toBeDefined();

      // Guest SuperApp
      const guestSuite = resolveDedicatedScreenVNode(undefined, 'guest-superapp');
      expect(queryByTestId(guestSuite, 'guest-owner-superapp-root')).toBeDefined();

      const app01 = resolveDedicatedScreenVNode('APP-01');
      expect(queryByTestId(app01, 'guest-owner-superapp-root')).toBeDefined();
    });

    it('resolves 100% of all 192 screens in SCREEN_CATALOGUE to dedicated .tsx screens (zero generic fallbacks)', () => {
      expect(SCREEN_CATALOGUE.length).toBe(192);

      let dedicatedCount = 0;
      let universalFallbackCount = 0;

      for (const screen of SCREEN_CATALOGUE) {
        const vnode = resolveDedicatedScreenVNode(screen.code, 'web-enterprise', testActor);
        expect(vnode).toBeDefined();
        expect(vnode.__isVNode).toBe(true);

        const html = renderToHtml(vnode);
        expect(html.length).toBeGreaterThan(0);

        if (html.includes(`data-testid="universal-screen-${screen.code}"`)) {
          universalFallbackCount++;
        } else {
          dedicatedCount++;
        }
      }

      // Proves all 192 canonical screens render dedicated domain .tsx screens with 0 generic fallbacks!
      expect(dedicatedCount).toBe(192);
      expect(universalFallbackCount).toBe(0);
    });

    it('resolves 100% of all 192 screens in SCREEN_CATALOGUE to valid domain router and procedure', () => {
      expect(SCREEN_CATALOGUE.length).toBe(192);

      for (const screen of SCREEN_CATALOGUE) {
        const rpcMutation = resolveScreenToRpc(screen.code, 'MUTATION');
        expect(rpcMutation.router).toBeDefined();
        expect(typeof rpcMutation.router).toBe('string');
        expect(rpcMutation.procedure).toBeDefined();
        expect(typeof rpcMutation.procedure).toBe('string');
        expect(rpcMutation.procedure.length).toBeGreaterThan(0);

        const rpcQuery = resolveScreenToRpc(screen.code, 'QUERY');
        expect(rpcQuery.router).toBeDefined();
        expect(typeof rpcQuery.router).toBe('string');
        expect(rpcQuery.procedure).toBeDefined();
        expect(typeof rpcQuery.procedure).toBe('string');
        expect(rpcQuery.procedure.length).toBeGreaterThan(0);
      }

      // Verify SPOT 5.3 deptMap 1..20 alignment on catalogued screens falling through to deptMap
      const deptExpectedFallback: Record<number, string> = {
        1: 'execGovernanceMakerChecker',
        2: 'rmsRateGrid',
        3: 'reservationCrs',
        4: 'b2bTourOperator',
        5: 'pmsTapeChart',
        7: 'hkEffortCredit',
        8: 'cmmsAndLegionella',
        9: 'posTouchTerminal',
        10: 'kitchenCourseKds',
        11: 'spaFiveDGrid',
        12: 'ftrClinic13l',
        13: 'turnstileAndKidsClub',
        14: 'wmsFefoAndButchery',
        15: 'devremulkContractCayma',
        16: 'cityLedgerAr',
        17: 'hrDenklestirmeAndSgk',
        18: 'wristbandWallet',
        19: 'securityGateAnprMuster',
        20: 'step7IntelligenceAndGodView',
      };
      for (const [deptStr, expectedRouter] of Object.entries(deptExpectedFallback)) {
        const deptNo = Number(deptStr);
        const unswitched = SCREEN_CATALOGUE.find(
          (s) =>
            s.departmentNo === deptNo &&
            s.code.length > 5 && // e.g. variant/extended codes that fall through switch to deptMap
            !/^(PMS-0[1-8]|PMS-1[0-2]|FIN-0[1-9]|FIN-10|EXEC-01[AB]|EXEC-0[235]|EXEC-04[ABC]|EXEC-06[AB]|EXEC-0[789]|EXEC-10|TS-0[1-9]|TS-1[0-2]|FNB-0[1-9]|FNB-10|APP-0[1-4]|WMS-0[1-6]|SPA-0[1-6]|MED-0[1-4]|GX-0[1-4]|REC-0[1-6]|KSK-0[1-4]|OPS-0[1-9]|OPS-10|ENG-0[1-7]|SEC-0[1-5]|HR-0[1-5]|CRS-0[12]|B2B-0[12]|MICE-0[1-3]|RMS-0[1-3]|FO-01)$/.test(
              s.code,
            ),
        );
        if (unswitched) {
          expect(resolveScreenToRpc(unswitched.code, 'MUTATION').router).toBe(expectedRouter);
        }
      }
    });
  });

  // ==========================================================================
  // 2. Component & HTML Document Rendering
  // ==========================================================================
  describe('PanopteshUnifiedPortalApp & renderPortalDocumentHtml', () => {
    it('renders the complete portal shell with top switcher, WAN banner, omnibox, sidebar, and viewport', () => {
      const vnode = (
        <PanopteshUnifiedPortalApp
          currentScreenId="PMS-01"
          currentAppSuite="web-enterprise"
          searchQuery=""
          actor={testActor}
        />
      );

      expect(queryByTestId(vnode, 'panoptesh-unified-portal')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-top-header')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-suite-switcher')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-wan-status-bar')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-omnibox-bar')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-omnibox-input')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-left-sidebar')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-active-screen-viewport')).toBeDefined();
      expect(queryByTestId(vnode, 'pms-01-tape-chart')).toBeDefined();
      // Wave 18B: Hotkey & Fast Badge Switch bar + Screen RPC Action Bar
      expect(queryByTestId(vnode, 'portal-hotkey-and-badge-bar')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-fast-badge-switch-btn')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-sse-live-indicator')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-screen-rpc-action-bar')).toBeDefined();
      expect(queryByTestId(vnode, 'portal-execute-screen-action-btn')).toBeDefined();
    });

    it('renders screen RPC action trigger bar with bound screenCode for FNB-01 and OPS-02', () => {
      const vnodeFnb = (
        <PanopteshUnifiedPortalApp
          currentScreenId="FNB-01"
          currentAppSuite="pos-kds"
        />
      );
      const btnFnb = queryByTestId(vnodeFnb, 'portal-execute-screen-action-btn');
      expect(btnFnb).toBeDefined();
      expect(btnFnb?.props?.['data-screen-code']).toBe('FNB-01');

      const vnodeHk = (
        <PanopteshUnifiedPortalApp
          currentScreenId="OPS-02"
          currentAppSuite="staff-mobile"
        />
      );
      const btnHk = queryByTestId(vnodeHk, 'portal-execute-screen-action-btn');
      expect(btnHk).toBeDefined();
      expect(btnHk?.props?.['data-screen-code']).toBe('OPS-02');
    });

    it('filters screens and reports in left sidebar when searchQuery is provided', () => {
      const vnode = (
        <PanopteshUnifiedPortalApp
          currentScreenId="PMS-01"
          currentAppSuite="web-enterprise"
          searchQuery="laundry"
          actor={testActor}
        />
      );

      const html = renderToHtml(vnode);
      expect(html).toContain('OPS-04');
      expect(html).toContain('Laundry');
    });

    it('generates a complete valid HTML document with high-contrast slate CSS and Cmd+K script', () => {
      const docHtml = renderPortalDocumentHtml({
        screenId: 'EXEC-01B',
        appSuite: 'web-enterprise',
      });

      expect(docHtml).toContain('<!DOCTYPE html>');
      expect(docHtml).toContain('<html lang="tr">');
      expect(docHtml).toContain('Panoptesh Hospitality ERP');
      expect(docHtml).toContain('EXEC-01B');
      expect(docHtml).toContain('data-testid="panoptesh-unified-portal"');
      expect(docHtml).toContain('data-testid="exec-01b-god-view"');
      expect(docHtml).toContain('window.addEventListener(\'keydown\'');
      expect(docHtml).toContain('⌘K');
      expect(docHtml).toContain('</html>');
    });
  });

  // ==========================================================================
  // 3. Live HTTP Server Serving HTML & JSON Endpoints
  // ==========================================================================
  describe('createPanopteshPortalServer (Live HTTP)', () => {
    it('redirects unauthenticated GET / to /login and serves 200 HTML with PMS-01 when authenticated', async () => {
      const unauthRes = await fetch(`${baseUrl}/`, { redirect: 'manual' });
      expect(unauthRes.status).toBe(302);
      expect(unauthRes.headers.get('location')).toBe('/login?next=%2F');

      const loginPageRes = await fetch(`${baseUrl}/login`);
      expect(loginPageRes.status).toBe(200);
      expect(await loginPageRes.text()).toContain('/api/session/switch-badge');

      const res = await fetch(`${baseUrl}/`, {
        headers: { Cookie: authCookie },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const body = await res.text();
      expect(body).toContain('data-testid="panoptesh-unified-portal"');
      expect(body).toContain('data-testid="pms-01-tape-chart"');
    });

    it('serves GET /?screen=PMS-01 and GET /?screen=EXEC-01B returning dedicated views', async () => {
      const resPms = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: authCookie },
      });
      expect(resPms.status).toBe(200);
      const bodyPms = await resPms.text();
      expect(bodyPms).toContain('data-testid="pms-01-tape-chart"');

      const resExec = await fetch(`${baseUrl}/?screen=EXEC-01B`, {
        headers: { Cookie: authCookie },
      });
      expect(resExec.status).toBe(200);
      const bodyExec = await resExec.text();
      expect(bodyExec).toContain('data-testid="exec-01b-god-view"');
    });

    it('serves GET /?screen=MED-01, GET /?screen=ENG-01, GET /?screen=SEC-01, GET /?screen=EXEC-04C', async () => {
      const resMed = await fetch(`${baseUrl}/?screen=MED-01`, {
        headers: { Cookie: authCookie },
      });
      expect(resMed.status).toBe(200);
      const bodyMed = await resMed.text();
      expect(bodyMed).toContain('data-testid="med-01-ftr-clinic"');

      const resEng = await fetch(`${baseUrl}/?screen=ENG-01`, {
        headers: { Cookie: authCookie },
      });
      expect(resEng.status).toBe(200);
      const bodyEng = await resEng.text();
      expect(bodyEng).toContain('data-testid="eng-01-cmms-board"');

      const resSec = await fetch(`${baseUrl}/?screen=SEC-01`, {
        headers: { Cookie: authCookie },
      });
      expect(resSec.status).toBe(200);
      const bodySec = await resSec.text();
      expect(bodySec).toContain('data-testid="sec-01-main-gate-anpr"');

      const resGov = await fetch(`${baseUrl}/?screen=EXEC-04C`, {
        headers: { Cookie: authCookie },
      });
      expect(resGov.status).toBe(200);
      const bodyGov = await resGov.text();
      expect(bodyGov).toContain('data-testid="exec-04c-policy-toggles"');
    });

    it('serves GET /?app=pos-kds, GET /?app=staff-mobile, GET /?app=guest-superapp', async () => {
      const resPos = await fetch(`${baseUrl}/?app=pos-kds`, {
        headers: { Cookie: authCookie },
      });
      expect(resPos.status).toBe(200);
      const bodyPos = await resPos.text();
      expect(bodyPos).toContain('data-testid="fnb-01-pos-terminal"');

      const resStaff = await fetch(`${baseUrl}/?app=staff-mobile`, {
        headers: { Cookie: authCookie },
      });
      expect(resStaff.status).toBe(200);
      const bodyStaff = await resStaff.text();
      expect(bodyStaff).toContain('data-testid="ops-02-maid-turnover"');

      const resGuest = await fetch(`${baseUrl}/?app=guest-superapp`, {
        headers: { Cookie: authCookie },
      });
      expect(resGuest.status).toBe(200);
      const bodyGuest = await resGuest.text();
      expect(bodyGuest).toContain('data-testid="guest-owner-superapp-root"');
    });

    it('serves GET /api/healthz with edge lease and DB readiness telemetry', async () => {
      const res = await fetch(`${baseUrl}/api/healthz`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');

      const data = (await res.json()) as Record<string, unknown>;
      expect(data.ok).toBe(true);
      expect(data.status).toBe('HEALTHY');
      expect(data.edgeLease).toBeDefined();
      expect((data.edgeLease as Record<string, unknown>).leaseId).toBe('lease-edge-lan-primary');
    });

    it('serves GET /api/screens with full 192-screen and 32-report manifest when authenticated', async () => {
      const res = await fetch(`${baseUrl}/api/screens`, {
        headers: { Cookie: authCookie },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');

      const data = (await res.json()) as {
        totalScreens: number;
        totalReportFamilies: number;
        screens: unknown[];
        reports: unknown[];
      };
      expect(data.totalScreens).toBe(SCREEN_CATALOGUE.length);
      expect(data.totalReportFamilies).toBe(REPORT_CATALOGUE.length);
      expect(data.screens.length).toBe(192);
      expect(data.reports.length).toBe(32);
    });

    it('forwards POST /api/workflows/express-checkin to EdgeHttpRpcGateway returning 200 JSON', async () => {
      const payload = {
        unitId: 'UNIT-102',
        reservationId: 'RES-EXPRESS-102',
        guest: {
          firstName: 'DENIZ',
          lastName: 'YILDIRIM',
          tcknOrPassport: '98765432150',
        },
      };

      const res = await fetch(`${baseUrl}/api/workflows/express-checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.success).toBe(true);
      expect(data.unitId).toBe('UNIT-102');
      expect(data.occupancyStatus).toBe('OCCUPIED');
      expect(data.kbsSubmission).toBeDefined();
    });

    it('forwards POST /api/workflows/folio-waterfall-post to EdgeHttpRpcGateway returning 200 JSON', async () => {
      const payload = {
        folioId: 'FOLIO-SUITE-401',
        grossAmount: 15000,
        sellerVkn: '9990001111',
      };

      const res = await fetch(`${baseUrl}/api/workflows/folio-waterfall-post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.success).toBe(true);
      expect(data.folioId).toBe('FOLIO-SUITE-401');
      expect(data.waterfall).toBeDefined();

      const waterfall = data.waterfall as Record<string, unknown>;
      expect(waterfall.step1BaseRate).toBeDefined();
      expect(waterfall.step7Kdv).toBeDefined();
      expect(waterfall.step8GrossFolioTotal).toBeDefined();
    });

    it('handles CORS OPTIONS preflight request with strict allowlisted origin (rejecting wildcard *)', async () => {
      const res = await fetch(`${baseUrl}/api/healthz`, {
        method: 'OPTIONS',
        headers: { Origin: 'http://127.0.0.1:4100' },
      });
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:4100');
      expect(res.headers.get('vary')).toBe('Origin');
      expect(res.headers.get('access-control-allow-methods')).toContain('POST');

      const evilRes = await fetch(`${baseUrl}/api/healthz`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example.com' },
      });
      expect(evilRes.status).toBe(204);
      expect(evilRes.headers.get('access-control-allow-origin')).toBeNull();
    });

    // ========================================================================
    // Wave 18B Endpoints: Badge Switching, Screen Actions & Live SSE Stream
    // ========================================================================

    it('POST /api/session/switch-badge switches operator in < 200 ms and preserves draft form state', async () => {
      const payload = {
        badgeUid: 'BADGE-NFC-8899',
        pinCode: '4321',
        roleCode: 'D04_FRONT_DESK_SUPERVISOR',
        actorId: 'ACTOR-OPERATOR-8899',
        sgkVerified: true,
        allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
        draftState: {
          guestName: 'Zeynep Kaya',
          roomPreference: 'SEA_VIEW',
          step: 3,
        },
      };

      const res = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as SwitchBadgeResponse;
      expect(data.switched).toBe(true);
      expect(data.elapsedMs).toBeDefined();
      expect(data.elapsedMs!).toBeLessThan(200);
      expect(data.activeActor).toBeDefined();
      expect(data.activeActor!.id).toBe('ACTOR-OPERATOR-8899');
      expect(data.activeActor!.roleCode).toBe('D04_FRONT_DESK_SUPERVISOR');
      expect(data.activeActor!.sgkVerified).toBe(true);
      expect(data.preservedDraftState).toEqual({
        guestName: 'Zeynep Kaya',
        roomPreference: 'SEA_VIEW',
        step: 3,
      });

      // Verify TERMINAL_BADGE_SWITCHED SSE event was published
      const sseRes = await fetch(`${baseUrl}/api/events?topic=terminal-session-events&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(sseRes.status).toBe(200);
      const sseData = (await sseRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const switchEvent = sseData.bufferedEvents.find((e) => e.event === 'TERMINAL_BADGE_SWITCHED');
      expect(switchEvent).toBeDefined();
      expect(switchEvent!.data['actorId']).toBe('ACTOR-OPERATOR-8899');
      expect(switchEvent!.data['badgeUid']).toBe('BADGE-NFC-8899');
    });

    it('POST /api/session/switch-badge blocks unverified SGK badges with 403 Forbidden', async () => {
      const payload = {
        badgeUid: 'BADGE-UNVERIFIED-66',
        pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01'],
        actorId: 'ACTOR-FO-CASHIER-01',
        roleCode: 'FRONT_DESK_CASHIER',
        sgkVerified: false,
      };

      const res = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(403);
      const data = (await res.json()) as SwitchBadgeResponse;
      expect(data.switched).toBe(false);
      expect(data.error).toBe('SGK_PRE_SHIFT_GATE_BLOCKED');
    });

    it('POST /api/session/switch-badge performs PBKDF2-SHA256 & HMAC-SHA256 cryptographic verification and rejects 0000 / INVALID_PIN with 401', async () => {
      // 1. Valid canonical staff member (ACTOR-FO-CASHIER-01)
      const validRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
          pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01'],
          stationId: 'STATION-FO-01',
        }),
      });
      expect(validRes.status).toBe(200);
      const validData = (await validRes.json()) as SwitchBadgeResponse;
      expect(validData.ok).toBe(true);
      expect(validData.authenticated).toBe(true);
      expect(validData.actorId).toBe('ACTOR-FO-CASHIER-01');
      expect(validData.roleCode).toBe('FRONT_DESK_CASHIER');
      expect(validData.stationId).toBe('STATION-FO-01');
      expect(validData.authMethod).toBe('PBKDF2_SHA256_PIN_AND_BADGE');
      expect(validData.sessionSignatureVerified).toBe(true);
      expect(validData.allowedVknIds).toContain('9990001111');

      const setCookie = validRes.headers.get('set-cookie') ?? '';
      expect(setCookie).toContain('panoptesh_session=');
      expect(setCookie).toContain('.');

      // 2. Reject '0000' with 401 Unauthorized
      const badZeroRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
          pinCode: '0000',
        }),
      });
      expect(badZeroRes.status).toBe(401);
      const badZeroData = (await badZeroRes.json()) as SwitchBadgeResponse;
      expect(badZeroData.ok).toBe(false);
      expect(badZeroData.authenticated).toBe(false);

      // 3. Reject 'INVALID_PIN' with 401 Unauthorized
      const invalidPinRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
          pinCode: 'INVALID_PIN',
        }),
      });
      expect(invalidPinRes.status).toBe(401);
      const invalidPinData = (await invalidPinRes.json()) as SwitchBadgeResponse;
      expect(invalidPinData.ok).toBe(false);
      expect(invalidPinData.authenticated).toBe(false);

      // 4. Verify /documents/pdf-download streams binary PDF with WINANSI_TR_ISO8859_9_DIFFERENCES
      const pdfRes = await fetch(`${baseUrl}/documents/pdf-download?type=FOLIO_INVOICE&window=1&vkn=9990001111`, {
        headers: { Cookie: authCookie },
      });
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers.get('content-type')).toContain('application/pdf');
      const pdfText = await pdfRes.text();
      expect(pdfText).toContain('%PDF-1.4');
      expect(pdfText).toContain('/Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla');
    });

    it('POST /api/screen-action executes live RPC mutation for PMS-01 (Tape Chart) and emits SCREEN_ACTION_EXECUTED event', async () => {
      const payload = {
        screenCode: 'PMS-01',
        actionType: 'MUTATION',
        payload: {
          reservationId: 'RES-TAPE-101',
          targetUnitId: 'UNIT-STD-101',
          hkConditionStatus: 'INSPECTED',
        },
      };

      const res = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as ScreenActionResponse;
      expect(data.ok).toBe(true);
      expect(data.screenCode).toBe('PMS-01');
      expect(data.router).toBe('pmsTapeChart');
      expect(data.procedure).toBe('assignRoomAllocation');
      expect(data.rpcStatus).toBe(200);
      expect(data.sseEventId).toBeDefined();

      // Check god-view-telemetry SSE snapshot
      const sseRes = await fetch(`${baseUrl}/api/events?topic=god-view-telemetry&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(sseRes.status).toBe(200);
      const sseData = (await sseRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const event = sseData.bufferedEvents.find((e) => e.data['screenCode'] === 'PMS-01');
      expect(event).toBeDefined();
      expect(event!.event).toBe('SCREEN_ACTION_EXECUTED');
    });

    it('POST /api/screen-action executes live RPC mutation for FNB-01 and emits cross-screen POS_CHECK_TO_KDS_AND_FOLIO to FNB-02 and PMS-05', async () => {
      const payload = {
        screenCode: 'FNB-01',
        actionType: 'MUTATION',
        payload: {
          checkId: 'CHK-DINING-707',
          covers: 3,
          amountTry: '2400.00',
        },
      };

      const res = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as ScreenActionResponse;
      expect(data.ok).toBe(true);
      expect(data.screenCode).toBe('FNB-01');
      expect(data.router).toBe('posTouchTerminal');
      expect(data.procedure).toBe('closeAdisyonCheckToFolio');
      expect(data.rpcStatus).toBe(200);

      // Verify cross-screen SSE on kds-station-events (for FNB-02)
      const kdsRes = await fetch(`${baseUrl}/api/events?topic=kds-station-events&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(kdsRes.status).toBe(200);
      const kdsData = (await kdsRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const kdsEv = kdsData.bufferedEvents.find((e) => e.event === 'POS_CHECK_TO_KDS_AND_FOLIO');
      expect(kdsEv).toBeDefined();
      expect(kdsEv!.data['checkId']).toBe('CHK-DINING-707');
      expect(kdsEv!.data['targetScreens']).toContain('FNB-02');
      expect(kdsEv!.data['targetScreens']).toContain('PMS-05');

      // Verify cross-screen SSE on folio-ledger (for PMS-05)
      const folioRes = await fetch(`${baseUrl}/api/events?topic=folio-ledger&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(folioRes.status).toBe(200);
      const folioData = (await folioRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const folioEv = folioData.bufferedEvents.find((e) => e.event === 'POS_CHECK_TO_KDS_AND_FOLIO');
      expect(folioEv).toBeDefined();
      expect(folioEv!.data['checkId']).toBe('CHK-DINING-707');
    });

    it('POST /api/screen-action executes live RPC mutation for OPS-02 and emits cross-screen HK_ROOM_INSPECTED_QUEUE_READY to PMS-01 and PMS-07', async () => {
      const payload = {
        screenCode: 'OPS-02',
        actionType: 'MUTATION',
        payload: {
          roomNumber: 'ROOM-402',
        },
      };

      const res = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as ScreenActionResponse;
      expect(data.ok).toBe(true);
      expect(data.screenCode).toBe('OPS-02');
      expect(data.router).toBe('hkEffortCredit');
      expect(data.procedure).toBe('updateRoomHousekeepingStatus');
      expect(data.rpcStatus).toBe(200);

      // Verify cross-screen SSE on pms-tape-chart (for PMS-01)
      const tapeRes = await fetch(`${baseUrl}/api/events?topic=pms-tape-chart&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(tapeRes.status).toBe(200);
      const tapeData = (await tapeRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const tapeEv = tapeData.bufferedEvents.find((e) => e.event === 'HK_ROOM_INSPECTED_QUEUE_READY');
      expect(tapeEv).toBeDefined();
      expect(tapeEv!.data['roomNumber']).toBe('ROOM-402');
      expect(tapeEv!.data['targetScreens']).toContain('PMS-01');
      expect(tapeEv!.data['targetScreens']).toContain('PMS-07');

      // Verify cross-screen SSE on queue-room-kale-kilit (for PMS-07 keycard activation)
      const qRes = await fetch(`${baseUrl}/api/events?topic=queue-room-kale-kilit&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(qRes.status).toBe(200);
      const qData = (await qRes.json()) as { bufferedEvents: Array<{ event: string; data: Record<string, unknown> }> };
      const qEv = qData.bufferedEvents.find((e) => e.event === 'HK_ROOM_INSPECTED_QUEUE_READY');
      expect(qEv).toBeDefined();
      expect(qEv!.data['roomNumber']).toBe('ROOM-402');
    });

    it('POST /api/screen-action executes live RPC mutations across SPA-01, TS-04, FIN-01, and HR-01', async () => {
      // 1. SPA-01 (Spa 5D Grid)
      const resSpa = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({ screenCode: 'SPA-01', actionType: 'MUTATION' }),
      });
      expect(resSpa.status).toBe(200);
      const dataSpa = (await resSpa.json()) as ScreenActionResponse;
      expect(dataSpa.ok).toBe(true);
      expect(dataSpa.router).toBe('spaFiveDGrid');
      expect(dataSpa.procedure).toBe('bookSpaTreatment');
      expect(dataSpa.rpcStatus).toBe(200);

      // 2. TS-04 (Timeshare Cayma Notice)
      const resTs = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({ screenCode: 'TS-04', actionType: 'MUTATION' }),
      });
      expect(resTs.status).toBe(200);
      const dataTs = (await resTs.json()) as ScreenActionResponse;
      expect(dataTs.ok).toBe(true);
      expect(dataTs.router).toBe('devremulkContractCayma');
      expect(dataTs.procedure).toBe('processContractCaymaNotice');
      expect([200, 202]).toContain(dataTs.rpcStatus);

      // 3. FIN-01 (Folio Charge Billing)
      const resFin = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({ screenCode: 'FIN-01', actionType: 'MUTATION' }),
      });
      expect(resFin.status).toBe(200);
      const dataFin = (await resFin.json()) as ScreenActionResponse;
      expect(dataFin.ok).toBe(true);
      expect(dataFin.router).toBe('folioBilling');
      expect(dataFin.procedure).toBe('postFolioCharge');
      expect(dataFin.rpcStatus).toBe(200);

      // 4. HR-01 (HR PDKS / SGK Pre-Shift Clock-In)
      const resHr = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({ screenCode: 'HR-01', actionType: 'MUTATION' }),
      });
      expect(resHr.status).toBe(200);
      const dataHr = (await resHr.json()) as ScreenActionResponse;
      expect(dataHr.ok).toBe(true);
      expect(dataHr.router).toBe('hrDenklestirmeAndSgk');
      expect(dataHr.procedure).toBe('verifySgkShiftClockIn');
      expect([200, 202]).toContain(dataHr.rpcStatus);
    });

    it('POST /api/screen-action returns 400 when screenCode is missing', async () => {
      const res = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(400);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.error).toBe('MISSING_SCREEN_CODE');
    });

    it('POST /api/usb/mrz-scan forwards cleanly to /api/v1/hardware/mrz-scan (never mangled to rz-scan 404)', async () => {
      const res = await fetch(`${baseUrl}/api/usb/mrz-scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          mrzLines: [
            'P<TURYILMAZ<<AHMET<<<<<<<<<<<<<<<<<<<<<<<<<<',
            'U123456789TUR8805152M300515212345678901<<<04',
          ],
        }),
      });

      expect(res.status).not.toBe(404);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.error).not.toBe('HARDWARE_ENDPOINT_NOT_FOUND');
    });

    it('GET /api/events returns SSE replay buffer with Last-Event-ID support on kds-station-events and pms-tape-chart', async () => {
      // 1. Snapshot with full buffer
      const resFull = await fetch(`${baseUrl}/api/events?topic=kds-station-events&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(resFull.status).toBe(200);
      const dataFull = (await resFull.json()) as { topic: string; bufferedEvents: Array<{ id: string; event: string }> };
      expect(dataFull.topic).toBe('kds-station-events');
      expect(dataFull.bufferedEvents.length).toBeGreaterThan(0);

      const firstEventId = dataFull.bufferedEvents[0]!.id;

      // 2. Snapshot filtered with lastEventId
      const resFiltered = await fetch(
        `${baseUrl}/api/events?topic=kds-station-events&snapshot=true&lastEventId=${firstEventId}`,
        { headers: { Cookie: authCookie } },
      );
      expect(resFiltered.status).toBe(200);
      const dataFiltered = (await resFiltered.json()) as { topic: string; bufferedEvents: Array<{ id: string }> };
      expect(dataFiltered.bufferedEvents.every((e) => e.id !== firstEventId)).toBe(true);
      expect(dataFiltered.bufferedEvents.length).toBe(dataFull.bufferedEvents.length - 1);

      // 3. PMS Tape Chart topic replay verification
      const resPms = await fetch(`${baseUrl}/api/events?topic=pms-tape-chart&snapshot=true`, {
        headers: { Cookie: authCookie },
      });
      expect(resPms.status).toBe(200);
      const dataPms = (await resPms.json()) as { topic: string; bufferedEvents: Array<{ id: string; event: string }> };
      expect(dataPms.topic).toBe('pms-tape-chart');
      expect(dataPms.bufferedEvents.length).toBeGreaterThan(0);
      expect(dataPms.bufferedEvents.some((e) => e.event === 'HK_ROOM_INSPECTED_QUEUE_READY')).toBe(true);
    });

    it('GET /api/events opens live standard SSE stream (Accept: text/event-stream) with welcome frame', async () => {
      const res = await fetch(`${baseUrl}/api/events?topic=god-view-telemetry`, {
        headers: { Accept: 'text/event-stream', Cookie: authCookie },
      });

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/event-stream');

      const reader = res.body?.getReader();
      if (reader) {
        const { value } = await reader.read();
        const text = new TextDecoder().decode(value);
        expect(text).toContain(': connected');
        expect(text).toContain('event: welcome');
        await reader.cancel();
      }
    });

    it('returns 404 for unregistered routes', async () => {
      const res = await fetch(`${baseUrl}/api/nonexistent-route`, {
        headers: { Cookie: authCookie },
      });
      expect(res.status).toBe(404);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.error).toBe('NOT_FOUND');
    });

    it('SPOT 9: requires badge PIN (401 MISSING_BADGE_PIN), rotates & revokes old session cookie in PostgreSQL, verifies bridge HMAC, and blocks unauthenticated/known-actor-id spoofs', async () => {
      // 1. Omitting pinCode returns 401 MISSING_BADGE_PIN instead of defaulting
      const missingPinRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
        }),
      });
      expect(missingPinRes.status).toBe(401);
      expect(((await missingPinRes.json()) as Record<string, unknown>).error).toBe(
        'MISSING_BADGE_PIN',
      );

      // 2. Session fixation prevention: authenticate as Cashier, then rotate badge to Night Auditor
      const login1 = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          roleCode: 'FRONT_DESK_CASHIER',
          pinCode: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01'],
        }),
      });
      expect(login1.status).toBe(200);
      const cookie1 = (login1.headers.get('set-cookie') ?? '').split(';')[0]!;
      expect(cookie1).toContain('panoptesh_session=');

      const login2 = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie1,
        },
        body: JSON.stringify({
          actorId: 'ACTOR-NIGHT-AUDITOR-01',
          roleCode: 'NIGHT_AUDITOR',
          pinCode: TEST_STAFF_PINS['ACTOR-NIGHT-AUDITOR-01'],
        }),
      });
      expect(login2.status).toBe(200);
      const cookie2 = (login2.headers.get('set-cookie') ?? '').split(';')[0]!;
      expect(cookie2).toContain('panoptesh_session=');
      expect(cookie2).not.toBe(cookie1);

      // Replaying old rotated session cookie1 must fail with 401
      const replayRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie1,
        },
        body: JSON.stringify({ screenCode: 'PMS-01', actionType: 'QUERY', payload: {} }),
      });
      expect(replayRes.status).toBe(401);

      // New rotated session cookie2 succeeds
      const activeRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie2,
        },
        body: JSON.stringify({ screenCode: 'PMS-01', actionType: 'QUERY', payload: {} }),
      });
      expect(activeRes.status).toBe(200);

      // 3. Portal HTML/JS runtime contains zero hardcoded operator PIN defaults
      const portalHtmlRes = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: cookie2 },
      });
      expect(portalHtmlRes.status).toBe(200);
      const portalHtml = await portalHtmlRes.text();
      expect(portalHtml).not.toContain('defaultPin');
      expect(portalHtml).not.toContain('id="panoptesh-badge-pin-input" data-testid="badge-pin-input" value="1234"');

      // 4. Default portal server rejects ALL unauthenticated /api/* endpoints and known actor-ID spoofs unconditionally
      const strictGateway = new EdgeHttpRpcGateway();
      const strictPortal = createPanopteshPortalServer({ gateway: strictGateway });
      await new Promise<void>((resolve) => strictPortal.listen(0, '127.0.0.1', () => resolve()));
      const strictPort = (strictPortal.address() as AddressInfo).port;
      const strictUrl = `http://127.0.0.1:${strictPort}`;
      try {
        const unauthScreenRes = await fetch(`${strictUrl}/api/screen-action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ screenCode: 'PMS-01', actionType: 'QUERY', payload: {} }),
        });
        expect(unauthScreenRes.status).toBe(401);

        const unauthLiveRes = await fetch(`${strictUrl}/api/live-state`);
        expect(unauthLiveRes.status).toBe(401);

        const unauthScreensRes = await fetch(`${strictUrl}/api/screens`);
        expect(unauthScreensRes.status).toBe(401);

        const unauthPmsRes = await fetch(`${strictUrl}/api/pms/tape-chart-grid`);
        expect(unauthPmsRes.status).toBe(401);

        const unknownHeaderRes = await fetch(`${strictUrl}/api/hardware/daemon-status`, {
          headers: { 'x-panoptesh-actor-id': 'UNKNOWN-SPOOF-GM-99' },
        });
        expect(unknownHeaderRes.status).toBe(401);

        // Even a KNOWN privileged GM actor ID header without cookie/HMAC signature MUST return 401
        const knownGmSpoofRes = await fetch(`${strictUrl}/api/hardware/daemon-status`, {
          headers: { 'x-panoptesh-actor-id': 'ACTOR-GM-PORTAL-01' },
        });
        expect(knownGmSpoofRes.status).toBe(401);

        // Cross-app bridge webhook rejects unsigned payloads with 401 and accepts valid HMAC signature
        const bridgeBody = JSON.stringify({
          eventId: 'EVT-BRIDGE-TEST-01',
          sourceApp: 'pos-kds-terminal',
          eventType: 'POS_CHECK_SETTLED',
          tenantId: 'default-tenant',
          occurredAtIso: new Date().toISOString(),
          payload: { checkId: 'CHK-TEST-1' },
        });
        const unauthBridgeRes = await fetch(`${strictUrl}/api/bridge/cross-app-event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bridgeBody,
        });
        expect(unauthBridgeRes.status).toBe(401);

        const authBridgeRes = await fetch(`${strictUrl}/api/bridge/cross-app-event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...mintSignedTestBridgeHeaders(bridgeBody) },
          body: bridgeBody,
        });
        expect(authBridgeRes.status).toBe(200);
      } finally {
        await new Promise<void>((resolve) => strictPortal.close(() => resolve()));
      }
    });

    it('Round 18: 100% of UI_ACTION_RPC_REGISTRY (router, procedure) entries resolve in DOMAIN_ROUTER_REGISTRY, drawers accept screenCode metadata, and HK-01/POS-01/CLN-01 aliases render 200', async () => {
      const { UI_ACTION_RPC_REGISTRY } = await import('@panoptesh/ui');
      const { DOMAIN_ROUTER_REGISTRY, resolveRegisteredProcedureDef } = await import('@panoptesh/edge-api-server');

      const missingBindings: string[] = [];
      for (const [actionKey, target] of Object.entries(UI_ACTION_RPC_REGISTRY)) {
        const routerDef = (DOMAIN_ROUTER_REGISTRY as Record<string, unknown>)[target.router];
        if (!routerDef) {
          missingBindings.push(`${actionKey} -> UNREGISTERED ROUTER ${target.router}`);
          continue;
        }
        const procDef = resolveRegisteredProcedureDef(
          target.router as keyof typeof DOMAIN_ROUTER_REGISTRY,
          target.procedure,
        );
        if (!procDef) {
          missingBindings.push(`${actionKey} -> UNREGISTERED PROC ${target.router}.${target.procedure}`);
        }
      }
      expect(missingBindings).toEqual([]);

      // Drawer action with screenCode metadata succeeds instead of 400 Unrecognized key 'screenCode'
      const drawerRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'EXEC-06B',
          actionType: 'MUTATION',
          payload: {
            screenCode: 'EXEC-06B',
            parentWorkspace: 'PMS-01',
            buttonAction: 'submit-rpc-action',
            outboxId: 'OB-GIB-001',
            targetSystem: 'GIB_UBL_TR',
          },
        }),
      });
      expect(drawerRes.status).toBe(200);

      // SPA-01 Book 5D Spa Slot & Complete 25m Turnaround execute cleanly (no 404 ROUTER_NOT_FOUND)
      const spaBookRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'SPA-01',
          actionType: 'MUTATION',
          payload: { buttonAction: 'book-5d-spa-slot', cabinCode: 'CABIN-01' },
        }),
      });
      expect(spaBookRes.status).toBe(200);

      const spaTurnRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'SPA-01',
          actionType: 'MUTATION',
          payload: { buttonAction: 'complete-spa-turnaround', bathSuiteId: 'SUITE-01' },
        }),
      });
      expect(spaTurnRes.status).toBe(200);

      // Friendly screen aliases HK-01, POS-01, CLN-01 render 200 instead of 500
      for (const alias of ['HK-01', 'POS-01', 'CLN-01']) {
        const aliasRes = await fetch(`${baseUrl}/?screen=${alias}`, {
          headers: { Cookie: authCookie },
        });
        expect(aliasRes.status).toBe(200);
      }
    });
  });
});
