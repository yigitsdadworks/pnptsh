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
import { randomUUID } from 'node:crypto';
import { URL } from 'node:url';
import {
  Money,
  Decimal,
  Quantity,
  toDecimal,
  allocateKurusWaterfall,
  StaffIamAuthenticator,
  verifySignedSessionToken,
  verifyActorSessionSignature,
  buildActorContextFromSessionPayload,
  PostgresStaffSessionStore,
  signBridgeEventPayload,
  can,
  type ActorContext,
} from '@panoptesh/kernel';
import { executeFefoLotPick, type InventoryLot } from '@panoptesh/domain';
import { buildGibEAdisyonUblXml } from '@panoptesh/connector-tr-statutory';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
  FacilityTopologyRepository,
  CorePmsOperationsRepository,
  ServiceTicketRepository,
  toDeterministicUuid,
  type TicketCategoryCode,
  type TicketPriorityCode,
  type TicketVisibilityScope,
  ensureSisterAppBaselineTx,
  loadPosKdsCanonicalStateAsync,
  insertBalancedFolioDoubleEntryTx,
  resolveBusinessDateTx,
  resolveActiveFolioWindowByRoomOrReservation,
  resolveStatutoryTaxRateTx,
  FolioResolutionError,
  recordAuditTrailEventTx,
  isPgConnectivityError,
  type PostgresPoolSqlDriver,
} from '@panoptesh/db';
import {
  h,
  Fragment,
  renderToHtml,
  renderHospitalityAssetHeadLinks,
  renderHospitalityExternalScriptTag,
  tryServeStaticUiAsset,
  type VNode,
} from '@panoptesh/ui';
import {
  TouchPosTerminalScreen,
  CoursePacedKdsScreen,
  getLivePosKdsStore,
  type LivePosCheck,
  type LivePosCheckItem,
  type LivePosSubCheck,
  type LivePosVoidCompEntry,
  type LivePosBomDepletionRecord,
  type LiveKdsTicket,
  type LiveKdsTicketItem,
  type PosCheckStatus,
} from './screens/PosAndKdsScreens.js';
import {
  TouchPosTerminalController,
  type PosPluItem,
  type PosOrderLine,
  type PosCustomerContext,
  type PosOutletContext,
  type PosTenderType,
  type SplitTenderItem,
  type SignedOfflineEscrowPayload,
} from './index.js';

void Fragment;

export const WINANSI_TR_ISO8859_9_DIFFERENCES =
  '/Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla 199 /Ccedilla 231 /ccedilla 214 /Odieresis 246 /odieresis 220 /Udieresis 252 /udieresis ]';

const TURKISH_ISO8859_9_OCTAL_MAP: Readonly<Record<string, string>> = {
  'Ğ': '\\320',
  'İ': '\\335',
  'Ş': '\\336',
  'ğ': '\\360',
  'ı': '\\375',
  'ş': '\\376',
  'Ç': '\\307',
  'ç': '\\347',
  'Ö': '\\326',
  'ö': '\\366',
  'Ü': '\\334',
  'ü': '\\374',
};

export function encodeTurkishWinAnsiPdfText(text: string): string {
  let out = '';
  for (const ch of text) {
    if (ch === '(' || ch === ')' || ch === '\\') {
      out += `\\${ch}`;
    } else if (TURKISH_ISO8859_9_OCTAL_MAP[ch]) {
      out += TURKISH_ISO8859_9_OCTAL_MAP[ch];
    } else {
      const code = ch.charCodeAt(0);
      out += code >= 32 && code <= 126 ? ch : ' ';
    }
  }
  return out;
}

const POS_SUPERVISOR_ROLES = new Set([
  'GENERAL_MANAGER',
  'D01_GENERAL_MANAGER',
  'FB_OUTLET_CAPTAIN',
  'D09_FB_DIRECTOR',
  'D09_FB_CAPTAIN',
  'FINANCIAL_CONTROLLER',
  'D16_FINANCIAL_CONTROLLER',
  'NIGHT_AUDITOR',
  'D05_NIGHT_AUDITOR',
  'FRONT_DESK_CASHIER',
  'D05_FRONT_OFFICE_CASHIER',
  'FNB_CASHIER',
]);

async function verifyPosSupervisorPinAsync(
  candidatePin: string,
  managerActorId?: string,
): Promise<{ authorized: boolean; verifiedActorId?: string }> {
  const trimmedPin = candidatePin.trim();
  if (!trimmedPin) {
    return { authorized: false };
  }
  if (managerActorId) {
    const member = StaffIamAuthenticator.getStaffDirectoryMember(managerActorId.trim());
    if (
      member &&
      member.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' &&
      (await StaffIamAuthenticator.verifyPinHashConstantTimeAsync(trimmedPin, member.pinSalt, member.pinHashHex))
    ) {
      return { authorized: true, verifiedActorId: member.actorId };
    }
    return { authorized: false };
  }
  for (const member of StaffIamAuthenticator.listRegisteredStaffDirectoryMembers()) {
    if (
      member.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' &&
      POS_SUPERVISOR_ROLES.has(member.roleCode) &&
      (await StaffIamAuthenticator.verifyPinHashConstantTimeAsync(trimmedPin, member.pinSalt, member.pinHashHex))
    ) {
      return { authorized: true, verifiedActorId: member.actorId };
    }
  }
  return { authorized: false };
}

