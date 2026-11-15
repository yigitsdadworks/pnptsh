/**
 * @panoptesh/pos-kds-terminal — Standalone HTTP/PWA Workstation Server
 *
 * Implements:
 * 1. GET / & GET /pos: Server-rendered TouchPosTerminalScreen with live active checks,
 *    telemetry, interactive RPC forms, and Service Worker registration.
 * 2. GET /kds: Server-rendered CoursePacedKdsScreen with expediter queue & ticket bump controls.
 * 3. GET /manifest.webmanifest: Standalone Web App Manifest for mobile/tablet POS & KDS.
 * 4. GET /sw.js: Offline cache-first Service Worker with background sync hooks.
 * 5. GET /api/pos/live-state: Live state snapshot of getLivePosKdsStore().
 * 6. POST /api/pos/open-check, /fire-course, /settle-check, /api/kds/bump-ticket.
 */

import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { h, Fragment, renderToHtml, type VNode } from '@panoptesh/ui';
import {
  TouchPosTerminalScreen,
  CoursePacedKdsScreen,
  getLivePosKdsStore,
  type LivePosCheck,
  type LivePosCheckItem,
  type LiveKdsTicket,
  type LiveKdsTicketItem,
  type PosCheckStatus,
} from './screens/PosAndKdsScreens.js';

void Fragment;

