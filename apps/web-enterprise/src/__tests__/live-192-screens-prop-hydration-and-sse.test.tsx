/**
 * @panoptesh/web-enterprise — Wave 34 (Plan 09 — REM-06B Verification Suite)
 * Live 192-Screens Prop Hydration, Multi-Client Session Cookie Isolation & Real SSE Bus Suite
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { h, renderToHtml } from '@panoptesh/ui';
import {
  createPanopteshPortalServer,
  type PanopteshPortalServer,
} from '../portal-server.js';
import {
  resetAllLiveRouterState,
  getRouterStateSynchronizer,
} from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
  TEST_STAFF_PINS,
} from '@panoptesh/kernel/testing';

describe('Wave 34 (Plan 09 — REM-06B): Live Prop Hydration, Cookie Isolation & Real SSE Stream', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let basePort: number;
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
        basePort = addr.port;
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
  // 1. JSX Runtime Interactive Handler Metadata (REM-06 Fix #0)
  // ==========================================================================
  describe('1. JSX Runtime Interactive Handler Metadata (REM-06 Fix #0)', () => {
    it('renders button with data-has-onclick="true" and data-has-onchange="true" and no [object Function]', () => {
      const buttonVNode = (
        <button
          onClick={() => {
            /* noop */
          }}
          onChange={() => {
            /* noop */
          }}
        >
          Click
        </button>
      );

      const html = renderToHtml(buttonVNode);

      expect(html).toContain('data-has-onclick="true"');
      expect(html).toContain('data-has-onchange="true"');
      expect(html).not.toContain('[object Function]');
      expect(html).not.toContain('Function');
      expect(html).toContain('<button data-has-onclick="true" data-has-onchange="true">Click</button>');
    });
  });

  // ==========================================================================
  // 2. Multi-Client Per-Session Cookie Isolation & PIN Security (REM-06 Fix #1)
  // ==========================================================================
  describe('2. Multi-Client Per-Session Cookie Isolation & PIN Security (REM-06 Fix #1)', () => {
    it('enforces PIN security gate: returns 401 INVALID_BADGE_PIN for invalid PINs', async () => {
      // 2A. '0000_INVALID'
      const invRes1 = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          pinCode: '0000_INVALID',
          roleCode: 'FRONT_DESK_CASHIER',
        }),
      });
      expect(invRes1.status).toBe(401);
      const invData1 = (await invRes1.json()) as Record<string, unknown>;
      expect(invData1.switched).toBe(false);
      expect(invData1.error).toBe('INVALID_BADGE_PIN');

      // 2B. '12' (< 4 characters)
      const invRes2 = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          pinCode: '12',
          roleCode: 'FRONT_DESK_CASHIER',
        }),
      });
      expect(invRes2.status).toBe(401);
      const invData2 = (await invRes2.json()) as Record<string, unknown>;
      expect(invData2.switched).toBe(false);
      expect(invData2.error).toBe('INVALID_BADGE_PIN');
    });

    it('isolates sessions: Client A and Client B get separate cookies and render their own actor context', async () => {
      // Client A: Finance CFO
      const resA = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinCode: TEST_STAFF_PINS['ACTOR-CLIENT-A-FINANCE'],
          actorId: 'ACTOR-CLIENT-A-FINANCE',
          roleCode: 'CFO_FINANCE_DIRECTOR',
        }),
      });
      expect(resA.status).toBe(200);
      const rawCookieA = resA.headers.get('set-cookie');
      expect(rawCookieA).toBeDefined();
      const cookieA = rawCookieA!.split(';')[0];
      expect(cookieA).toContain('panoptesh_session=');

      // Client B: Housekeeping Maid
      const resB = await fetch(`${baseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pinCode: TEST_STAFF_PINS['ACTOR-CLIENT-B-HK'],
          actorId: 'ACTOR-CLIENT-B-HK',
          roleCode: 'HK_MAID',
        }),
      });
      expect(resB.status).toBe(200);
      const rawCookieB = resB.headers.get('set-cookie');
      expect(rawCookieB).toBeDefined();
      const cookieB = rawCookieB!.split(';')[0];
      expect(cookieB).toContain('panoptesh_session=');

      // Verify Client A session rendering reflects Client A and not Client B
      const getA = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: cookieA ?? '' },
      });
      expect(getA.status).toBe(200);
      const htmlA = await getA.text();
      expect(htmlA).toContain('ACTOR-CLIENT-A-FINANCE');
      expect(htmlA).toContain('CFO_FINANCE_DIRECTOR');
      expect(htmlA).not.toContain('ACTOR-CLIENT-B-HK');
      expect(htmlA).not.toContain('HK_MAID');

      // Verify Client B session rendering reflects Client B and not Client A
      const getB = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: cookieB ?? '' },
      });
      expect(getB.status).toBe(200);
      const htmlB = await getB.text();
      expect(htmlB).toContain('ACTOR-CLIENT-B-HK');
      expect(htmlB).toContain('HK_MAID');
      expect(htmlB).not.toContain('ACTOR-CLIENT-A-FINANCE');
      expect(htmlB).not.toContain('CFO_FINANCE_DIRECTOR');
    });
  });

  // ==========================================================================
  // 3. Real Server-Sent Events (/api/events/stream) Push & Replay (REM-06 Fix #2)
  // ==========================================================================
  describe('3. Real Server-Sent Events (/api/events/stream) Push & Replay (REM-06 Fix #2)', () => {
    it('pushes SCREEN_ACTION_EXECUTED frame with ws_seq_id over open text/event-stream connection', async () => {
      const sseChunks: string[] = [];
      let sseReq: http.ClientRequest | undefined;

      try {
        sseReq = http.get(
          {
            hostname: '127.0.0.1',
            port: basePort,
            path: '/api/events/stream',
            headers: { Cookie: authCookie },
          },
          (res) => {
            expect(res.statusCode).toBe(200);
            expect(res.headers['content-type']).toContain('text/event-stream');
            res.setEncoding('utf8');
            res.on('data', (chunk: string) => {
              sseChunks.push(chunk);
            });
          },
        );

        // Wait a moment for connection initialization frame
        await new Promise((r) => setTimeout(r, 60));

        // Trigger mutation via /api/screen-action
        const actionRes = await fetch(`${baseUrl}/api/screen-action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: authCookie },
          body: JSON.stringify({
            screenCode: 'PMS-01',
            actionType: 'MUTATION',
            payload: {
              reservationId: 'RES-SSE-LIVE-99',
              targetUnitId: '101',
              hkConditionStatus: 'DIRTY',
              targetStatus: 'DUE_OUT',
            },
          }),
        });
        expect(actionRes.status).toBe(200);

        // Await arrival of the event in SSE stream
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(
              new Error(
                `Timed out waiting for SSE SCREEN_ACTION_EXECUTED. Received: ${sseChunks.join('')}`,
              ),
            );
          }, 4000);

          const checkInterval = setInterval(() => {
            const streamText = sseChunks.join('');
            if (
              streamText.includes('SCREEN_ACTION_EXECUTED') &&
              streamText.includes('ws_seq_id') &&
              streamText.includes('RES-SSE-LIVE-99')
            ) {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              resolve();
            }
          }, 30);
        });

        const fullOutput = sseChunks.join('');
        expect(fullOutput).toContain('event: SCREEN_ACTION_EXECUTED');
        expect(fullOutput).toContain('ws_seq_id');
        expect(fullOutput).toContain('RES-SSE-LIVE-99');
      } finally {
        if (sseReq) {
          sseReq.destroy();
        }
      }
    });
  });

  // ==========================================================================
  // 4. Primary Screen Component Live State Hydration (REM-06 Fix #3)
  // ==========================================================================
  describe('4. Primary Screen Component Live State Hydration (REM-06 Fix #3)', () => {
    it('propagates mutation to primary screen components and updates liveStateRevision', async () => {
      const initialRevision = getRouterStateSynchronizer('default-tenant').liveStateRevision;

      // Execute a reservation creation / tape chart mutation via POST /api/screen-action
      const mutationRes = await fetch(`${baseUrl}/api/screen-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: authCookie },
        body: JSON.stringify({
          screenCode: 'PMS-02',
          actionType: 'MUTATION',
          payload: {
            reservationId: 'RES-PROP-HYDRATED-777',
            guestName: 'Prof. Kemal Atatürk',
            roomTypeCode: 'DLX',
            checkInDate: '2026-08-01',
            checkOutDate: '2026-08-05',
          },
        }),
      });
      expect(mutationRes.status).toBe(200);
      const mutationData = (await mutationRes.json()) as Record<string, unknown>;
      expect(mutationData.ok).toBe(true);

      const synchronizer = getRouterStateSynchronizer('default-tenant');
      const updatedRevision = synchronizer.liveStateRevision;
      expect(updatedRevision).toBeGreaterThan(initialRevision);

      // 4A. Fetch GET /?screen=PMS-01 (TapeChartScreen)
      const resPms01 = await fetch(`${baseUrl}/?screen=PMS-01`, {
        headers: { Cookie: authCookie },
      });
      expect(resPms01.status).toBe(200);
      const htmlPms01 = await resPms01.text();
      expect(htmlPms01).toContain('RES-PROP-HYDRATED-777');
      expect(htmlPms01).toContain(`Revision #${updatedRevision}`);

      // 4B. Fetch GET /?screen=PMS-03 (ExpressCheckInScreen)
      const resPms03 = await fetch(`${baseUrl}/?screen=PMS-03`, {
        headers: { Cookie: authCookie },
      });
      expect(resPms03.status).toBe(200);
      const htmlPms03 = await resPms03.text();
      expect(htmlPms03).toContain('data-testid="express-checkin-live-reservations"');
      expect(htmlPms03).toContain(`Revision #${updatedRevision}`);

      // 4C. Fetch GET /?screen=EXEC-01A (Depts01To04CompleteScreens)
      const resExec01A = await fetch(`${baseUrl}/?screen=EXEC-01A`, {
        headers: { Cookie: authCookie },
      });
      expect(resExec01A.status).toBe(200);
      const htmlExec01A = await resExec01A.text();
      expect(htmlExec01A).toContain('data-testid="primary-live-domain-grid-EXEC-01A"');
      expect(htmlExec01A).toContain('RES-PROP-HYDRATED-777');
      expect(htmlExec01A).toContain(`Revision #${updatedRevision}`);

      // 4D. Fetch GET /?screen=PMS-05A (Depts05To08CompleteScreens)
      const resPms05A = await fetch(`${baseUrl}/?screen=PMS-05A`, {
        headers: { Cookie: authCookie },
      });
      expect(resPms05A.status).toBe(200);
      const htmlPms05A = await resPms05A.text();
      expect(htmlPms05A).toContain('data-testid="primary-live-domain-grid-PMS-05A"');
      expect(htmlPms05A).toContain('RES-PROP-HYDRATED-777');
      expect(htmlPms05A).toContain(`Revision #${updatedRevision}`);

      // 4E. Fetch GET /?screen=SEC-01A (Depts17To20CompleteScreens)
      const resSec01A = await fetch(`${baseUrl}/?screen=SEC-01A`, {
        headers: { Cookie: authCookie },
      });
      expect(resSec01A.status).toBe(200);
      const htmlSec01A = await resSec01A.text();
      expect(htmlSec01A).toContain('data-testid="primary-live-domain-grid-SEC-01A"');
      expect(htmlSec01A).toContain('RES-PROP-HYDRATED-777');
      expect(htmlSec01A).toContain(`Revision #${updatedRevision}`);
    });
  });
});