export function buildFiscalAdisyonPdfBuffer(params: {
  checkId: string;
  tableCode: string;
  sellerVkn: string;
  totalFormatted: string;
  items: readonly LivePosCheckItem[];
  subChecks?: readonly LivePosSubCheck[] | undefined;
}): Buffer {
  const { checkId, tableCode, sellerVkn, totalFormatted, items, subChecks } = params;
  const headerText = encodeTurkishWinAnsiPdfText(
    `PANOPTESH HOTEL RESTAURANT - MALI ADISYON FISI (${checkId})`,
  );
  const metaText = encodeTurkishWinAnsiPdfText(
    `Masa: ${tableCode} | VKN: ${sellerVkn} | Toplam: ${totalFormatted} | OKC GMP-3`,
  );
  const itemSummary = encodeTurkishWinAnsiPdfText(
    items.length > 0
      ? items.map((it) => `${it.quantity}x ${it.name} (${it.grossTry})`).join(' | ')
      : 'Order Item',
  );
  const splitSummary = encodeTurkishWinAnsiPdfText(
    subChecks && subChecks.length > 0
      ? subChecks.map((s) => `${s.subCheckId}: ${s.amountTry} TRY`).join(' | ')
      : 'Zero-Residual Hamilton-Hare Kurus Waterfall Ready',
  );

  const streamLines = [
    'BT',
    '/F1 12 Tf',
    '48 780 Td',
    `(${headerText}) Tj`,
    '0 -20 Td',
    `(${metaText}) Tj`,
    '0 -20 Td',
    `(${itemSummary}) Tj`,
    '0 -20 Td',
    `(${splitSummary}) Tj`,
    'ET',
  ].join('\n');

  const preamble =
    [
      '%PDF-1.4',
      `% Panoptesh POS Fiscal Adisyon Document: ${encodeTurkishWinAnsiPdfText(checkId)}`,
      `% Seller VKN: ${encodeTurkishWinAnsiPdfText(sellerVkn)} | Table: ${encodeTurkishWinAnsiPdfText(tableCode)}`,
      '% Encoding: WINANSI_TR_ISO8859_9_DIFFERENCES',
    ].join('\n') + '\n';

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(streamLines, 'latin1')} >> stream\n${streamLines}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding 6 0 R >> endobj\n',
    `6 0 obj << /Type /Encoding /BaseEncoding /WinAnsiEncoding ${WINANSI_TR_ISO8859_9_DIFFERENCES} >> endobj\n`,
  ];

  let body = preamble;
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, 'latin1');
  const xrefTable =
    `xref\n0 7\n0000000000 65535 f \n` +
    offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const trailer = `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(body + xrefTable + trailer, 'latin1');
}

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
  requireAuth?: boolean | undefined;
  sessionHmacSecret?: string | undefined;
  bridgeHmacSecret?: string | undefined;
  escrowHmacSecret?: string | undefined;
  gmp3Host?: string | undefined;
  gmp3Port?: number | undefined;
  gmp3Transport?: import('@panoptesh/edge-lan-hardware-service').Gmp3DeviceTransport | undefined;
  pgDriver?: PostgresPoolSqlDriver | undefined;
  pgAdapter?: LivePostgresWriteThroughAdapter | undefined;
  enablePostgresWriteThrough?: boolean | undefined;
  onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

function resolvePosBomRecipeIngredients(
  _itemName: string,
): Array<{ skuCode: string; unit: string; qtyPerPortion: string }> {
  return [];
}

function parseCleanMoneyAmount(raw: unknown, fallback = '0.00'): Money {
  if (raw && typeof raw === 'object' && 'amount' in (raw as Record<string, unknown>)) {
    const cleanedObj = String((raw as Record<string, unknown>)['amount'] ?? fallback)
      .replace(/[^0-9.-]/g, '')
      .trim();
    return Money.from(cleanedObj || fallback, 'TRY');
  }
  const cleaned = String(raw ?? fallback)
    .replace(/[^0-9.-]/g, '')
    .trim();
  return Money.from(cleaned || fallback, 'TRY');
}

const SW_SCRIPT = `
const CACHE_NAME = 'panoptesh-pos-kds-v2';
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
  if (event.request.method === 'GET' && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached ||
        fetch(event.request).then((networkRes) => {
          if (networkRes.status === 200) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkRes;
        })
      )
    );
    return;
  }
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
<html lang="en" data-theme="dusk">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#161513" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  <title>${escapeHtml(title)}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  ${renderHospitalityAssetHeadLinks()}
  <style>
    body {
      background: var(--bg-canvas);
      color: var(--text-primary);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .top-nav {
      background: var(--surface-1);
      border-bottom: 1px solid var(--border-hairline);
      height: 52px;
      padding: 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 60;
    }
    .top-nav .brand {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 14px;
      color: var(--text-primary);
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1;
    }
    .top-nav .brand-title {
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .atelier-pos-3pane > .atelier-pos-pane {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    @media (max-width: 600px) {
      .top-nav { padding: 0 10px; gap: 8px; }
      .top-nav .brand { font-size: 12.5px; gap: 6px; }
      .top-nav .nav-link { padding: 4px 9px; font-size: 12px; }
    }
    .top-nav .nav-links {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      background: var(--surface-2);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-sm);
      flex-shrink: 0;
    }
    .top-nav .nav-link {
      color: var(--text-secondary);
      text-decoration: none;
      padding: 5px 12px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 12.5px;
    }
    .top-nav .nav-link.active {
      color: var(--text-inverse);
      background: var(--accent-primary);
    }
    main {
      flex: 1;
      padding: 14px 16px;
      max-width: 1600px;
      margin: 0 auto;
      width: 100%;
    }
    .pos-live-checks-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 12px;
    }
    .pos-main-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      gap: 16px;
      align-items: start;
    }
    .pos-menu-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .pos-menu-tile {
      min-height: 92px;
      padding: 12px;
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: left;
      cursor: pointer;
    }
    .pos-menu-tile:hover {
      background: var(--surface-2);
      border-color: var(--accent-primary-bd);
    }
    .pos-live-check-card {
      background: var(--surface-1);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-md);
      padding: 14px;
      min-width: 0;
    }
    @media (max-width: 1023px) {
      main { padding: 10px 12px 76px; }
      .pos-main-grid { grid-template-columns: 1fr; }
      .pos-menu-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  </style>
</head>
<body>
  <header class="top-nav">
    <div class="brand">
      <span class="neon-brand-dot" style="flex-shrink:0;"></span>
      <span class="brand-title">Main Outlet · POS</span>
      <span
        data-testid="fiscal-status-pill"
        style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:500;color:var(--text-secondary);white-space:nowrap;flex-shrink:0;"
      >
        <span class="neon-sync-dot"></span>
        <span>ÖKC Ready</span>
      </span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <nav class="nav-links" aria-label="Terminal Mode">
        <a href="/pos" class="nav-link ${activeRoute === 'pos' ? 'active' : ''}">POS</a>
        <a href="/kds" class="nav-link ${activeRoute === 'kds' ? 'active' : ''}">KDS</a>
      </nav>
      <button type="button" class="theme-toggle-btn" data-action="toggle-theme" data-testid="theme-toggle-btn" aria-label="Toggle light and dark theme" title="Switch Light / Dark Theme"><span class="theme-toggle-icon" aria-hidden="true">☀</span><span class="theme-toggle-label">Light</span></button>
    </div>
  </header>
  <main>
    ${renderedContent}
    ${activeRoute === 'pos' ? `
    <details class="neon-form-disclosure" data-testid="pos-dissatisfaction-panel" style="margin-top: 16px;">
      <summary>
        <span>Report Guest Dissatisfaction</span>
        <span style="font-size:12px;color:var(--text-muted);">F&amp;B Lead Escalation</span>
      </summary>
      <div class="neon-form-disclosure-body">
        <div
          data-pos-dissatisfaction-banner="true"
          role="status"
          style="display: none; margin-bottom: 10px; padding: 8px 12px; border-radius: var(--radius-sm); font-size: 12.5px; font-weight: 500;"
        ></div>
        <form data-pos-dissatisfaction-form="true" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:10px;">
          <div class="neon-field">
            <label for="pos-dissat-channel">Service Channel</label>
            <select id="pos-dissat-channel" name="isRoomService">
              <option value="false">Restaurant POS (Outlet)</option>
              <option value="true">Room Service (In-Room Dining)</option>
            </select>
          </div>
          <div class="neon-field">
            <label for="pos-dissat-dept">Target Department</label>
            <select id="pos-dissat-dept" name="targetDepartmentNo">
              <option value="9">F&amp;B Outlets</option>
              <option value="10">Culinary Kitchen</option>
            </select>
          </div>
          <div class="neon-field">
            <label for="pos-dissat-priority">Priority</label>
            <select id="pos-dissat-priority" name="priorityCode">
              <option value="HIGH">High (15m response)</option>
              <option value="CRITICAL_VIP">Critical VIP (5m response)</option>
            </select>
          </div>
          <div class="neon-field">
            <label for="pos-dissat-guest">Guest Name / Room / Table</label>
            <input id="pos-dissat-guest" name="guestName" type="text" placeholder="Guest name or table/room" />
          </div>
          <div class="neon-field" style="grid-column: 1 / -1;">
            <label for="pos-dissat-subject">Subject</label>
            <input id="pos-dissat-subject" name="subject" type="text" required placeholder="Brief summary of guest feedback" />
          </div>
          <div class="neon-field" style="grid-column: 1 / -1;">
            <label for="pos-dissat-desc">Description / Incident Details *</label>
            <textarea
              id="pos-dissat-desc"
              name="descriptionText"
              required
              rows="2"
              placeholder="Describe dish/service issue, guest sentiment, and immediate table action taken..."
              style="background: var(--bg-subtle); border: 1px solid var(--border-hairline); color: var(--text-primary); padding: 0.45rem 0.6rem; border-radius: 6px; font-size: 0.85rem; font-family: inherit;"
            ></textarea>
          </div>
          <div style="grid-column: 1 / -1;">
            <button type="submit" class="btn-submit neon-btn-primary" data-testid="pos-dissatisfaction-submit-btn">
              Escalate to F&amp;B Lead
            </button>
          </div>
        </form>
      </div>
    </details>
    ` : ''}
    <details class="inspector-drawer" data-testid="pos-kds-inspector-drawer" style="display:none;">
      <summary class="inspector-drawer-summary">
        <span>POS / KDS Raw RPC Test Harness &amp; Payload Inspector (Click to Expand)</span>
        <span class="badge font-mono">LIVE RPC ENDPOINTS</span>
      </summary>
      <div class="interactive-forms-section">
        <div class="forms-header">
          <h3>Interactive Workstation Actions (data-rpc-form)</h3>
          <span class="badge badge-blue">Direct Dispatch</span>
        </div>
        <div class="forms-grid">
          ${formsHtml}
        </div>
      </div>
    </details>
  </main>
  <script>
    document.addEventListener('click', (ev) => {
      const catBtn = ev.target && ev.target.closest ? ev.target.closest('[data-pos-category]') : null;
      if (catBtn) {
        const chosenCat = catBtn.getAttribute('data-pos-category') || 'All';
        document.querySelectorAll('[data-pos-category]').forEach((chip) => {
          const active = chip.getAttribute('data-pos-category') === chosenCat;
          chip.classList.toggle('is-active', active);
          chip.style.background = active ? 'var(--accent-primary-bg)' : 'var(--surface-2)';
          chip.style.color = active ? 'var(--accent-primary)' : 'var(--text-secondary)';
          chip.style.borderColor = active ? 'var(--accent-primary-bd)' : 'var(--border-hairline)';
          chip.style.fontWeight = active ? '600' : '500';
        });
        document.querySelectorAll('[data-testid^="pos-menu-item-"]').forEach((tile) => {
          const tileCat = tile.getAttribute('data-category') || '';
          const match = chosenCat === 'All' || tileCat.toLowerCase().includes(chosenCat.toLowerCase()) || (chosenCat === 'Thermal Café' && tileCat.toLowerCase().includes('bev'));
          tile.style.display = match ? '' : 'none';
        });
        return;
      }

      const kdsStBtn = ev.target && ev.target.closest ? ev.target.closest('[data-kds-station]') : null;
      if (kdsStBtn) {
        const chosenSt = kdsStBtn.getAttribute('data-kds-station') || 'All Stations';
        document.querySelectorAll('[data-kds-station]').forEach((b) => {
          const isAct = b.getAttribute('data-kds-station') === chosenSt;
          b.classList.toggle('badge-blue', isAct);
          b.classList.toggle('is-active', isAct);
        });
        document.querySelectorAll('[data-testid^="kds-ticket-"]').forEach((card) => {
          const tags = (card.getAttribute('data-ticket-stations') || '').toUpperCase();
          const show =
            chosenSt === 'All Stations' ||
            (chosenSt === 'Hot Grill' && (tags.includes('HOT') || tags.includes('GRILL'))) ||
            (chosenSt === 'Cold Garde Manger' && (tags.includes('COLD') || tags.includes('GARDE') || tags.includes('SALAD'))) ||
            (chosenSt === 'Pastry & Thermal Bar' && (tags.includes('PASTRY') || tags.includes('BAR') || tags.includes('CAFE')));
          card.style.display = show ? '' : 'none';
        });
        return;
      }

      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-pos-mobile-tab]') : null;
      if (!btn) return;
      const tab = btn.getAttribute('data-pos-mobile-tab');
      const grid = document.querySelector('.atelier-pos-3pane');
      if (grid && tab) {
        grid.setAttribute('data-mobile-tab', tab);
        document.querySelectorAll('[data-pos-mobile-tab]').forEach((b) => {
          b.classList.toggle('is-active', b.getAttribute('data-pos-mobile-tab') === tab);
        });
      }
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('SW registration failed:', err));
      });
    }
    (function() {
      document.addEventListener('click', function(ev) {
        var target = ev.target;
        if (!target || typeof target.closest !== 'function') return;

        var modPill = target.closest('[data-testid^="pos-modifier-pill-"]');
        if (modPill) {
          ev.preventDefault();
          var curSelected = modPill.getAttribute('data-selected') === 'true';
          var nextSelected = !curSelected;
          modPill.setAttribute('data-selected', nextSelected ? 'true' : 'false');
          if (modPill.classList) {
            if (nextSelected) {
              modPill.classList.add('active');
            } else {
              modPill.classList.remove('active');
            }
          }
          return;
        }

        var tblEl = target.closest('[data-table-select]');
        if (tblEl && !target.closest('button[data-action]') && !target.closest('a[href]')) {
          var tableCode = tblEl.getAttribute('data-table-code') || tblEl.getAttribute('data-table-select') || '';
          var checkId = tblEl.getAttribute('data-check-id') || '';
          var covers = tblEl.getAttribute('data-covers') || '4';
          var badgeEl = document.querySelector('[data-testid="active-table-badge"]');
          if (badgeEl) {
            badgeEl.textContent = tableCode + ' • ' + covers + ' Covers';
          }
          var metaEl = document.querySelector('[data-testid="pos-active-check-meta"]');
          if (metaEl) {
            metaEl.textContent = checkId + ' · ' + tableCode + ' · Seller VKN: VKN_HOTEL_OPCO_01';
          }
          var targetActionSelectors = [
            '[data-action="pos-add-item"]',
            '[data-action="pos-fire-course"]',
            '[data-action="pos-settle-check"]',
            '[data-action="pos-split-check"]',
            '[data-testid="pos-manager-void-btn"]',
            '[data-testid="nfc-charge-folio-btn"]',
            '[data-testid="pos-print-fiscal-btn"]',
            '[data-testid="simulate-wristband-tap-btn"]'
          ].join(', ');
          var boundBtns = document.querySelectorAll(targetActionSelectors);
          boundBtns.forEach(function(btn) {
            btn.setAttribute('data-check-id', checkId);
            btn.setAttribute('data-table-code', tableCode);
          });
          var pdfBtn = document.querySelector('[data-testid="pos-download-adisyon-pdf-btn"]');
          if (pdfBtn) {
            pdfBtn.setAttribute('href', '/api/pos/adisyon-pdf?checkId=' + encodeURIComponent(checkId));
          }
          fetch('/api/pos/live-state')
            .then(function(r) { return r.json(); })
            .then(function(storeData) {
              var openChecks = (storeData && storeData.openChecks) || [];
              var selectedChk = openChecks.find(function(c) { return c.checkId === checkId; });
              if (selectedChk) {
                var linesListEl = document.querySelector('.check-lines-list');
                if (linesListEl && Array.isArray(selectedChk.items)) {
                  linesListEl.innerHTML = selectedChk.items.map(function(it, idx) {
                    var seatLabel = it.seatNumber ? ('Seat ' + it.seatNumber) : ('Seat ' + ((idx % (selectedChk.covers || 4)) + 1));
                    var modSuffix = (Array.isArray(it.modifiers) && it.modifiers.length > 0) ? (' · [' + it.modifiers.join(', ') + ']') : '';
                    return '<div data-testid="pos-check-line-' + idx + '" class="check-line-item">' +
                      '<div data-testid="check-line-' + (it.lineId || ('L-' + idx)) + '" class="flex items-center justify-between w-full gap-2">' +
                        '<div class="flex items-center gap-2">' +
                          '<span class="line-qty badge badge-blue font-mono">' + (it.quantity || 1) + 'x</span>' +
                          '<div class="line-details flex flex-col">' +
                            '<span class="line-name font-semibold text-slate-100">' + it.name + '</span>' +
                            '<span class="line-tax-cat text-xs text-slate-400 font-mono">' +
                              (it.code || ('PLU-10' + (idx + 1))) + ' · KDV %' + (it.kdvPercent || 10) + ' · ' + seatLabel + modSuffix +
                            '</span>' +
                          '</div>' +
                        '</div>' +
                        '<div class="line-gross font-mono font-bold text-slate-100">' + (it.grossTry || (it.unitPriceTry + ' TRY')) + '</div>' +
                      '</div>' +
                    '</div>';
                  }).join('');
                }
                var totalEl = document.querySelector('[data-testid="pos-check-total"]');
                if (totalEl && selectedChk.totalTryFormatted) {
                  totalEl.textContent = selectedChk.totalTryFormatted;
                }
                var subListEl = document.querySelector('[data-testid="pos-split-subchecks-list"]');
                if (subListEl && Array.isArray(selectedChk.subChecks) && selectedChk.subChecks.length > 0) {
                  subListEl.innerHTML = selectedChk.subChecks.map(function(sub) {
                    return '<div data-testid="pos-subcheck-' + sub.subCheckId + '" class="flex items-center justify-between text-xs font-mono p-2 rounded border" style="background: var(--bg-surface); border-color: var(--border-hairline);">' +
                      '<span style="color:var(--text-secondary);font-weight:600;">' + sub.subCheckId + ' (' + (sub.seatLabel || ('Seat ' + sub.shareIndex)) + ')</span>' +
                      '<span style="color:var(--text-primary);font-weight:700;">' + sub.amountTry + ' TRY</span>' +
                    '</div>';
                  }).join('');
                }
              }
            })
            .catch(function() {});
          if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
            window.PanopteshUI.toast('Active Floor Table Selected', checkId + ' (' + tableCode + ') loaded into POS workstation.', 'info');
          }
          return;
        }

        var splitBtn = target.closest('[data-action="pos-split-check"], [data-testid="pos-split-by-seat-btn"], [data-testid="pos-split-equal-btn"], [data-testid="split-by-seat-btn"], [data-testid="split-by-item-btn"]');
        if (splitBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var chkId = splitBtn.getAttribute('data-check-id') || '';
          var mode = splitBtn.getAttribute('data-split-mode') || 'EQUAL_N_WAYS';
          var selectEl = document.querySelector('[data-testid="pos-split-count-select"]');
          var countVal = (selectEl && selectEl.value) ? parseInt(String(selectEl.value), 10) : (parseInt(String(splitBtn.getAttribute('data-split-count') || '3'), 10) || 3);

          fetch('/api/pos/split-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              checkId: chkId,
              splitMode: mode,
              splitCount: countVal
            })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && Array.isArray(data.subChecks)) {
              var listEl = document.querySelector('[data-testid="pos-split-subchecks-list"]');
              if (listEl) {
                listEl.innerHTML = data.subChecks.map(function(sub) {
                  return '<div data-testid="pos-subcheck-' + sub.subCheckId + '" class="flex items-center justify-between text-xs font-mono p-2 rounded border" style="background: var(--bg-surface); border-color: var(--border-hairline);">' +
                    '<span style="color:var(--text-secondary);font-weight:600;">' + sub.subCheckId + ' (Seat ' + sub.shareIndex + ')</span>' +
                    '<span style="color:var(--text-primary);font-weight:700;">' + sub.amountTry + ' TRY</span>' +
                  '</div>';
                }).join('');
              }
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast(
                  'Check Split Verified',
                  data.checkId + ' split (' + data.splitMode + ') into ' + data.subChecks.length + ' sub-checks totaling ' + data.originalTotalTry + ' TRY.',
                  'success'
                );
              }
            }
          })
          .catch(function() {});
          return;
        }

        var voidBtn = target.closest('[data-testid="pos-manager-void-btn"], [data-action="pos-void-or-comp-item"]');
        if (voidBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var vChkId = voidBtn.getAttribute('data-check-id') || '';
          var vItemCode = voidBtn.getAttribute('data-item-code') || 'PLU-101';
          var vItemName = voidBtn.getAttribute('data-item-name') || 'Menu Item';
          var vAmountTry = voidBtn.getAttribute('data-amount-try') || '0.00';
          var opSelect = document.querySelector('[data-testid="pos-void-operation-select"]');
          var pinInput = document.querySelector('[data-testid="pos-manager-pin-input"]');
          var reasonInput = document.querySelector('[data-testid="pos-void-reason-input"]');
          var seatSelect = document.querySelector('[data-testid="pos-seat-select"]');

          var opVal = (opSelect && opSelect.value) || 'MANAGER_VOID';
          var pinVal = pinInput ? pinInput.value : '';
          var reasonVal = (reasonInput && reasonInput.value) || 'VIP_COMP_OR_KITCHEN_REFIRE';
          var seatVal = (seatSelect && seatSelect.value) ? parseInt(String(seatSelect.value), 10) : 1;

          var activeModifierEls = document.querySelectorAll('[data-testid^="pos-modifier-pill-"][data-selected="true"]');
          var selectedMods = [];
          if (activeModifierEls && activeModifierEls.length > 0) {
            activeModifierEls.forEach(function(el) {
              var m = el.getAttribute('data-modifier') || (el.textContent || '').trim();
              if (m) selectedMods.push(m);
            });
          }

          fetch('/api/pos/void-or-comp-item', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              checkId: vChkId,
              itemCode: vItemCode,
              itemName: vItemName,
              amountTry: vAmountTry,
              operation: opVal,
              managerPin: pinVal,
              reasonCode: reasonVal,
              seatNumber: seatVal,
              modifiers: selectedMods
            })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              var totalEl = document.querySelector('[data-testid="pos-check-total"]');
              if (totalEl && data.newCheckTotalTry) {
                totalEl.textContent = data.newCheckTotalTry + ' TRY';
              }
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast(
                  'Manager Void / VIP Comp Recorded',
                  data.operation + ' (-' + data.deductedTry + ' TRY) applied to ' + data.checkId + '. New Total: ' + data.newCheckTotalTry + ' TRY.',
                  'success'
                );
              }
            } else if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast(
                'Supervisor Authorization Failed',
                (data && (data.message || data.error)) || 'Invalid supervisor PIN',
                'error'
              );
            }
          })
          .catch(function() {});
        }
      }, true);

      var dissatForm = document.querySelector('[data-pos-dissatisfaction-form="true"]');
      if (dissatForm) {
        dissatForm.addEventListener('submit', async function(ev) {
          ev.preventDefault();
          var banner = document.querySelector('[data-pos-dissatisfaction-banner="true"]');
          var submitBtn = dissatForm.querySelector('[data-testid="pos-dissatisfaction-submit-btn"]');
          var fd = new FormData(dissatForm);
          var payload = {
            isRoomService: String(fd.get('isRoomService')) === 'true',
            targetDepartmentNo: Number(fd.get('targetDepartmentNo') || 9),
            priorityCode: String(fd.get('priorityCode') || 'HIGH'),
            guestName: String(fd.get('guestName') || '').trim() || undefined,
            subject: String(fd.get('subject') || '').trim(),
            descriptionText: String(fd.get('descriptionText') || '').trim()
          };
          if (submitBtn) submitBtn.disabled = true;
          try {
            var resp = await fetch('/api/pos/report-dissatisfaction', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            var data = await resp.json().catch(function() { return {}; });
            if (!resp.ok || !data.ok) {
              if (banner) {
                banner.style.display = 'block';
                banner.style.background = 'var(--status-alert-bg)';
                banner.style.border = '1px solid var(--status-danger)';
                banner.style.color = 'var(--status-alert-text)';
                banner.textContent = 'Escalation Failed (' + resp.status + '): ' + ((data && (data.message || data.error)) || resp.statusText);
              }
              return;
            }
            var createdNo = (data.ticket && data.ticket.ticket_no) || 'CREATED';
            if (banner) {
              banner.style.display = 'block';
              banner.style.background = 'var(--status-ready-bg)';
              banner.style.border = '1px solid var(--status-ok)';
              banner.style.color = 'var(--status-ready-text)';
              banner.textContent = 'Confirmed (F&B Lead Only): Escalation ticket ' + createdNo + ' routed to Dept ' + payload.targetDepartmentNo + '.';
            }
            dissatForm.reset();
            if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('F&B Lead Escalation Logged', 'Ticket ' + createdNo + ' created (DEPT_LEAD_ONLY).', 'success');
            }
          } catch (err) {
            if (banner) {
              banner.style.display = 'block';
              banner.style.background = 'var(--status-alert-bg)';
              banner.style.border = '1px solid var(--status-danger)';
              banner.style.color = 'var(--status-alert-text)';
              banner.textContent = 'Network error submitting dissatisfaction report: ' + String(err);
            }
          } finally {
            if (submitBtn) submitBtn.disabled = false;
          }
        });
      }
    })();
  </script>
  ${renderHospitalityExternalScriptTag('pos-kds')}