export type PosKdsTerminalServer = http.Server;

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface PosKdsServerOptions {
  tenantId?: string;
  portalBridgeUrl?: string | undefined;
  onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

const SW_SCRIPT = `
const CACHE_NAME = 'panoptesh-pos-kds-v1';
const PRECACHE_URLS = [
  '/pos',
  '/kds',
  '/manifest.webmanifest',
  '/api/pos/live-state'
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
  if (event.request.method === 'GET' && (url.pathname === '/pos' || url.pathname === '/kds' || url.pathname.startsWith('/api/pos/live-state'))) {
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
  if (event.tag === 'pos-outbox-sync') {
    event.waitUntil(Promise.resolve());
  }
});
`.trim();

const WEB_MANIFEST = {
  name: 'Panoptesh Touch POS & Course KDS',
  short_name: 'Touch POS & KDS',
  display: 'standalone',
  start_url: '/pos',
  background_color: '#0f172a',
  theme_color: '#0284c7',
  icons: [
    {
      src: '/icons/pos-192.png',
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

function renderPosDocumentHtml(
  title: string,
  screenVNode: VNode,
  activeRoute: 'pos' | 'kds',
  formsHtml: string,
): string {
  const renderedContent = renderToHtml(screenVNode);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="theme-color" content="#0284c7" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <title>${escapeHtml(title)}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <style>
    :root {
      --bg-primary: #0b1120;
      --bg-surface: #1e293b;
      --bg-card: #0f172a;
      --text-main: #f8fafc;
      --text-muted: #94a3b8;
      --border: #334155;
      --accent: #0284c7;
      --accent-hover: #0369a1;
      --success: #10b981;
      --warning: #f59e0b;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg-primary);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .top-nav {
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border);
      padding: 0.75rem 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .top-nav .brand {
      font-weight: 700;
      font-size: 1.1rem;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .top-nav .nav-links { display: flex; gap: 0.75rem; }
    .top-nav .nav-link {
      color: var(--text-muted);
      text-decoration: none;
      padding: 0.4rem 0.85rem;
      border-radius: 6px;
      font-weight: 600;
      font-size: 0.9rem;
    }
    .top-nav .nav-link.active {
      color: #fff;
      background: var(--accent);
    }
    main { flex: 1; padding: 1.25rem; max-width: 1400px; margin: 0 auto; width: 100%; }
    .interactive-forms-section {
      margin-top: 2rem;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1.25rem;
    }
    .forms-header {
      margin-bottom: 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .forms-header h3 { font-size: 1.05rem; color: #38bdf8; }
    .forms-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.25rem;
    }
    .rpc-form-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 1rem;
    }
    .rpc-form-card h4 {
      font-size: 0.95rem;
      color: #e2e8f0;
      margin-bottom: 0.75rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 0.4rem;
    }
    .form-group {
      margin-bottom: 0.6rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .form-group label {
      font-size: 0.75rem;
      color: var(--text-muted);
      font-weight: 600;
      text-transform: uppercase;
    }
    .form-group input, .form-group select {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      color: #fff;
      padding: 0.45rem 0.6rem;
      border-radius: 4px;
      font-size: 0.85rem;
    }
    .btn-submit {
      margin-top: 0.5rem;
      width: 100%;
      background: var(--accent);
      color: white;
      border: none;
      padding: 0.6rem;
      border-radius: 4px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-submit:hover { background: var(--accent-hover); }
    .btn-submit.btn-bump { background: #d97706; }
    .btn-submit.btn-bump:hover { background: #b45309; }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .font-bold { font-weight: 700; }
  </style>
</head>
<body>
  <nav class="top-nav">
    <div class="brand">
      <span>⚡</span> Panoptesh Touch POS &amp; KDS Terminal Workstation
    </div>
    <div class="nav-links">
      <a href="/pos" class="nav-link ${activeRoute === 'pos' ? 'active' : ''}">Touch POS</a>
      <a href="/kds" class="nav-link ${activeRoute === 'kds' ? 'active' : ''}">Kitchen KDS</a>
    </div>
  </nav>
  <main>
    ${renderedContent}
    <div class="interactive-forms-section">
      <div class="forms-header">
        <h3>Interactive Workstation Actions (data-rpc-form)</h3>
        <span class="badge" style="background:#0284c7;">Direct Dispatch</span>
      </div>
      <div class="forms-grid">
        ${formsHtml}
      </div>
    </div>
  </main>
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('SW registration failed:', err));
      });
    }
    document.querySelectorAll('form[data-rpc-form="true"]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const payload = {};
        formData.forEach((val, key) => { payload[key] = val; });
        try {
          const res = await fetch(form.action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            window.location.reload();
          } else {
            const err = await res.json().catch(() => ({}));
            alert('Action failed: ' + (err.error || res.statusText));
          }
        } catch (err) {
          alert('Network request error: ' + err.message);
        }
      });
    });
  </script>
</body>
</html>`;
}

export function createPosKdsTerminalServer(options?: PosKdsServerOptions): PosKdsTerminalServer {
  const tenantId = options?.tenantId ?? 'default';
  let currentPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];

  async function emitCrossAppBridgeEvent(
    eventType: string,
    payload: Record<string, unknown>,
    activeTenantId: string = tenantId,
  ): Promise<void> {
    const event: CrossAppMutationPayload = {
      eventId: `EVT-POS-${Date.now().toString(36).toUpperCase()}-${bridgeEventsEmitted.length + 1}`,
      sourceApp: 'pos-kds-terminal',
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
            sourceApp: 'pos-kds-terminal',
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
      if (pathname === '/api/pos/live-state' && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(JSON.stringify(store));
        return;
      }

      // 4. POS Open Check API
      if (pathname === '/api/pos/open-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || `CHK-${Date.now().toString(36).toUpperCase()}`);
        const tableCode = String(body['tableCode'] || 'Table 14 (Terrace)');
        const outletCode = String(body['outletCode'] || 'OUTLET_FNB_BAR_01');
        const sellerVkn = String(body['sellerVkn'] || 'VKN_HOTEL_OPCO_01');
        const covers =
          typeof body['covers'] === 'number'
            ? body['covers']
            : parseInt(String(body['covers'] ?? '2'), 10) || 2;
        const totalTryFormatted = String(
          body['totalTryFormatted'] ||
            (body['unitPriceTry'] ? `${body['unitPriceTry']} TRY` : '350.00 TRY'),
        );

        let items: LivePosCheckItem[] = Array.isArray(body['items'])
          ? (body['items'] as LivePosCheckItem[])
          : [];
        if (items.length === 0 && body['itemName']) {
          const itemQty =
            typeof body['quantity'] === 'number'
              ? body['quantity']
              : parseInt(String(body['quantity'] ?? '1'), 10) || 1;
          items = [
            {
              lineId: `L-${Date.now().toString(36)}`,
              name: String(body['itemName']),
              quantity: itemQty,
              unitPriceTry: String(body['unitPriceTry'] || '250.00'),
              grossTry: String(
                body['totalTryFormatted'] ||
                  (body['unitPriceTry'] ? `${body['unitPriceTry']} TRY` : '250.00 TRY'),
              ),
              kdvPercent: 10,
            },
          ];
        }

        const existingIdx = store.openChecks.findIndex((c) => c.checkId === checkId);
        let check: LivePosCheck;
        if (existingIdx >= 0) {
          check = {
            ...store.openChecks[existingIdx]!,
            tableCode: tableCode || store.openChecks[existingIdx]!.tableCode,
            outletCode: outletCode || store.openChecks[existingIdx]!.outletCode,
            sellerVkn: sellerVkn || store.openChecks[existingIdx]!.sellerVkn,
            covers: covers || store.openChecks[existingIdx]!.covers,
            totalTryFormatted: totalTryFormatted || store.openChecks[existingIdx]!.totalTryFormatted,
            items: items.length > 0 ? items : store.openChecks[existingIdx]!.items,
          };
          store.openChecks[existingIdx] = check;
        } else {
          check = {
            checkId,
            tableCode,
            outletCode,
            sellerVkn,
            covers,
            status: 'OPEN',
            totalTryFormatted,
            items,
          };
          store.openChecks.push(check);
        }

        store.revision += 1;

        await emitCrossAppBridgeEvent('POS_CHECK_OPENED', {
          checkId: check.checkId,
          tableCode: check.tableCode,
          outletCode: check.outletCode,
          sellerVkn: check.sellerVkn,
          covers: check.covers,
          totalTryFormatted: check.totalTryFormatted,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, check, revision: store.revision }));
        return;
      }

      // 5. POS Fire Course API
      if (pathname === '/api/pos/fire-course' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || 'CHK-101');
        const tableCode = String(
          body['tableCode'] ||
            store.openChecks.find((c) => c.checkId === checkId)?.tableCode ||
            'Table 14 (Terrace)',
        );
        const courseNumber =
          typeof body['courseNumber'] === 'number'
            ? body['courseNumber']
            : parseInt(String(body['courseNumber'] ?? '1'), 10) || 1;
        const station = String(body['station'] || 'KDS-HOT-LINE');
        const ticketId = String(body['ticketId'] || `TKT-${Date.now().toString(36).toUpperCase()}`);
        const itemName = String(body['itemName'] || 'Kıymalı Narven Pidesi');

        let items: LiveKdsTicketItem[] = Array.isArray(body['items'])
          ? (body['items'] as LiveKdsTicketItem[])
          : [];
        if (items.length === 0) {
          const itemQty =
            typeof body['quantity'] === 'number'
              ? body['quantity']
              : parseInt(String(body['quantity'] ?? '2'), 10) || 2;
          items = [
            {
              itemId: `ITM-${Date.now().toString(36)}`,
              name: itemName,
              quantity: itemQty,
              courseIndex: courseNumber,
            },
          ];
        }

        const existingIdx = store.kdsTickets.findIndex((t) => t.ticketId === ticketId);
        let ticket: LiveKdsTicket;
        if (existingIdx >= 0) {
          ticket = {
            ...store.kdsTickets[existingIdx]!,
            status: 'FIRED',
            items: items.length > 0 ? items : store.kdsTickets[existingIdx]!.items,
          };
          store.kdsTickets[existingIdx] = ticket;
        } else {
          ticket = {
            ticketId,
            checkId,
            tableCode,
            courseNumber,
            station,
            status: 'FIRED',
            items,
          };
          store.kdsTickets.push(ticket);
        }

        const chk = store.openChecks.find((c) => c.checkId === checkId);
        if (chk && chk.status === 'OPEN') {
          chk.status = 'FIRED';
        }

        store.revision += 1;

        await emitCrossAppBridgeEvent('POS_COURSE_FIRED', {
          checkId: ticket.checkId,
          ticketId: ticket.ticketId,
          tableCode: ticket.tableCode,
          courseNumber: ticket.courseNumber,
          station: ticket.station,
          itemName: ticket.items[0]?.name ?? itemName,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket, revision: store.revision }));
        return;
      }

      // 6. POS Settle Check API
      if (pathname === '/api/pos/settle-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || 'CHK-101');
        const settlementType = String(
          body['tenderType'] || body['settlementType'] || body['status'] || 'ROOM_CHARGE',
        );
        const tenderType = String(body['tenderType'] || settlementType);
        const wristbandId = String(body['wristbandId'] || 'WB-MIFARE-304');
        const roomNumber = String(body['roomNumber'] || '304');
        const folioId = String(body['folioId'] || 'FOL-104');

        const newStatus: PosCheckStatus =
          settlementType === 'SETTLED_OKC_FISCAL' ||
          settlementType.toUpperCase().includes('OKC') ||
          settlementType.toUpperCase().includes('FISCAL')
            ? 'SETTLED_OKC_FISCAL'
            : 'SETTLED_ROOM_CHARGE';

        let chk = store.openChecks.find((c) => c.checkId === checkId);
        if (!chk) {
          chk = {
            checkId,
            tableCode: String(body['tableCode'] || 'Table 14 (Terrace)'),
            outletCode: String(body['outletCode'] || 'OUTLET_FNB_BAR_01'),
            sellerVkn: String(body['sellerVkn'] || 'VKN_HOTEL_OPCO_01'),
            covers: 2,
            status: newStatus,
            totalTryFormatted: String(body['settledTryFormatted'] || '350.00 TRY'),
            items: [],
          };
          store.openChecks.push(chk);
        } else {
          chk.status = newStatus;
        }

        const settledTryFormatted = String(
          body['settledTryFormatted'] || chk.totalTryFormatted || '350.00 TRY',
        );

        store.revision += 1;

        await emitCrossAppBridgeEvent('POS_CHECK_SETTLED', {
          checkId: chk.checkId,
          tenderType,
          wristbandId,
          roomNumber,
          folioId,
          settledTryFormatted,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, check: chk, revision: store.revision }));
        return;
      }

      // 7. KDS Bump Ticket API
      if (pathname === '/api/kds/bump-ticket' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const ticketId = String(body['ticketId'] || store.kdsTickets[0]?.ticketId || 'TKT-101');

        let ticket = store.kdsTickets.find((t) => t.ticketId === ticketId);
        if (!ticket) {
          ticket = {
            ticketId,
            checkId: String(body['checkId'] || 'CHK-101'),
            tableCode: String(body['tableCode'] || 'Table 14 (Terrace)'),
            courseNumber: 1,
            station: String(body['station'] || 'KDS-HOT-LINE'),
            status: 'BUMPED',
            items: [],
          };
          store.kdsTickets.push(ticket);
        } else {
          ticket.status = 'BUMPED';
        }

        store.revision += 1;

        await emitCrossAppBridgeEvent('KDS_TICKET_BUMPED', {
          ticketId: ticket.ticketId,
          checkId: ticket.checkId,
          status: ticket.status,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket, revision: store.revision }));
        return;
      }

      // 8. GET /kds — Kitchen Display System screen
      if (pathname === '/kds' && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        const kdsVNode = h(CoursePacedKdsScreen, {
          stationCode: 'KDS-HOT-LINE',
          tenantId,
          liveState: store,
        });

        const bumpFormsHtml = `
          <div class="rpc-form-card">
            <h4>BUMP KDS TICKET</h4>
            <form action="/api/kds/bump-ticket" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="ticketId">Ticket ID to Bump</label>
                <select id="ticketId" name="ticketId">
                  ${store.kdsTickets
                    .filter((t) => t.status !== 'BUMPED')
                    .map(
                      (t) =>
                        `<option value="${escapeHtml(t.ticketId)}">${escapeHtml(
                          t.ticketId,
                        )} (${escapeHtml(t.tableCode)} - Course ${t.courseNumber})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <button type="submit" class="btn-submit btn-bump">✓ BUMP COMPLETED TICKET</button>
            </form>
          </div>
        `;

        const html = renderPosDocumentHtml(
          'Panoptesh Kitchen KDS Station Board',
          kdsVNode,
          'kds',
          bumpFormsHtml,
        );
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 9. GET / and GET /pos — Touch POS Terminal screen (Default route)
      if ((pathname === '/' || pathname === '/pos') && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        const posVNode = h(TouchPosTerminalScreen, {
          terminalId: 'POS-TERM-01',
          tenantId,
          liveState: store,
        });

        const posFormsHtml = `
          <div class="rpc-form-card">
            <h4>Open / Update Check</h4>
            <form action="/api/pos/open-check" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="checkId">Check ID</label>
                <input id="checkId" name="checkId" value="CHK-${Date.now().toString(36).toUpperCase()}" />
              </div>
              <div class="form-group">
                <label for="tableCode">Table</label>
                <input id="tableCode" name="tableCode" value="Table 14 (Terrace)" />
              </div>
              <div class="form-group">
                <label for="covers">Covers</label>
                <input id="covers" name="covers" type="number" value="2" />
              </div>
              <div class="form-group">
                <label for="itemName">Item Name</label>
                <input id="itemName" name="itemName" value="Kuzu İncik (Lamb Shank)" />
              </div>
              <div class="form-group">
                <label for="unitPriceTry">Unit Price (TRY)</label>
                <input id="unitPriceTry" name="unitPriceTry" value="350.00" />
              </div>
              <button type="submit" class="btn-submit">+ Open / Add to Check</button>
            </form>
          </div>

          <div class="rpc-form-card">
            <h4>Fire Course to KDS</h4>
            <form action="/api/pos/fire-course" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="fireCheckId">Check ID</label>
                <select id="fireCheckId" name="checkId">
                  ${store.openChecks
                    .map(
                      (c) =>
                        `<option value="${escapeHtml(c.checkId)}">${escapeHtml(
                          c.checkId,
                        )} (${escapeHtml(c.tableCode)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="courseNumber">Course #</label>
                <select id="courseNumber" name="courseNumber">
                  <option value="1">1 - Starter</option>
                  <option value="2">2 - Main Course</option>
                  <option value="3">3 - Dessert</option>
                </select>
              </div>
              <div class="form-group">
                <label for="station">Kitchen Station</label>
                <input id="station" name="station" value="KDS-HOT-LINE" />
              </div>
              <button type="submit" class="btn-submit" style="background:#e11d48;">🔥 Fire Course to KDS</button>
            </form>
          </div>

          <div class="rpc-form-card">
            <h4>Settle Check</h4>
            <form action="/api/pos/settle-check" method="POST" data-rpc-form="true">
              <div class="form-group">
                <label for="settleCheckId">Check ID</label>
                <select id="settleCheckId" name="checkId">
                  ${store.openChecks
                    .filter((c) => !c.status.startsWith('SETTLED'))
                    .map(
                      (c) =>
                        `<option value="${escapeHtml(c.checkId)}">${escapeHtml(
                          c.checkId,
                        )} (${escapeHtml(c.tableCode)} - ${escapeHtml(c.totalTryFormatted)})</option>`,
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label for="settlementType">Settlement Tender</label>
                <select id="settlementType" name="settlementType">
                  <option value="ROOM_CHARGE">Room Charge Folio (Multi-VKN Waterfall)</option>
                  <option value="SETTLED_OKC_FISCAL">ÖKC GMP-3 Fiscal Receipt</option>
                </select>
              </div>
              <button type="submit" class="btn-submit" style="background:#059669;">💳 Settle Check</button>
            </form>
          </div>
        `;

        const html = renderPosDocumentHtml(
          'Panoptesh Touch POS Terminal',
          posVNode,
          'pos',
          posFormsHtml,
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
