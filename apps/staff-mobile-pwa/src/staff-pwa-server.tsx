/**
 * @panoptesh/staff-mobile-pwa — Standalone HTTP/PWA Workstation Server
 *
 * Implements:
 * 1. GET / & GET /hk: Server-rendered MaidRoomTurnoverScreen with live turnovers,
 *    effort credits, minibar quick-tap logger, interactive RPC forms, and Service Worker.
 * 2. GET /valet & GET /pool-plant: Server-rendered ValetAndPoolPlantScreen with valet fleet,
 *    thermal pool sensors, backwash interlock alerts, and retrieval actions.
 * 3. GET /manifest.webmanifest: Standalone Web App Manifest for mobile staff PWA.
 * 4. GET /sw.js: Offline cache-first Service Worker with background sync hooks.
 * 5. GET /api/staff/live-state: Live state snapshot of getLiveStaffMobileStore().
 * 6. POST /api/staff/hk-room-status, /minibar-post, /pool-telemetry, /valet-dispatch.
 */

import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { Decimal } from '@panoptesh/kernel';
import {
  h,
  Fragment,
  renderToHtml,
  getHospitalityDesignSystemCss,
  getHospitalityClientStyles,
  renderHospitalityClientScriptTag,
  type VNode,
} from '@panoptesh/ui';
import {
  MaidRoomTurnoverScreen,
  ValetAndPoolPlantScreen,
  getLiveStaffMobileStore,
  type LiveRoomTurnover,
  type LiveMinibarPosting,
  type LivePoolReading,
  type LiveValetTicket,
  type StaffHkCondition,
  type StaffValetStatus,
} from './screens/StaffMobileScreens.js';

void Fragment;

export type StaffMobilePwaServer = http.Server;

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface StaffPwaServerOptions {
  tenantId?: string;
  portalBridgeUrl?: string | undefined;
  onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

const SW_SCRIPT = `
const CACHE_NAME = 'panoptesh-staff-mobile-v1';
const PRECACHE_URLS = [
  '/hk',
  '/valet',
  '/pool-plant',
  '/manifest.webmanifest',
  '/api/staff/live-state'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && (url.pathname === '/hk' || url.pathname === '/valet' || url.pathname === '/pool-plant' || url.pathname.startsWith('/api/staff/live-state'))) {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return networkRes;
        })
        .catch(() => caches.match(event.request).then((res) => res || Promise.reject('offline')))
    );
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'staff-outbox-sync') {
    event.waitUntil(Promise.resolve());
  }
});
`.trim();

const WEB_MANIFEST = {
  name: 'Panoptesh Staff Mobile PWA',
  short_name: 'Staff Mobile',
  display: 'standalone',
  start_url: '/hk',
  background_color: '#0f172a',
  theme_color: '#0d9488',
  icons: [
    {
      src: '/icons/staff-192.png',
      sizes: '192x192',
      type: 'image/png',
    },
  ],
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function parseRequestBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};

  const contentType = (req.headers['content-type'] ?? '').toLowerCase();
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(raw);
    } catch {
      return { raw };
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw);
    const result: Record<string, unknown> = {};
    for (const [key, val] of params.entries()) {
      result[key] = val;
    }
    return result;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const params = new URLSearchParams(raw);
    const result: Record<string, unknown> = {};
    for (const [key, val] of params.entries()) {
      result[key] = val;
    }
    return Object.keys(result).length > 0 ? result : { raw };
  }
}

