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
import {
  resolveDedicatedScreenVNode,
  PanopteshUnifiedPortalApp,
  renderPortalDocumentHtml,
  createPanopteshPortalServer,
  DEFAULT_PORTAL_ACTOR,
  type PanopteshPortalServer,
} from '../portal-server.js';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
export type TestNode = VNode;
export type TestComponent = FC;

describe('Panoptesh ERP Unified Portal & Server Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;

  beforeAll(async () => {
    server = createPanopteshPortalServer();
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

    it('falls back to UniversalScreenWorkspace across all 192 screens in SCREEN_CATALOGUE', () => {
      expect(SCREEN_CATALOGUE.length).toBe(192);

      let dedicatedCount = 0;
      let universalFallbackCount = 0;

      for (const screen of SCREEN_CATALOGUE) {
        const vnode = resolveDedicatedScreenVNode(screen.code, 'web-enterprise', DEFAULT_PORTAL_ACTOR);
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

      // Proves all 192 screens render without crash, with a solid mix of dedicated & universal workspaces
      expect(dedicatedCount).toBeGreaterThan(20);
      expect(universalFallbackCount).toBeGreaterThan(50);
      expect(dedicatedCount + universalFallbackCount).toBe(192);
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
          actor={DEFAULT_PORTAL_ACTOR}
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
    });

    it('filters screens and reports in left sidebar when searchQuery is provided', () => {
      const vnode = (
        <PanopteshUnifiedPortalApp
          currentScreenId="PMS-01"
          currentAppSuite="web-enterprise"
          searchQuery="laundry"
          actor={DEFAULT_PORTAL_ACTOR}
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
    it('serves GET / returning 200 HTML with default PMS-01 Tape Chart', async () => {
      const res = await fetch(`${baseUrl}/`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');

      const body = await res.text();
      expect(body).toContain('data-testid="panoptesh-unified-portal"');
      expect(body).toContain('data-testid="pms-01-tape-chart"');
    });

    it('serves GET /?screen=PMS-01 and GET /?screen=EXEC-01B returning dedicated views', async () => {
      const resPms = await fetch(`${baseUrl}/?screen=PMS-01`);
      expect(resPms.status).toBe(200);
      const bodyPms = await resPms.text();
      expect(bodyPms).toContain('data-testid="pms-01-tape-chart"');

      const resExec = await fetch(`${baseUrl}/?screen=EXEC-01B`);
      expect(resExec.status).toBe(200);
      const bodyExec = await resExec.text();
      expect(bodyExec).toContain('data-testid="exec-01b-god-view"');
    });

    it('serves GET /?screen=MED-01, GET /?screen=ENG-01, GET /?screen=SEC-01, GET /?screen=EXEC-04C', async () => {
      const resMed = await fetch(`${baseUrl}/?screen=MED-01`);
      expect(resMed.status).toBe(200);
      const bodyMed = await resMed.text();
      expect(bodyMed).toContain('data-testid="med-01-ftr-clinic"');

      const resEng = await fetch(`${baseUrl}/?screen=ENG-01`);
      expect(resEng.status).toBe(200);
      const bodyEng = await resEng.text();
      expect(bodyEng).toContain('data-testid="eng-01-cmms-board"');

      const resSec = await fetch(`${baseUrl}/?screen=SEC-01`);
      expect(resSec.status).toBe(200);
      const bodySec = await resSec.text();
      expect(bodySec).toContain('data-testid="sec-01-main-gate-anpr"');

      const resGov = await fetch(`${baseUrl}/?screen=EXEC-04C`);
      expect(resGov.status).toBe(200);
      const bodyGov = await resGov.text();
      expect(bodyGov).toContain('data-testid="exec-04c-policy-toggles"');
    });

    it('serves GET /?app=pos-kds, GET /?app=staff-mobile, GET /?app=guest-superapp', async () => {
      const resPos = await fetch(`${baseUrl}/?app=pos-kds`);
      expect(resPos.status).toBe(200);
      const bodyPos = await resPos.text();
      expect(bodyPos).toContain('data-testid="fnb-01-pos-terminal"');

      const resStaff = await fetch(`${baseUrl}/?app=staff-mobile`);
      expect(resStaff.status).toBe(200);
      const bodyStaff = await resStaff.text();
      expect(bodyStaff).toContain('data-testid="ops-02-maid-turnover"');

      const resGuest = await fetch(`${baseUrl}/?app=guest-superapp`);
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

    it('serves GET /api/screens with full 192-screen and 32-report manifest', async () => {
      const res = await fetch(`${baseUrl}/api/screens`);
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
          tcknOrPassport: '98765432109',
        },
      };

      const res = await fetch(`${baseUrl}/api/workflows/express-checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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

    it('handles CORS OPTIONS preflight request with 204 No Content', async () => {
      const res = await fetch(`${baseUrl}/api/healthz`, {
        method: 'OPTIONS',
      });
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe('*');
      expect(res.headers.get('access-control-allow-methods')).toContain('POST');
    });

    it('returns 404 for unregistered routes', async () => {
      const res = await fetch(`${baseUrl}/api/nonexistent-route`);
      expect(res.status).toBe(404);
      const data = (await res.json()) as Record<string, unknown>;
      expect(data.error).toBe('NOT_FOUND');
    });
  });
});
