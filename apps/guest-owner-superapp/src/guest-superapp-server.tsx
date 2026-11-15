/**
 * @panoptesh/guest-owner-superapp — Standalone HTTP/PWA Server & Live Interactive Workstations
 *
 * Implements Wave 36 (Plan 11):
 * - Standalone node:http server serving PWA Web Manifest, Service Worker, and server-rendered HTML.
 * - Live Interactive Workstations for Guest & Devremülk Co-Owners:
 *   - POST /api/superapp/mobile-checkin: Issues BLE key tokens (APP-02) and records check-in.
 *   - POST /api/superapp/rci-deposit: Enforces Law 634 KMK Art. 59 (>= 15 days) and deposits into RCI Spacebank.
 *   - POST /api/superapp/aidat-mahsup: Computes 20% GVK Art. 94 Stopaj (041), VUK Art. 234 Gider Pusulası, and Aidat offset.
 *   - POST /api/superapp/assembly-vote: Enforces Law 634 KMK Art. 31 1/3 voting cap and Board İbra conflict exclusion.
 */

import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { createHash } from 'node:crypto';
import { h, renderToHtml, type VNode } from '@panoptesh/ui';
import { Decimal, RationalShare } from '@panoptesh/kernel';
import { DevremulkOwnerPortalController } from './index.js';
import {
  GuestAndOwnerSuperAppScreen,
  getLiveGuestOwnerSuperAppStore,
  type LiveGuestOwnerSuperAppStore,
  type LiveMobileCheckInRecord,
  type LiveOwnerTapuDeedRecord,
  type LiveAidatMahsupStatementRecord,
  type LiveAssemblyBallotRecord,
} from './screens/GuestSuperAppScreens.js';

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface GuestOwnerSuperAppServerOptions {
  readonly tenantId?: string | undefined;
  readonly portalBridgeUrl?: string | undefined;
  readonly onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

export type GuestOwnerSuperAppServer = http.Server;

// ============================================================================
// Service Worker & Web App Manifest Assets
// ============================================================================

export const PWA_MANIFEST_CONTENT = {
  name: 'Narven Guest & Devremülk Co-Owner SuperApp',
  short_name: 'NarvenSuperApp',
  description: 'Narven Termal Resort Guest BLE Digital Key, Thermal Spa Booker & Devremülk Co-Owner Portal PWA',
  start_url: '/',
  display: 'standalone',
  background_color: '#0f172a',
  theme_color: '#0284c7',
  icons: [
    {
      src: '/icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
    },
  ],
};

export const SERVICE_WORKER_JS_CONTENT = `// Narven Guest & Devremülk Co-Owner SuperApp Service Worker
// Caching owner deed certificates, BLE room key credentials, and resort maps for offline use
const CACHE_NAME = 'narven-superapp-v1';
const OFFLINE_URLS = [
  '/',
  '/guest',
  '/owner-portal',
  '/rci-exchange',
  '/general-assembly',
  '/manifest.webmanifest',
  '/api/superapp/live-state',
  '/certificates/owner-tapu-deed-kmk-634',
  '/credentials/ble-room-key-token',
  '/maps/narven-thermal-resort-map'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(OFFLINE_URLS).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request)
          .then((response) => {
            if (response.status === 200 && event.request.url.startsWith(self.location.origin)) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
          .catch(() => cached)
      );
    })
  );
});
`;

// ============================================================================
// HTML Document Renderer
// ============================================================================

export function renderGuestSuperAppDocumentHtml(options: {
  activePath: string;
  tenantId?: string | undefined;
  store?: LiveGuestOwnerSuperAppStore | undefined;
}): string {
  const tenantId = options.tenantId ?? 'default-tenant';
  const store = options.store ?? getLiveGuestOwnerSuperAppStore(tenantId);
  const path = options.activePath;

  let activeTab: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL' = 'ALL';
  if (path === '/guest') {
    activeTab = 'DIGITAL_KEY';
  } else if (path === '/owner-portal' || path === '/rci-exchange' || path === '/general-assembly') {
    activeTab = 'OWNER_PORTAL';
  }

  const vnode: VNode = (
    <div class="panoptesh-superapp-viewport">
      {/* Interactive Workstation Navigation */}
      <nav class="superapp-nav-bar" data-testid="superapp-nav-bar">
        <a href="/" class={`nav-link ${path === '/' ? 'active' : ''}`} data-testid="nav-link-home">Resort SuperApp</a>
        <a href="/guest" class={`nav-link ${path === '/guest' ? 'active' : ''}`} data-testid="nav-link-guest">Guest Key &amp; Spa</a>
        <a href="/owner-portal" class={`nav-link ${path === '/owner-portal' ? 'active' : ''}`} data-testid="nav-link-owner">Devremülk Portal</a>
        <a href="/rci-exchange" class={`nav-link ${path === '/rci-exchange' ? 'active' : ''}`} data-testid="nav-link-rci">RCI Spacebank</a>
        <a href="/general-assembly" class={`nav-link ${path === '/general-assembly' ? 'active' : ''}`} data-testid="nav-link-assembly">Genel Kurul Voting</a>
      </nav>

      {/* Main Screen */}
      <GuestAndOwnerSuperAppScreen
        activeTab={activeTab}
        tenantId={tenantId}
        liveState={store}
      />

      {/* Interactive RPC Forms for Live Workstations */}
      <section class="superapp-interactive-workstations" data-testid="superapp-interactive-workstations">
        <div class="workstation-box" data-testid="workstation-checkin-box">
          <h4>Mobile BLE Key Check-In Station</h4>
          <form data-rpc-form="true" method="POST" action="/api/superapp/mobile-checkin" data-testid="rpc-form-mobile-checkin">
            <input type="text" name="reservationId" placeholder="Reservation ID (e.g. RES-9901)" />
            <input type="text" name="guestName" placeholder="Guest Name (e.g. Prof. Dr. İrem Çelik)" />
            <input type="text" name="unitNumber" placeholder="Unit (e.g. Thermal Suite 402)" />
            <button type="submit" data-testid="submit-mobile-checkin-btn">Issue Digital BLE Key</button>
          </form>
        </div>

        <div class="workstation-box" data-testid="workstation-rci-box">
          <h4>RCI Spacebank Deposit (KMK Art. 59 Min 15 Days)</h4>
          <form data-rpc-form="true" method="POST" action="/api/superapp/rci-deposit" data-testid="rpc-form-rci-deposit">
            <input type="text" name="deedId" placeholder="Deed ID (e.g. DEED-KMK-AYDIN-303-P10)" />
            <input type="text" name="ownerId" placeholder="Owner ID" />
            <input type="text" name="unitNumber" placeholder="Unit (e.g. VILLA-303)" />
            <input type="number" name="annualPeriodNumber" placeholder="Period # (1..24)" defaultValue="10" />
            <input type="number" name="periodDurationDays" placeholder="Duration (min 15 days)" defaultValue="15" />
            <button type="submit" data-testid="submit-rci-deposit-btn">Deposit into RCI Spacebank</button>
          </form>
        </div>

        <div class="workstation-box" data-testid="workstation-mahsup-box">
          <h4>Rental Pool Aidat Mahsup Station (GVK Art. 70/94 Stopaj 041)</h4>
          <form data-rpc-form="true" method="POST" action="/api/superapp/aidat-mahsup" data-testid="rpc-form-aidat-mahsup">
            <input type="text" name="statementId" placeholder="Statement ID" />
            <input type="text" name="ownerId" placeholder="Owner ID" />
            <input type="text" name="unitCode" placeholder="Unit Code" />
            <input type="text" name="grossRentalShareTry" placeholder="Gross Share (e.g. 70000.00)" />
            <input type="text" name="aidatDueTry" placeholder="Aidat Due (e.g. 25000.00)" />
            <button type="submit" data-testid="submit-aidat-mahsup-btn">Compute Aidat Mahsup</button>
          </form>
        </div>

        <div class="workstation-box" data-testid="workstation-assembly-box">
          <h4>General Assembly (Genel Kurul) Voting Station (KMK Art. 31)</h4>
          <form data-rpc-form="true" method="POST" action="/api/superapp/assembly-vote" data-testid="rpc-form-assembly-vote">
            <input type="text" name="resolutionId" placeholder="Resolution ID" />
            <input type="text" name="voterOwnerId" placeholder="Owner ID" />
            <select name="vote">
              <option value="KABUL">KABUL</option>
              <option value="RED">RED</option>
              <option value="CEKIMSER">CEKIMSER</option>
            </select>
            <input type="text" name="arsaPayi" placeholder="Arsa Payı (e.g. 1/24, 45/100)" defaultValue="1/24" />
            <label>
              <input type="checkbox" name="isBoardMember" value="true" /> Board Member (İbra conflict)
            </label>
            <select name="agendaType">
              <option value="STANDARD">STANDARD</option>
              <option value="BOARD_DISCHARGE_IBRA">BOARD_DISCHARGE_IBRA</option>
              <option value="MANAGER_AUDIT_DISPUTE">MANAGER_AUDIT_DISPUTE</option>
            </select>
            <button type="submit" data-testid="submit-assembly-vote-btn">Cast Assembly Ballot</button>
          </form>
        </div>
      </section>
    </div>
  );

  const screenHtml = renderToHtml(vnode);

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Narven Guest &amp; Devremülk Co-Owner SuperApp</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#0284c7" />
  <style>
    :root {
      --bg-primary: #0f172a;
      --bg-card: #1e293b;
      --text-main: #f8fafc;
      --text-muted: #94a3b8;
      --accent-blue: #0284c7;
      --accent-gold: #f59e0b;
      --accent-green: #10b981;
      --accent-red: #ef4444;
      --border-color: #334155;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg-primary);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.5;
      padding: 16px;
    }
    a { color: var(--accent-blue); text-decoration: none; }
    .superapp-nav-bar {
      display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px;
      padding: 12px; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color);
    }
    .nav-link { padding: 6px 12px; border-radius: 6px; font-weight: 500; font-size: 14px; }
    .nav-link.active { background: var(--accent-blue); color: #fff; }
    .superapp-card {
      background: var(--bg-card); border: 1px solid var(--border-color);
      border-radius: 12px; padding: 20px; margin-bottom: 20px;
    }
    .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .font-bold { font-weight: 700; }
    .status-pill {
      display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600;
      background: #334155; color: #cbd5e1;
    }
    .status-checked-in, .status-deposited_rci { background: #064e3b; color: #6ee7b7; }
    .record-row {
      display: flex; gap: 12px; flex-wrap: wrap; align-items: center;
      padding: 10px 12px; background: #0f172a; border-radius: 6px; margin-bottom: 8px; border: 1px solid var(--border-color);
    }
    .superapp-interactive-workstations {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 24px;
    }
    .workstation-box {
      background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 10px; padding: 16px;
    }
    .workstation-box h4 { margin-bottom: 12px; color: var(--accent-gold); font-size: 15px; }
    .workstation-box form { display: flex; flex-direction: column; gap: 8px; }
    .workstation-box input, .workstation-box select, .workstation-box button {
      padding: 8px 12px; border-radius: 6px; border: 1px solid var(--border-color);
      background: #0f172a; color: var(--text-main); font-size: 14px;
    }
    .workstation-box button {
      background: var(--accent-blue); color: #fff; font-weight: 600; cursor: pointer; border: none; margin-top: 4px;
    }
    .workstation-box button:hover { opacity: 0.9; }
  </style>
</head>
<body>
  ${screenHtml}
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  </script>
</body>
</html>`;
}

// ============================================================================
// Request Body Parser
// ============================================================================

async function parseRequestBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer | string) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      const trimmed = body.trim();
      if (!trimmed) {
        resolve({});
        return;
      }
      const contentType = req.headers['content-type'] ?? '';
      if (contentType.includes('application/json')) {
        try {
          resolve(JSON.parse(trimmed) as Record<string, unknown>);
        } catch (e) {
          reject(e);
        }
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        const params = new URLSearchParams(trimmed);
        const result: Record<string, unknown> = {};
        for (const [key, val] of params.entries()) {
          result[key] = val;
        }
        resolve(result);
      } else {
        try {
          resolve(JSON.parse(trimmed) as Record<string, unknown>);
        } catch {
          const params = new URLSearchParams(trimmed);
          const result: Record<string, unknown> = {};
          for (const [key, val] of params.entries()) {
            result[key] = val;
          }
          resolve(result);
        }
      }
    });
    req.on('error', reject);
  });
}

function safeJsonStringify(data: unknown): string {
  return JSON.stringify(data, (_key, val) => {
    if (typeof val === 'bigint') {
      return val.toString();
    }
    if (val && typeof val === 'object' && 'numerator' in val && 'denominator' in val) {
      return (val as { toString: () => string }).toString();
    }
    return val;
  });
}

// ============================================================================
// Server Factory
// ============================================================================

export function createGuestOwnerSuperAppServer(
  options?: GuestOwnerSuperAppServerOptions,
): GuestOwnerSuperAppServer {
  const defaultTenantId = options?.tenantId ?? 'default-tenant';
  let currentPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];

  async function emitCrossAppBridgeEvent(
    eventType: string,
    payload: Record<string, unknown>,
    activeTenantId: string = defaultTenantId,
  ): Promise<void> {
    const event: CrossAppMutationPayload = {
      eventId: `EVT-SUPERAPP-${Date.now().toString(36).toUpperCase()}-${bridgeEventsEmitted.length + 1}`,
      sourceApp: 'guest-owner-superapp',
      eventType,
      tenantId: activeTenantId,
      occurredAtIso: new Date().toISOString(),
      payload,
    };
    bridgeEventsEmitted.push(event);

    if (options?.onCrossAppMutation) {
      await options.onCrossAppMutation(event);
    }

    if (currentPortalBridgeUrl) {
      const targetUrl = `${currentPortalBridgeUrl.replace(/\/+$/, '')}/api/bridge/cross-app-event`;
      await fetch(targetUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: safeJsonStringify(event),
      }).catch(() => {});
    }
  }

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    // 1. CORS Preflight & Base Headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;
      const tenantId = parsedUrl.searchParams.get('tenantId') || (req.headers['x-tenant-id'] as string) || defaultTenantId;
      const store = getLiveGuestOwnerSuperAppStore(tenantId);

      // 1a. Runtime Bridge Configuration API
      if (pathname === '/api/bridge/configure' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (typeof body['portalBridgeUrl'] === 'string') {
          currentPortalBridgeUrl = body['portalBridgeUrl'];
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            configured: true,
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
          }),
        );
        return;
      }

      // 1b. Emitted Bridge Events Telemetry API
      if (pathname === '/api/bridge/events' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          safeJsonStringify({
            sourceApp: 'guest-owner-superapp',
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
            emittedCount: bridgeEventsEmitted.length,
            events: bridgeEventsEmitted,
          }),
        );
        return;
      }

      // 2. Web App Manifest (GET /manifest.webmanifest)
      if (pathname === '/manifest.webmanifest' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
        res.end(JSON.stringify(PWA_MANIFEST_CONTENT));
        return;
      }

      // 3. Service Worker (GET /sw.js)
      if (pathname === '/sw.js' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(SERVICE_WORKER_JS_CONTENT);
        return;
      }

      // 4. Live State JSON Telemetry (GET /api/superapp/live-state)
      if (pathname === '/api/superapp/live-state' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            tenantId: store.tenantId,
            revision: store.revision,
            mobileCheckIns: store.mobileCheckIns,
            ownerTapuDeeds: store.ownerTapuDeeds,
            aidatMahsupStatements: store.aidatMahsupStatements,
            assemblyBallots: store.assemblyBallots,
          }),
        );
        return;
      }

      // 5. POST /api/superapp/mobile-checkin
      if (pathname === '/api/superapp/mobile-checkin' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const reservationId = String(body.reservationId || `RES-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        const guestName = String(body.guestName || 'Prof. Dr. İrem Çelik');
        const unitNumber = String(body.unitNumber || body.roomNumber || 'Thermal Suite 402');
        const roomNumber = String(body.roomNumber || unitNumber);

        const hashPayload = `${reservationId}:${unitNumber}:${Date.now()}`;
        const bleKeyTokenId = String(
          body.bleKeyToken ||
            body.bleKeyTokenId ||
            `BLE-KALE-${unitNumber.replace(/\s+/g, '')}-${createHash('sha256').update(hashPayload).digest('hex').slice(0, 8).toUpperCase()}`,
        );

        const checkIn: LiveMobileCheckInRecord = {
          reservationId,
          guestName,
          unitNumber,
          bleKeyTokenId,
          status: 'CHECKED_IN_BLE_ISSUED',
          checkInTimeIso: new Date().toISOString(),
        };

        store.mobileCheckIns.push(checkIn);
        store.revision += 1;

        await emitCrossAppBridgeEvent(
          'SUPERAPP_MOBILE_CHECKIN',
          {
            reservationId: checkIn.reservationId,
            guestName: checkIn.guestName,
            roomNumber,
            bleKeyToken: checkIn.bleKeyTokenId,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, checkIn, revision: store.revision }));
        return;
      }

      // 6. POST /api/superapp/rci-deposit (Law 634 KMK Art. 59: >= 15 days)
      if (pathname === '/api/superapp/rci-deposit' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const rawDurationVal = body.periodDurationDays ?? body.periodDays;
        const rawDuration =
          rawDurationVal !== undefined
            ? typeof rawDurationVal === 'number'
              ? rawDurationVal
              : parseInt(String(rawDurationVal), 10)
            : 15;

        // Statutory validation: Minimum 15 days for Tapulu Devremülk under Law 634 KMK Art. 59
        if (isNaN(rawDuration) || rawDuration < 15) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KMK_59_MIN_15_DAYS_VIOLATION: Deeded Tapulu Devremülk period duration cannot be shorter than 15 days under Law 634 KMK Art. 59. Minimum 15 days required for RCI Spacebank deposit.',
            }),
          );
          return;
        }

        const deedId = body.deedId ? String(body.deedId) : body.contractId ? String(body.contractId) : undefined;
        const ownerId = String(body.ownerId || body.ownerName || 'OWNER-AYDIN-01');
        const unitNumber = String(body.unitNumber || 'VILLA-303');
        const annualPeriodNumber =
          body.annualPeriodNumber !== undefined
            ? typeof body.annualPeriodNumber === 'number'
              ? body.annualPeriodNumber
              : parseInt(String(body.annualPeriodNumber), 10) || 10
            : 10;

        let deed: LiveOwnerTapuDeedRecord | undefined = deedId ? store.ownerTapuDeeds.find((d) => d.deedId === deedId) : undefined;
        if (deed) {
          deed.rciSpacebankStatus = 'DEPOSITED_RCI';
        } else {
          deed = {
            deedId: deedId || `DEED-KMK-${ownerId}-${unitNumber.replace(/\s+/g, '')}-P${annualPeriodNumber}`,
            ownerId,
            unitNumber,
            annualPeriodNumber,
            periodDurationDays: rawDuration,
            unitShare: '1/24',
            arsaPayi: '1/10800',
            rciSpacebankStatus: 'DEPOSITED_RCI',
            registeredAtIso: new Date().toISOString(),
          };
          store.ownerTapuDeeds.push(deed);
        }

        const contractId = String(body.contractId || deed.deedId);
        const ownerName = String(body.ownerName || deed.ownerId);
        const rciSpacebankDepositId = String(
          body.rciSpacebankDepositId || `RCI-DEP-${deed.deedId}`,
        );
        const rciTradingPowerPoints =
          typeof body.rciTradingPowerPoints === 'number'
            ? body.rciTradingPowerPoints
            : parseInt(String(body.rciTradingPowerPoints ?? '28'), 10) || 28;

        store.revision += 1;

        await emitCrossAppBridgeEvent(
          'SUPERAPP_RCI_DEPOSIT',
          {
            contractId,
            ownerName,
            periodDays: rawDuration,
            rciSpacebankDepositId,
            rciTradingPowerPoints,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, deed, revision: store.revision }));
        return;
      }

      // 7. POST /api/superapp/aidat-mahsup (GVK Art. 70/94 Stopaj 041, VUK Art. 234 Gider Pusulası)
      if (pathname === '/api/superapp/aidat-mahsup' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const statementId = String(body.statementId || body.contractId || `MAHSUP-${Date.now()}`);
        const ownerId = String(body.ownerId || 'OWNER-AYDIN-01');

        let grossShareDec: Decimal;
        if (body.grossRentalShareTry !== undefined) {
          grossShareDec = new Decimal(String(body.grossRentalShareTry));
        } else if (body.grossRentalRevenueTry !== undefined) {
          grossShareDec = new Decimal(String(body.grossRentalRevenueTry));
        } else if (body.grossRentalIncome !== undefined) {
          grossShareDec = new Decimal(String(body.grossRentalIncome)).times(new Decimal('0.70'));
        } else {
          grossShareDec = new Decimal('70000.00');
        }

        // 20% Stopaj withholding under Law 193 GVK Art. 94/5-a (Muhtasar Code 041)
        const stopajWithholdingDec = grossShareDec.times(new Decimal('0.20'));
        const netAfterTaxDec = grossShareDec.minus(stopajWithholdingDec);

        let aidatDueDec: Decimal;
        if (body.aidatDueTry !== undefined) {
          aidatDueDec = new Decimal(String(body.aidatDueTry));
        } else if (body.outstandingAidat !== undefined) {
          aidatDueDec = new Decimal(String(body.outstandingAidat));
        } else {
          aidatDueDec = new Decimal('25000.00');
        }

        const aidatOffsetDec = netAfterTaxDec.greaterThanOrEqualTo(aidatDueDec) ? aidatDueDec : netAfterTaxDec;
        const remainingAidatDueDec = aidatDueDec.greaterThan(aidatOffsetDec)
          ? aidatDueDec.minus(aidatOffsetDec)
          : new Decimal('0.00');
        const netPayoutDec = netAfterTaxDec.minus(aidatOffsetDec);

        const giderPusulasiDocNo = String(body.giderPusulasiDocNo || `GP-VUK234-${statementId}`);

        const statement: LiveAidatMahsupStatementRecord = {
          statementId,
          ownerId,
          grossRentalShareTry: grossShareDec.toFixed(2),
          stopajWithholding20PctTry: stopajWithholdingDec.toFixed(2),
          netAfterTaxTry: netAfterTaxDec.toFixed(2),
          aidatOffsetTry: aidatOffsetDec.toFixed(2),
          netPayoutTry: netPayoutDec.toFixed(2),
          giderPusulasiDocNo,
          muhtasarCode: '041',
          settledAtIso: new Date().toISOString(),
        };

        store.aidatMahsupStatements.push(statement);
        store.revision += 1;

        await emitCrossAppBridgeEvent(
          'SUPERAPP_AIDAT_MAHSUP',
          {
            contractId: String(body.contractId || statement.statementId),
            grossRentalRevenueTry: String(
              body.grossRentalRevenueTry || statement.grossRentalShareTry,
            ),
            stopajWithholding20PctTry: String(
              body.stopajWithholding20PctTry || statement.stopajWithholding20PctTry,
            ),
            netAidatOffsetCreditTry: String(
              body.netAidatOffsetCreditTry || statement.aidatOffsetTry,
            ),
            remainingHoaAidatPayableTry: String(
              body.remainingHoaAidatPayableTry || remainingAidatDueDec.toFixed(2),
            ),
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, statement, revision: store.revision }));
        return;
      }

      // 8. POST /api/superapp/assembly-vote (Law 634 KMK Art. 31 Quorum & Caps)
      if (pathname === '/api/superapp/assembly-vote' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        const ballotId = String(body.ballotId || `BAL-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        const resolutionId = String(body.resolutionId || body.agendaItemId || 'AGENDA-2027-THERMAL-FACILITY');
        const voterOwnerId = String(body.voterOwnerId || body.voterName || body.ownerId || 'OWNER-01');
        const vote = (String(body.vote || 'KABUL').toUpperCase()) as 'KABUL' | 'RED' | 'CEKIMSER';
        const isBoardMember = body.isBoardMember === true || body.isBoardMember === 'true';
        const agendaType = (body.agendaType || body.resolutionType || 'STANDARD') as 'STANDARD' | 'BOARD_DISCHARGE_IBRA' | 'MANAGER_AUDIT_DISPUTE';

        let arsaShare: RationalShare;
        if (typeof body.arsaPayi === 'string' && body.arsaPayi.includes('/')) {
          const parts = body.arsaPayi.split('/');
          arsaShare = new RationalShare(BigInt(parts[0]!.trim()), BigInt(parts[1]!.trim()));
        } else if (body.arsaPayiNumerator && body.arsaPayiDenominator) {
          arsaShare = new RationalShare(BigInt(String(body.arsaPayiNumerator)), BigInt(String(body.arsaPayiDenominator)));
        } else {
          arsaShare = RationalShare.from(1n, 24n);
        }

        // Law 634 KMK Art. 31/1: 1/3 single-owner voting cap
        const ONE_THIRD = RationalShare.from(1n, 3n);
        const cappedAtOneThird = arsaShare.greaterThan(ONE_THIRD);

        // Law 634 KMK Art. 31/3: Conflict-of-interest exclusion for board members during discharge (İbra)
        const boardIbraExcluded = isBoardMember && (agendaType === 'BOARD_DISCHARGE_IBRA' || agendaType === 'MANAGER_AUDIT_DISPUTE');
        const EffectiveVotesCount = boardIbraExcluded ? 0 : 1;

        const controller = new DevremulkOwnerPortalController();
        controller.castAssemblyBallot({
          ballotId,
          ownerId: voterOwnerId,
          agendaItemId: resolutionId,
          vote,
          arsaPayi: arsaShare,
          isBoardMember,
        });

        const totalOwners =
          body.totalResortOwners !== undefined
            ? typeof body.totalResortOwners === 'number'
              ? body.totalResortOwners
              : parseInt(String(body.totalResortOwners), 10) || 3
            : 3;
        const tally = controller.tallyAssemblyVote(resolutionId, totalOwners, {
          agendaType,
          enforceKmkArt31Caps: true,
        });

        const ballotRecord: LiveAssemblyBallotRecord = {
          ballotId,
          resolutionId,
          voterOwnerId,
          EffectiveVotesCount,
          cappedAtOneThird,
          boardIbraExcluded,
          vote,
          votedAtIso: new Date().toISOString(),
        };

        store.assemblyBallots.push(ballotRecord);
        store.revision += 1;

        await emitCrossAppBridgeEvent(
          'SUPERAPP_ASSEMBLY_VOTE',
          {
            ballotId: ballotRecord.ballotId,
            voterName: String(body.voterName || voterOwnerId),
            resolutionType: String(body.resolutionType || agendaType),
            rawSharesOwned:
              body.rawSharesOwned !== undefined ? body.rawSharesOwned : arsaShare.toString(),
            effectiveVotesCounted:
              body.effectiveVotesCounted !== undefined
                ? body.effectiveVotesCounted
                : EffectiveVotesCount,
            status: String(
              body.status ||
                (boardIbraExcluded
                  ? 'EXCLUDED_CONFLICT_OF_INTEREST'
                  : cappedAtOneThird
                    ? 'CAPPED_AT_ONE_THIRD'
                    : 'COUNTED'),
            ),
          },
          tenantId,
        );

        const serializedTally = {
          agendaItemId: tally.agendaItemId,
          totalResortOwners: tally.totalResortOwners,
          totalBallotsCast: tally.totalBallotsCast,
          totalKabulOwners: tally.totalKabulOwners,
          totalRedOwners: tally.totalRedOwners,
          totalCekimserOwners: tally.totalCekimserOwners,
          totalKabulArsaPayi: tally.totalKabulArsaPayi.toString(),
          totalRedArsaPayi: tally.totalRedArsaPayi.toString(),
          isHeadcountMajorityMet: tally.isHeadcountMajorityMet,
          isArsaPayiMajorityMet: tally.isArsaPayiMajorityMet,
          isMotionPassed: tally.isMotionPassed,
          cappedOwnersCount: tally.cappedOwnersCount,
          cappedProxiesCount: tally.cappedProxiesCount,
          excludedBoardConflictBallots: tally.excludedBoardConflictBallots,
          agendaType: tally.agendaType,
        };

        const jsonOut = safeJsonStringify({
          ok: true,
          ballot: ballotRecord,
          tally: serializedTally,
          revision: store.revision,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(jsonOut);
        return;
      }

      // 9. Server-Rendered HTML Workstations (GET /, /guest, /owner-portal, /rci-exchange, /general-assembly)
      if (
        req.method === 'GET' &&
        (pathname === '/' ||
          pathname === '/guest' ||
          pathname === '/owner-portal' ||
          pathname === '/rci-exchange' ||
          pathname === '/general-assembly')
      ) {
        const html = renderGuestSuperAppDocumentHtml({
          activePath: pathname,
          tenantId,
          store,
        });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 10. Fallback 404
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(safeJsonStringify({ ok: false, error: `Route not found: ${pathname}` }));
    } catch (err: unknown) {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(
        safeJsonStringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  });

  return server;
}