function renderStaffDocumentHtml(
  title: string,
  screenVNode: VNode,
  activeRoute: 'hk' | 'valet' | 'pool-plant',
  formsHtml: string,
): string {
  const renderedContent = renderToHtml(screenVNode);
  const designSystemCss = getHospitalityDesignSystemCss();
  const clientStyles = getHospitalityClientStyles();
  const clientScriptTag = renderHospitalityClientScriptTag('staff-mobile');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="theme-color" content="#0d9488" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <title>${escapeHtml(title)}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <style>
    ${designSystemCss}
    ${clientStyles}
    .top-nav {
      background: linear-gradient(180deg, #0b192c 0%, #091220 100%);
      border-bottom: 1px solid #1e293b;
      padding: 0.85rem 1.25rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      position: sticky;
      top: 0;
      z-index: 50;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
    }
    .top-nav .brand-group {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .top-nav .brand {
      font-weight: 800;
      font-size: 1.05rem;
      color: #2dd4bf;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .top-nav .shift-subtitle {
      font-size: 0.72rem;
      color: #94a3b8;
      font-family: var(--font-mono);
    }
    .top-nav .nav-links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .top-nav .nav-link {
      color: #cbd5e1;
      text-decoration: none;
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.82rem;
      border: 1px solid #1e293b;
      background: #0f172a;
      transition: all 0.15s ease;
    }
    .top-nav .nav-link:hover {
      border-color: #2dd4bf;
      color: #ffffff;
    }
    .top-nav .nav-link.active {
      color: #ffffff;
      background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
      border-color: #5eead4;
      box-shadow: 0 0 14px rgba(20, 184, 166, 0.35);
    }
    main {
      flex: 1;
      padding: 1rem;
      max-width: 1400px;
      margin: 0 auto;
      width: 100%;
    }
    .inspector-drawer {
      margin-top: 1.75rem;
      background: #0b1324;
      border: 1px solid #1e293b;
      border-radius: 10px;
      overflow: hidden;
    }
    .inspector-drawer-summary {
      padding: 0.85rem 1.15rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      font-size: 0.82rem;
      font-weight: 700;
      color: #94a3b8;
      user-select: none;
      list-style: none;
    }
    .inspector-drawer-summary:hover {
      color: #e2e8f0;
      background: rgba(30, 41, 59, 0.45);
    }
    .interactive-forms-section {
      background: #0f172a;
      border-top: 1px solid #1e293b;
      padding: 1.15rem;
    }
    .forms-header {
      margin-bottom: 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .forms-header h3 { font-size: 0.95rem; color: #2dd4bf; }
    .forms-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
    }
    .rpc-form-card {
      background: #091326;
      border: 1px solid #1e293b;
      border-radius: 8px;
      padding: 1rem;
    }
    .rpc-form-card h4 {
      font-size: 0.88rem;
      color: #e2e8f0;
      margin-bottom: 0.75rem;
      border-bottom: 1px solid #1e293b;
      padding-bottom: 0.4rem;
    }
    .form-group {
      margin-bottom: 0.6rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .form-group label {
      font-size: 0.72rem;
      color: #99f6e4;
      font-weight: 600;
      text-transform: uppercase;
    }
    .form-group input, .form-group select {
      background: #0f172a;
      border: 1px solid #334155;
      color: #fff;
      padding: 0.45rem 0.6rem;
      border-radius: 6px;
      font-size: 0.82rem;
    }
  </style>
</head>
<body>
  <nav class="top-nav">
    <div class="brand-group">
      <div class="brand">
        <span>🌿</span>
        <span>Panoptesh Staff Mobile PWA Workstation</span>
        <span class="badge badge-green font-mono">HLC SYNC ONLINE</span>
      </div>
      <div class="shift-subtitle">
        Narven Field Operations PWA • HLC Offline Sync Ready • Port :4102
      </div>
    </div>
    <div class="nav-links">
      <a href="/hk" class="nav-link ${activeRoute === 'hk' ? 'active' : ''}">🧹 Housekeeping &amp; Turnover</a>
      <a href="/valet" class="nav-link ${activeRoute === 'valet' ? 'active' : ''}">🚗 Valet &amp; Thermal Pool</a>
      <a href="/pool-plant" class="nav-link ${activeRoute === 'pool-plant' ? 'active' : ''}">🌡️ Geothermal Telemetry</a>
    </div>
  </nav>
  <main>
    ${renderedContent}
    <details class="inspector-drawer" data-testid="staff-pwa-inspector-drawer">
      <summary class="inspector-drawer-summary">
        <span>🛠️ Staff Mobile Raw RPC Test Harness &amp; Payload Inspector (Click to Expand)</span>
        <span class="badge font-mono">4 LIVE ENDPOINTS</span>
      </summary>
      <div class="interactive-forms-section">
        <div class="forms-header">
          <h3>Staff Mobile Actions (data-rpc-form)</h3>
          <span class="badge badge-green font-mono">PWA Outbox Ready</span>
        </div>
        <div class="forms-grid">
          ${formsHtml}
        </div>
      </div>
    </details>
  </main>
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Staff SW registration failed:', err));
      });
    }
  </script>
  ${clientScriptTag}
</body>
</html>`;
}

export function createStaffMobilePwaServer(options?: StaffPwaServerOptions): StaffMobilePwaServer {
  const tenantId = options?.tenantId ?? 'default';
  let currentPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];

  async function emitCrossAppBridgeEvent(
    eventType: string,
    payload: Record<string, unknown>,
    activeTenantId: string = tenantId,
  ): Promise<void> {
    const event: CrossAppMutationPayload = {
      eventId: `EVT-STAFF-${Date.now().toString(36).toUpperCase()}-${bridgeEventsEmitted.length + 1}`,
      sourceApp: 'staff-mobile-pwa',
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
        body: JSON.stringify(event),
      }).catch(() => {});
    }
  }

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;
      const method = (req.method ?? 'GET').toUpperCase();

      // 0a. Runtime Bridge Configuration API
      if (pathname === '/api/bridge/configure' && method === 'POST') {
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

      // 0b. Emitted Bridge Events Telemetry API
      if (pathname === '/api/bridge/events' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            sourceApp: 'staff-mobile-pwa',
            portalBridgeUrl: currentPortalBridgeUrl ?? null,
            emittedCount: bridgeEventsEmitted.length,
            events: bridgeEventsEmitted,
          }),
        );
        return;
      }

      // 1. Static Web App Manifest
      if (pathname === '/manifest.webmanifest') {
        res.writeHead(200, {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(JSON.stringify(WEB_MANIFEST, null, 2));
        return;
      }

      // 2. JavaScript Service Worker
      if (pathname === '/sw.js') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Service-Worker-Allowed': '/',
          'Cache-Control': 'no-cache',
        });
        res.end(SW_SCRIPT);
        return;
      }

      // 3. Live State JSON Telemetry API
      if (pathname === '/api/staff/live-state' && method === 'GET') {
        const store = getLiveStaffMobileStore(tenantId);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(JSON.stringify(store));
        return;
      }

      // 4. HK Room Status Update API
      if (pathname === '/api/staff/hk-room-status' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const roomNumber = String(
          body['roomNumber'] ||
            body['unitNumber'] ||
            body['unitId'] ||
            body['room'] ||
            store.roomTurnovers[0]?.roomNumber ||
            'Room 304 (Deluxe Thermal)',
        );
        const unitId = String(body['unitId'] || body['unitNumber'] || roomNumber);
        const hkCondition = String(
          body['newCondition'] || body['hkCondition'] || body['condition'] || body['status'] || 'INSPECTED',
        ).toUpperCase() as StaffHkCondition;
        const newCondition = String(body['newCondition'] || hkCondition);
        const assignedMaidId = body['assignedMaidId']
          ? String(body['assignedMaidId'])
          : body['attendantName']
            ? String(body['attendantName'])
            : undefined;
        const linenKitScanned =
          body['linenKitScanned'] !== undefined ? Boolean(body['linenKitScanned']) : undefined;
        const effortCredits =
          typeof body['effortCredits'] === 'number'
            ? body['effortCredits']
            : parseInt(String(body['effortCredits'] ?? '15'), 10) || 15;

        const existingIdx = store.roomTurnovers.findIndex((r) => r.roomNumber === roomNumber);
        let room: LiveRoomTurnover;
        if (existingIdx >= 0) {
          room = {
            ...store.roomTurnovers[existingIdx]!,
            hkCondition,
            assignedMaidId: assignedMaidId ?? store.roomTurnovers[existingIdx]!.assignedMaidId,
            linenKitScanned: linenKitScanned ?? store.roomTurnovers[existingIdx]!.linenKitScanned,
          };
          store.roomTurnovers[existingIdx] = room;
        } else {
          room = {
            roomNumber,
            blockCode: String(body['blockCode'] || 'BLOCK-B2'),
            hkCondition,
            assignedMaidId: assignedMaidId ?? 'HK-MAID-12',
            linenKitScanned: linenKitScanned ?? true,
          };
          store.roomTurnovers.push(room);
        }

        const attendantName = String(
          body['attendantName'] || room.assignedMaidId || 'Ayşe Yılmaz (HK-MAID-12)',
        );

        store.revision += 1;

        await emitCrossAppBridgeEvent('STAFF_HK_ROOM_STATUS_CHANGED', {
          unitId,
          roomNumber: room.roomNumber,
          newCondition,
          attendantName,
          effortCredits,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, room, revision: store.revision }));
        return;
      }

      // 5. Minibar Consumption Posting API
      if (pathname === '/api/staff/minibar-post' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const postingId = String(
          body['postingId'] || `MB-POST-${Date.now().toString(36).toUpperCase()}`,
        );
        const roomNumber = String(
          body['roomNumber'] || body['room'] || 'Room 304 (Deluxe Thermal)',
        );
        const itemCode = String(
          body['itemCode'] || body['sku'] || body['itemName'] || body['item'] || 'MB-WATER',
        );
        const itemName = String(body['itemName'] || body['item'] || itemCode);
        const quantity =
          typeof body['quantity'] === 'number'
            ? body['quantity']
            : parseInt(String(body['quantity'] ?? body['qty'] ?? '1'), 10) || 1;
        const rawAmount = String(
          body['amountTryFormatted'] ||
            body['totalTryFormatted'] ||
            body['amountTry'] ||
            body['amount'] ||
            '45.00 TRY',
        );
        const amountTryFormatted = rawAmount.toUpperCase().includes('TRY')
          ? rawAmount
          : `${rawAmount} TRY`;
        const totalTryFormatted = String(body['totalTryFormatted'] || amountTryFormatted);
        const folioId = String(body['folioId'] || 'FOL-104');

        const posting: LiveMinibarPosting = {
          postingId,
          roomNumber,
          itemCode,
          amountTryFormatted,
        };
        store.minibarPostings.push(posting);

        store.revision += 1;

        await emitCrossAppBridgeEvent('STAFF_MINIBAR_POSTED', {
          postingId: posting.postingId,
          roomNumber: posting.roomNumber,
          itemName,
          quantity,
          totalTryFormatted,
          folioId,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, posting, revision: store.revision }));
        return;
      }

      // 6. Pool Plant Telemetry Logging API (Ministry of Health checks)
      if (pathname === '/api/staff/pool-telemetry' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const readingId = String(
          body['readingId'] || `POOL-READ-${Date.now().toString(36).toUpperCase()}`,
        );
        const poolId = String(body['poolId'] || 'POOL-THERMAL-MAIN');
        const poolName = String(
          body['poolName'] ||
            (poolId === 'POOL-THERMAL-MAIN' ? 'Main Thermal Mineral Pool' : poolId),
        );
        const freeChlorinePpm = String(
          body['freeChlorinePpm'] ?? body['freeChlorineMgL'] ?? body['chlorine'] ?? '1.50',
        );
        const freeChlorineMgL = String(body['freeChlorineMgL'] ?? freeChlorinePpm);
        const phLevel = String(body['phLevel'] ?? body['ph'] ?? '7.40');
        const tempCelsius = String(body['tempCelsius'] ?? body['temp'] ?? '38.5');

        // Ministry of Health compliance check: pH 6.5..7.8, Free Cl 1.0..3.0
        const phDec = new Decimal(phLevel);
        const clDec = new Decimal(freeChlorinePpm);
        const compliant =
          phDec.greaterThanOrEqualTo(new Decimal('6.5')) &&
          phDec.lessThanOrEqualTo(new Decimal('7.8')) &&
          clDec.greaterThanOrEqualTo(new Decimal('1.0')) &&
          clDec.lessThanOrEqualTo(new Decimal('3.0'));
        const backwashInterlockTriggered =
          body['backwashInterlockTriggered'] !== undefined
            ? Boolean(body['backwashInterlockTriggered'])
            : !compliant;

        const reading: LivePoolReading = {
          readingId,
          poolId,
          freeChlorinePpm,
          phLevel,
          tempCelsius,
          compliant,
        };

        const existingIdx = store.poolReadings.findIndex((p) => p.poolId === poolId);
        if (existingIdx >= 0) {
          store.poolReadings[existingIdx] = reading;
        } else {
          store.poolReadings.push(reading);
        }

        store.revision += 1;

        await emitCrossAppBridgeEvent('STAFF_POOL_TELEMETRY_RECORDED', {
          poolId: reading.poolId,
          poolName,
          freeChlorineMgL,
          phLevel: reading.phLevel,
          tempCelsius: reading.tempCelsius,
          backwashInterlockTriggered,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, reading, compliant, revision: store.revision }));
        return;
      }

      // 7. Valet Dispatch API
      if (pathname === '/api/staff/valet-dispatch' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLiveStaffMobileStore(tenantId);
        const ticketId = String(
          body['ticketId'] ||
            body['ticketCode'] ||
            store.valetTickets[0]?.ticketId ||
            'VALET-101',
        );
        const plateNumber = body['plateNumber']
          ? String(body['plateNumber'])
          : body['plate']
            ? String(body['plate'])
            : undefined;
        const status = String(
          body['newStatus'] || body['status'] || 'DELIVERED',
        ).toUpperCase() as StaffValetStatus;
        const newStatus = String(body['newStatus'] || status);
        const guestName = String(body['guestName'] || 'Kaan Demir');
        const roomNumber = String(body['roomNumber'] || '304');

        const existingIdx = store.valetTickets.findIndex((v) => v.ticketId === ticketId);
        let ticket: LiveValetTicket;
        if (existingIdx >= 0) {
          ticket = {
            ...store.valetTickets[existingIdx]!,
            status,
            plateNumber: plateNumber ?? store.valetTickets[existingIdx]!.plateNumber,
          };
          store.valetTickets[existingIdx] = ticket;
        } else {
          ticket = {
            ticketId,
            plateNumber: plateNumber ?? '34 VR 8812',
            status,
          };
          store.valetTickets.push(ticket);
        }

        store.revision += 1;

        await emitCrossAppBridgeEvent('STAFF_VALET_DISPATCHED', {
          ticketId: ticket.ticketId,
          plateNumber: ticket.plateNumber,
          guestName,
          roomNumber,
          newStatus,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket, revision: store.revision }));
        return;
      }

      // 8. GET /valet and GET /pool-plant — Valet & Thermal Pool Plant screen
      if ((pathname === '/valet' || pathname === '/pool-plant') && method === 'GET') {
        const store = getLiveStaffMobileStore(tenantId);
        const valetVNode = h(ValetAndPoolPlantScreen, {
          tenantId,
          liveState: store,
        });

        const valetFormsHtml = `
          <div class="rpc-form-card">
            <h4>Valet Vehicle Dispatch</h4>
            <form action="/api/staff/valet-dispatch" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="valetTicketId">Valet Ticket ID</label>
                <select id="valetTicketId" name="ticketId">
                  ${store.valetTickets
                    .map(
                      (v) =>
                        `<option value="${escapeHtml(v.ticketId)}">${escapeHtml(
                          v.ticketId,
                        )} (${escapeHtml(v.plateNumber)} - ${escapeHtml(v.status)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="valetStatus">Dispatch Status</label>
                <select id="valetStatus" name="status">
                  <option value="REQUESTED">REQUESTED (Guest at Curb)</option>
                  <option value="DELIVERED">DELIVERED (Keys Handed to Guest)</option>
                  <option value="PARKED">PARKED (In Bay)</option>
                </select>
              </div>
              <button type="submit" class="btn-submit">Dispatch Valet Vehicle</button>
            </form>
          </div>

          <div class="rpc-form-card">
            <h4>Thermal Pool Water Telemetry</h4>
            <form action="/api/staff/pool-telemetry" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="poolId">Pool ID</label>
                <input id="poolId" name="poolId" value="POOL-THERMAL-MAIN" />
              </div>
              <div class="form-group">
                <label for="freeChlorinePpm">Free Chlorine (PPM, Safe: 1.0–3.0)</label>
                <input id="freeChlorinePpm" name="freeChlorinePpm" value="1.85" />
              </div>
              <div class="form-group">
                <label for="phLevel">pH Level (Safe: 6.5–7.8)</label>
                <input id="phLevel" name="phLevel" value="7.30" />
              </div>
              <div class="form-group">
                <label for="tempCelsius">Temperature (°C)</label>
                <input id="tempCelsius" name="tempCelsius" value="39.0" />
              </div>
              <button type="submit" class="btn-submit" style="background:#0284c7;">Log Sensor Reading</button>
            </form>
          </div>
        `;

        const html = renderStaffDocumentHtml(
          'Panoptesh Valet & Thermal Pool Workstation',
          valetVNode,
          pathname === '/pool-plant' ? 'pool-plant' : 'valet',
          valetFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 9. GET / and GET /hk — Housekeeping Maid Room Turnover (Default route)
      if ((pathname === '/' || pathname === '/hk') && method === 'GET') {
        const store = getLiveStaffMobileStore(tenantId);
        const hkVNode = h(MaidRoomTurnoverScreen, {
          roomNumber: store.roomTurnovers[0]?.roomNumber ?? 'Room 304 (Deluxe Thermal)',
          status: 'CLEAN_STARTED',
          tenantId,
          liveState: store,
        });

        const hkFormsHtml = `
          <div class="rpc-form-card">
            <h4>Update Room HK Turnover</h4>
            <form action="/api/staff/hk-room-status" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="hkRoomNumber">Room</label>
                <select id="hkRoomNumber" name="roomNumber">
                  ${store.roomTurnovers
                    .map(
                      (r) =>
                        `<option value="${escapeHtml(r.roomNumber)}">${escapeHtml(
                          r.roomNumber,
                        )} (${escapeHtml(r.hkCondition)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="hkCondition">Condition</label>
                <select id="hkCondition" name="hkCondition">
                  <option value="DIRTY">DIRTY</option>
                  <option value="CLEANING_IN_PROGRESS">CLEANING_IN_PROGRESS</option>
                  <option value="CLEAN">CLEAN</option>
                  <option value="INSPECTED">INSPECTED (Ready for Check-in)</option>
                </select>
              </div>
              <button type="submit" class="btn-submit">✓ Update Room Condition</button>
            </form>
          </div>

          <div class="rpc-form-card">
            <h4>Post Minibar Consumption</h4>
            <form action="/api/staff/minibar-post" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="mbRoomNumber">Room</label>
                <input id="mbRoomNumber" name="roomNumber" value="Room 304 (Deluxe Thermal)" />
              </div>
              <div class="form-group">
                <label for="itemCode">Minibar Item</label>
                <select id="itemCode" name="itemCode">
                  <option value="MB-WATER">Doğal Kaynak Suyu 0.5L (35 TRY)</option>
                  <option value="MB-SODA">Kızılay Maden Suyu (45 TRY)</option>
                  <option value="MB-NUTS">Karışık Kuruyemiş (120 TRY)</option>
                  <option value="MB-CHOC">Artisan Çikolata (95 TRY)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="amountTryFormatted">Amount (TRY)</label>
                <input id="amountTryFormatted" name="amountTryFormatted" value="45.00 TRY" />
              </div>
              <button type="submit" class="btn-submit" style="background:#059669;">+ Post Minibar Charge</button>
            </form>
          </div>
        `;

        const html = renderStaffDocumentHtml(
          'Panoptesh Maid Room Turnover Workstation',
          hkVNode,
          'hk',
          hkFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // Fallback 404
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not Found', pathname }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal Server Error', message }));
    }
  });

  return server;
}