</body>
</html>`;
}

export function createPosKdsTerminalServer(options?: PosKdsServerOptions): PosKdsTerminalServer {
  const tenantId = options?.tenantId ?? 'default';
  let currentPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];
  const touchPosController = new TouchPosTerminalController('POS-TERM-01', {
    hmacSecret: options?.escrowHmacSecret,
    gmp3Host: options?.gmp3Host,
    gmp3Port: options?.gmp3Port,
    gmp3Transport: options?.gmp3Transport,
  });
  const pgPersistenceEnabled = options?.enablePostgresWriteThrough !== false;
  const pgDriver: PostgresPoolSqlDriver | undefined = pgPersistenceEnabled
    ? (options?.pgDriver ?? getSharedPostgresPoolDriver())
    : undefined;
  const pgWriteThrough =
    options?.pgAdapter ??
    (pgPersistenceEnabled && !options?.pgDriver ? new LivePostgresWriteThroughAdapter() : undefined);

  let pgHydratedOnce = false;
  let pgHydratePromise: Promise<void> | null = null;

  async function ensurePosHydratedFromPostgres(): Promise<void> {
    if (!pgDriver) return;
    if (!pgHydratePromise) {
      pgHydratePromise = (async () => {
        const store = getLivePosKdsStore(tenantId);
        const [canonical, topo, posCatalog] = await Promise.all([
          loadPosKdsCanonicalStateAsync(pgDriver, tenantId).catch(() => ({ openChecks: [] })),
          new FacilityTopologyRepository(pgDriver).getFullTopologySnapshot(tenantId).catch(() => null),
          new CorePmsOperationsRepository(pgDriver).listPosMenuAndTables(tenantId).catch(() => ({ menuItems: [], diningTables: [] })),
        ]);
        if (topo && topo.units.length > 0) {
          (store as unknown as Record<string, unknown>)['livePgUnits'] = topo.units.map((u) => ({
            unitId: u.unit_id,
            unitNumber: u.unit_number,
            blockName: u.block_name,
            occupancyStatus: u.fo_occupancy_status,
          }));
        }
        (store as unknown as Record<string, unknown>)['livePgMenuItems'] = posCatalog.menuItems;
        (store as unknown as Record<string, unknown>)['livePgDiningTables'] = posCatalog.diningTables;
        if (canonical.openChecks.length > 0) {
          for (const row of canonical.openChecks) {
            const exists = store.openChecks.some((c) => c.checkId === row.checkId);
            if (!exists) {
              const hydratedCheck: LivePosCheck = {
                checkId: row.checkId,
                tableCode: row.tableCode,
                outletCode: row.outletCode,
                sellerVkn: row.sellerVkn,
                covers: row.guestCoverCount,
                status:
                  row.settlementTender === 'SETTLED_ROOM_CHARGE'
                    ? 'SETTLED_ROOM_CHARGE'
                    : row.settlementTender === 'SETTLED_OKC_CARD' ||
                        row.settlementTender === 'SETTLED_OKC_FISCAL'
                      ? 'SETTLED_OKC_FISCAL'
                      : 'OPEN',
                items: row.items.map((it) => ({
                  lineId: it.lineId,
                  code: it.code,
                  name: it.name,
                  quantity: it.quantity,
                  unitPriceTry: it.unitPriceTry,
                  grossTry: it.grossTry,
                  kdvPercent: it.kdvPercent,
                })),
                totalTry: row.totalTry,
                totalTryFormatted: `${row.totalTry} TRY`,
              };
              store.openChecks.push(hydratedCheck);
            }
          }
          store.checks = store.openChecks;
        }
        pgHydratedOnce = true;
      })().finally(() => {
        pgHydratePromise = null;
      });
    }
    await pgHydratePromise;
  }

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
      const rawPayload = JSON.stringify(event);
      const bridgeSecret =
        options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
      const sigHeaders: Record<string, string> = bridgeSecret
        ? { 'x-panoptesh-bridge-signature': signBridgeEventPayload(rawPayload, bridgeSecret) }
        : {};
      await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...sigHeaders,
        },
        body: rawPayload,
      }).catch(() => {});
    }
  }

  const pgSessionStore = new PostgresStaffSessionStore(pgDriver ?? getSharedPostgresPoolDriver());
  const resolveAllowedCorsOrigin = (req: IncomingMessage): string | null => {
    const origin = req.headers.origin;
    if (!origin || typeof origin !== 'string') return null;
    const configured = process.env['PANOPTESH_ALLOWED_ORIGINS']
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = new Set<string>(
      configured && configured.length > 0
        ? configured
        : [
            'http://127.0.0.1:4100',
            'http://127.0.0.1:4101',
            'http://127.0.0.1:4102',
            'http://127.0.0.1:4103',
            'http://localhost:4100',
            'http://localhost:4101',
            'http://localhost:4102',
            'http://localhost:4103',
          ],
    );
    if (req.headers.host) {
      allowed.add(`http://${req.headers.host}`);
      allowed.add(`https://${req.headers.host}`);
    }
    return allowed.has(origin) ? origin : null;
  };

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const corsOrigin = resolveAllowedCorsOrigin(req);
      if (corsOrigin) {
        res.setHeader('Access-Control-Allow-Origin', corsOrigin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Session-Token, X-Actor-Context, X-Actor-Signature',
      );
      if ((req.method ?? 'GET').toUpperCase() === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;
      const method = (req.method ?? 'GET').toUpperCase();

      if (tryServeStaticUiAsset(req, res, pathname, 'pos-kds')) {
        return;
      }

      // Mandatory Session Auth + 192-bit ABAC RBAC Gate across all /api/* endpoints
      let authenticatedActor: ActorContext | null = null;
      if (pathname.startsWith('/api/')) {
        const sessionSecret =
          options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
        let authFailReason = 'MISSING_OR_INVALID_SESSION_TOKEN';

        const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
        const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
        if (actorCtxHdr) {
          if (actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
            try {
              const parsed = JSON.parse(actorCtxHdr) as ActorContext;
              if (parsed && typeof parsed.id === 'string') {
                authenticatedActor = parsed;
              }
            } catch {
              authFailReason = 'INVALID_ACTOR_HEADER';
            }
          } else {
            authFailReason = 'INVALID_ACTOR_SIGNATURE';
          }
        } else {
          const rawCookie = String(req.headers['cookie'] ?? '');
          const cookieMatch = rawCookie.match(/panoptesh_session=([^;\s]+)/);
          const sessionCandidate =
            (typeof req.headers['x-session-token'] === 'string' && req.headers['x-session-token']) ||
            (typeof req.headers['authorization'] === 'string'
              ? req.headers['authorization'].replace(/^Bearer\s+/i, '').trim()
              : '') ||
            (cookieMatch ? `panoptesh_session=${cookieMatch[1]}` : '');
          const authRes = verifySignedSessionToken(sessionCandidate, sessionSecret);
          if (authRes.valid && authRes.payload) {
            const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
            if (revoked) {
              authFailReason = 'SESSION_REVOKED';
            } else {
              const actorId = String(authRes.payload['actorId'] ?? '');
              const member = actorId ? StaffIamAuthenticator.getStaffDirectoryMember(actorId) : undefined;
              authenticatedActor = buildActorContextFromSessionPayload(authRes.payload, member);
            }
          } else if (authRes.reason) {
            authFailReason = authRes.reason;
          }
        }

        if (!authenticatedActor) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED',
              reason: authFailReason,
            }),
          );
          return;
        }

        const requiredActionKey =
          pathname === '/api/pos/report-dissatisfaction'
            ? 'SERVICE_TICKET_CREATE'
            : pathname === '/api/pos/live-state' ||
                pathname === '/api/pos/adisyon-pdf' ||
                pathname === '/api/bridge/events'
              ? 'FB_KDS_READ'
              : 'FNB_ORDER_BILL';
        const abacDecision = can(authenticatedActor, requiredActionKey);
        if (!abacDecision.allowed) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: abacDecision.reason,
              requiredAction: requiredActionKey,
            }),
          );
          return;
        }
      }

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

      if (pgDriver && pathname !== '/api/bridge/configure' && pathname !== '/api/bridge/events') {
        await ensurePosHydratedFromPostgres();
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

      // 3b. POS / Room Service Guest Dissatisfaction Escalation Ticket (DEPT_LEAD_ONLY -> Dept 9 / Dept 10)
      if (pathname === '/api/pos/report-dissatisfaction' && method === 'POST') {
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const ticketRepo = new ServiceTicketRepository(driver);
        const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
        if (!authenticatedActor) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }));
          return;
        }
        const actorId = authenticatedActor.id;
        const actorRole = authenticatedActor.roleCode;
        const staffRes = await driver.withTenantTransaction(tenantUuid, async (client) => {
          const found = await client.query<{
            user_id: string;
            department_no: number;
            privilege_tier: number;
            supervised_dept_nos: number[] | null;
          }>(
            `SELECT user_id, department_no, privilege_tier, supervised_dept_nos
             FROM public.iam_staff_user
             WHERE tenant_id = $1::uuid AND is_active = true
               AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
             LIMIT 1`,
            [tenantUuid, actorId],
          );
          return found.rows[0] ?? null;
        });
        if (!staffRes) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_STAFF_ACCOUNT' }));
          return;
        }
        const tier = (staffRes.privilege_tier === 40 || staffRes.privilege_tier === 30 || staffRes.privilege_tier === 20 ? staffRes.privilege_tier : 10) as 10 | 20 | 30 | 40;
        const requestedTargetDept = Number(body['targetDepartmentNo']);
        const lockedTargetDept = requestedTargetDept === 10 ? 10 : 9;
        const ticket = await ticketRepo.createTicket(
          {
            tenantId,
            actorUserUuid: staffRes.user_id,
            actorRoleCode: actorRole,
            actorKind: 'STAFF',
            departmentNo: staffRes.department_no || 9,
            privilegeTier: tier,
            supervisedDeptNos: Array.isArray(staffRes.supervised_dept_nos)
              ? staffRes.supervised_dept_nos
              : authenticatedActor.supervisedDeptNos,
            isYmmAuditor: Boolean(authenticatedActor.isReadonlyYmmAuditor),
          },
          {
            inboundChannel: body['isRoomService'] ? 'ROOM_SERVICE' : 'RESTAURANT_POS',
            callerName: typeof body['guestName'] === 'string' ? body['guestName'] : undefined,
            categoryCode: 'FNB_DISSATISFACTION' as TicketCategoryCode,
            priorityCode: (typeof body['priorityCode'] === 'string' ? body['priorityCode'] : 'HIGH') as TicketPriorityCode,
            subject: String(body['subject'] || 'Restaurant / Room Service Dissatisfaction Report'),
            descriptionText: String(body['descriptionText'] || body['notes'] || 'Guest dissatisfaction reported from POS'),
            targetDepartmentNo: lockedTargetDept,
            visibilityScope: 'DEPT_LEAD_ONLY' as TicketVisibilityScope,
          },
        );
        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket }));
        return;
      }

      // 4. POS Open Check API
      if (pathname === '/api/pos/open-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || `CHK-${Date.now().toString(36).toUpperCase()}`);
        const tableCode = String(body['tableCode'] || '');
        const outletCode = String(body['outletCode'] || 'OUTLET_FNB_BAR_01');
        const sellerVkn = String(body['sellerVkn'] || 'VKN_HOTEL_OPCO_01');
        const covers =
          typeof body['covers'] === 'number'
            ? body['covers']
            : parseInt(String(body['covers'] ?? '2'), 10) || 2;
        const itemQty =
          typeof body['quantity'] === 'number'
            ? body['quantity']
            : parseInt(String(body['quantity'] ?? '1'), 10) || 1;
        const seatNumber =
          typeof body['seatNumber'] === 'number'
            ? body['seatNumber']
            : body['seatNumber'] !== undefined
              ? parseInt(String(body['seatNumber']), 10) || 1
              : undefined;
        const modifiers: string[] | undefined = Array.isArray(body['modifiers'])
          ? (body['modifiers'] as unknown[]).map((m) => String(m))
          : typeof body['modifiers'] === 'string' && body['modifiers'].trim()
            ? String(body['modifiers'])
                .split(',')
                .map((m) => m.trim())
                .filter(Boolean)
            : undefined;

        const rawKdvCandidate =
          body['kdvRatePercent'] ?? body['kdvPercent'] ?? (body['isAlcoholicBeverage'] === true || body['isAlcoholic'] === true ? 20 : 10);
        const parsedKdv = typeof rawKdvCandidate === 'number' ? rawKdvCandidate : parseInt(String(rawKdvCandidate), 10);
        const isAlcoholic =
          body['isAlcoholicBeverage'] === true ||
          body['isAlcoholic'] === true ||
          body['isAlcoholicBeverage'] === 'true' ||
          body['isAlcoholic'] === 'true' ||
          String(body['itemName'] ?? '').toLowerCase().includes('rakı') ||
          String(body['itemName'] ?? '').toLowerCase().includes('raki') ||
          String(body['itemName'] ?? '').toLowerCase().includes('tapdk');

        const shouldValidatePlu =
          body['guestCompletedMonths'] !== undefined ||
          body['guestAgeYears'] !== undefined ||
          body['isAlcoholicBeverage'] !== undefined ||
          body['isAlcoholFreeZone'] !== undefined ||
          body['isProhibitedAlcoholZone'] !== undefined ||
          body['isTapdkAlcoholLicensed'] !== undefined ||
          body['kdvRatePercent'] !== undefined ||
          body['taxCategory'] !== undefined;

        if (shouldValidatePlu) {
          const posController = new TouchPosTerminalController('POS-TERM-01');
          const cleanPriceForPlu =
            String(body['unitPriceTry'] || '0.00')
              .replace(/[^0-9.-]/g, '')
              .trim() || '0.00';
          const effectiveKdv = (isNaN(parsedKdv) ? (isAlcoholic ? 20 : 10) : parsedKdv) as 1 | 10 | 20;
          const taxCat = (body['taxCategory'] ||
            (isAlcoholic || effectiveKdv === 20
              ? 'ALCOHOLIC_BEVERAGE_20'
              : effectiveKdv === 1
                ? 'STAPLE_RETAIL_1'
                : 'FOOD_NON_ALCOHOLIC_10')) as PosPluItem['taxCategory'];
          const pluItem: PosPluItem = {
            pluId: String(body['itemCode'] || body['pluId'] || 'PLU-CHECK-ITEM'),
            code: String(body['itemCode'] || 'PLU-101'),
            name: String(body['itemName'] || 'POS Menu Item'),
            unitPrice: Money.from(cleanPriceForPlu, 'TRY'),
            taxCategory: taxCat,
            kdvPercent: effectiveKdv,
            isAlcoholic,
            sellerVkn,
            departmentCode: isAlcoholic ? 3 : 2,
          };
          const guestCompletedMonths =
            body['guestCompletedMonths'] !== undefined
              ? Number(body['guestCompletedMonths'])
              : undefined;
          const guestAgeYears =
            body['guestAgeYears'] !== undefined ? Number(body['guestAgeYears']) : undefined;
          const customerCtx: PosCustomerContext = {
            customerType: 'HOTEL_GUEST',
            ...(guestCompletedMonths !== undefined && !isNaN(guestCompletedMonths)
              ? { guestCompletedMonths }
              : {}),
            ...(guestAgeYears !== undefined && !isNaN(guestAgeYears) ? { guestAgeYears } : {}),
          };
          const isAlcoholFreeZone =
            body['isAlcoholFreeZone'] === true ||
            body['isAlcoholFreeZone'] === 'true' ||
            body['isProhibitedAlcoholZone'] === true ||
            body['isProhibitedAlcoholZone'] === 'true';
          const isTapdkAlcoholLicensed =
            body['isTapdkAlcoholLicensed'] !== undefined
              ? Boolean(body['isTapdkAlcoholLicensed'] !== false && body['isTapdkAlcoholLicensed'] !== 'false')
              : !isAlcoholFreeZone;
          const outletCtx: PosOutletContext = {
            outletId: outletCode,
            outletName: outletCode,
            sellerVkn,
            sellerTitle: 'Hotel Operator Entity',
            isTapdkAlcoholLicensed,
            isProhibitedAlcoholZone: isAlcoholFreeZone,
          };

          try {
            posController.validatePluOrderLine(pluItem, itemQty, customerCtx, outletCtx);
          } catch (validationErr: unknown) {
            const errMessage =
              validationErr instanceof Error ? validationErr.message : String(validationErr);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: errMessage.includes('TAPDK')
                  ? 'TAPDK_ALCOHOL_GUARD_REJECTED'
                  : 'PLU_STATUTORY_KDV_VALIDATION_FAILED',
                message: errMessage,
              }),
            );
            return;
          }
        }

        let items: LivePosCheckItem[] = Array.isArray(body['items'])
          ? (body['items'] as LivePosCheckItem[])
          : [];
        if (items.length === 0 && body['itemName']) {
          const cleanUnitPrice =
            String(body['unitPriceTry'] || '0.00')
              .replace(/[^0-9.-]/g, '')
              .trim() || '0.00';
          const lineMoney = Money.from(cleanUnitPrice, 'TRY').multiply(itemQty);
          const kdvVal = !isNaN(parsedKdv) && (parsedKdv === 1 || parsedKdv === 10 || parsedKdv === 20)
            ? parsedKdv
            : isAlcoholic
              ? 20
              : 10;
          items = [
            {
              lineId: `L-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              ...(body['itemCode'] ? { code: String(body['itemCode']) } : {}),
              name: String(body['itemName']),
              quantity: itemQty,
              unitPriceTry: cleanUnitPrice,
              grossTry: lineMoney.format(),
              kdvPercent: kdvVal,
              ...(seatNumber !== undefined ? { seatNumber } : {}),
              ...(modifiers && modifiers.length > 0 ? { modifiers } : {}),
            },
          ];
        }

        const computeCheckTotalMoney = (
          checkItems: readonly LivePosCheckItem[],
          voidEntries: readonly LivePosVoidCompEntry[] | undefined,
          fallbackFormatted: string,
        ): Money => {
          if (checkItems.length === 0) {
            const cleanFb = fallbackFormatted.replace(/[^0-9.-]/g, '').trim() || '0.00';
            return Money.from(cleanFb, 'TRY');
          }
          let sum = Money.zero('TRY');
          for (const it of checkItems) {
            const rawGross = String(it.grossTry || '').replace(/[^0-9.-]/g, '').trim();
            if (rawGross) {
              sum = sum.add(Money.from(rawGross, 'TRY'));
            } else {
              const rawUnit = String(it.unitPriceTry || '0').replace(/[^0-9.-]/g, '').trim() || '0';
              sum = sum.add(Money.from(rawUnit, 'TRY').multiply(it.quantity || 1));
            }
          }
          if (Array.isArray(voidEntries)) {
            for (const v of voidEntries) {
              const rawDed = String(v.deductedTry || '0').replace(/[^0-9.-]/g, '').trim() || '0';
              const dedM = Money.from(rawDed, 'TRY');
              sum = sum.toKurus() >= dedM.toKurus() ? sum.subtract(dedM) : Money.zero('TRY');
            }
          }
          return sum;
        };

        const fallbackTotalFormatted = String(
          body['totalTryFormatted'] ||
            (body['unitPriceTry'] ? `${body['unitPriceTry']} TRY` : '0.00 TRY'),
        );

        const existingIdx = store.openChecks.findIndex((c) => c.checkId === checkId);
        let check: LivePosCheck;
        if (existingIdx >= 0) {
          const existingCheck = store.openChecks[existingIdx]!;
          const replaceItems = body['replaceItems'] === true || body['replaceItems'] === 'true';
          const mergedItems =
            items.length > 0
              ? replaceItems
                ? items
                : [...existingCheck.items, ...items]
              : existingCheck.items;
          const totalMoney = computeCheckTotalMoney(
            mergedItems,
            existingCheck.voidCompEntries,
            fallbackTotalFormatted || existingCheck.totalTryFormatted,
          );
          check = {
            ...existingCheck,
            tableCode: tableCode || existingCheck.tableCode,
            outletCode: outletCode || existingCheck.outletCode,
            sellerVkn: sellerVkn || existingCheck.sellerVkn,
            covers: covers || existingCheck.covers,
            totalTry: totalMoney.amount.toFixed(2),
            totalTryFormatted: totalMoney.format(),
            items: mergedItems,
          };
        } else {
          const totalMoney = computeCheckTotalMoney(items, [], fallbackTotalFormatted);
          check = {
            checkId,
            tableCode,
            outletCode,
            sellerVkn,
            covers,
            status: 'OPEN',
            totalTry: totalMoney.amount.toFixed(2),
            totalTryFormatted: totalMoney.format(),
            items,
          };
        }

        const nextRevision = store.revision + 1;

        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const tableUuid = toDeterministicUuid(`pos_table:${baseline.tenantUuid}`, check.tableCode);
            const tableNumber = check.tableCode.slice(0, 16) || 'T-01';
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, check.checkId);

            await client.query(
              `INSERT INTO public.pos_dining_table (
                 table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'OCCUPIED')
               ON CONFLICT (table_id) DO UPDATE SET
                 table_state = 'OCCUPIED'`,
              [tableUuid, baseline.tenantUuid, baseline.profitCenterUuid, tableNumber, Math.max(1, check.covers)],
            );

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id,
                 table_id, folio_window_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, $8::date, $9)
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 table_id = EXCLUDED.table_id,
                 guest_cover_count = EXCLUDED.guest_cover_count`,
              [
                posCheckUuid,
                baseline.tenantUuid,
                baseline.profitCenterUuid,
                baseline.vknUuid,
                baseline.staffUserUuid,
                tableUuid,
                null,
                new Date().toISOString().slice(0, 10),
                Math.max(1, check.covers),
              ],
            );

            const itemsToPersist: readonly LivePosCheckItem[] =
              items.length > 0
                ? items
                : [
                    {
                      lineId: `L-${check.checkId}-BASE`,
                      code: 'PLU-FNB-001',
                      name: String(body['itemName'] || `Adisyon ${check.checkId}`),
                      quantity: 1,
                      unitPriceTry: check.totalTry ?? '0.00',
                      grossTry: check.totalTryFormatted,
                      kdvPercent: 10,
                    },
                  ];

            for (let idx = 0; idx < itemsToPersist.length; idx++) {
              const it = itemsToPersist[idx]!;
              const pluCode = String(
                it.code ||
                  `PLU-${String(it.name || 'ITEM')
                    .replace(/[^A-Za-z0-9]/g, '')
                    .slice(0, 12)
                    .toUpperCase() || idx + 1}`,
              ).slice(0, 24);
              const pluUuid = toDeterministicUuid(`plu:${baseline.tenantUuid}`, pluCode);
              const unitPriceDec = parseCleanMoneyAmount(it.unitPriceTry, '250.00').amount.toFixed(2);
              const grossDec = parseCleanMoneyAmount(it.grossTry, unitPriceDec).amount.toFixed(2);

              const pluRes = await client.query<{ plu_id: string }>(
                `INSERT INTO public.pos_menu_plu_item (
                   plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code, sale_price_try, is_alcoholic_beverage
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'HOT_LINE', $6::numeric(18,2), $7)
                 ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
                   item_name_tr = EXCLUDED.item_name_tr
                 RETURNING plu_id::text`,
                [
                  pluUuid,
                  baseline.tenantUuid,
                  baseline.profitCenterUuid,
                  pluCode,
                  it.name,
                  unitPriceDec,
                  it.kdvPercent === 20,
                ],
              );
              const resolvedPluId = pluRes.rows[0]?.plu_id ?? baseline.pluUuid;
              const lineUuid = toDeterministicUuid(
                `pos_line:${baseline.tenantUuid}`,
                `${check.checkId}:${it.lineId || idx}`,
              );

              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, $7::numeric(10,3), $8::numeric(18,2), $9::numeric(18,2), $10::jsonb)
                 ON CONFLICT (check_line_id) DO NOTHING`,
                [
                  lineUuid,
                  baseline.tenantUuid,
                  baseline.vknUuid,
                  posCheckUuid,
                  resolvedPluId,
                  Math.max(1, it.seatNumber ?? 1),
                  new Decimal(it.quantity || 1).toFixed(3),
                  unitPriceDec,
                  grossDec,
                  JSON.stringify({
                    checkId: check.checkId,
                    tableCode: check.tableCode,
                    modifiers: it.modifiers ?? [],
                  }),
                ],
              );
            }

            if (existingIdx >= 0) {
              store.openChecks[existingIdx] = check;
            } else {
              store.openChecks.push(check);
            }
            store.checks = store.openChecks;
            store.revision = nextRevision;

          });
        } else {
          if (existingIdx >= 0) {
            store.openChecks[existingIdx] = check;
          } else {
            store.openChecks.push(check);
          }
          store.checks = store.openChecks;
          store.revision = nextRevision;
        }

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
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const tableCode = String(
          body['tableCode'] ||
            store.openChecks.find((c) => c.checkId === checkId)?.tableCode ||
            '',
        );
        const courseNumber =
          typeof body['courseNumber'] === 'number'
            ? body['courseNumber']
            : parseInt(String(body['courseNumber'] ?? '1'), 10) || 1;
        const station = String(body['station'] || 'KDS-HOT-LINE');
        const ticketId = String(body['ticketId'] || `TKT-${Date.now().toString(36).toUpperCase()}`);
        const itemName = String(body['itemName'] || 'Menu Item');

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
        // S1-02: Duplicate course re-fire guard (unless explicit ticketId update or forceRefire)
        if (
          existingIdx < 0 &&
          !body['ticketId'] &&
          body['forceRefire'] !== true &&
          store.kdsTickets.some(
            (t) =>
              t.checkId === checkId &&
              t.courseNumber === courseNumber &&
              t.station === station &&
              t.status === 'FIRED',
          )
        ) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'COURSE_ALREADY_FIRED',
              checkId,
              courseNumber,
              station,
              message: `Course ${courseNumber} on check ${checkId} (${station}) is already FIRED on KDS. Bump ticket before re-firing.`,
            }),
          );
          return;
        }
        const nowIso = new Date().toISOString();
        const ticket: LiveKdsTicket =
          existingIdx >= 0
            ? {
                ...store.kdsTickets[existingIdx]!,
                status: 'FIRED',
                firedAtIso: store.kdsTickets[existingIdx]!.firedAtIso ?? nowIso,
                items: items.length > 0 ? items : store.kdsTickets[existingIdx]!.items,
              }
            : {
                ticketId,
                checkId,
                tableCode,
                courseNumber,
                station,
                status: 'FIRED',
                firedAtIso: nowIso,
                items,
              };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, checkId);
            const kdsLineUuid = toDeterministicUuid(`kds_line:${baseline.tenantUuid}`, ticketId);
            const stationCode = station.slice(0, 24) || 'KDS-HOT-LINE';

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 2)
               ON CONFLICT (pos_check_id) DO NOTHING`,
              [posCheckUuid, baseline.tenantUuid, baseline.profitCenterUuid, baseline.vknUuid, baseline.staffUserUuid, new Date().toISOString().slice(0, 10)],
            );

            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 1, $6, 1.000, 0.00, 0.00)
               ON CONFLICT (check_line_id) DO NOTHING`,
              [kdsLineUuid, baseline.tenantUuid, baseline.vknUuid, posCheckUuid, baseline.pluUuid, Math.max(1, courseNumber)],
            );

            await client.query(
              `INSERT INTO public.pos_kds_ticket_state (
                 check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status, fired_at
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'FIRED', now())
               ON CONFLICT (check_line_id) DO UPDATE SET
                 kds_station_code = EXCLUDED.kds_station_code,
                 kds_status = 'FIRED',
                 fired_at = COALESCE(public.pos_kds_ticket_state.fired_at, now())`,
              [kdsLineUuid, baseline.tenantUuid, baseline.vknUuid, stationCode],
            );

            if (existingIdx >= 0) {
              store.kdsTickets[existingIdx] = ticket;
            } else {
              store.kdsTickets.push(ticket);
            }
            store.tickets = store.kdsTickets;
            const chk = store.openChecks.find((c) => c.checkId === checkId);
            if (chk && chk.status === 'OPEN') {
              chk.status = 'FIRED';
            }
            store.revision = nextRevision;

          });
        } else {
          if (existingIdx >= 0) {
            store.kdsTickets[existingIdx] = ticket;
          } else {
            store.kdsTickets.push(ticket);
          }
          store.tickets = store.kdsTickets;
          const chk = store.openChecks.find((c) => c.checkId === checkId);
          if (chk && chk.status === 'OPEN') {
            chk.status = 'FIRED';
          }
          store.revision = nextRevision;
        }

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

      // 6. POS Settle Check API (Wired to TouchPosTerminalController + BOM FEFO Depletion + PG Write-Through)
      if (pathname === '/api/pos/settle-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const settlementType = String(
          body['tenderType'] || body['settlementType'] || body['status'] || 'ROOM_CHARGE',
        );
        const tenderType = String(body['tenderType'] || settlementType);
        const wristbandId = String(body['wristbandId'] || '');
        const roomNumber = String(body['roomNumber'] || '');
        const folioId = String(body['folioId'] || '');
        const waiterEmployeeId = authenticatedActor?.id ?? 'UNASSIGNED';

        const existingIdx = store.openChecks.findIndex((c) => c.checkId === checkId);
        const existingChk = existingIdx >= 0 ? store.openChecks[existingIdx]! : undefined;
        const sellerVkn = String(body['sellerVkn'] || existingChk?.sellerVkn || 'VKN_HOTEL_OPCO_01');
        const outletCode = String(body['outletCode'] || existingChk?.outletCode || 'OUTLET_FNB_BAR_01');
        const tableCode = String(body['tableCode'] || existingChk?.tableCode || '');

        const newStatus: PosCheckStatus =
          settlementType === 'SETTLED_OKC_FISCAL' ||
          settlementType.toUpperCase().includes('OKC') ||
          settlementType.toUpperCase().includes('FISCAL') ||
          settlementType.toUpperCase().includes('WRISTBAND') ||
          settlementType.toUpperCase().includes('CASH') ||
          settlementType.toUpperCase().includes('CARD')
            ? 'SETTLED_OKC_FISCAL'
            : 'SETTLED_ROOM_CHARGE';

        const candidateItems: readonly LivePosCheckItem[] =
          existingChk && existingChk.items.length > 0
            ? existingChk.items
            : Array.isArray(body['items'])
              ? (body['items'] as LivePosCheckItem[])
              : [];

        const orderLines: PosOrderLine[] = [];
        if (candidateItems.length > 0) {
          for (let idx = 0; idx < candidateItems.length; idx++) {
            const it = candidateItems[idx]!;
            const qtyDec = Decimal.max(new Decimal(1), new Decimal(String(it.quantity ?? 1)));
            const qty = Number(qtyDec.toFixed(3));
            const lineGross = it.grossTry
              ? parseCleanMoneyAmount(it.grossTry, '0.00')
              : parseCleanMoneyAmount(it.unitPriceTry, '250.00').multiply(qty);
            const unitPrice = parseCleanMoneyAmount(
              it.unitPriceTry || lineGross.amount.dividedBy(qty).toFixed(2),
              '250.00',
            );
            const kdvPercent: 1 | 10 | 20 =
              it.kdvPercent === 1 ? 1 : it.kdvPercent === 20 ? 20 : 10;
            const rateDec = new Decimal(kdvPercent).dividedBy(100);
            const baseDec = lineGross.amount.dividedBy(new Decimal(1).plus(rateDec));
            const lineKdv = Money.from(lineGross.amount.minus(baseDec), 'TRY');
            const isAlc = kdvPercent === 20 || it.name.toLowerCase().includes('rak');
            const taxCat: PosPluItem['taxCategory'] =
              kdvPercent === 1
                ? 'STAPLE_RETAIL_1'
                : isAlc
                  ? 'ALCOHOLIC_BEVERAGE_20'
                  : 'FOOD_NON_ALCOHOLIC_10';
            orderLines.push({
              lineId: it.lineId || `LINE-STL-${idx + 1}`,
              plu: {
                pluId: it.code || `PLU-STL-${idx + 1}`,
                code: it.code || `PLU-${100 + idx}`,
                name: it.name,
                unitPrice,
                taxCategory: taxCat,
                kdvPercent,
                isAlcoholic: isAlc,
                sellerVkn,
                departmentCode: isAlc ? 3 : 2,
              },
              quantity: qty,
              lineGross,
              lineKdv,
            });
          }
        } else {
          const fallbackGross = parseCleanMoneyAmount(
            body['settledTryFormatted'] || body['amountTry'] || existingChk?.totalTryFormatted || '0.00',
            '350.00',
          );
          const kdvDec = fallbackGross.amount.minus(fallbackGross.amount.dividedBy('1.10'));
          orderLines.push({
            lineId: `LINE-STL-${checkId}`,
            plu: {
              pluId: `PLU-${checkId}`,
              code: 'PLU-STL-01',
              name: String(body['itemName'] || `Adisyon ${checkId}`),
              unitPrice: fallbackGross,
              taxCategory: 'FOOD_NON_ALCOHOLIC_10',
              kdvPercent: 10,
              isAlcoholic: false,
              sellerVkn,
              departmentCode: 2,
            },
            quantity: 1,
            lineGross: fallbackGross,
            lineKdv: Money.from(kdvDec, 'TRY'),
          });
        }

        const tipLiabilityAmount =
          body['tipLiabilityTry'] !== undefined ||
          body['tipTry'] !== undefined ||
          body['tipLiabilityAmount'] !== undefined
            ? parseCleanMoneyAmount(
                body['tipLiabilityTry'] ?? body['tipTry'] ?? body['tipLiabilityAmount'],
                '0.00',
              )
            : Money.zero('TRY');

        let sumLinesGross = Money.zero('TRY');
        for (const l of orderLines) {
          sumLinesGross = sumLinesGross.add(l.lineGross);
        }
        const computedGrandTotal = sumLinesGross.add(tipLiabilityAmount);

        const resolvePosTenderType = (rawType: string): PosTenderType => {
          const up = rawType.toUpperCase();
          if (up.includes('WRISTBAND')) return 'WRISTBAND';
          if (up.includes('CASH')) return 'CASH';
          if (up.includes('OKC') || up.includes('FISCAL') || up.includes('CARD') || up.includes('CREDIT')) {
            return 'CREDIT_CARD';
          }
          return 'ROOM_CHARGE';
        };

        let splitTenders: SplitTenderItem[];
        if (Array.isArray(body['tenders']) && body['tenders'].length > 0) {
          splitTenders = (body['tenders'] as Array<Record<string, unknown>>).map((t) => ({
            tenderType: resolvePosTenderType(String(t['tenderType'] || 'CASH')),
            amount: parseCleanMoneyAmount(t['amountTry'] ?? t['amount'], '0.00'),
          }));
        } else {
          const singleAmount =
            body['tenderAmountTry'] !== undefined
              ? parseCleanMoneyAmount(body['tenderAmountTry'], '0.00')
              : computedGrandTotal;
          splitTenders = [
            {
              tenderType: resolvePosTenderType(tenderType),
              amount: singleAmount,
            },
          ];
        }

        const isNetworkOnline =
          body['isNetworkOnline'] !== false &&
          body['isNetworkOnline'] !== 'false' &&
          body['isOffline'] !== true &&
          body['isOffline'] !== 'true';
        const offlineEscrowPayload =
          body['offlineEscrowPayload'] && typeof body['offlineEscrowPayload'] === 'object'
            ? (body['offlineEscrowPayload'] as SignedOfflineEscrowPayload)
            : undefined;

        if (!isNetworkOnline && offlineEscrowPayload) {
          const declaredCapKurus = toDecimal(String(offlineEscrowPayload.offlinePocketCapKurus || '0'));
          if (declaredCapKurus.greaterThan('25000')) {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'EXCEEDS_STATUTORY_250_TRY_ESCROW_CAP',
                message: 'Offline floor escrow pocket cap cannot exceed 250.00 TRY (25000 kuruş).',
              }),
            );
            return;
          }
        }

        const rawCustomer =
          body['customer'] && typeof body['customer'] === 'object'
            ? (body['customer'] as Record<string, unknown>)
            : undefined;
        const explicitAssignedVkn =
          typeof body['assignedSellerVkn'] === 'string'
            ? body['assignedSellerVkn']
            : typeof rawCustomer?.['assignedSellerVkn'] === 'string'
              ? String(rawCustomer['assignedSellerVkn'])
              : !rawCustomer
                ? sellerVkn
                : undefined;

        const customerCtx: PosCustomerContext = {
          customerType: 'HOTEL_GUEST',
          stayId: String(rawCustomer?.['stayId'] || body['stayId'] || folioId || 'stay_default'),
          roomNumber,
          wristbandUid: wristbandId,
          assignedFolioWindowId:
            rawCustomer?.['assignedFolioWindowId'] !== undefined
              ? Number(rawCustomer['assignedFolioWindowId'])
              : body['folioWindowId'] !== undefined
                ? Number(body['folioWindowId'])
                : 1,
          ...(explicitAssignedVkn ? { assignedSellerVkn: explicitAssignedVkn } : {}),
        };

        const outletCtx: PosOutletContext = {
          outletId: outletCode,
          outletName: outletCode,
          sellerVkn,
          sellerTitle: 'Hotel Operator Entity',
          isTapdkAlcoholLicensed: true,
          isProhibitedAlcoholZone: false,
        };

        let settlementResult;
        try {
          settlementResult = await touchPosController.settleCheck({
            checkId,
            waiterEmployeeId,
            outlet: outletCtx,
            customer: customerCtx,
            lines: orderLines,
            ...(tipLiabilityAmount.amount.greaterThan(0) ? { tipLiabilityAmount } : {}),
            tenders: splitTenders,
            isNetworkOnline,
            ...(offlineEscrowPayload ? { offlineEscrowPayload } : {}),
          });
        } catch (settleErr: unknown) {
          const msg = settleErr instanceof Error ? settleErr.message : String(settleErr);
          const isHardwareOffline = msg.includes('GMP3_DEVICE_OFFLINE') || msg.includes('GMP3_NAK_REJECTED');
          const isTenderMismatch = msg.includes('Tender balance error');
          const statusCode = isHardwareOffline ? 503 : isTenderMismatch ? 400 : 422;
          const errorCode = isHardwareOffline
            ? 'GMP3_DEVICE_OFFLINE'
            : isTenderMismatch
              ? 'TENDER_BALANCE_ERROR'
            : msg.includes('EXCEEDS_OFFLINE_ESCROW_CAP')
              ? 'EXCEEDS_OFFLINE_ESCROW_CAP'
              : msg.includes('Offline Escrow') || msg.includes('Offline terminal') || msg.includes('offline escrow')
                ? 'OFFLINE_ESCROW_REJECTED'
                : msg.includes('1 WINDOW = 1 SELLER VKN')
                  ? 'VKN_WINDOW_MISMATCH'
                  : 'POS_SETTLEMENT_REJECTED';
          res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: errorCode, message: msg }));
          return;
        }

        // Compute settlement & FEFO deductions BEFORE applying to RAM so PG failure leaves RAM untouched
        const settledTryFormatted = settlementResult.grandTotalPaid.format();
        const settlementSummary = {
          settlementMode: settlementResult.settlementMode,
          totalTaxableGrossTry: settlementResult.totalTaxableGross.amount.toFixed(2),
          totalKdvTry: settlementResult.totalKdv.amount.toFixed(2),
          tipLiabilityTry: settlementResult.tipLiability.amount.toFixed(2),
          grandTotalPaidTry: settlementResult.grandTotalPaid.amount.toFixed(2),
          ...(settlementResult.fiscalReceipt?.fiscalSlipUid
            ? { fiscalReceiptNumber: String(settlementResult.fiscalReceipt.fiscalSlipUid).slice(0, 32) }
            : {}),
          settledAtUtc: settlementResult.settledAtUtc,
        };

        const currentFefoLots = Array.isArray(store.fefoLots) ? store.fefoLots : [];
        const lotQuantityUpdates = new Map<string, string>();
        const bomDepleted: LivePosBomDepletionRecord[] = [];
        const itemsForBom = candidateItems.length > 0
          ? candidateItems
          : [{ lineId: `L-${checkId}`, name: String(body['itemName'] || `Adisyon ${checkId}`), quantity: 1, unitPriceTry: '350.00', grossTry: settledTryFormatted, kdvPercent: 10 }];

        for (const item of itemsForBom) {
          const specs = resolvePosBomRecipeIngredients(item.name);
          for (const spec of specs) {
            const totalQtyDec = toDecimal(spec.qtyPerPortion).times(Math.max(1, item.quantity || 1));
            const requestedQty = Quantity.from(totalQtyDec, spec.unit);
            const matchingStoreLots = currentFefoLots.filter((lot) => lot.skuCode === spec.skuCode);
            if (matchingStoreLots.length === 0) continue;

            const domainLots: InventoryLot[] = matchingStoreLots.map((lot) => ({
              lotId: lot.lotId,
              skuCode: lot.skuCode,
              quantityOnHand: Quantity.from(
                toDecimal(lotQuantityUpdates.get(lot.lotId) ?? lot.quantityOnHand),
                lot.unit,
              ),
              expiryDate: new Date(lot.expiryDateIso),
              receivedDate: new Date(lot.receivedDateIso),
              unitCostPrice: Money.from(lot.unitCostTry, 'TRY'),
            }));

            const pickResult = executeFefoLotPick(requestedQty, domainLots);
            for (const picked of pickResult.pickedLots) {
              const targetLot = currentFefoLots.find((l) => l.lotId === picked.lotId);
              if (targetLot) {
                const baseQty = lotQuantityUpdates.get(picked.lotId) ?? targetLot.quantityOnHand;
                const remainingDec = Decimal.max(
                  0,
                  toDecimal(baseQty).minus(picked.quantityPicked.amount),
                );
                lotQuantityUpdates.set(picked.lotId, remainingDec.toFixed(3));
              }
              const depletionRec: LivePosBomDepletionRecord = {
                depletionId: `BOM-${checkId}-${picked.lotId}-${(store.bomDepletions?.length ?? 0) + bomDepleted.length + 1}`,
                checkId,
                itemName: item.name,
                skuCode: spec.skuCode,
                lotId: picked.lotId,
                depletedQty: picked.quantityPicked.amount.toFixed(3),
                unit: picked.quantityPicked.unit.toUpperCase(),
                movingWeightedAverageCostTry: pickResult.movingWeightedAverageCost.amount.toFixed(2),
                recordedAtIso: settlementResult.settledAtUtc,
              };
              bomDepleted.push(depletionRec);
            }
          }
        }

        const nextTotalTryFormatted = body['settledTryFormatted']
          ? String(body['settledTryFormatted'])
          : settledTryFormatted;
        const candidateChk: LivePosCheck = existingChk
          ? {
              ...existingChk,
              status: newStatus,
              totalTry: settlementResult.grandTotalPaid.amount.toFixed(2),
              totalTryFormatted: nextTotalTryFormatted,
              lastSettlement: settlementSummary,
            }
          : {
              checkId,
              tableCode,
              outletCode,
              sellerVkn,
              covers: 2,
              status: newStatus,
              totalTry: settlementResult.grandTotalPaid.amount.toFixed(2),
              totalTryFormatted: nextTotalTryFormatted,
              items: [...candidateItems],
              lastSettlement: settlementSummary,
            };

        const applySettleMemoryState = (): void => {
          if (!store.fefoLots) store.fefoLots = [];
          if (!store.bomDepletions) store.bomDepletions = [];
          for (const [lotId, qty] of lotQuantityUpdates.entries()) {
            const target = store.fefoLots.find((l) => l.lotId === lotId);
            if (target) target.quantityOnHand = qty;
          }
          store.bomDepletions.push(...bomDepleted);
          if (existingIdx >= 0) {
            store.openChecks[existingIdx] = candidateChk;
          } else {
            store.openChecks.push(candidateChk);
          }
          store.checks = store.openChecks;
          store.revision += 1;
        };

        const nextRevision = store.revision + 1;
        let resolvedRoomFolioWindowId: string | null = null;
        let resolvedRoomReservationId: string | null = null;
        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          try {
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const businessDate = await resolveBusinessDateTx(client, baseline.tenantUuid);
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, candidateChk.checkId);
            const okcReceiptNo = settlementSummary.fiscalReceiptNumber
              ? settlementSummary.fiscalReceiptNumber.slice(0, 32)
              : null;

            const resolvedFolio =
              newStatus === 'SETTLED_ROOM_CHARGE'
                ? await resolveActiveFolioWindowByRoomOrReservation(client, baseline.tenantUuid, {
                    unitNumber:
                      roomNumber && roomNumber.trim() && roomNumber.trim().toUpperCase() !== 'UNASSIGNED'
                        ? roomNumber.trim()
                        : undefined,
                    wristbandUid:
                      wristbandId && wristbandId.trim() ? wristbandId.trim() : undefined,
                    reservationId:
                      typeof body['reservationId'] === 'string' && body['reservationId'].trim()
                        ? body['reservationId'].trim()
                        : undefined,
                    departmentCode: 'FNB',
                    trxCode: 'POS_ROOM_CHARGE',
                    sellerVknId: baseline.vknUuid,
                  })
                : null;
            if (resolvedFolio) {
              resolvedRoomFolioWindowId = resolvedFolio.folioWindowId;
              resolvedRoomReservationId = resolvedFolio.reservationId;
            }

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, stay_id, folio_window_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, $8::date, $9)
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 stay_id = COALESCE(EXCLUDED.stay_id, pos_check_header.stay_id),
                 folio_window_id = COALESCE(EXCLUDED.folio_window_id, pos_check_header.folio_window_id)`,
              [
                posCheckUuid,
                baseline.tenantUuid,
                baseline.profitCenterUuid,
                resolvedFolio?.sellerVknId ?? baseline.vknUuid,
                baseline.staffUserUuid,
                resolvedFolio?.stayId ?? null,
                resolvedFolio?.folioWindowId ?? null,
                businessDate,
                Math.max(1, candidateChk.covers),
              ],
            );

            const adisyonEttn = toDeterministicUuid(`gib_eadisyon:${baseline.tenantUuid}`, candidateChk.checkId);
            await client.query(
              `UPDATE public.pos_check_header
               SET closed_at = now(),
                   settlement_tender = $2,
                   voluntary_tip_amt_try = $3::numeric(18,2),
                   gmp3_okc_receipt_no = COALESCE($4, gmp3_okc_receipt_no),
                   e_adisyon_ettn_uuid = COALESCE(e_adisyon_ettn_uuid, $5::uuid)
               WHERE pos_check_id = $1::uuid`,
              [
                posCheckUuid,
                newStatus.slice(0, 32),
                settlementSummary.tipLiabilityTry,
                okcReceiptNo,
                adisyonEttn,
              ],
            );

            // Emit GİB UBL-TR 1.2 e-Adisyon XML via canonical buildGibEAdisyonUblXml into public.integration_transactional_outbox
            const adisyonIssueDate = new Date().toISOString().slice(0, 10);
            const adisyonIssueTime = new Date().toISOString().slice(11, 19);
            const adisyonNo = `ADS${adisyonIssueDate.replace(/-/g, '')}${candidateChk.checkId.replace(/[^A-Za-z0-9]/g, '').slice(-6).padStart(6, '0')}`;
            const vknLookupRes = await client.query<{ vkn_tax_number: string; legal_title: string }>(
              `SELECT vkn_tax_number, legal_title
                 FROM public.legal_entity_vkn
                WHERE vkn_id = $1::uuid AND tenant_id = $2::uuid
                LIMIT 1`,
              [baseline.vknUuid, baseline.tenantUuid],
            );
            const supplierVkn = vknLookupRes.rows[0]?.vkn_tax_number?.trim();
            if (!supplierVkn) {
              throw new Error(
                `MISSING_SELLER_VKN: Cannot emit GİB e-Adisyon for check ${candidateChk.checkId} without a persisted legal_entity_vkn row.`,
              );
            }
            const supplierTitle = vknLookupRes.rows[0]?.legal_title?.trim() || 'Panoptesh Resort F&B Outlet';
            const adisyonDoc = buildGibEAdisyonUblXml({
              adisyonNumber: adisyonNo,
              ettnUuid: adisyonEttn,
              issueDateIso: adisyonIssueDate,
              issueTimeIso: adisyonIssueTime,
              supplierVkn,
              supplierTitle,
              tableCode: candidateChk.tableCode,
              checkId: candidateChk.checkId,
              lines: (candidateChk.items ?? []).length > 0
                ? (candidateChk.items ?? []).map((it, idx) => ({
                    lineId: String(idx + 1),
                    itemName: it.name,
                    quantity: it.quantity,
                    unitPriceTry: it.unitPriceTry,
                    kdvRatePct: it.kdvPercent,
                  }))
                : [
                    {
                      lineId: '1',
                      itemName: `POS Check ${candidateChk.checkId}`,
                      quantity: 1,
                      unitPriceTry: candidateChk.totalTry ?? '0.00',
                      kdvRatePct: (() => {
                        const grossDec = new Decimal(settlementSummary.totalTaxableGrossTry || '0');
                        const kdvDec = new Decimal(settlementSummary.totalKdvTry || '0');
                        const netDec = grossDec.minus(kdvDec);
                        return netDec.gt(0)
                          ? Number(kdvDec.div(netDec).times(100).toFixed(0))
                          : 0;
                      })(),
                    },
                  ],
            });
            const adisyonXml = adisyonDoc.xml;
            await client.query(
              `INSERT INTO public.integration_transactional_outbox (
                 outbox_id, tenant_id, seller_vkn_id, target_system,
                 idempotency_key, payload_jsonb, delivery_status
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GIB_EADISYON', $4, $5::jsonb, 'PENDING')
               ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
              [
                adisyonEttn,
                baseline.tenantUuid,
                baseline.vknUuid,
                `gib_eadisyon:${candidateChk.checkId}`,
                JSON.stringify({
                  ettnUuid: adisyonEttn,
                  adisyonNumber: adisyonNo,
                  posCheckId: posCheckUuid,
                  checkId: candidateChk.checkId,
                  tableCode: candidateChk.tableCode,
                  totalGrossTry: candidateChk.totalTry,
                  ublTrXml: adisyonXml,
                }),
              ],
            );

            for (const dep of bomDepleted) {
              const skuUuid = toDeterministicUuid(`sku:${baseline.tenantUuid}`, dep.skuCode);
              const skuRes = await client.query<{ sku_id: string }>(
                `INSERT INTO public.wms_sku_master (
                   sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
                   moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code
                 ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $5, $5, $6::numeric(18,4), '150.01.001', '740.01.001')
                 ON CONFLICT (tenant_id, sku_code) DO UPDATE SET
                   moving_weighted_avg_try = EXCLUDED.moving_weighted_avg_try
                 RETURNING sku_id::text`,
                [
                  skuUuid,
                  baseline.tenantUuid,
                  dep.skuCode.slice(0, 32),
                  dep.itemName,
                  dep.unit.slice(0, 12) || 'KG',
                  new Decimal(dep.movingWeightedAverageCostTry || '10').toFixed(4),
                ],
              );
              const resolvedSkuId = skuRes.rows[0]?.sku_id ?? baseline.skuUuid;
              const lotUuid = toDeterministicUuid(`wms_lot:${baseline.tenantUuid}`, dep.lotId);
              const updatedLotQty = new Decimal(lotQuantityUpdates.get(dep.lotId) ?? '50.000').toFixed(4);
              await client.query(
                `INSERT INTO public.wms_depot_physical_lot (
                   lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask,
                   received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '00000000000000', CURRENT_DATE, (CURRENT_DATE + INTERVAL '180 days')::date, $6::numeric(18,4), $7::numeric(18,4))
                 ON CONFLICT (lot_id) DO UPDATE SET
                   qty_on_hand_stock_uom = EXCLUDED.qty_on_hand_stock_uom`,
                [
                  lotUuid,
                  baseline.tenantUuid,
                  baseline.vknUuid,
                  baseline.depotUuid,
                  resolvedSkuId,
                  updatedLotQty,
                  new Decimal(dep.movingWeightedAverageCostTry || '10').toFixed(4),
                ],
              );
              const negQty = new Decimal(dep.depletedQty || '0').abs().negated().toFixed(4);
              await client.query(
                `INSERT INTO public.wms_stock_movement_ledger (
                   movement_id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type,
                   qty_delta_stock_uom, weighted_avg_unit_cost, actual_consumption_qty, theoretical_recipe_qty, business_date
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'POS_BOM_DEPLETION', $6::numeric(18,4), $7::numeric(18,4), $8::numeric(18,4), $8::numeric(18,4), $9::date)`,
                [
                  randomUUID(),
                  baseline.tenantUuid,
                  baseline.vknUuid,
                  lotUuid,
                  resolvedSkuId,
                  negQty,
                  new Decimal(dep.movingWeightedAverageCostTry || '10').toFixed(4),
                  new Decimal(dep.depletedQty || '0').abs().toFixed(4),
                  new Date().toISOString().slice(0, 10),
                ],
              );
            }

            if (newStatus === 'SETTLED_ROOM_CHARGE' && resolvedFolio) {
              const grossDec = Decimal.max(
                new Decimal(0),
                new Decimal(settlementSummary.totalTaxableGrossTry || '0'),
              ).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
              const hasAlcohol = orderLines.some((l) => l.plu.isAlcoholic || l.plu.kdvPercent >= 20);
              const statutoryKdvRatePct = await resolveStatutoryTaxRateTx(
                client,
                baseline.tenantUuid,
                hasAlcohol ? 'KDV_ALCOHOL_GENERAL' : 'KDV_ROOM_FNB',
                businessDate,
                hasAlcohol ? 20 : 10,
              );
              const kdvDivisor = new Decimal(1).plus(new Decimal(statutoryKdvRatePct).div(100));
              const netDec = grossDec.div(kdvDivisor).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
              const kdvDec = Decimal.max(new Decimal(0), grossDec.minus(netDec)).toDecimalPlaces(
                2,
                Decimal.ROUND_HALF_EVEN,
              );
              if (grossDec.gt(0)) {
                await insertBalancedFolioDoubleEntryTx(client, baseline, {
                  folioWindowId: resolvedFolio.folioWindowId,
                  sellerVknId: resolvedFolio.sellerVknId,
                  stayId: resolvedFolio.stayId,
                  unitId: resolvedFolio.unitId,
                  businessDate,
                  netAmountTry: netDec.toFixed(2),
                  kdvRatePct: statutoryKdvRatePct,
                  kdvAmountTry: kdvDec.toFixed(2),
                  grossAmountTry: grossDec.toFixed(2),
                  debitLeg: {
                    trxCode: 'POS_ROOM_CHARGE',
                    usaliScheduleCode: 'SCH-AR-GUEST',
                    logoGlAccountCode: '120.01.001',
                    transactionGroup: 'RECEIVABLE',
                    isRevenue: false,
                  },
                  creditLeg: {
                    trxCode: 'FNB_POS_REV',
                    usaliScheduleCode: 'SCH-02-FNB',
                    logoGlAccountCode: '600.02.001',
                    transactionGroup: 'FNB_REVENUE',
                    isRevenue: true,
                  },
                });
              }
            }

            applySettleMemoryState();
            store.revision = nextRevision;

          });
          } catch (txErr: unknown) {
            if (txErr instanceof FolioResolutionError) {
              res.writeHead(txErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: txErr.code,
                  message: txErr.message,
                }),
              );
              return;
            }
            throw txErr;
          }
        } else {
          applySettleMemoryState();
          store.revision = nextRevision;
        }

        const chk = candidateChk;
        if (options?.pgAdapter && pgWriteThrough) {
          await pgWriteThrough.persistTenantSnapshotToPostgresAsync({
            tenantId,
            vknId: sellerVkn,
            revision: store.revision,
            lastMutationProcedure: 'posTouchTerminal.settlePosCheck',
            savedAtIso: settlementResult.settledAtUtc,
            rooms: [],
            reservations: [],
            stays: [],
            folios: [],
            posChecks: store.openChecks,
            kdsTickets: store.kdsTickets,
            hkTasks: [],
            spaAppointments: [],
            devremulkContracts: [],
            outboxEvents: [],
            nightAuditRuns: [],
            wmsStockLots: store.fefoLots,
          });
        }

        await emitCrossAppBridgeEvent('POS_CHECK_SETTLED', {
          checkId: chk.checkId,
          tenderType,
          wristbandId,
          roomNumber,
          folioId,
          settledTryFormatted: chk.totalTryFormatted,
          settlementMode: settlementResult.settlementMode,
          tipLiabilityTry: settlementResult.tipLiability.amount.toFixed(2),
          bomDepletedCount: bomDepleted.length,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            check: chk,
            settlement: settlementSummary,
            bomDepleted,
            ...(resolvedRoomFolioWindowId ? { folioWindowId: resolvedRoomFolioWindowId } : {}),
            ...(resolvedRoomReservationId ? { reservationId: resolvedRoomReservationId } : {}),
            revision: store.revision,
          }),
        );
        return;
      }

      // 6b. POS Zero-Residual Split-Check API (Hamilton-Hare Kuruş Waterfall)
      if (pathname === '/api/pos/split-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const rawMode = String(body['splitMode'] || 'EQUAL_N_WAYS').toUpperCase();
        const splitMode: 'EQUAL_N_WAYS' | 'BY_SEAT' | 'BY_ITEM' =
          rawMode === 'BY_SEAT' || rawMode === 'SEAT'
            ? 'BY_SEAT'
            : rawMode === 'BY_ITEM' || rawMode === 'ITEM'
              ? 'BY_ITEM'
              : 'EQUAL_N_WAYS';

        let chk = store.openChecks.find((c) => c.checkId === checkId);
        const rawTotalCandidate = String(
          body['totalTry'] ||
            body['amountTry'] ||
            body['totalTryFormatted'] ||
            chk?.totalTryFormatted ||
            '0.00 TRY',
        );
        const cleanTotalStr = rawTotalCandidate.replace(/[^0-9.-]/g, '').trim() || '1400.00';
        const originalMoney = Money.from(cleanTotalStr, 'TRY');

        let weights: Decimal[] = [];
        if (Array.isArray(body['weights']) && body['weights'].length > 0) {
          weights = (body['weights'] as unknown[]).map((w) => {
            const dec = toDecimal(String(w ?? '1'));
            return dec.isPositive() ? dec : new Decimal(1);
          });
        } else {
          const requestedCount = parseInt(String(body['splitCount'] ?? '0'), 10);
          if (requestedCount > 0) {
            weights = Array.from({ length: requestedCount }, () => new Decimal(1));
          } else if (splitMode === 'BY_SEAT') {
            const seatCount = chk?.covers && chk.covers > 1 ? chk.covers : 3;
            weights = Array.from({ length: seatCount }, () => new Decimal(1));
          } else if (splitMode === 'BY_ITEM' && chk && chk.items.length > 1) {
            weights = chk.items.map((it) => {
              const cleaned = String(it.grossTry || it.unitPriceTry || '1').replace(/[^0-9.-]/g, '');
              const d = toDecimal(cleaned || '1');
              return d.isPositive() ? d : new Decimal(1);
            });
          } else {
            weights = [new Decimal(1), new Decimal(1), new Decimal(1)];
          }
        }

        const allocatedMoneyShares = allocateKurusWaterfall(originalMoney, weights);
        let sumAllocated = Money.zero('TRY');
        for (const share of allocatedMoneyShares) {
          sumAllocated = sumAllocated.add(share);
        }
        const zeroResidualVerified = sumAllocated.equals(originalMoney);

        const subChecks: LivePosSubCheck[] = allocatedMoneyShares.map((share, idx) => ({
          subCheckId: `${checkId}-S${idx + 1}`,
          shareIndex: idx + 1,
          seatLabel: `Seat ${idx + 1}`,
          amountTry: share.amount.toFixed(2),
          amountTryFormatted: share.format(),
        }));

        const nextRevision = store.revision + 1;
        const applySplitMemory = (): void => {
          if (chk) {
            chk.splitMode = splitMode;
            chk.subChecks = subChecks;
          } else {
            chk = {
              checkId,
              tableCode: String(body['tableCode'] || ''),
              outletCode: String(body['outletCode'] || 'OUTLET_FNB_BAR_01'),
              sellerVkn: String(body['sellerVkn'] || 'VKN_HOTEL_OPCO_01'),
              covers: subChecks.length,
              status: 'OPEN',
              totalTryFormatted: originalMoney.format(),
              items: [],
              splitMode,
              subChecks,
            };
            store.openChecks.push(chk);
          }
          store.checks = store.openChecks;
          store.lastSplitResult = {
            checkId,
            splitMode,
            originalTotalTry: originalMoney.amount.toFixed(2),
            subChecks,
            zeroResidualVerified,
          };
          store.revision = nextRevision;
        };

        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, checkId);

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, folio_window_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::date, $8)
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 guest_cover_count = EXCLUDED.guest_cover_count`,
              [
                posCheckUuid,
                baseline.tenantUuid,
                baseline.profitCenterUuid,
                baseline.vknUuid,
                baseline.staffUserUuid,
                null,
                new Date().toISOString().slice(0, 10),
                Math.max(1, subChecks.length),
              ],
            );

            for (const sub of subChecks) {
              const splitLineUuid = toDeterministicUuid(
                `pos_split_line:${baseline.tenantUuid}`,
                sub.subCheckId,
              );
              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 1.000, $7::numeric(18,2), $7::numeric(18,2), $8::jsonb)
                 ON CONFLICT (check_line_id) DO NOTHING`,
                [
                  splitLineUuid,
                  baseline.tenantUuid,
                  baseline.vknUuid,
                  posCheckUuid,
                  baseline.pluUuid,
                  Math.max(1, sub.shareIndex),
                  sub.amountTry,
                  JSON.stringify([`SPLIT_${splitMode}`, sub.subCheckId]),
                ],
              );
            }

            applySplitMemory();
          });
        } else {
          applySplitMemory();
        }

        await emitCrossAppBridgeEvent('POS_CHECK_SPLIT', {
          checkId,
          splitMode,
          originalTotalTry: originalMoney.amount.toFixed(2),
          subChecks,
          zeroResidualVerified,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkId,
            splitMode,
            originalTotalTry: originalMoney.amount.toFixed(2),
            subChecks,
            zeroResidualVerified,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c. POS Manager Void / VIP Comp Item API (PIN-Guarded Exact Money Arithmetic)
      if (pathname === '/api/pos/void-or-comp-item' && method === 'POST') {
        const body = await parseRequestBody(req);
        const managerPin = String(body['managerPin'] ?? '').trim();
        const managerActorId =
          typeof body['managerActorId'] === 'string' ? body['managerActorId'] : undefined;
        if (pgDriver) {
          try {
            await StaffIamAuthenticator.loadStaffDirectoryFromPostgres(
              pgDriver,
              toDeterministicUuid('tenant', tenantId),
            );
          } catch {
            // Best-effort hydration; fall back to existing in-memory staff directory
          }
        }
        const pinCheck = await verifyPosSupervisorPinAsync(managerPin, managerActorId);
        if (!pinCheck.authorized) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_MANAGER_PIN' }));
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const itemCode = body['itemCode'] ? String(body['itemCode']) : undefined;
        const itemName = String(body['itemName'] || 'Menu Item');
        const rawAmountStr =
          String(body['amountTry'] || '0.00')
            .replace(/[^0-9.-]/g, '')
            .trim() || '0.00';
        const deductedMoney = Money.from(rawAmountStr, 'TRY');
        const deductedTry = deductedMoney.amount.toFixed(2);
        const rawOp = String(body['operation'] || 'MANAGER_VOID').toUpperCase();
        const operation: 'MANAGER_VOID' | 'VIP_COMP_TREAT' =
          rawOp === 'VIP_COMP_TREAT' ? 'VIP_COMP_TREAT' : 'MANAGER_VOID';
        const reasonCode = String(body['reasonCode'] || 'VIP_COMP_OR_KITCHEN_REFIRE');
        const seatNumber =
          typeof body['seatNumber'] === 'number'
            ? body['seatNumber']
            : body['seatNumber'] !== undefined
              ? parseInt(String(body['seatNumber']), 10) || 1
              : 1;
        const modifiers: string[] = Array.isArray(body['modifiers'])
          ? (body['modifiers'] as unknown[]).map((m) => String(m))
          : [];

        let existingChk = store.openChecks.find((c) => c.checkId === checkId);
        const currentTotalStr =
          String(existingChk?.totalTry || existingChk?.totalTryFormatted || '0.00')
            .replace(/[^0-9.-]/g, '')
            .trim() || '0.00';
        const currentTotalMoney = Money.from(currentTotalStr, 'TRY');
        const updatedTotalMoney =
          currentTotalMoney.toKurus() >= deductedMoney.toKurus()
            ? currentTotalMoney.subtract(deductedMoney)
            : Money.zero('TRY');
        const newCheckTotalTry = updatedTotalMoney.amount.toFixed(2);

        const auditEntry: LivePosVoidCompEntry = {
          auditId: `VOID-${Date.now().toString(36).toUpperCase()}`,
          ...(itemCode ? { itemCode } : {}),
          itemName,
          deductedTry,
          operation,
          reasonCode,
          seatNumber,
          modifiers,
          recordedAtIso: new Date().toISOString(),
        };

        const applyVoidMemory = (): void => {
          if (!existingChk) {
            existingChk = {
              checkId,
              tableCode: String(body['tableCode'] || ''),
              outletCode: String(body['outletCode'] || 'OUTLET_FNB_BAR_01'),
              sellerVkn: String(body['sellerVkn'] || 'VKN_HOTEL_OPCO_01'),
              covers: 4,
              status: 'OPEN',
              totalTry: newCheckTotalTry,
              totalTryFormatted: updatedTotalMoney.format(),
              items: [],
              voidCompEntries: [auditEntry],
            };
            store.openChecks.push(existingChk);
          } else {
            existingChk.totalTry = newCheckTotalTry;
            existingChk.totalTryFormatted = updatedTotalMoney.format();
            if (!Array.isArray(existingChk.voidCompEntries)) {
              existingChk.voidCompEntries = [];
            }
            existingChk.voidCompEntries.push(auditEntry);
          }
          store.checks = store.openChecks;
          store.revision += 1;
        };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, checkId);
            const originalLineUuid = toDeterministicUuid(
              `pos_line:${baseline.tenantUuid}`,
              `${checkId}:${existingChk?.items[0]?.lineId ?? '0'}`,
            );

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, folio_window_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::date, 4)
               ON CONFLICT (pos_check_id) DO NOTHING`,
              [
                posCheckUuid,
                baseline.tenantUuid,
                baseline.profitCenterUuid,
                baseline.vknUuid,
                baseline.staffUserUuid,
                null,
                new Date().toISOString().slice(0, 10),
              ],
            );

            // Append-only negative reversal line (NEVER UPDATE/DELETE existing pos_check_line rows)
            const negPayable = new Decimal(deductedTry || '0').abs().negated().toFixed(2);
            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                 seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb,
                 reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, -1.000, $7::numeric(18,2), $8::numeric(18,2), $9::jsonb, $10::uuid, $11, $12, $13::uuid)`,
              [
                randomUUID(),
                baseline.tenantUuid,
                baseline.vknUuid,
                posCheckUuid,
                baseline.pluUuid,
                Math.max(1, seatNumber),
                deductedTry,
                negPayable,
                JSON.stringify(modifiers),
                originalLineUuid,
                operation.slice(0, 24),
                reasonCode.slice(0, 32),
                baseline.staffUserUuid,
              ],
            );

            await recordAuditTrailEventTx(client, {
              tenantUuid: baseline.tenantUuid,
              vknUuid: baseline.vknUuid,
              actorUserUuid: baseline.staffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: operation,
              aggregateType: 'POS_CHECK',
              aggregateUuid: posCheckUuid,
              payload: {
                checkId,
                itemCode: itemCode ?? null,
                itemName,
                deductedTry,
                newCheckTotalTry,
                seatNumber,
                modifiers,
                verifiedActorId: pinCheck.verifiedActorId ?? null,
              },
              reasonCode,
            });

            applyVoidMemory();
            store.revision = nextRevision;

          });
        } else {
          applyVoidMemory();
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent('POS_ITEM_VOIDED_OR_COMPED', {
          checkId,
          ...(itemCode ? { itemCode } : {}),
          itemName,
          operation,
          deductedTry,
          newCheckTotalTry,
          reasonCode,
          seatNumber,
          modifiers,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkId,
            ...(itemCode ? { itemCode } : {}),
            itemName,
            operation,
            deductedTry,
            newCheckTotalTry,
            reasonCode,
            seatNumber,
            modifiers,
            auditEntry,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6d. POS Fiscal Adisyon PDF Download API
      if (pathname === '/api/pos/adisyon-pdf' && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(
          parsedUrl.searchParams.get('checkId') || store.openChecks[0]?.checkId || '',
        );
        const chk = store.openChecks.find((c) => c.checkId === checkId) ?? store.openChecks[0];
        const tableCode = chk?.tableCode ?? '';
        const sellerVkn = chk?.sellerVkn ?? 'VKN_HOTEL_OPCO_01';
        const totalFormatted = chk?.totalTryFormatted ?? '0.00 TRY';

        const pdfBuffer = buildFiscalAdisyonPdfBuffer({
          checkId,
          tableCode,
          sellerVkn,
          totalFormatted,
          items: chk?.items ?? [],
          subChecks: chk?.subChecks,
        });
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="adisyon-${checkId}.pdf"`,
          'X-Panoptesh-Pdf-Encoding': 'WINANSI_TR_ISO8859_9_DIFFERENCES',
          'Content-Length': String(pdfBuffer.length),
          'Cache-Control': 'no-cache',
        });
        res.end(pdfBuffer);
        return;
      }

      // 7. KDS Bump Ticket API
      if (pathname === '/api/kds/bump-ticket' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const ticketId = String(body['ticketId'] || store.kdsTickets[0]?.ticketId || '');
        const nowIso = new Date().toISOString();

        const existingTicket = store.kdsTickets.find((t) => t.ticketId === ticketId);
        const ticket: LiveKdsTicket = existingTicket
          ? {
              ...existingTicket,
              firedAtIso: existingTicket.firedAtIso ?? nowIso,
              prepStartedAtIso: existingTicket.prepStartedAtIso ?? nowIso,
              expoReadyAtIso: existingTicket.expoReadyAtIso ?? nowIso,
              tableDeliveredAtIso: nowIso,
              status: 'BUMPED',
            }
          : {
              ticketId,
              checkId: String(body['checkId'] || ''),
              tableCode: String(body['tableCode'] || ''),
              courseNumber: 1,
              station: String(body['station'] || 'KDS-HOT-LINE'),
              status: 'BUMPED',
              items: [],
              firedAtIso: nowIso,
              prepStartedAtIso: nowIso,
              expoReadyAtIso: nowIso,
              tableDeliveredAtIso: nowIso,
            };

        const applyBumpMemory = (): void => {
          const idx = store.kdsTickets.findIndex((t) => t.ticketId === ticketId);
          if (idx >= 0) {
            store.kdsTickets[idx] = ticket;
          } else {
            store.kdsTickets.push(ticket);
          }
          store.tickets = store.kdsTickets;
          store.revision += 1;
        };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, new Date().toISOString().slice(0, 10));
            const posCheckUuid = toDeterministicUuid(`pos_check:${baseline.tenantUuid}`, ticket.checkId);
            const kdsLineUuid = toDeterministicUuid(`kds_line:${baseline.tenantUuid}`, ticket.ticketId);
            const stationCode = ticket.station.slice(0, 24) || 'KDS-HOT-LINE';

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 2)
               ON CONFLICT (pos_check_id) DO NOTHING`,
              [posCheckUuid, baseline.tenantUuid, baseline.profitCenterUuid, baseline.vknUuid, baseline.staffUserUuid, new Date().toISOString().slice(0, 10)],
            );

            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 1, $6, 1.000, 0.00, 0.00)
               ON CONFLICT (check_line_id) DO NOTHING`,
              [kdsLineUuid, baseline.tenantUuid, baseline.vknUuid, posCheckUuid, baseline.pluUuid, Math.max(1, ticket.courseNumber)],
            );

            await client.query(
              `INSERT INTO public.pos_kds_ticket_state (
                 check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status,
                 fired_at, bumped_at, expo_ready_at, table_delivered_at, bumped_ready_at, delivered_at
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'BUMPED', now(), now(), now(), now(), now(), now())
               ON CONFLICT (check_line_id) DO UPDATE SET
                 kds_status = 'BUMPED',
                 bumped_at = now(),
                 expo_ready_at = COALESCE(public.pos_kds_ticket_state.expo_ready_at, now()),
                 table_delivered_at = now(),
                 bumped_ready_at = now(),
                 delivered_at = now()`,
              [kdsLineUuid, baseline.tenantUuid, baseline.vknUuid, stationCode],
            );

            applyBumpMemory();
            store.revision = nextRevision;

          });
        } else {
          applyBumpMemory();
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent('KDS_TICKET_BUMPED', {
          ticketId: ticket.ticketId,
          checkId: ticket.checkId,
          status: ticket.status,
          firedAtIso: ticket.firedAtIso,
          prepStartedAtIso: ticket.prepStartedAtIso,
          expoReadyAtIso: ticket.expoReadyAtIso,
          tableDeliveredAtIso: ticket.tableDeliveredAtIso,
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ticket, revision: store.revision }));
        return;
      }

      // Helper: verify staff session for SSR HTML pages (fail closed -> 302 to portal /login)
      const requirePosSsrAuth = async (): Promise<boolean> => {
        const sessionSecret =
          options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
        const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
        const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
        if (actorCtxHdr && actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
          return true;
        }
        const rawCookie = String(req.headers['cookie'] ?? '');
        const cookieMatch = rawCookie.match(/panoptesh_session=([^;\s]+)/);
        const sessionCandidate =
          (typeof req.headers['x-session-token'] === 'string' && req.headers['x-session-token']) ||
          (typeof req.headers['authorization'] === 'string'
            ? req.headers['authorization'].replace(/^Bearer\s+/i, '').trim()
            : '') ||
          (cookieMatch ? `panoptesh_session=${cookieMatch[1]}` : '');
        const authRes = verifySignedSessionToken(sessionCandidate, sessionSecret);
        if (authRes.valid && authRes.payload) {
          const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
          if (!revoked) return true;
        }
        const portalBase = (process.env['PANOPTESH_PORTAL_URL'] ?? 'http://127.0.0.1:4100').replace(/\/$/, '');
        res.writeHead(302, {
          Location: `${portalBase}/login?returnTo=${encodeURIComponent(req.url ?? '/')}`,
          'Cache-Control': 'no-store',
        });
        res.end();
        return false;
      };

      // 8. GET /kds — Kitchen Display System screen
      if (pathname === '/kds' && method === 'GET') {
        if (!(await requirePosSsrAuth())) return;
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
        if (!(await requirePosSsrAuth())) return;
        const store = getLivePosKdsStore(tenantId);
        const liveMenuTiles = (store.livePgMenuItems ?? []).map((m) => ({
          code: m.plu_code,
          name: m.item_name_tr,
          category: (m.kds_station_code === 'COLD_BAR' ? 'Thermal Detox & Spa' : m.kds_station_code === 'PASTRY' ? 'Desserts & Tea' : 'Anatolian Grill') as 'Anatolian Grill' | 'Thermal Detox & Spa' | 'Desserts & Tea',
          priceTry: Number(m.sale_price_try || 0).toFixed(2),
          kdvPercent: (m.tax_type_code === 'KDV_20' ? 20 : m.tax_type_code === 'KDV_1' ? 1 : 10) as 1 | 10 | 20,
          courseNumber: 1 as 1 | 2 | 3,
          station: m.kds_station_code || 'KDS-HOT-LINE',
        }));
        const posVNode = h(TouchPosTerminalScreen, {
          terminalId: 'POS-TERM-01',
          tenantId,
          liveState: store,
          menuItems: liveMenuTiles,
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
                <input id="tableCode" name="tableCode" value="" placeholder="Table Code" />
              </div>
              <div class="form-group">
                <label for="covers">Covers</label>
                <input id="covers" name="covers" type="number" value="2" />
              </div>
              <div class="form-group">
                <label for="itemName">Item Name</label>
                <input id="itemName" name="itemName" value="" placeholder="Menu Item Name" />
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
              <button type="submit" class="btn-submit">Fire Course to KDS</button>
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
              <div class="form-group">
                <label for="settleRoomNumber">Room Number</label>
                <input id="settleRoomNumber" name="roomNumber" value="" placeholder="Room Number (for Room Charge)" />
              </div>
              <div class="form-group">
                <label for="settleWristbandId">MIFARE Wristband ID</label>
                <input id="settleWristbandId" name="wristbandId" value="" placeholder="Optional MIFARE Wristband UID" />
              </div>
              <button type="submit" class="btn-submit">Settle Check</button>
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
      if (isPgConnectivityError(err)) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: false,
            error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
            message,
          }),
        );
        return;
      }
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Internal Server Error', message }));
    }
  });

  return server;
}
