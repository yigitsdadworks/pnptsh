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
import { createHash, randomUUID } from 'node:crypto';
import { URL } from 'node:url';
import {
  Money,
  Decimal,
  toDecimal,
  allocateKurusWaterfall,
  StaffIamAuthenticator,
  verifySignedSessionToken,
  verifyActorSessionSignature,
  buildActorContextFromSessionPayload,
  PostgresStaffSessionStore,
  signBridgeEventPayload,
  buildCrossAppEventId,
  startCrossAppEventDelivery,
  assertBridgeSecretConfigured,
  isExplicitRamTestMode,
  can,
  toClientSafeError,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  allocateDiscountsAcrossPosLines,
  computeNetAndKdvFromGross,
  type DiscountablePosLineInput,
  type PersistedPosDiscountInput,
  type SupportedKdvRate,
} from './pos-discount-pricing.js';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
  FacilityTopologyRepository,
  CorePmsOperationsRepository,
  ServiceTicketRepository,
  ExternalIntegrationHubRepository,
  toDeterministicUuid,
  type TicketCategoryCode,
  type TicketPriorityCode,
  type TicketVisibilityScope,
  resolveTenantWriteContextTx,
  resolveProfitCenterVknTx,
  resolveTenantContextErrorHttpStatus,
  insertBalancedFolioDoubleEntryTx,
  resolveBusinessDateTx,
  resolveActiveFolioWindowByRoomOrReservation,
  resolvePosOutletRevenueGlAccountTx,
  resolveTenderGlAccountTx,
  resolvePosBomRecipeIngredientsTx,
  depleteFefoBySkuAtomicTx,
  FolioResolutionError,
  recordAuditTrailEventTx,
  isPgConnectivityError,
  kdvPercentForPluTaxTypeCode,
  normalizeStatutoryKdvPct,
  resolveOutputKdvGlAccount,
  parsePosCardAuthEvidence,
  enqueueTahsilatOutboxTx,
  insertPosCardAuthEvidenceTx,
  finalizeTahsilatAttemptTx,
  type PosCardAuthEvidence,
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
  type LivePosDiscountEntry,
  type LivePosBomDepletionRecord,
  type LiveKdsTicket,
  type LiveKdsTicketItem,
  type PosCheckStatus,
  type KdsTicketStatus,
  type PosLineFireStatus,
} from './screens/PosAndKdsScreens.js';
import { type OkcTahsilatRequestV1 } from '@panoptesh/contracts';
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

function requirePosTenantUuid(tenantId: string): string {
  const trimmed = tenantId.trim();
  if (!trimmed) {
    throw new Error('TENANT_ID_REQUIRED');
  }
  return toDeterministicUuid('tenant', trimmed);
}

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

export const POS_SUPERVISOR_ROLES = new Set([
  'SUPERADMIN',
  'SUPER_ADMIN',
  'SYSTEM_ADMIN',
  'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
  'GENERAL_MANAGER',
  'D01_GENERAL_MANAGER',
  'D01_RESIDENT_MANAGER_HOTEL_MANAGER',
  'D01_EXECUTIVE_ASSISTANT_MANAGER',
  'FB_OUTLET_CAPTAIN',
  'D09_FOOD_BEVERAGE_DIRECTOR',
  'D09_ASSISTANT_F_B_MANAGER',
  'D09_RESTAURANT_OUTLET_MANAGER',
  'D09_BAR_BEVERAGE_MANAGER',
  'D09_HEAD_WAITER_CAPTAIN',
  'D05_FRONT_OFFICE_MANAGER',
  'D05_ASSISTANT_FOM_DUTY_MANAGER',
  'D05_NIGHT_MANAGER',
  'NIGHT_AUDITOR',
  'D05_NIGHT_AUDITOR',
  'FINANCIAL_CONTROLLER',
  'D16_FINANCIAL_CONTROLLER',
  'D16_CHIEF_FINANCIAL_OFFICER',
]);

async function verifyPosSupervisorPinAsync(
  candidatePin: string,
  supervisorActorId?: string,
): Promise<{ authorized: boolean; verifiedActorId?: string }> {
  const trimmedPin = candidatePin.trim();
  const trimmedActorId = supervisorActorId?.trim() || '';
  if (!trimmedPin || !trimmedActorId) {
    return { authorized: false };
  }
  const member = StaffIamAuthenticator.getStaffDirectoryMember(trimmedActorId);
  if (
    member &&
    member.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' &&
    POS_SUPERVISOR_ROLES.has(member.roleCode) &&
    (await StaffIamAuthenticator.verifyPinHashConstantTimeAsync(trimmedPin, member.pinSalt, member.pinHashHex))
  ) {
    return { authorized: true, verifiedActorId: member.actorId };
  }
  return { authorized: false };
}

const BRIDGE_CONFIG_ALLOWED_ROLES = new Set([
  'SUPERADMIN',
  'SUPER_ADMIN',
  'SYSTEM_ADMIN',
  'IT_ADMIN',
  'PROPERTY_IT_MANAGER',
  'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
  'D20_PROPERTY_IT_MANAGER',
]);

function isMetadataOrPrivateBridgeHost(hostnameRaw: string): { isMetadata: boolean; isPrivateOrLocal: boolean } {
  const host = hostnameRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === '169.254.169.254' ||
    host.startsWith('169.254.') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host.endsWith('.metadata.internal')
  ) {
    return { isMetadata: true, isPrivateOrLocal: true };
  }
  const isLoopbackOrPrivate =
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.');
  return { isMetadata: false, isPrivateOrLocal: isLoopbackOrPrivate };
}

function validateAllowedBridgeUrl(
  rawUrl: string,
  initialBridgeUrl?: string,
): { valid: true; normalizedUrl: string } | { valid: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'EMPTY_BRIDGE_URL' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'MALFORMED_BRIDGE_URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'UNSUPPORTED_BRIDGE_PROTOCOL' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'CREDENTIALS_NOT_ALLOWED_IN_BRIDGE_URL' };
  }
  const hostCheck = isMetadataOrPrivateBridgeHost(parsed.hostname);
  if (hostCheck.isMetadata) {
    return { valid: false, reason: 'SSRF_METADATA_IP_BLOCKED' };
  }

  const allowlistedOrigins = new Set<string>();
  const explicitlyLocalTrustedOrigins = new Set<string>();
  const addAllowedCandidate = (candidate: string | undefined, allowLocal: boolean): void => {
    if (!candidate || !candidate.trim()) return;
    const withScheme = /^https?:\/\//i.test(candidate.trim())
      ? candidate.trim()
      : `https://${candidate.trim()}`;
    try {
      const u = new URL(withScheme);
      allowlistedOrigins.add(u.origin);
      if (allowLocal) explicitlyLocalTrustedOrigins.add(u.origin);
    } catch {
      // Ignore malformed env origin entry
    }
  };
  for (const entry of (process.env['PANOPTESH_BRIDGE_ALLOWLIST'] ?? '').split(',')) {
    addAllowedCandidate(entry, true);
  }
  addAllowedCandidate(initialBridgeUrl, true);
  addAllowedCandidate(process.env['PUBLIC_APP_URL'], false);
  addAllowedCandidate(process.env['VERCEL_PROJECT_PRODUCTION_URL'], false);

  if (hostCheck.isPrivateOrLocal && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED' };
  }
  if (!allowlistedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_NOT_ALLOWLISTED' };
  }
  if (parsed.protocol !== 'https:' && !explicitlyLocalTrustedOrigins.has(parsed.origin)) {
    return { valid: false, reason: 'BRIDGE_URL_REQUIRES_HTTPS' };
  }
  return { valid: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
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
  terminalId?: string | undefined;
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
            metaEl.textContent = (checkId || 'New Check') + ' · ' + tableCode + ' · Seller VKN: VKN_HOTEL_OPCO_01';
          }
          var fallbackTableInput = document.getElementById('tableCode');
          if (fallbackTableInput && typeof fallbackTableInput.value === 'string') {
            fallbackTableInput.value = tableCode;
          }
          var targetActionSelectors = [
            '[data-action="pos-add-item"]',
            '[data-action="pos-fire-course"]',
            '[data-action="pos-settle-check"]',
            '[data-action="pos-split-check"]',
            '[data-action="pos-apply-discount"]',
            '[data-testid="pos-apply-discount-btn"]',
            '[data-action="pos-transfer-item"]',
            '[data-testid="pos-transfer-item-btn"]',
            '[data-action="pos-reassign-server"]',
            '[data-testid="pos-reassign-server-btn"]',
            '[data-testid="pos-transfer-table-btn"]',
            '[data-action="pos-transfer-table"]',
            '[data-testid="pos-merge-tables-btn"]',
            '[data-action="pos-merge-tables"]',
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
          if (!checkId) {
            var emptyLinesListEl = document.querySelector('.check-lines-list');
            if (emptyLinesListEl) emptyLinesListEl.innerHTML = '';
            var emptySubEl = document.querySelector('[data-testid="pos-check-subtotal"]');
            if (emptySubEl) emptySubEl.textContent = '0.00 TRY';
            var emptyVatEl = document.querySelector('[data-testid="pos-check-vat"]');
            if (emptyVatEl) emptyVatEl.textContent = '0.00 TRY';
            var emptyTotalEl = document.querySelector('[data-testid="pos-check-total"]');
            if (emptyTotalEl) emptyTotalEl.textContent = '0.00 TRY';
            var emptyServerEl = document.querySelector('[data-testid="pos-check-server-badge"]');
            if (emptyServerEl) emptyServerEl.textContent = 'Unassigned';
            if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('Vacant Table Selected', tableCode + ' selected — tap any menu item to open a new check.', 'info');
            }
            return;
          }
          fetch('/api/pos/live-state')
            .then(function(r) { return r.json(); })
            .then(function(storeData) {
              var openChecks = (storeData && storeData.openChecks) || [];
              var selectedChk = openChecks.find(function(c) { return c.checkId === checkId; });
              if (selectedChk) {
                var activeItems = Array.isArray(selectedChk.items)
                  ? selectedChk.items.filter(function(it) {
                      return !it.voided && it.fireStatus !== 'VOIDED' && Number(it.quantity == null ? 1 : it.quantity) > 0;
                    })
                  : [];
                var firstLineId = activeItems.length > 0 ? (activeItems[0].lineId || '') : '';
                var targetLineInputEl = document.querySelector('[data-testid="pos-void-target-line-id"]');
                if (targetLineInputEl) targetLineInputEl.value = firstLineId;
                var mgrVoidBtnEl = document.querySelector('[data-testid="pos-manager-void-btn"]');
                if (mgrVoidBtnEl) mgrVoidBtnEl.setAttribute('data-line-id', firstLineId);
                var xferItemBtnEl = document.querySelector('[data-testid="pos-transfer-item-btn"]');
                if (xferItemBtnEl) xferItemBtnEl.setAttribute('data-line-id', firstLineId);
                var linesListEl = document.querySelector('.check-lines-list');
                if (linesListEl) {
                  linesListEl.innerHTML = activeItems.map(function(it, idx) {
                    var lineId = it.lineId || ('L-' + idx);
                    var seatLabel = it.seatNumber ? ('Seat ' + it.seatNumber) : ('Seat ' + ((idx % (selectedChk.covers || 4)) + 1));
                    var courseLabel = it.courseNumber ? (' · C' + it.courseNumber) : '';
                    var modSuffix = (Array.isArray(it.modifiers) && it.modifiers.length > 0) ? (' · [' + it.modifiers.join(', ') + ']') : '';
                    var allergySuffix = it.allergyNotes ? (' · ALLERGY: ' + it.allergyNotes) : '';
                    return '<div data-testid="pos-check-line-' + idx + '" class="check-line-item">' +
                      '<div data-testid="check-line-' + lineId + '" class="flex items-center justify-between w-full gap-2">' +
                        '<div class="flex items-center gap-2">' +
                          '<input type="checkbox" data-testid="pos-split-item-checkbox-' + lineId + '" data-split-line-id="' + lineId + '" title="Select item for BY_ITEM split" />' +
                          '<span class="line-qty badge badge-blue font-mono">' + (it.quantity || 1) + 'x</span>' +
                          '<div class="line-details flex flex-col">' +
                            '<span class="line-name font-semibold text-slate-100">' + it.name + '</span>' +
                            '<span class="line-tax-cat text-xs text-slate-400 font-mono">' +
                              (it.code || ('PLU-10' + (idx + 1))) + ' · KDV %' + (it.kdvPercent || 10) + ' · ' + seatLabel + courseLabel + modSuffix + allergySuffix +
                            '</span>' +
                          '</div>' +
                        '</div>' +
                        '<div class="flex items-center gap-2">' +
                          '<div class="line-gross font-mono font-bold text-slate-100">' + (it.grossTry || (it.unitPriceTry + ' TRY')) + '</div>' +
                          '<button type="button" data-testid="pos-void-line-btn-' + lineId + '" data-action="pos-void-or-comp-item" data-check-id="' + checkId + '" data-line-id="' + lineId + '" data-item-code="' + (it.code || '') + '" data-item-name="' + it.name + '" data-amount-try="' + String(it.grossTry || it.unitPriceTry || '0.00').replace(/[^0-9.-]/g, '') + '" class="neon-row-btn">Void</button>' +
                        '</div>' +
                      '</div>' +
                    '</div>';
                  }).join('');
                }
                var subEl = document.querySelector('[data-testid="pos-check-subtotal"]');
                if (subEl && selectedChk.subtotalTryFormatted) {
                  subEl.textContent = selectedChk.subtotalTryFormatted;
                }
                var vatEl = document.querySelector('[data-testid="pos-check-vat"]');
                if (vatEl && selectedChk.vatTryFormatted) {
                  vatEl.textContent = selectedChk.vatTryFormatted;
                }
                var totalEl = document.querySelector('[data-testid="pos-check-total"]');
                if (totalEl && selectedChk.totalTryFormatted) {
                  totalEl.textContent = selectedChk.totalTryFormatted;
                }
                var serverBadgeEl = document.querySelector('[data-testid="pos-check-server-badge"]');
                if (serverBadgeEl) {
                  serverBadgeEl.textContent = selectedChk.serverName || selectedChk.waiterUserId || 'Floor Staff';
                }
                var subListEl = document.querySelector('[data-testid="pos-split-subchecks-list"]');
                if (subListEl && Array.isArray(selectedChk.subChecks) && selectedChk.subChecks.length > 0) {
                  subListEl.innerHTML = selectedChk.subChecks.map(function(sub) {
                    return '<div data-testid="pos-subcheck-' + sub.subCheckId + '" class="flex items-center justify-between gap-2 text-xs font-mono p-2 rounded border" style="background: var(--bg-surface); border-color: var(--border-hairline);">' +
                      '<span style="color:var(--text-secondary);font-weight:600;">' + sub.subCheckId + ' (' + (sub.seatLabel || ('Seat ' + sub.shareIndex)) + ')</span>' +
                      '<div class="flex items-center gap-2">' +
                        '<span style="color:var(--text-primary);font-weight:700;">' + sub.amountTry + ' TRY</span>' +
                        (sub.status === 'SETTLED'
                          ? '<span class="badge badge-green" data-testid="pos-subcheck-settled-' + sub.subCheckId + '">SETTLED</span>'
                          : '<select id="pos-subcheck-tender-' + sub.subCheckId + '" data-testid="pos-subcheck-tender-' + sub.subCheckId + '" data-subcheck-id="' + sub.subCheckId + '" class="px-1.5 py-0.5 rounded border text-xs" style="background:var(--surface-2);border-color:var(--border-subtle);color:var(--text-primary);font-size:11px;"><option value="CASH">CASH</option><option value="CARD">CARD</option><option value="ROOM_CHARGE">ROOM_CHARGE</option></select>' +
                            '<button type="button" data-testid="pos-pay-subcheck-btn-' + sub.subCheckId + '" data-action="pos-settle-subcheck" data-check-id="' + checkId + '" data-subcheck-id="' + sub.subCheckId + '" data-amount-try="' + sub.amountTry + '" class="neon-row-btn neon-row-btn--accent" style="font-size:11px;padding:2px 8px;">Pay Sub-Check</button>') +
                      '</div>' +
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

          var splitPayload = {
            checkId: chkId,
            splitMode: mode,
            splitCount: countVal
          };
          if (mode === 'BY_ITEM') {
            var checkedSplitBoxes = document.querySelectorAll('[data-split-line-id]:checked');
            var selectedItemIds = [];
            if (checkedSplitBoxes && typeof checkedSplitBoxes.forEach === 'function') {
              checkedSplitBoxes.forEach(function(cb) {
                var lid = cb.getAttribute('data-split-line-id');
                if (lid) selectedItemIds.push(lid);
              });
            }
            if (selectedItemIds.length > 0) {
              splitPayload.itemIds = selectedItemIds;
            }
          }

          fetch('/api/pos/split-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(splitPayload)
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && Array.isArray(data.subChecks)) {
              var listEl = document.querySelector('[data-testid="pos-split-subchecks-list"]');
              if (listEl) {
                listEl.innerHTML = data.subChecks.map(function(sub) {
                  return '<div data-testid="pos-subcheck-' + sub.subCheckId + '" class="flex items-center justify-between gap-2 text-xs font-mono p-2 rounded border" style="background: var(--bg-surface); border-color: var(--border-hairline);">' +
                    '<span style="color:var(--text-secondary);font-weight:600;">' + sub.subCheckId + ' (Seat ' + sub.shareIndex + ')</span>' +
                    '<div class="flex items-center gap-2">' +
                      '<span style="color:var(--text-primary);font-weight:700;">' + sub.amountTry + ' TRY</span>' +
                      '<select id="pos-subcheck-tender-' + sub.subCheckId + '" data-testid="pos-subcheck-tender-' + sub.subCheckId + '" data-subcheck-id="' + sub.subCheckId + '" class="px-1.5 py-0.5 rounded border text-xs" style="background:var(--surface-2);border-color:var(--border-subtle);color:var(--text-primary);font-size:11px;"><option value="CASH">CASH</option><option value="CARD">CARD</option><option value="ROOM_CHARGE">ROOM_CHARGE</option></select>' +
                      '<button type="button" data-testid="pos-pay-subcheck-btn-' + sub.subCheckId + '" data-action="pos-settle-subcheck" data-check-id="' + (data.checkId || chkId) + '" data-subcheck-id="' + sub.subCheckId + '" data-amount-try="' + sub.amountTry + '" class="neon-row-btn neon-row-btn--accent" style="font-size:11px;padding:2px 8px;">Pay Sub-Check</button>' +
                    '</div>' +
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

        var subPayBtn = target.closest('[data-action="pos-settle-subcheck"]');
        if (subPayBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var scCheckId = subPayBtn.getAttribute('data-check-id') || '';
          var scId = subPayBtn.getAttribute('data-subcheck-id') || '';
          var tenderSelectEl = document.querySelector('[data-testid="pos-subcheck-tender-' + scId + '"]');
          var scTender = (tenderSelectEl && tenderSelectEl.value) ? String(tenderSelectEl.value) : (subPayBtn.getAttribute('data-tender-type') || 'CASH');
          var nfcRoomEl = document.getElementById('pos-nfc-room-input');
          var scRoomNumber = (nfcRoomEl && typeof nfcRoomEl.value === 'string') ? nfcRoomEl.value.trim() : '';
          var settlePayload = {
            checkId: scCheckId,
            subCheckId: scId,
            paymentMethod: scTender,
            tenderType: scTender
          };
          if (scTender === 'ROOM_CHARGE' && scRoomNumber) {
            settlePayload.roomNumber = scRoomNumber;
          }
          fetch('/api/pos/settle-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settlePayload)
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              subPayBtn.textContent = 'SETTLED';
              subPayBtn.disabled = true;
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast('Sub-Check Settled', scId + ' settled (' + scTender + ').', 'success');
              }
            } else if (data && data.ok === false && window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('Sub-Check Settlement Failed', data.message || data.error || 'Settlement rejected.', 'error');
            }
          })
          .catch(function() {});
          return;
        }

        var recallBtn = target.closest('[data-action="kds-recall-ticket"]');
        if (recallBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var rTktId = recallBtn.getAttribute('data-ticket-id') || '';
          fetch('/api/kds/recall-ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ticketId: rTktId })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok && window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('KDS Ticket Recalled', rTktId + ' recalled to IN_PREP.', 'info');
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
          var targetLineInput = document.querySelector('[data-testid="pos-void-target-line-id"]');
          var vLineId = voidBtn.getAttribute('data-line-id') || (targetLineInput && targetLineInput.value) || '';
          var vItemCode = voidBtn.getAttribute('data-item-code') || '';
          var vItemName = voidBtn.getAttribute('data-item-name') || 'Menu Item';
          var vAmountTry = voidBtn.getAttribute('data-amount-try') || '0.00';
          var opSelect = document.querySelector('[data-testid="pos-void-operation-select"]');
          var pinInput = document.querySelector('[data-testid="pos-manager-pin-input"]');
          var reasonInput = document.querySelector('[data-testid="pos-void-reason-input"]');
          var voidQtyInput = document.querySelector('[data-testid="pos-void-quantity-input"]');
          var seatSelect = document.querySelector('[data-testid="pos-seat-select"]');

          var opVal = (opSelect && opSelect.value) || 'MANAGER_VOID';
          var pinVal = pinInput ? pinInput.value : '';
          var reasonVal = (reasonInput && reasonInput.value) || 'GUEST_CHANGED_MIND';
          var voidQtyRaw = (voidQtyInput && voidQtyInput.value) ? String(voidQtyInput.value).trim() : '';
          var voidQtyNum = voidQtyRaw ? Number(voidQtyRaw) : undefined;
          var seatVal = (seatSelect && seatSelect.value) ? parseInt(String(seatSelect.value), 10) : 1;

          var activeModifierEls = document.querySelectorAll('[data-testid^="pos-modifier-pill-"][data-selected="true"]');
          var selectedMods = [];
          if (activeModifierEls && activeModifierEls.length > 0) {
            activeModifierEls.forEach(function(el) {
              var m = el.getAttribute('data-modifier') || (el.textContent || '').trim();
              if (m) selectedMods.push(m);
            });
          }

          var voidPayload = {
            checkId: vChkId,
            lineId: vLineId,
            itemCode: vItemCode,
            itemName: vItemName,
            amountTry: vAmountTry,
            operation: opVal,
            managerPin: pinVal,
            reasonCode: reasonVal,
            seatNumber: seatVal,
            modifiers: selectedMods
          };
          if (voidQtyNum !== undefined && isFinite(voidQtyNum) && voidQtyNum > 0) {
            voidPayload.voidQuantity = voidQtyNum;
          }

          fetch('/api/pos/void-or-comp-item', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(voidPayload)
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              var totalEl = document.querySelector('[data-testid="pos-check-total"]');
              if (totalEl && data.newCheckTotalTry) {
                totalEl.textContent = data.newCheckTotalTry + ' TRY';
              }
              var lineEl = document.querySelector('[data-testid="check-line-' + vLineId + '"]');
              if (lineEl) {
                if (data.isPartialVoid && typeof data.remainingQuantity === 'number' && data.remainingQuantity > 0) {
                  var qEl = lineEl.querySelector('[data-pos-line-qty]');
                  if (qEl) qEl.textContent = data.remainingQuantity + '×';
                  if (data.remainingLineTotalTry) {
                    var mEl = lineEl.querySelector('.neon-pos-line-meta');
                    if (mEl) mEl.textContent = data.remainingLineTotalTry + ' TRY';
                  }
                } else if (lineEl.parentNode) {
                  lineEl.parentNode.remove();
                }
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
          return;
        }

        var transferBtn = target.closest('[data-testid="pos-transfer-table-btn"], [data-action="pos-transfer-table"]');
        if (transferBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var tChkId = transferBtn.getAttribute('data-check-id') || '';
          var targetTableInput = document.querySelector('[data-testid="pos-transfer-target-table-input"]');
          var tTargetTable = (targetTableInput && targetTableInput.value ? String(targetTableInput.value).trim() : '') || transferBtn.getAttribute('data-target-table-id') || '';
          if (!tTargetTable && typeof window.prompt === 'function') {
            tTargetTable = String(window.prompt('Enter target table code (e.g. T-15):', '') || '').trim();
          }
          if (!tChkId || !tTargetTable) return;
          fetch('/api/pos/transfer-table', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ checkId: tChkId, targetTableId: tTargetTable })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              var badgeEl = document.querySelector('[data-testid="active-table-badge"]');
              if (badgeEl && data.targetTableCode) {
                badgeEl.textContent = data.targetTableCode + ' · Active';
              }
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast('Table Transferred', tChkId + ' moved to ' + (data.targetTableCode || tTargetTable), 'success');
              }
            } else if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('Transfer Failed', (data && (data.message || data.error)) || 'Could not transfer table', 'error');
            }
          })
          .catch(function() {});
          return;
        }

        var mergeBtn = target.closest('[data-testid="pos-merge-tables-btn"], [data-action="pos-merge-tables"]');
        if (mergeBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var mSrcChkId = mergeBtn.getAttribute('data-check-id') || '';
          var mergeTargetSelect = document.querySelector('[data-testid="pos-merge-target-check-select"]');
          var mTgtChkId = (mergeTargetSelect && mergeTargetSelect.value ? String(mergeTargetSelect.value).trim() : '') || mergeBtn.getAttribute('data-target-check-id') || '';
          if (!mTgtChkId && typeof window.prompt === 'function') {
            mTgtChkId = String(window.prompt('Enter target check ID to merge into:', '') || '').trim();
          }
          if (!mSrcChkId || !mTgtChkId) return;
          fetch('/api/pos/merge-tables', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sourceCheckId: mSrcChkId, targetCheckId: mTgtChkId })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast('Tables Merged', mSrcChkId + ' merged into ' + mTgtChkId + ' (Total: ' + (data.targetTotalTry || '') + ' TRY)', 'success');
              }
            } else if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('Merge Failed', (data && (data.message || data.error)) || 'Could not merge tables', 'error');
            }
          })
          .catch(function() {});
          return;
        }

        var xferItemBtn = target.closest('[data-testid="pos-transfer-item-btn"], [data-action="pos-transfer-item"]');
        if (xferItemBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var xiSrcChk = xferItemBtn.getAttribute('data-check-id') || '';
          var xiTargetSel = document.querySelector('[data-testid="pos-transfer-item-target-select"]');
          var xiTgtChk = (xiTargetSel && xiTargetSel.value ? String(xiTargetSel.value).trim() : '') || xferItemBtn.getAttribute('data-target-check-id') || '';
          var checkedBox = document.querySelector('[data-split-line-id]:checked');
          var xiLineId = (checkedBox && checkedBox.getAttribute('data-split-line-id')) || xferItemBtn.getAttribute('data-line-id') || '';
          if (!xiSrcChk || !xiTgtChk || !xiLineId) return;
          fetch('/api/pos/transfer-item', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sourceCheckId: xiSrcChk, targetCheckId: xiTgtChk, lineId: xiLineId })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok && window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
              window.PanopteshUI.toast('Item Transferred', xiLineId + ' moved to ' + xiTgtChk, 'success');
            }
          })
          .catch(function() {});
          return;
        }

        var reassignBtn = target.closest('[data-testid="pos-reassign-server-btn"], [data-action="pos-reassign-server"]');
        if (reassignBtn) {
          ev.preventDefault();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          var rsChk = reassignBtn.getAttribute('data-check-id') || '';
          var rsInput = document.querySelector('[data-testid="pos-reassign-server-input"]');
          var rsWaiter = (rsInput && rsInput.value ? String(rsInput.value).trim() : '') || reassignBtn.getAttribute('data-waiter-actor-id') || '';
          if (!rsChk || !rsWaiter) return;
          fetch('/api/pos/reassign-server', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ checkId: rsChk, newWaiterActorId: rsWaiter })
          })
          .then(function(r) { return r.json(); })
          .then(function(data) {
            if (data && data.ok) {
              var srvBadge = document.querySelector('[data-testid="pos-check-server-badge"]');
              if (srvBadge) srvBadge.textContent = data.serverName || rsWaiter;
              if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                window.PanopteshUI.toast('Server Reassigned', rsChk + ' assigned to ' + (data.serverName || rsWaiter), 'success');
              }
            }
          })
          .catch(function() {});
          return;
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

/**
 * Wave-19 P0-2: deterministic per-bucket, per-sub-check POS room-charge reference
 * `<checkId>[:<subCheckId>]-KDV<rate>`. Over 64 chars the tail is replaced by a hash of the
 * full base (never blind truncation), so distinct checks/sub-checks never collide.
 */
export function buildPosRoomChargeReference(
  checkId: string,
  subCheckId: string | null | undefined,
  kdvPercent: number,
): string {
  const base = subCheckId ? `${checkId}:${subCheckId}` : checkId;
  const suffix = `-KDV${kdvPercent}`;
  const full = `${base}${suffix}`;
  if (full.length <= 64) return full;
  const digest = createHash('sha256').update(base, 'utf8').digest('hex').slice(0, 16);
  const keep = Math.max(0, 64 - suffix.length - 1 - digest.length);
  return `${base.slice(0, keep)}~${digest}${suffix}`;
}

export function createPosKdsTerminalServer(options?: PosKdsServerOptions): PosKdsTerminalServer {
  const tenantId = options?.tenantId ?? 'default';
  const initialPortalBridgeUrl: string | undefined = options?.portalBridgeUrl;
  let currentPortalBridgeUrl: string | undefined = initialPortalBridgeUrl;
  assertBridgeSecretConfigured(
    initialPortalBridgeUrl,
    options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'],
  );
  const bridgeEventsEmitted: CrossAppMutationPayload[] = [];
  const configuredTerminalId =
    options?.terminalId?.trim() || process.env['PANOPTESH_POS_TERMINAL_ID']?.trim() || '';
  const touchPosControllers = new Map<string, TouchPosTerminalController>();
  const resolveTouchPosController = (
    requestedTerminalId?: unknown,
    fallbackOutletCode?: unknown,
  ): TouchPosTerminalController => {
    const reqId = typeof requestedTerminalId === 'string' ? requestedTerminalId.trim() : '';
    const outletId = typeof fallbackOutletCode === 'string' ? fallbackOutletCode.trim() : '';
    const effectiveTerminalId = reqId || configuredTerminalId || outletId;
    if (!effectiveTerminalId) {
      throw new Error(
        'POS_TERMINAL_ID_REQUIRED: Explicit terminalId, outletCode, or PANOPTESH_POS_TERMINAL_ID must be configured.',
      );
    }
    let controller = touchPosControllers.get(effectiveTerminalId);
    if (!controller) {
      controller = new TouchPosTerminalController(effectiveTerminalId, {
        hmacSecret: options?.escrowHmacSecret,
        gmp3Host: options?.gmp3Host,
        gmp3Port: options?.gmp3Port,
        gmp3Transport: options?.gmp3Transport,
      });
      touchPosControllers.set(effectiveTerminalId, controller);
    }
    return controller;
  };
  const pgPersistenceEnabled = options?.enablePostgresWriteThrough !== false;
  const pgDriver: PostgresPoolSqlDriver | undefined = pgPersistenceEnabled
    ? (options?.pgDriver ?? getSharedPostgresPoolDriver())
    : undefined;
  const pgWriteThrough =
    options?.pgAdapter ??
    (pgPersistenceEnabled && !options?.pgDriver ? new LivePostgresWriteThroughAdapter() : undefined);

  let pgHydratePromise: Promise<void> | null = null;

  async function ensurePosHydratedFromPostgres(): Promise<void> {
    if (!pgDriver) return;
    if (!pgHydratePromise) {
      pgHydratePromise = (async () => {
        const store = getLivePosKdsStore(tenantId);
        const tenantUuidHydrate = requirePosTenantUuid(tenantId);
        const normalizeCourse = (raw: unknown): 1 | 2 | 3 => {
          const n = Number(raw);
          return n === 2 ? 2 : n === 3 ? 3 : 1;
        };
        const normalizeLineFireStatus = (raw: string | null | undefined): PosLineFireStatus => {
          const up = String(raw || 'HELD').trim().toUpperCase();
          if (
            up === 'HELD' ||
            up === 'FIRED' ||
            up === 'IN_PREP' ||
            up === 'READY' ||
            up === 'SERVED' ||
            up === 'BUMPED' ||
            up === 'VOIDED'
          ) {
            return up;
          }
          return 'HELD';
        };
        const normalizeKdsStatus = (raw: string | null | undefined): KdsTicketStatus => {
          const up = String(raw || 'FIRED').trim().toUpperCase();
          if (
            up === 'HELD' ||
            up === 'HOLD' ||
            up === 'FIRED' ||
            up === 'IN_PREP' ||
            up === 'READY' ||
            up === 'PLATED' ||
            up === 'SERVED' ||
            up === 'BUMPED' ||
            up === 'VOID_ALERT'
          ) {
            return up;
          }
          return 'FIRED';
        };
        const extractModifiers = (rawJson: unknown): string[] => {
          if (Array.isArray(rawJson)) {
            return rawJson.map((m) => String(m).trim()).filter(Boolean);
          }
          if (rawJson && typeof rawJson === 'object') {
            const obj = rawJson as Record<string, unknown>;
            if (Array.isArray(obj['modifiers'])) {
              return (obj['modifiers'] as unknown[]).map((m) => String(m).trim()).filter(Boolean);
            }
          }
          return [];
        };
        const extractDietaryFlags = (rawJson: unknown): string[] => {
          if (rawJson && typeof rawJson === 'object' && !Array.isArray(rawJson)) {
            const obj = rawJson as Record<string, unknown>;
            if (Array.isArray(obj['dietaryFlags'])) {
              return (obj['dietaryFlags'] as unknown[]).map((f) => String(f).trim()).filter(Boolean);
            }
          }
          return [];
        };

        const [liveHydrated, topo, posCatalog, checkedInRoomsPg] = await Promise.all([
          pgDriver
            .withTenantTransaction(tenantUuidHydrate, async (client) => {
              const checksRes = await client.query<{
                pos_check_id: string;
                check_code: string | null;
                check_status: string | null;
                settlement_tender: string | null;
                guest_cover_count: number | null;
                table_number: string | null;
                outlet_code: string | null;
                seller_vkn: string | null;
                waiter_user_id: string | null;
                server_name: string | null;
              }>(
                `SELECT h.pos_check_id::text,
                        h.check_code,
                        h.check_status,
                        h.settlement_tender,
                        h.guest_cover_count,
                        dt.table_number,
                        COALESCE(pc.facility_code, 'MAIN_RESTAURANT') AS outlet_code,
                        COALESCE(v.vkn_tax_number, '9990001111') AS seller_vkn,
                        h.waiter_user_id::text AS waiter_user_id,
                        COALESCE(NULLIF(TRIM(su.full_name), ''), su.username, '') AS server_name
                   FROM public.pos_check_header h
                   LEFT JOIN public.pos_dining_table dt
                     ON dt.table_id = h.table_id AND dt.tenant_id = h.tenant_id
                   LEFT JOIN public.profit_center_facility pc
                     ON pc.profit_center_id = h.profit_center_id AND pc.tenant_id = h.tenant_id
                   LEFT JOIN public.legal_entity_vkn v
                     ON v.vkn_id = h.seller_vkn_id AND v.tenant_id = h.tenant_id
                   LEFT JOIN public.iam_staff_user su
                     ON su.user_id = h.waiter_user_id AND su.tenant_id = h.tenant_id
                  WHERE h.tenant_id = $1::uuid
                    AND h.closed_at IS NULL
                    AND COALESCE(h.check_status, 'OPEN') NOT IN (
                      'SETTLED_ROOM_CHARGE', 'SETTLED_OKC_FISCAL', 'SETTLED_OKC_CARD', 'CLOSED', 'MERGED_CLOSED', 'VOIDED'
                    )
                    AND COALESCE(h.settlement_tender, '') NOT IN (
                      'SETTLED_ROOM_CHARGE', 'SETTLED_OKC_FISCAL', 'SETTLED_OKC_CARD', 'MERGED_CLOSED'
                    )
                  ORDER BY h.opened_at DESC
                  LIMIT 100`,
                [tenantUuidHydrate],
              );

              const openCheckUuids = checksRes.rows.map((r) => r.pos_check_id);

              const linesRes =
                openCheckUuids.length > 0
                  ? await client.query<{
                      pos_check_id: string;
                      check_line_id: string;
                      line_code: string | null;
                      plu_code: string | null;
                      item_name_tr: string | null;
                      quantity: string;
                      unit_price_try: string;
                      net_payable_try: string;
                      tax_type_code: string | null;
                      is_alcoholic_beverage: boolean | null;
                      seat_no: number | null;
                      course_no: number | null;
                      fire_status: string | null;
                      modifiers_jsonb: unknown;
                      allergy_notes: string | null;
                      requires_modifier: boolean | null;
                      plu_kds_station_code: string | null;
                      ticket_kds_station_code: string | null;
                      ticket_kds_status: string | null;
                      is_voided: boolean;
                      remaining_quantity: string;
                      remaining_payable_try: string;
                      void_reason_code: string | null;
                      void_waste_tracked: boolean | null;
                    }>(
                      `SELECT l.pos_check_id::text,
                              l.check_line_id::text,
                              l.line_code,
                              p.plu_code,
                              p.item_name_tr,
                              l.quantity::text,
                              l.unit_price_try::numeric(18,2)::text AS unit_price_try,
                              l.net_payable_try::numeric(18,2)::text AS net_payable_try,
                              p.tax_type_code,
                              p.is_alcoholic_beverage,
                              l.seat_no,
                              l.course_no,
                              l.fire_status,
                              l.modifiers_jsonb,
                              l.allergy_notes,
                              p.requires_modifier,
                              p.kds_station_code AS plu_kds_station_code,
                              k.kds_station_code AS ticket_kds_station_code,
                              k.kds_status AS ticket_kds_status,
                              ((l.quantity - COALESCE(rev.reversed_qty, 0)) <= 0) AS is_voided,
                              GREATEST(0, l.quantity - COALESCE(rev.reversed_qty, 0))::numeric(10,3)::text AS remaining_quantity,
                              GREATEST(0, l.net_payable_try - COALESCE(rev.reversed_payable_try, 0))::numeric(18,2)::text AS remaining_payable_try,
                              rev.void_reason_code,
                              rev.void_waste_tracked
                         FROM public.pos_check_line l
                         LEFT JOIN public.pos_menu_plu_item p
                           ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                         LEFT JOIN public.pos_kds_ticket_state k
                           ON k.check_line_id = l.check_line_id AND k.tenant_id = l.tenant_id
                         LEFT JOIN LATERAL (
                           SELECT COALESCE(SUM(ABS(r.quantity)), 0) AS reversed_qty,
                                  COALESCE(SUM(ABS(r.net_payable_try)), 0) AS reversed_payable_try,
                                  MAX(r.void_reason_code) AS void_reason_code,
                                  BOOL_OR(COALESCE(r.void_waste_tracked, FALSE)) AS void_waste_tracked
                             FROM public.pos_check_line r
                            WHERE r.tenant_id = l.tenant_id
                              AND r.reverses_check_line_id = l.check_line_id
                         ) rev ON TRUE
                        WHERE l.tenant_id = $1::uuid
                          AND l.pos_check_id = ANY($2::uuid[])
                          AND l.quantity > 0
                          AND l.reverses_check_line_id IS NULL
                        ORDER BY l.created_at ASC, l.line_code ASC NULLS LAST, l.check_line_id ASC`,
                      [tenantUuidHydrate, openCheckUuids],
                    )
                  : { rows: [] };

              const subChecksRes =
                openCheckUuids.length > 0
                  ? await client.query<{
                      pos_check_id: string;
                      sub_check_code: string;
                      share_index: number;
                      seat_label: string | null;
                      split_mode: string | null;
                      allocated_amount_try: string;
                      subtotal_try: string | null;
                      vat_try: string | null;
                      assigned_line_ids_jsonb: unknown;
                      tip_amount_try: string | null;
                      sub_check_status: string;
                      settlement_tender: string | null;
                      settled_at: Date | string | null;
                    }>(
                      `SELECT pos_check_id::text,
                              sub_check_code,
                              share_index,
                              seat_label,
                              split_mode,
                              allocated_amount_try::numeric(18,2)::text AS allocated_amount_try,
                              subtotal_try::numeric(18,2)::text AS subtotal_try,
                              vat_try::numeric(18,2)::text AS vat_try,
                              COALESCE(assigned_line_ids_jsonb, '[]'::jsonb) AS assigned_line_ids_jsonb,
                              tip_amount_try::numeric(18,2)::text AS tip_amount_try,
                              sub_check_status,
                              settlement_tender,
                              settled_at
                         FROM public.pos_check_subcheck
                        WHERE tenant_id = $1::uuid
                          AND pos_check_id = ANY($2::uuid[])
                        ORDER BY share_index ASC, sub_check_code ASC`,
                      [tenantUuidHydrate, openCheckUuids],
                    )
                  : { rows: [] };

              const discountsRes =
                openCheckUuids.length > 0
                  ? await client
                      .query<{
                        discount_id: string;
                        pos_check_id: string;
                        check_line_id: string | null;
                        scope: string;
                        discount_type: string;
                        discount_value: string;
                        discount_amount_try: string;
                        net_reduction_try: string;
                        vat_reduction_try: string;
                        reason: string;
                        authorized_by_actor: string | null;
                        created_at: Date | string;
                      }>(
                        `SELECT discount_id::text,
                                pos_check_id::text,
                                check_line_id::text,
                                scope,
                                discount_type,
                                discount_value::text,
                                discount_amount_try::numeric(18,2)::text AS discount_amount_try,
                                net_reduction_try::numeric(18,2)::text AS net_reduction_try,
                                vat_reduction_try::numeric(18,2)::text AS vat_reduction_try,
                                reason,
                                authorized_by_actor,
                                created_at
                           FROM public.pos_check_discount
                          WHERE tenant_id = $1::uuid
                            AND pos_check_id = ANY($2::uuid[])
                          ORDER BY created_at ASC`,
                        [tenantUuidHydrate, openCheckUuids],
                      )
                      .catch(() => ({ rows: [] }))
                  : { rows: [] };

              const kdsRes = await client.query<{
                check_line_id: string;
                kds_station_code: string;
                kds_status: string;
                ticket_code: string | null;
                course_number: number | null;
                ticket_type: string | null;
                allergy_notes: string | null;
                modifiers_jsonb: unknown;
                fired_at: Date | string | null;
                recalled_at: Date | string | null;
                recall_count: number | null;
                pos_check_id: string | null;
                check_code: string | null;
                table_number: string | null;
                line_code: string | null;
                line_modifiers_jsonb: unknown;
                line_allergy_notes: string | null;
                line_quantity: string | null;
                line_course_no: number | null;
                item_name_tr: string | null;
                void_reason_code: string | null;
              }>(
                `SELECT k.check_line_id::text,
                        k.kds_station_code,
                        k.kds_status,
                        k.ticket_code,
                        k.course_number,
                        k.ticket_type,
                        k.allergy_notes,
                        k.modifiers_jsonb,
                        k.fired_at,
                        k.recalled_at,
                        k.recall_count,
                        l.pos_check_id::text,
                        h.check_code,
                        dt.table_number,
                        l.line_code,
                        l.modifiers_jsonb AS line_modifiers_jsonb,
                        l.allergy_notes AS line_allergy_notes,
                        l.quantity::text AS line_quantity,
                        l.course_no AS line_course_no,
                        p.item_name_tr,
                        l.void_reason_code
                   FROM public.pos_kds_ticket_state k
                   LEFT JOIN public.pos_check_line l
                     ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
                   LEFT JOIN public.pos_check_header h
                     ON h.pos_check_id = l.pos_check_id AND h.tenant_id = k.tenant_id
                   LEFT JOIN public.pos_dining_table dt
                     ON dt.table_id = h.table_id AND dt.tenant_id = k.tenant_id
                   LEFT JOIN public.pos_menu_plu_item p
                     ON p.plu_id = l.plu_id AND p.tenant_id = k.tenant_id
                  WHERE k.tenant_id = $1::uuid
                    AND k.kds_status IN ('FIRED', 'IN_PREP', 'READY', 'PLATED', 'VOID_ALERT', 'HELD', 'HOLD')
                  ORDER BY COALESCE(k.fired_at, l.created_at) DESC NULLS LAST, k.check_line_id DESC
                  LIMIT 200`,
                [tenantUuidHydrate],
              );

              return {
                checks: checksRes.rows,
                lines: linesRes.rows,
                subChecks: subChecksRes.rows,
                discounts: discountsRes.rows,
                kdsRows: kdsRes.rows,
              };
            })
            .catch(() => null),
          new FacilityTopologyRepository(pgDriver).getFullTopologySnapshot(tenantId).catch(() => null),
          new CorePmsOperationsRepository(pgDriver).listPosMenuAndTables(tenantId).catch(() => ({ menuItems: [], diningTables: [] })),
          pgDriver
            .withTenantTransaction(tenantUuidHydrate, async (client) => {
              const res = await client.query<{
                room_number: string;
                pnr_code: string | null;
                guest_name: string | null;
                reservation_id: string;
              }>(
                `SELECT pu.unit_number AS room_number,
                        rm.pnr_code,
                        NULLIF(TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')), '') AS guest_name,
                        rm.reservation_id::text
                   FROM public.reservation_master rm
                   JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id AND pu.tenant_id = rm.tenant_id
                   LEFT JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id AND gp.tenant_id = rm.tenant_id
                  WHERE rm.tenant_id = $1::uuid
                    AND rm.reservation_status = 'CHECKED_IN'
                  ORDER BY pu.unit_number ASC
                  LIMIT 200`,
                [tenantUuidHydrate],
              );
              return res.rows.map((r) => ({
                roomNumber: r.room_number,
                ...(r.pnr_code ? { pnrCode: r.pnr_code } : {}),
                ...(r.guest_name ? { guestName: r.guest_name } : {}),
                reservationId: r.reservation_id,
              }));
            })
            .catch(() => []),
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
        store.diningTables = posCatalog.diningTables
          .map((t) => ({
            tableId: t.table_id,
            tableCode: t.table_number,
            maxSeats: Number(t.max_seats) || 4,
            tableState: t.table_state || 'VACANT',
          }))
          .sort((a, b) => a.tableCode.localeCompare(b.tableCode));
        store.checkedInRooms = checkedInRoomsPg;

        if (liveHydrated) {
          const linesByCheckId = new Map<string, typeof liveHydrated.lines>();
          for (const line of liveHydrated.lines) {
            const arr = linesByCheckId.get(line.pos_check_id) ?? [];
            arr.push(line);
            linesByCheckId.set(line.pos_check_id, arr);
          }

          const subChecksByCheckId = new Map<string, typeof liveHydrated.subChecks>();
          for (const sc of liveHydrated.subChecks) {
            const arr = subChecksByCheckId.get(sc.pos_check_id) ?? [];
            arr.push(sc);
            subChecksByCheckId.set(sc.pos_check_id, arr);
          }

          const discountsByCheckId = new Map<string, typeof liveHydrated.discounts>();
          for (const d of liveHydrated.discounts ?? []) {
            const arr = discountsByCheckId.get(d.pos_check_id) ?? [];
            arr.push(d);
            discountsByCheckId.set(d.pos_check_id, arr);
          }

          const hydratedOpenChecks: LivePosCheck[] = [];
          for (const row of liveHydrated.checks) {
            const checkLines = linesByCheckId.get(row.pos_check_id) ?? [];
            const checkSubRows = subChecksByCheckId.get(row.pos_check_id) ?? [];
            const checkDiscountRows = discountsByCheckId.get(row.pos_check_id) ?? [];
            let fallbackCheckCode: string | null = null;
            let fallbackTableCode: string | null = null;
            let totalMoney = Money.zero('TRY');

            const activeDiscountInputs: DiscountablePosLineInput[] = [];
            const mappedItems: LivePosCheckItem[] = checkLines.map((ln) => {
              const modMeta =
                ln.modifiers_jsonb && typeof ln.modifiers_jsonb === 'object' && !Array.isArray(ln.modifiers_jsonb)
                  ? (ln.modifiers_jsonb as Record<string, unknown>)
                  : null;
              if (!fallbackCheckCode && modMeta && typeof modMeta['checkId'] === 'string' && modMeta['checkId'].trim()) {
                fallbackCheckCode = modMeta['checkId'].trim();
              }
              if (!fallbackTableCode && modMeta && typeof modMeta['tableCode'] === 'string' && modMeta['tableCode'].trim()) {
                fallbackTableCode = modMeta['tableCode'].trim();
              }
              const lineMods = extractModifiers(ln.modifiers_jsonb);
              const lineDietaryFlags = extractDietaryFlags(ln.modifiers_jsonb);
              const lineAllergy =
                (ln.allergy_notes && ln.allergy_notes.trim()) ||
                (modMeta && typeof modMeta['allergyNotes'] === 'string' && modMeta['allergyNotes'].trim()) ||
                undefined;
              const taxCode = String(ln.tax_type_code || '').toUpperCase();
              const kdvPercent: SupportedKdvRate =
                ln.is_alcoholic_beverage === true || taxCode === 'KDV_20' || taxCode === 'KDV_ALCOHOL_GENERAL'
                  ? 20
                  : taxCode === 'KDV_1' || taxCode === 'KDV_STAPLE_1'
                    ? 1
                    : taxCode === 'KDV_0'
                      ? 0
                      : 10;
              const effectiveQty = ln.is_voided ? 0 : Math.max(0, Number(ln.remaining_quantity ?? ln.quantity) || 0);
              const effectivePayableStr = ln.is_voided ? '0.00' : (ln.remaining_payable_try ?? ln.net_payable_try);
              const lineNetMoney = parseCleanMoneyAmount(effectivePayableStr, '0.00');
              if (!ln.is_voided) {
                totalMoney = totalMoney.add(lineNetMoney);
                activeDiscountInputs.push({
                  lineId: ln.check_line_id,
                  lineCode: ln.line_code || ln.check_line_id,
                  itemName: ln.item_name_tr || ln.plu_code || 'POS Item',
                  quantity: Math.max(1, effectiveQty),
                  grossBeforeDiscountTry: effectivePayableStr,
                  kdvRatePct: kdvPercent,
                });
              }
              const resolvedLineStation =
                (ln.ticket_kds_station_code && ln.ticket_kds_station_code.trim()) ||
                (ln.plu_kds_station_code && ln.plu_kds_station_code.trim()) ||
                undefined;

              return {
                lineId: ln.line_code || ln.check_line_id,
                ...(ln.plu_code ? { code: ln.plu_code } : {}),
                name: ln.item_name_tr || ln.plu_code || 'POS Item',
                quantity: ln.is_voided ? Math.max(1, Number(ln.quantity) || 1) : Math.max(1, effectiveQty),
                unitPriceTry: ln.unit_price_try,
                grossTry: `${effectivePayableStr} TRY`,
                kdvPercent,
                seatNumber: Math.max(1, Number(ln.seat_no) || 1),
                courseNumber: normalizeCourse(ln.course_no),
                fireStatus: ln.is_voided ? 'VOIDED' : normalizeLineFireStatus(ln.ticket_kds_status || ln.fire_status),
                ...(lineMods.length > 0 ? { modifiers: lineMods } : {}),
                ...(lineAllergy ? { allergyNotes: lineAllergy } : {}),
                ...(lineDietaryFlags.length > 0 ? { dietaryFlags: lineDietaryFlags } : {}),
                ...(resolvedLineStation ? { kdsStationCode: resolvedLineStation } : {}),
                ...(ln.requires_modifier === true ? { requiresModifier: true } : {}),
                ...(ln.is_voided ? { voided: true } : {}),
                ...(ln.is_voided && ln.void_reason_code ? { voidReasonCode: ln.void_reason_code } : {}),
                ...(ln.is_voided && ln.void_waste_tracked ? { voidWasteTracked: true } : {}),
              };
            });

            const persistedDiscountsForAlloc: PersistedPosDiscountInput[] = checkDiscountRows.map((d) => ({
              scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
              ...(d.check_line_id ? { checkLineId: d.check_line_id } : {}),
              discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
              discountValue: d.discount_value,
              discountAmountTry: d.discount_amount_try,
            }));
            const hydratedAllocation = allocateDiscountsAcrossPosLines(
              activeDiscountInputs,
              persistedDiscountsForAlloc,
            );
            totalMoney = Money.from(
              activeDiscountInputs.length > 0
                ? hydratedAllocation.totalDiscountedGrossTry
                : totalMoney.amount.toFixed(2),
              'TRY',
            );
            const mappedDiscountEntries: LivePosDiscountEntry[] = checkDiscountRows.map((d) => ({
              discountId: d.discount_id,
              scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
              ...(d.check_line_id ? { lineId: d.check_line_id } : {}),
              discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
              discountValue: d.discount_value,
              discountAmountTry: d.discount_amount_try,
              netReductionTry: d.net_reduction_try,
              vatReductionTry: d.vat_reduction_try,
              reason: d.reason,
              ...(d.authorized_by_actor ? { authorizedByActor: d.authorized_by_actor } : {}),
              recordedAtIso: new Date(d.created_at).toISOString(),
            }));

            const mappedSubChecks: LivePosSubCheck[] = checkSubRows.map((sc) => ({
              subCheckId: sc.sub_check_code,
              shareIndex: Number(sc.share_index) || 1,
              ...(sc.seat_label ? { seatLabel: sc.seat_label } : {}),
              amountTry: sc.allocated_amount_try,
              amountTryFormatted: `${sc.allocated_amount_try} TRY`,
              ...(sc.subtotal_try ? { subtotalTry: sc.subtotal_try } : {}),
              ...(sc.vat_try ? { vatTry: sc.vat_try } : {}),
              ...(Array.isArray(sc.assigned_line_ids_jsonb) && sc.assigned_line_ids_jsonb.length > 0
                ? { assignedLineIds: sc.assigned_line_ids_jsonb.map((x: unknown) => String(x)) }
                : {}),
              status: sc.sub_check_status === 'SETTLED' ? 'SETTLED' : 'OPEN',
              ...(sc.settlement_tender ? { settlementTender: sc.settlement_tender } : {}),
              ...(sc.settled_at ? { settledAtIso: new Date(sc.settled_at).toISOString() } : {}),
              ...(sc.tip_amount_try && Number(sc.tip_amount_try) > 0 ? { tipAmountTry: sc.tip_amount_try } : {}),
            }));

            const rawSplitMode = checkSubRows[0]?.split_mode?.toUpperCase();
            const splitMode: LivePosCheck['splitMode'] =
              rawSplitMode === 'BY_SEAT' || rawSplitMode === 'BY_ITEM' || rawSplitMode === 'EQUAL_N_WAYS'
                ? rawSplitMode
                : mappedSubChecks.length > 0
                  ? 'EQUAL_N_WAYS'
                  : undefined;

            const rawCheckStatus = String(row.check_status || 'OPEN').toUpperCase();
            const checkStatus: PosCheckStatus =
              rawCheckStatus === 'FIRED'
                ? 'FIRED'
                : rawCheckStatus === 'PARTIALLY_SETTLED'
                  ? 'PARTIALLY_SETTLED'
                  : 'OPEN';

            const resolvedCheckId = row.check_code || fallbackCheckCode || row.pos_check_id;
            const resolvedTableCode = row.table_number || fallbackTableCode || 'T-01';
            const totalTryStr = totalMoney.amount.toFixed(2);
            const subtotalTryFormatted = `${hydratedAllocation.totalDiscountedNetTry} TRY`;
            const vatTryFormatted = `${hydratedAllocation.totalDiscountedKdvTry} TRY`;

            hydratedOpenChecks.push({
              checkId: resolvedCheckId,
              tableCode: resolvedTableCode,
              outletCode: row.outlet_code || 'MAIN_RESTAURANT',
              sellerVkn: row.seller_vkn || '9990001111',
              covers: Math.max(1, Number(row.guest_cover_count) || 1),
              status: checkStatus,
              items: mappedItems,
              totalTry: totalTryStr,
              totalTryFormatted: `${totalTryStr} TRY`,
              subtotalTryFormatted,
              vatTryFormatted,
              ...(new Decimal(hydratedAllocation.totalDiscountTry).gt(0)
                ? { discountTotalTry: hydratedAllocation.totalDiscountTry }
                : {}),
              ...(mappedDiscountEntries.length > 0 ? { discounts: mappedDiscountEntries } : {}),
              ...(row.waiter_user_id ? { waiterUserId: row.waiter_user_id } : {}),
              ...(row.server_name ? { serverName: row.server_name } : {}),
              ...(splitMode ? { splitMode } : {}),
              ...(mappedSubChecks.length > 0 ? { subChecks: mappedSubChecks } : {}),
            });
          }

          store.openChecks = hydratedOpenChecks;
          store.checks = store.openChecks;

          // Hydrate store.kdsTickets directly from active public.pos_kds_ticket_state rows
          const ticketGroups = new Map<string, LiveKdsTicket>();
          for (const kr of liveHydrated.kdsRows) {
            const stationCode = (kr.kds_station_code || 'HOT_LINE').trim().slice(0, 24);
            const rawTicketCode = (kr.ticket_code || kr.check_line_id).trim();
            const ticketType: 'ORDER' | 'VOID_ALERT' =
              kr.ticket_type === 'VOID_ALERT' || kr.kds_status === 'VOID_ALERT' ? 'VOID_ALERT' : 'ORDER';
            const courseNum = Math.max(1, Number(kr.course_number ?? kr.line_course_no ?? 1));
            const groupKey = `${rawTicketCode}::${stationCode}::${courseNum}::${ticketType}`;

            const lineMeta =
              kr.line_modifiers_jsonb && typeof kr.line_modifiers_jsonb === 'object' && !Array.isArray(kr.line_modifiers_jsonb)
                ? (kr.line_modifiers_jsonb as Record<string, unknown>)
                : null;
            const resolvedCheckId =
              kr.check_code ||
              (lineMeta && typeof lineMeta['checkId'] === 'string' ? lineMeta['checkId'] : '') ||
              kr.pos_check_id ||
              '';
            const resolvedTableCode =
              kr.table_number ||
              (lineMeta && typeof lineMeta['tableCode'] === 'string' ? lineMeta['tableCode'] : '') ||
              'T-01';
            const itemMods =
              extractModifiers(kr.modifiers_jsonb).length > 0
                ? extractModifiers(kr.modifiers_jsonb)
                : extractModifiers(kr.line_modifiers_jsonb);
            const itemDietaryFlags =
              extractDietaryFlags(kr.modifiers_jsonb).length > 0
                ? extractDietaryFlags(kr.modifiers_jsonb)
                : extractDietaryFlags(kr.line_modifiers_jsonb);
            const itemAllergy =
              (kr.allergy_notes && kr.allergy_notes.trim()) ||
              (kr.line_allergy_notes && kr.line_allergy_notes.trim()) ||
              (lineMeta && typeof lineMeta['allergyNotes'] === 'string' && lineMeta['allergyNotes'].trim()) ||
              undefined;
            const baseItemName = kr.item_name_tr || kr.line_code || 'Menu Item';
            const displayItemName =
              ticketType === 'VOID_ALERT' && !baseItemName.startsWith('VOID:')
                ? `VOID: ${baseItemName}${kr.void_reason_code ? ` (${kr.void_reason_code})` : ''}`
                : baseItemName;
            const itemQty = Math.max(1, Math.abs(Number(kr.line_quantity) || 1));

            const kdsItem: LiveKdsTicketItem = {
              itemId: kr.line_code || kr.check_line_id,
              name: displayItemName,
              quantity: itemQty,
              courseIndex: courseNum,
              ...(itemMods.length > 0 ? { modifiers: itemMods } : {}),
              ...(itemAllergy ? { allergyNotes: itemAllergy } : {}),
              ...(itemDietaryFlags.length > 0 ? { dietaryFlags: itemDietaryFlags } : {}),
            };

            const existingGroup = ticketGroups.get(groupKey);
            if (existingGroup) {
              existingGroup.items.push(kdsItem);
              if (itemAllergy && (!existingGroup.allergyNotes || !existingGroup.allergyNotes.includes(itemAllergy))) {
                existingGroup.allergyNotes = existingGroup.allergyNotes
                  ? `${existingGroup.allergyNotes} | ${itemAllergy}`
                  : itemAllergy;
              }
              if (itemDietaryFlags.length > 0) {
                const mergedFlags = new Set([...(existingGroup.dietaryFlags ?? []), ...itemDietaryFlags]);
                existingGroup.dietaryFlags = Array.from(mergedFlags);
              }
            } else {
              const hasSameCodeDifferentStation = Array.from(ticketGroups.values()).some(
                (t) => t.ticketId === rawTicketCode && t.station !== stationCode,
              );
              const resolvedTicketId = hasSameCodeDifferentStation
                ? `${rawTicketCode}-${stationCode}`
                : rawTicketCode;
              ticketGroups.set(groupKey, {
                ticketId: resolvedTicketId,
                checkId: resolvedCheckId,
                tableCode: resolvedTableCode,
                courseNumber: courseNum,
                station: stationCode,
                status: normalizeKdsStatus(kr.kds_status),
                ticketType,
                ...(itemAllergy ? { allergyNotes: itemAllergy } : {}),
                ...(itemDietaryFlags.length > 0 ? { dietaryFlags: [...itemDietaryFlags] } : {}),
                ...(kr.fired_at ? { firedAtIso: new Date(kr.fired_at).toISOString() } : {}),
                ...(kr.recalled_at ? { recalledAtIso: new Date(kr.recalled_at).toISOString() } : {}),
                ...(kr.recall_count && kr.recall_count > 0 ? { recallCount: kr.recall_count } : {}),
                items: [kdsItem],
              });
            }
          }

          store.kdsTickets = Array.from(ticketGroups.values());
          store.tickets = store.kdsTickets;
          store.lastHydratedAtIso = new Date().toISOString();
        }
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
      eventId: buildCrossAppEventId('pos-kds-terminal', eventType, payload),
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
      const bridgeSecret = options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
      try {
        const delivery = startCrossAppEventDelivery(event, {
          bridgeUrl: currentPortalBridgeUrl,
          secret: bridgeSecret,
        });
        await delivery.first;
        void delivery.done.catch(() => {});
      } catch (cfgErr: unknown) {
        console.error(
          JSON.stringify({
            event: 'BRIDGE_SECRET_REQUIRED',
            eventId: event.eventId,
            message: cfgErr instanceof Error ? cfgErr.message : String(cfgErr),
          }),
        );
      }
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
          pathname === '/api/bridge/configure'
            ? 'IT_CONFIG_WRITE'
            : pathname === '/api/pos/report-dissatisfaction'
              ? 'SERVICE_TICKET_CREATE'
              : pathname === '/api/pos/live-state' ||
                  pathname === '/api/kds/tickets' ||
                  pathname === '/api/pos/adisyon-pdf' ||
                  pathname === '/api/pos/resolve-wristband' ||
                  pathname === '/api/pos/wristband-lookup' ||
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

      // 0a. Runtime Bridge Configuration API (W6-3.1: Restricted to SUPERADMIN / IT_ADMIN + strict URL allowlist)
      if (pathname === '/api/bridge/configure' && method === 'POST') {
        const actorRoleNormalized = String(authenticatedActor?.roleCode || '').trim().toUpperCase();
        if (!authenticatedActor || !BRIDGE_CONFIG_ALLOWED_ROLES.has(actorRoleNormalized)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'FORBIDDEN_BRIDGE_CONFIGURE',
              message: 'Only SUPERADMIN or IT_ADMIN may configure cross-app portal bridge URL.',
            }),
          );
          return;
        }
        const body = await parseRequestBody(req);
        if (typeof body['portalBridgeUrl'] === 'string') {
          const urlValidation = validateAllowedBridgeUrl(body['portalBridgeUrl'], initialPortalBridgeUrl);
          if (!urlValidation.valid) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: urlValidation.reason,
                message: `Bridge URL rejected by SSRF allowlist: ${urlValidation.reason}.`,
              }),
            );
            return;
          }
          if (!(options?.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'])?.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'BRIDGE_SECRET_REQUIRED',
                message: 'PANOPTESH_BRIDGE_HMAC_SECRET is required before a portal bridge URL can be configured.',
              }),
            );
            return;
          }
          currentPortalBridgeUrl = urlValidation.normalizedUrl;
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

      if (
        pgDriver &&
        pathname !== '/api/bridge/configure' &&
        pathname !== '/api/bridge/events'
      ) {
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

      if (pathname === '/api/kds/tickets' && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(
          JSON.stringify({
            ok: true,
            tickets: store.kdsTickets,
            kdsTickets: store.kdsTickets,
          }),
        );
        return;
      }

      // 3a. Wave-5 Sprint 04 (W5-4.1): Real PostgreSQL Wristband-to-Room Resolution
      if (
        (pathname === '/api/pos/resolve-wristband' && method === 'POST') ||
        (pathname === '/api/pos/wristband-lookup' && method === 'GET')
      ) {
        const body = method === 'POST' ? ((await parseRequestBody(req)) as Record<string, unknown>) : {};
        const wristbandUid = String(
          body['wristbandUid'] ??
            body['wristbandId'] ??
            body['uid'] ??
            parsedUrl.searchParams.get('uid') ??
            parsedUrl.searchParams.get('wristbandUid') ??
            '',
        ).trim();

        if (!wristbandUid) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'WRISTBAND_UID_REQUIRED',
              message: 'A valid MIFARE NFC wristband UID is required.',
            }),
          );
          return;
        }

        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const tenantUuidLookup = requirePosTenantUuid(tenantId);

        const lookupResult = await driver.withTenantTransaction(tenantUuidLookup, async (client) => {
          const r = await client.query<{
            credential_id: string;
            mifare_uid_hex: string;
            scope_1_door_status: string;
            scope_2_wallet_mode: string;
            scope_4_board_code: string;
            daily_spend_cap_try: string | null;
            prepaid_wallet_bal_try: string;
            revoked_at: Date | string | null;
            stay_id: string | null;
            reservation_id: string | null;
            pnr_code: string | null;
            reservation_status: string | null;
            no_post_flag: boolean | null;
            unit_id: string | null;
            unit_number: string | null;
            guest_first_name: string | null;
            guest_last_name: string | null;
            vip_loyalty_tier: string | null;
          }>(
            `SELECT cmp.credential_id::text,
                    cmp.mifare_uid_hex,
                    cmp.scope_1_door_status,
                    cmp.scope_2_wallet_mode,
                    cmp.scope_4_board_code,
                    cmp.daily_spend_cap_try::numeric(18,2)::text AS daily_spend_cap_try,
                    cmp.prepaid_wallet_bal_try::numeric(18,2)::text AS prepaid_wallet_bal_try,
                    cmp.revoked_at,
                    cmp.stay_id::text,
                    rm.reservation_id::text,
                    rm.pnr_code,
                    rm.reservation_status,
                    COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
                    rm.assigned_unit_id::text AS unit_id,
                    pu.unit_number,
                    gp.first_name AS guest_first_name,
                    gp.last_name AS guest_last_name,
                    gp.vip_loyalty_tier
               FROM public.credential_media_pass cmp
               LEFT JOIN public.reservation_stay_occupant rso
                 ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
               LEFT JOIN public.reservation_master rm
                 ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = cmp.tenant_id
               LEFT JOIN public.physical_unit pu
                 ON pu.unit_id = COALESCE(rm.assigned_unit_id, rso.unit_id) AND pu.tenant_id = cmp.tenant_id
               LEFT JOIN public.golden_profile gp
                 ON gp.profile_id = COALESCE(cmp.holder_profile_id, rm.primary_profile_id) AND gp.tenant_id = cmp.tenant_id
              WHERE cmp.tenant_id = $1::uuid
                AND LOWER(cmp.mifare_uid_hex) = LOWER($2)
              ORDER BY (CASE WHEN cmp.revoked_at IS NULL AND cmp.scope_1_door_status = 'ACTIVE' THEN 0 ELSE 1 END) ASC,
                       (CASE WHEN rm.reservation_status = 'CHECKED_IN' THEN 0 ELSE 1 END) ASC,
                       cmp.issued_at DESC
              LIMIT 1`,
            [tenantUuidLookup, wristbandUid],
          );
          return r.rows[0] ?? null;
        });

        if (!lookupResult) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'WRISTBAND_NOT_FOUND',
              message: `Wristband ${wristbandUid} is not registered or assigned to any guest.`,
            }),
          );
          return;
        }

        if (lookupResult.revoked_at || lookupResult.scope_1_door_status !== 'ACTIVE') {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'WRISTBAND_REVOKED_OR_INACTIVE',
              message: `Wristband ${wristbandUid} is revoked or inactive (${lookupResult.scope_1_door_status}).`,
            }),
          );
          return;
        }

        if (!lookupResult.reservation_id || lookupResult.reservation_status !== 'CHECKED_IN' || !lookupResult.unit_number) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GUEST_NOT_CHECKED_IN',
              message: `Wristband ${wristbandUid} is linked to a ${lookupResult.reservation_status ?? 'UNASSIGNED'} stay and cannot be charged to a room.`,
              reservationStatus: lookupResult.reservation_status ?? 'UNASSIGNED',
            }),
          );
          return;
        }

        if (lookupResult.no_post_flag) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'ROOM_NO_POST_ENABLED',
              message: `Room ${lookupResult.unit_number} has NO-POST enabled; room folio charges are blocked.`,
              roomNumber: lookupResult.unit_number,
            }),
          );
          return;
        }

        const guestName = [lookupResult.guest_first_name, lookupResult.guest_last_name]
          .map((s) => (s ?? '').trim())
          .filter(Boolean)
          .join(' ');

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            credentialId: lookupResult.credential_id,
            wristbandUid: lookupResult.mifare_uid_hex,
            roomNumber: lookupResult.unit_number,
            unitId: lookupResult.unit_id,
            reservationId: lookupResult.reservation_id,
            stayId: lookupResult.stay_id,
            pnrCode: lookupResult.pnr_code,
            guestName: guestName || 'In-House Guest',
            vipTier: lookupResult.vip_loyalty_tier ?? 'STANDARD',
            boardCode: lookupResult.scope_4_board_code,
            walletMode: lookupResult.scope_2_wallet_mode,
            dailySpendCapTry: lookupResult.daily_spend_cap_try,
            prepaidWalletBalTry: lookupResult.prepaid_wallet_bal_try,
            noPostFlag: false,
          }),
        );
        return;
      }

      // 3b. POS / Room Service Guest Dissatisfaction Escalation Ticket (DEPT_LEAD_ONLY -> Dept 9 / Dept 10)
      if (pathname === '/api/pos/report-dissatisfaction' && method === 'POST') {
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const ticketRepo = new ServiceTicketRepository(driver);
        const tenantUuid = requirePosTenantUuid(tenantId);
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
          const posController = resolveTouchPosController(body['terminalId'], body['outletCode']);
          const cleanPriceForPlu =
            String(body['unitPriceTry'] || '0.00')
              .replace(/[^0-9.-]/g, '')
              .trim() || '0.00';
          const effectiveKdv = (isNaN(parsedKdv) ? (isAlcoholic ? 20 : 10) : parsedKdv) as 0 | 1 | 10 | 20;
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

        const parseCourseNo = (raw: unknown): 1 | 2 | 3 => {
          const n = Number(raw);
          return n === 2 ? 2 : n === 3 ? 3 : 1;
        };
        const defaultCourseNumber = parseCourseNo(body['courseNumber'] ?? body['courseNo'] ?? 1);
        const defaultAllergyNotes =
          typeof body['allergyNotes'] === 'string' && body['allergyNotes'].trim()
            ? body['allergyNotes'].trim()
            : undefined;
        const parseStringList = (raw: unknown): string[] => {
          if (Array.isArray(raw)) {
            return raw.map((v) => String(v).trim()).filter(Boolean);
          }
          if (typeof raw === 'string' && raw.trim()) {
            return raw
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean);
          }
          return [];
        };
        const defaultDietaryFlags = parseStringList(body['dietaryFlags']);
        const defaultFireStatus: 'HELD' | 'FIRED' =
          String(body['fireStatus'] ?? 'HELD').toUpperCase() === 'FIRED' ? 'FIRED' : 'HELD';
        const defaultRequiresModifier =
          body['requiresModifier'] === true || body['requiresModifier'] === 'true';

        let items: LivePosCheckItem[] = Array.isArray(body['items'])
          ? (body['items'] as Array<Record<string, unknown>>).map((rawIt, idx) => {
              const rawQty = Number(rawIt['quantity'] ?? 1) || 1;
              const rawUnit = String(rawIt['unitPriceTry'] ?? '0.00').replace(/[^0-9.-]/g, '').trim() || '0.00';
              const rawGross = rawIt['grossTry']
                ? String(rawIt['grossTry'])
                : Money.from(rawUnit, 'TRY').multiply(rawQty).format();
              const rawMods = parseStringList(rawIt['modifiers']);
              const rawDietaryFlags =
                rawIt['dietaryFlags'] !== undefined
                  ? parseStringList(rawIt['dietaryFlags'])
                  : defaultDietaryFlags;
              const rawAllergy =
                typeof rawIt['allergyNotes'] === 'string' && rawIt['allergyNotes'].trim()
                  ? rawIt['allergyNotes'].trim()
                  : defaultAllergyNotes;
              const rawFire = String(rawIt['fireStatus'] ?? defaultFireStatus).toUpperCase();
              const fireStatus: 'HELD' | 'FIRED' = rawFire === 'FIRED' ? 'FIRED' : 'HELD';
              const rawStation =
                typeof rawIt['kdsStationCode'] === 'string' && rawIt['kdsStationCode'].trim()
                  ? rawIt['kdsStationCode'].trim().slice(0, 24)
                  : typeof rawIt['station'] === 'string' && rawIt['station'].trim()
                    ? rawIt['station'].trim().slice(0, 24)
                    : undefined;
              return {
                lineId: String(rawIt['lineId'] || `L-${Date.now().toString(36)}-${idx + 1}`),
                ...(rawIt['code'] ? { code: String(rawIt['code']) } : {}),
                name: String(rawIt['name'] || 'Menu Item'),
                quantity: rawQty,
                unitPriceTry: rawUnit,
                grossTry: rawGross,
                kdvPercent: Number(rawIt['kdvPercent'] ?? 10) || 10,
                ...(rawIt['seatNumber'] !== undefined ? { seatNumber: Number(rawIt['seatNumber']) || 1 } : {}),
                courseNumber: parseCourseNo(rawIt['courseNumber'] ?? rawIt['courseNo'] ?? defaultCourseNumber),
                fireStatus,
                ...(rawMods.length > 0 ? { modifiers: rawMods } : {}),
                ...(rawAllergy ? { allergyNotes: rawAllergy } : {}),
                ...(rawDietaryFlags.length > 0 ? { dietaryFlags: rawDietaryFlags } : {}),
                ...(rawStation ? { kdsStationCode: rawStation } : {}),
                ...(rawIt['requiresModifier'] === true || rawIt['requiresModifier'] === 'true'
                  ? { requiresModifier: true }
                  : {}),
              };
            })
          : [];
        if (items.length === 0 && (body['itemName'] || body['itemCode'])) {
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
          const singleItemStation =
            typeof body['kdsStationCode'] === 'string' && body['kdsStationCode'].trim()
              ? body['kdsStationCode'].trim().slice(0, 24)
              : typeof body['station'] === 'string' && body['station'].trim()
                ? body['station'].trim().slice(0, 24)
                : undefined;
          items = [
            {
              lineId: String(
                body['lineId'] || `L-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 6)}`,
              ),
              ...(body['itemCode'] ? { code: String(body['itemCode']) } : {}),
              name: String(body['itemName']),
              quantity: itemQty,
              unitPriceTry: cleanUnitPrice,
              grossTry: lineMoney.format(),
              kdvPercent: kdvVal,
              ...(seatNumber !== undefined ? { seatNumber } : {}),
              courseNumber: defaultCourseNumber,
              fireStatus: defaultFireStatus,
              ...(modifiers && modifiers.length > 0 ? { modifiers } : {}),
              ...(defaultAllergyNotes ? { allergyNotes: defaultAllergyNotes } : {}),
              ...(defaultDietaryFlags.length > 0 ? { dietaryFlags: defaultDietaryFlags } : {}),
              ...(singleItemStation ? { kdsStationCode: singleItemStation } : {}),
              ...(defaultRequiresModifier ? { requiresModifier: true } : {}),
            },
          ];
        }

        const computeCheckTotalMoney = (
          checkItems: readonly LivePosCheckItem[],
          voidEntries: readonly LivePosVoidCompEntry[] | undefined,
          fallbackFormatted: string,
        ): Money => {
          const activeItems = checkItems.filter((it) => !it.voided && it.fireStatus !== 'VOIDED');
          if (activeItems.length === 0) {
            if (checkItems.length > 0) return Money.zero('TRY');
            const cleanFb = fallbackFormatted.replace(/[^0-9.-]/g, '').trim() || '0.00';
            return Money.from(cleanFb, 'TRY');
          }
          let sum = Money.zero('TRY');
          for (const it of activeItems) {
            const rawGross = String(it.grossTry || '').replace(/[^0-9.-]/g, '').trim();
            if (rawGross) {
              sum = sum.add(Money.from(rawGross, 'TRY'));
            } else {
              const rawUnit = String(it.unitPriceTry || '0').replace(/[^0-9.-]/g, '').trim() || '0';
              sum = sum.add(Money.from(rawUnit, 'TRY').multiply(it.quantity || 1));
            }
          }
          // Only subtract voidEntries that are NOT already reflected by a voided line item
          if (Array.isArray(voidEntries)) {
            const voidedLineIds = new Set(
              checkItems.filter((it) => it.voided || it.fireStatus === 'VOIDED').map((it) => it.lineId),
            );
            for (const v of voidEntries) {
              if (v.lineId && voidedLineIds.has(v.lineId)) continue;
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
          const existingMemStatus = String(existingCheck.status || '').toUpperCase();
          if (existingMemStatus.startsWith('SETTLED') || existingMemStatus === 'MERGED_CLOSED') {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'POS_CHECK_ALREADY_CLOSED',
                message: `POS_CHECK_ALREADY_CLOSED: Check ${checkId} is already ${existingMemStatus} and cannot accept new lines.`,
              }),
            );
            return;
          }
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
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const tableUuid = toDeterministicUuid(`pos_table:${tenantCtx.tenantUuid}`, check.tableCode);
            const tableNumber = check.tableCode.slice(0, 16) || 'T-01';
            const posCheckUuid = toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, check.checkId);

            const existingHdrRes = await client.query<{
              profit_center_id: string;
              check_status: string | null;
              closed_at: Date | string | null;
            }>(
              `SELECT profit_center_id::text, check_status, closed_at
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const existingHdr = existingHdrRes.rows[0];
            if (existingHdr) {
              const pgCheckStatus = String(existingHdr.check_status || 'OPEN').toUpperCase();
              if (
                pgCheckStatus.startsWith('SETTLED') ||
                pgCheckStatus === 'MERGED_CLOSED' ||
                existingHdr.closed_at !== null
              ) {
                const closedErr = new Error(
                  `POS_CHECK_ALREADY_CLOSED: Check ${check.checkId} is already ${pgCheckStatus} and cannot accept new lines.`,
                ) as Error & { statusCode?: number; code?: string };
                closedErr.statusCode = 409;
                closedErr.code = 'POS_CHECK_ALREADY_CLOSED';
                throw closedErr;
              }
            }
            let targetPcUuid = String(
              body['profitCenterId'] ?? body['profitCenterUuid'] ?? existingHdr?.profit_center_id ?? '',
            ).trim();
            if (!targetPcUuid) {
              const explicitOutlet = typeof body['outletCode'] === 'string' ? body['outletCode'].trim() : '';
              if (explicitOutlet) {
                const fcRes = await client.query<{ profit_center_id: string }>(
                  `SELECT profit_center_id::text FROM public.profit_center_facility
                    WHERE tenant_id = $1::uuid AND facility_code = $2 LIMIT 1`,
                  [tenantCtx.tenantUuid, explicitOutlet],
                );
                targetPcUuid = fcRes.rows[0]?.profit_center_id ?? '';
                if (!targetPcUuid) {
                  throw new Error(`PROFIT_CENTER_NOT_FOUND: outlet ${explicitOutlet} not found for tenant.`);
                }
              }
            }
            if (!targetPcUuid) {
              throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to open a POS check.');
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, targetPcUuid);

            // P0-07: Resolve outlet TAPDK alcohol license & prohibited-zone status from DB (never hardcode true/false)
            const facilityMetaRes = await client.query<{
              facility_code: string;
              facility_name_tr: string;
              usali_schedule_code: string;
            }>(
              `SELECT facility_code, facility_name_tr, usali_schedule_code
                 FROM public.profit_center_facility
                WHERE tenant_id = $1::uuid AND profit_center_id = $2::uuid
                LIMIT 1`,
              [tenantCtx.tenantUuid, pc.profitCenterUuid],
            );
            const facilityMeta = facilityMetaRes.rows[0];
            const facCodeUpper = String(facilityMeta?.facility_code ?? outletCode ?? '').toUpperCase();
            const facNameUpper = String(facilityMeta?.facility_name_tr ?? '').toUpperCase();
            const facSchedUpper = String(facilityMeta?.usali_schedule_code ?? '').toUpperCase();
            const inherentAlcoholFreeZone =
              /(^|[^A-Z])(SPA|KIDS|CHILD|FAMILY|MOSQUE|MESCIT|ALCOHOL_FREE|HAMAM|THERMAL|PLAYGROUND)([^A-Z]|$)/.test(
                `${facCodeUpper} ${facNameUpper} ${facSchedUpper}`,
              );

            const tapdkPolicyRes = await client.query<{
              policy_code: string;
              enforcement_mode: string;
              action_payload_jsonb: Record<string, unknown> | null;
            }>(
              `SELECT policy_code, enforcement_mode, action_payload_jsonb
                 FROM public.admin_policy_toggles
                WHERE tenant_id = $1::uuid
                  AND policy_code IN ($2, $3, 'TAPDK_ALCOHOL_POLICY')`,
              [
                tenantCtx.tenantUuid,
                `TAPDK_OUTLET_${facCodeUpper}`.slice(0, 64),
                `TAPDK_OUTLET_${pc.profitCenterUuid}`.slice(0, 64),
              ],
            );
            let dbTapdkLicensed = !inherentAlcoholFreeZone;
            let dbProhibitedZone = inherentAlcoholFreeZone;
            for (const pol of tapdkPolicyRes.rows) {
              const payload = pol.action_payload_jsonb ?? {};
              if (pol.policy_code === 'TAPDK_ALCOHOL_POLICY') {
                const prohibitedCodes = Array.isArray(payload['prohibitedFacilityCodes'])
                  ? (payload['prohibitedFacilityCodes'] as unknown[]).map((c) => String(c).toUpperCase())
                  : [];
                const unlicensedCodes = Array.isArray(payload['unlicensedFacilityCodes'])
                  ? (payload['unlicensedFacilityCodes'] as unknown[]).map((c) => String(c).toUpperCase())
                  : [];
                if (prohibitedCodes.includes(facCodeUpper) || prohibitedCodes.includes(pc.profitCenterUuid.toUpperCase())) {
                  dbProhibitedZone = true;
                  dbTapdkLicensed = false;
                }
                if (unlicensedCodes.includes(facCodeUpper) || unlicensedCodes.includes(pc.profitCenterUuid.toUpperCase())) {
                  dbTapdkLicensed = false;
                }
                if (payload['isProhibitedAlcoholZone'] === true) dbProhibitedZone = true;
                if (payload['isTapdkAlcoholLicensed'] === false) dbTapdkLicensed = false;
              } else {
                if (typeof payload['isProhibitedAlcoholZone'] === 'boolean') {
                  dbProhibitedZone = payload['isProhibitedAlcoholZone'];
                }
                if (typeof payload['isTapdkAlcoholLicensed'] === 'boolean') {
                  dbTapdkLicensed = payload['isTapdkAlcoholLicensed'];
                }
                if (String(pol.enforcement_mode || '').toUpperCase() === 'BLOCK_ALCOHOL') {
                  dbProhibitedZone = true;
                  dbTapdkLicensed = false;
                }
              }
            }
            // Client body can only tighten (never weaken) DB-configured TAPDK restrictions
            const bodyProhibited =
              body['isAlcoholFreeZone'] === true ||
              body['isAlcoholFreeZone'] === 'true' ||
              body['isProhibitedAlcoholZone'] === true ||
              body['isProhibitedAlcoholZone'] === 'true';
            const bodyUnlicensed =
              body['isTapdkAlcoholLicensed'] === false || body['isTapdkAlcoholLicensed'] === 'false';
            const effectiveOutletCtx: PosOutletContext = {
              outletId: facilityMeta?.facility_code || outletCode,
              outletName: facilityMeta?.facility_name_tr || outletCode,
              sellerVkn,
              sellerTitle: 'Hotel Operator Entity',
              isTapdkAlcoholLicensed: dbTapdkLicensed && !bodyUnlicensed && !bodyProhibited,
              isProhibitedAlcoholZone: dbProhibitedZone || bodyProhibited,
            };
            const guestCompletedMonthsPg =
              body['guestCompletedMonths'] !== undefined ? Number(body['guestCompletedMonths']) : undefined;
            const guestAgeYearsPg =
              body['guestAgeYears'] !== undefined ? Number(body['guestAgeYears']) : undefined;
            const pgCustomerCtx: PosCustomerContext = {
              customerType: 'HOTEL_GUEST',
              ...(guestCompletedMonthsPg !== undefined && !isNaN(guestCompletedMonthsPg)
                ? { guestCompletedMonths: guestCompletedMonthsPg }
                : {}),
              ...(guestAgeYearsPg !== undefined && !isNaN(guestAgeYearsPg)
                ? { guestAgeYears: guestAgeYearsPg }
                : {}),
            };
            const pgTapdkController = resolveTouchPosController(body['terminalId'], body['outletCode']);

            await client.query(
              `INSERT INTO public.pos_dining_table (
                 table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'OCCUPIED')
               ON CONFLICT (table_id) DO UPDATE SET
                 table_state = 'OCCUPIED'`,
              [tableUuid, tenantCtx.tenantUuid, pc.profitCenterUuid, tableNumber, Math.max(1, check.covers)],
            );

            const openCheckBusinessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id,
                 table_id, folio_window_id, business_date, guest_cover_count, check_code, check_status
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, $8::date, $9, $10, 'OPEN')
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 table_id = EXCLUDED.table_id,
                 guest_cover_count = EXCLUDED.guest_cover_count,
                 check_code = COALESCE(EXCLUDED.check_code, public.pos_check_header.check_code)`,
              [
                posCheckUuid,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
                pc.vknUuid,
                tenantCtx.actorStaffUserUuid,
                tableUuid,
                null,
                openCheckBusinessDate,
                Math.max(1, check.covers),
                check.checkId.slice(0, 64),
              ],
            );

            const requestedNonZeroTotal =
              parseCleanMoneyAmount(check.totalTry ?? '0.00', '0.00').toKurus() > 0n ||
              parseCleanMoneyAmount(body['totalTry'] ?? '0.00', '0.00').toKurus() > 0n;
            if (items.length === 0 && requestedNonZeroTotal) {
              const codeErr = new Error(
                'POS_PLU_CODE_REQUIRED: Explicit PLU line items are required when opening a check with a non-zero total.',
              ) as Error & { statusCode?: number; code?: string };
              codeErr.statusCode = 422;
              codeErr.code = 'POS_PLU_CODE_REQUIRED';
              throw codeErr;
            }
            const itemsToPersist: readonly LivePosCheckItem[] = items;

            const resolvedPersistedItems = new Map<
              string,
              { unitPriceTry: string; grossTry: string; kdsStationCode: string; kdvPercent: 0 | 1 | 10 | 20 }
            >();

            for (let idx = 0; idx < itemsToPersist.length; idx++) {
              const it = itemsToPersist[idx]!;
              const rawPluCode = typeof it.code === 'string' ? it.code.trim() : '';
              if (!rawPluCode) {
                const codeErr = new Error(
                  `POS_PLU_CODE_REQUIRED: Line '${it.lineId || idx + 1}' requires a non-empty PLU code.`,
                ) as Error & { statusCode?: number; code?: string };
                codeErr.statusCode = 422;
                codeErr.code = 'POS_PLU_CODE_REQUIRED';
                throw codeErr;
              }
              const pluCode = rawPluCode.slice(0, 24);
              const requestedItemStation =
                typeof it.kdsStationCode === 'string' && it.kdsStationCode.trim()
                  ? it.kdsStationCode.trim().slice(0, 24)
                  : 'HOT_LINE';
              const pluRes = await client.query<{
                plu_id: string;
                item_name_tr: string;
                requires_modifier: boolean;
                kds_station_code: string | null;
                sale_price_try: string;
                tax_type_code: string;
                is_alcoholic_beverage: boolean;
                alcohol_regulatory_class: string | null;
              }>(
                `SELECT plu_id::text, item_name_tr, requires_modifier, kds_station_code, sale_price_try::numeric(18,2)::text AS sale_price_try,
                        tax_type_code, is_alcoholic_beverage, alcohol_regulatory_class
                   FROM public.pos_menu_plu_item
                  WHERE tenant_id = $1::uuid AND plu_code = $2`,
                [tenantCtx.tenantUuid, pluCode],
              );
              const pluRow = pluRes.rows[0];
              if (!pluRow) {
                const notFoundErr = new Error(
                  `POS_PLU_NOT_FOUND: PLU '${pluCode}' is not registered in pos_menu_plu_item.`,
                ) as Error & { statusCode?: number; code?: string };
                notFoundErr.statusCode = 422;
                notFoundErr.code = 'POS_PLU_NOT_FOUND';
                throw notFoundErr;
              }
              const resolvedPluId = pluRow.plu_id;
              const dbSalePriceMoney = parseCleanMoneyAmount(pluRow.sale_price_try, '0.00');
              if (dbSalePriceMoney.toKurus() <= 0n) {
                const priceErr = new Error(
                  `POS_PLU_PRICE_NOT_CONFIGURED: PLU '${pluCode}' has no positive sale_price_try configured.`,
                ) as Error & { statusCode?: number; code?: string };
                priceErr.statusCode = 422;
                priceErr.code = 'POS_PLU_PRICE_NOT_CONFIGURED';
                throw priceErr;
              }
              const authoritativeKdvPercent = kdvPercentForPluTaxTypeCode(pluRow.tax_type_code);
              // P0-07: Enforce TAPDK alcohol compliance from server-side pos_menu_plu_item.is_alcoholic_beverage on EVERY line in items[]
              const regClassUpper = String(pluRow.alcohol_regulatory_class ?? '').toUpperCase();
              const lineIsAlcoholicFromDb =
                pluRow.is_alcoholic_beverage === true ||
                (regClassUpper !== '' && regClassUpper !== 'NONE' && regClassUpper !== 'NON_ALCOHOLIC') ||
                String(pluRow.tax_type_code || '').toUpperCase() === 'KDV_ALCOHOL_GENERAL';
              if (lineIsAlcoholicFromDb) {
                const authoritativePluItem: PosPluItem = {
                  pluId: resolvedPluId,
                  code: pluCode,
                  name: pluRow.item_name_tr || it.name,
                  unitPrice: dbSalePriceMoney,
                  taxCategory: 'ALCOHOLIC_BEVERAGE_20',
                  kdvPercent: authoritativeKdvPercent,
                  isAlcoholic: true,
                  sellerVkn,
                  departmentCode: 3,
                };
                try {
                  pgTapdkController.validatePluOrderLine(
                    authoritativePluItem,
                    it.quantity || 1,
                    pgCustomerCtx,
                    effectiveOutletCtx,
                  );
                } catch (tapdkErr: unknown) {
                  const errMessage = tapdkErr instanceof Error ? tapdkErr.message : String(tapdkErr);
                  const guardedErr = new Error(errMessage) as Error & { statusCode?: number; code?: string };
                  guardedErr.statusCode = 422;
                  guardedErr.code = errMessage.includes('TAPDK')
                    ? 'TAPDK_ALCOHOL_GUARD_REJECTED'
                    : 'PLU_STATUTORY_KDV_VALIDATION_FAILED';
                  throw guardedErr;
                }
              }
              const requiresMod = pluRow.requires_modifier === true || it.requiresModifier === true;
              const resolvedKdsStation = (
                (typeof pluRow.kds_station_code === 'string' && pluRow.kds_station_code.trim()
                  ? pluRow.kds_station_code.trim()
                  : requestedItemStation) || 'HOT_LINE'
              ).slice(0, 24);
              const authoritativeUnitMoney = dbSalePriceMoney;
              const lineQtyDec = new Decimal(it.quantity || 1);
              const authoritativeGrossMoney = Money.from(
                authoritativeUnitMoney.amount.times(lineQtyDec).toFixed(2),
                'TRY',
              );
              const unitPriceDec = authoritativeUnitMoney.amount.toFixed(2);
              const grossDec = authoritativeGrossMoney.amount.toFixed(2);
              resolvedPersistedItems.set(it.lineId, {
                unitPriceTry: unitPriceDec,
                grossTry: authoritativeGrossMoney.format(),
                kdsStationCode: resolvedKdsStation,
                kdvPercent: authoritativeKdvPercent,
              });
              const itemCourse = it.courseNumber ?? defaultCourseNumber;
              const itemFireStatus = it.fireStatus ?? defaultFireStatus;
              const itemMods = it.modifiers ?? [];
              const itemDietaryFlags = it.dietaryFlags ?? [];
              const itemAllergy = it.allergyNotes ?? null;

              if (itemFireStatus === 'FIRED' && requiresMod && itemMods.length === 0) {
                const modErr = new Error(
                  `REQUIRED_MODIFIER_MISSING: Menu item '${it.name}' (${pluCode}) requires at least one modifier before firing to KDS.`,
                ) as Error & { statusCode?: number; code?: string };
                modErr.statusCode = 422;
                modErr.code = 'REQUIRED_MODIFIER_MISSING';
                throw modErr;
              }

              const lineUuid = toDeterministicUuid(
                `pos_line:${tenantCtx.tenantUuid}`,
                `${check.checkId}:${it.lineId || idx}`,
              );

              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try,
                   modifiers_jsonb, allergy_clean_protocol, allergy_notes, fire_status, line_code
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2),
                   $11::jsonb, $12, $13, $14, $15
                 )
                 ON CONFLICT (check_line_id) DO NOTHING`,
                [
                  lineUuid,
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  posCheckUuid,
                  resolvedPluId,
                  Math.max(1, it.seatNumber ?? 1),
                  itemCourse,
                  new Decimal(it.quantity || 1).toFixed(3),
                  unitPriceDec,
                  grossDec,
                  JSON.stringify({
                    checkId: check.checkId,
                    tableCode: check.tableCode,
                    lineId: it.lineId,
                    modifiers: itemMods,
                    ...(itemDietaryFlags.length > 0 ? { dietaryFlags: itemDietaryFlags } : {}),
                    ...(itemAllergy ? { allergyNotes: itemAllergy } : {}),
                  }),
                  Boolean(itemAllergy || itemDietaryFlags.length > 0),
                  itemAllergy,
                  itemFireStatus,
                  (it.lineId || `L-${idx}`).slice(0, 64),
                ],
              );

              await client.query(
                `INSERT INTO public.pos_kds_ticket_state (
                   check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status,
                   course_number, ticket_type, allergy_notes, modifiers_jsonb, fired_at
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $8::varchar, $4::varchar,
                   $5, 'ORDER', $6, $7::jsonb, CASE WHEN $4::varchar = 'FIRED' THEN now() ELSE NULL END
                 )
                 ON CONFLICT (check_line_id) DO NOTHING`,
                [
                  lineUuid,
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  itemFireStatus,
                  itemCourse,
                  itemAllergy,
                  JSON.stringify({
                    modifiers: itemMods,
                    ...(itemDietaryFlags.length > 0 ? { dietaryFlags: itemDietaryFlags } : {}),
                  }),
                  resolvedKdsStation,
                ],
              );
            }

            if (resolvedPersistedItems.size > 0 && check.items.length > 0) {
              check.items = check.items.map((ci) => {
                const resolved = resolvedPersistedItems.get(ci.lineId);
                return resolved
                  ? {
                      ...ci,
                      unitPriceTry: resolved.unitPriceTry,
                      grossTry: resolved.grossTry,
                      kdsStationCode: resolved.kdsStationCode,
                      kdvPercent: resolved.kdvPercent,
                    }
                  : ci;
              });
              const authoritativeTotalMoney = computeCheckTotalMoney(
                check.items,
                check.voidCompEntries,
                check.totalTryFormatted,
              );
              check.totalTry = authoritativeTotalMoney.amount.toFixed(2);
              check.totalTryFormatted = authoritativeTotalMoney.format();
            }

          });
          // Apply RAM state strictly AFTER PostgreSQL transaction commits
          if (existingIdx >= 0) {
            store.openChecks[existingIdx] = check;
          } else {
            store.openChecks.push(check);
          }
          store.checks = store.openChecks;
          store.revision = nextRevision;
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

      // 5. POS Fire Course API (Sprint 05 Step 5.5: Course 1/2/3 Hold-and-Fire + Forced Modifiers + Allergy Flags)
      if (pathname === '/api/pos/fire-course' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const existingCheck = store.openChecks.find((c) => c.checkId === checkId);
        const tableCode = String(body['tableCode'] || existingCheck?.tableCode || '');
        const courseNumber =
          typeof body['courseNumber'] === 'number'
            ? body['courseNumber']
            : parseInt(String(body['courseNumber'] ?? '1'), 10) || 1;
        const explicitStationRaw =
          typeof body['station'] === 'string' && body['station'].trim()
            ? body['station'].trim().slice(0, 24)
            : typeof body['kdsStationCode'] === 'string' && body['kdsStationCode'].trim()
              ? body['kdsStationCode'].trim().slice(0, 24)
              : undefined;
        const ticketId = String(body['ticketId'] || `TKT-${Date.now().toString(36).toUpperCase()}`);
        const itemName = String(body['itemName'] || 'Menu Item');

        // Identify matching active items on this check for the requested courseNumber
        const courseCheckItems = existingCheck
          ? existingCheck.items.filter(
              (it) =>
                !it.voided &&
                it.fireStatus !== 'VOIDED' &&
                (it.courseNumber ?? 1) === courseNumber,
            )
          : [];

        const station =
          explicitStationRaw ||
          courseCheckItems.find((ci) => ci.kdsStationCode && ci.kdsStationCode.trim())?.kdsStationCode?.trim() ||
          'HOT_LINE';

        // Enforce forced modifiers in memory before hitting PG (PG check also runs inside tx)
        for (const ci of courseCheckItems) {
          if (ci.requiresModifier && (!ci.modifiers || ci.modifiers.length === 0)) {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'REQUIRED_MODIFIER_MISSING',
                checkId,
                lineId: ci.lineId,
                itemName: ci.name,
                message: `Menu item '${ci.name}' requires at least one modifier before firing Course ${courseNumber}.`,
              }),
            );
            return;
          }
        }

        let items: LiveKdsTicketItem[] = Array.isArray(body['items'])
          ? (body['items'] as LiveKdsTicketItem[])
          : courseCheckItems.length > 0
            ? courseCheckItems.map((ci) => ({
                itemId: ci.lineId,
                name: ci.name,
                quantity: ci.quantity || 1,
                courseIndex: ci.courseNumber ?? courseNumber,
                ...(ci.modifiers && ci.modifiers.length > 0 ? { modifiers: ci.modifiers } : {}),
                ...(ci.allergyNotes ? { allergyNotes: ci.allergyNotes } : {}),
              }))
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
              ...(typeof body['allergyNotes'] === 'string' && body['allergyNotes'].trim()
                ? { allergyNotes: body['allergyNotes'].trim() }
                : {}),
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
              (!explicitStationRaw || t.station === explicitStationRaw) &&
              t.status === 'FIRED' &&
              t.ticketType !== 'VOID_ALERT',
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

        const combinedAllergyNotes =
          items
            .map((i) => i.allergyNotes)
            .filter((a): a is string => Boolean(a && a.trim()))
            .join(' | ') ||
          (typeof body['allergyNotes'] === 'string' && body['allergyNotes'].trim()
            ? body['allergyNotes'].trim()
            : undefined);

        const nowIso = new Date().toISOString();
        let ticket: LiveKdsTicket =
          existingIdx >= 0
            ? {
                ...store.kdsTickets[existingIdx]!,
                status: 'FIRED',
                ticketType: 'ORDER',
                ...(combinedAllergyNotes ? { allergyNotes: combinedAllergyNotes } : {}),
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
                ticketType: 'ORDER',
                ...(combinedAllergyNotes ? { allergyNotes: combinedAllergyNotes } : {}),
                firedAtIso: nowIso,
                items,
              };

        const firedLineIds: string[] = [];
        const firedStationsSet = new Set<string>();
        const firedTicketsByStation: LiveKdsTicket[] = [];
        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const posCheckUuid = toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            const existingHdrRes = await client.query<{ profit_center_id: string }>(
              `SELECT profit_center_id::text FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid LIMIT 1`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            let targetPcUuid = String(
              body['profitCenterId'] ?? body['profitCenterUuid'] ?? existingHdrRes.rows[0]?.profit_center_id ?? '',
            ).trim();
            if (!targetPcUuid) {
              const explicitOutlet = typeof body['outletCode'] === 'string' ? body['outletCode'].trim() : '';
              if (explicitOutlet) {
                const fcRes = await client.query<{ profit_center_id: string }>(
                  `SELECT profit_center_id::text FROM public.profit_center_facility
                    WHERE tenant_id = $1::uuid AND facility_code = $2 LIMIT 1`,
                  [tenantCtx.tenantUuid, explicitOutlet],
                );
                targetPcUuid = fcRes.rows[0]?.profit_center_id ?? '';
                if (!targetPcUuid) {
                  throw new Error(`PROFIT_CENTER_NOT_FOUND: outlet ${explicitOutlet} not found for tenant.`);
                }
              }
            }
            if (!targetPcUuid) {
              throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to fire a course.');
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, targetPcUuid);

            const fireCourseBusinessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, business_date, guest_cover_count, check_code
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 2, $7)
               ON CONFLICT (pos_check_id) DO NOTHING`,
              [
                posCheckUuid,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
                pc.vknUuid,
                tenantCtx.actorStaffUserUuid,
                fireCourseBusinessDate,
                checkId.slice(0, 64),
              ],
            );

            // Query real PG lines for this check & course (excluding reversed/voided lines) + real PLU/KDS stations
            const pgCourseLines = await client.query<{
              check_line_id: string;
              line_code: string | null;
              item_name_tr: string;
              quantity: string;
              requires_modifier: boolean;
              modifiers_jsonb: unknown;
              allergy_notes: string | null;
              plu_kds_station_code: string | null;
              existing_kds_station_code: string | null;
            }>(
              `SELECT l.check_line_id::text,
                      l.line_code,
                      p.item_name_tr,
                      l.quantity::text,
                      p.requires_modifier,
                      l.modifiers_jsonb,
                      l.allergy_notes,
                      p.kds_station_code AS plu_kds_station_code,
                      k.kds_station_code AS existing_kds_station_code
                 FROM public.pos_check_line l
                 JOIN public.pos_menu_plu_item p
                   ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                 LEFT JOIN public.pos_kds_ticket_state k
                   ON k.check_line_id = l.check_line_id AND k.tenant_id = l.tenant_id
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.course_no = $3
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM public.pos_check_line rev
                     WHERE rev.tenant_id = l.tenant_id
                       AND rev.reverses_check_line_id = l.check_line_id
                  )`,
              [tenantCtx.tenantUuid, posCheckUuid, Math.max(1, courseNumber)],
            );

            for (const row of pgCourseLines.rows) {
              const modsObj = row.modifiers_jsonb as { modifiers?: unknown[] } | unknown[] | null;
              const modList = Array.isArray(modsObj)
                ? modsObj
                : modsObj && typeof modsObj === 'object' && Array.isArray(modsObj.modifiers)
                  ? modsObj.modifiers
                  : [];
              if (row.requires_modifier && modList.length === 0) {
                const modErr = new Error(
                  `REQUIRED_MODIFIER_MISSING: Menu item '${row.item_name_tr}' requires at least one modifier before firing Course ${courseNumber}.`,
                ) as Error & { statusCode?: number; code?: string };
                modErr.statusCode = 422;
                modErr.code = 'REQUIRED_MODIFIER_MISSING';
                throw modErr;
              }
            }

            if (pgCourseLines.rows.length > 0) {
              const uniqueStations = new Set<string>();
              const resolvedRowStations = pgCourseLines.rows.map((row) => {
                const stCode = (
                  row.existing_kds_station_code?.trim() ||
                  row.plu_kds_station_code?.trim() ||
                  explicitStationRaw ||
                  'HOT_LINE'
                ).slice(0, 24);
                uniqueStations.add(stCode);
                return stCode;
              });
              const isMultiStationFire = uniqueStations.size > 1;
              const resolveStationTicketCode = (stCode: string): string =>
                isMultiStationFire
                  ? `${ticketId.slice(0, Math.max(1, 63 - stCode.length))}-${stCode}`
                  : ticketId.slice(0, 64);

              const stationItemsMap = new Map<string, LiveKdsTicketItem[]>();
              for (let rowIdx = 0; rowIdx < pgCourseLines.rows.length; rowIdx++) {
                const row = pgCourseLines.rows[rowIdx]!;
                const rowStationCode = resolvedRowStations[rowIdx]!;
                const stationTicketCode = resolveStationTicketCode(rowStationCode);
                firedLineIds.push(row.line_code ?? row.check_line_id);
                firedStationsSet.add(rowStationCode);

                const modsObj = row.modifiers_jsonb as { modifiers?: unknown[] } | unknown[] | null;
                const modStrings = (
                  Array.isArray(modsObj)
                    ? modsObj
                    : modsObj && typeof modsObj === 'object' && Array.isArray(modsObj.modifiers)
                      ? modsObj.modifiers
                      : []
                )
                  .map((m) => String(m).trim())
                  .filter(Boolean);
                const listForStation = stationItemsMap.get(rowStationCode) ?? [];
                listForStation.push({
                  itemId: row.line_code ?? row.check_line_id,
                  name: row.item_name_tr,
                  quantity: Math.max(1, Number(row.quantity) || 1),
                  courseIndex: courseNumber,
                  ...(modStrings.length > 0 ? { modifiers: modStrings } : {}),
                  ...(row.allergy_notes ? { allergyNotes: row.allergy_notes } : {}),
                });
                stationItemsMap.set(rowStationCode, listForStation);

                await client.query(
                  `INSERT INTO public.pos_kds_ticket_state (
                     check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status,
                     ticket_code, course_number, ticket_type, allergy_notes, modifiers_jsonb, fired_at
                   ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'FIRED', $5, $6, 'ORDER', $7, $8::jsonb, now())
                   ON CONFLICT (check_line_id) DO UPDATE SET
                     kds_station_code = COALESCE(NULLIF(TRIM(public.pos_kds_ticket_state.kds_station_code), ''), EXCLUDED.kds_station_code),
                     kds_status = 'FIRED',
                     ticket_code = EXCLUDED.ticket_code,
                     course_number = EXCLUDED.course_number,
                     allergy_notes = COALESCE(EXCLUDED.allergy_notes, public.pos_kds_ticket_state.allergy_notes),
                     fired_at = COALESCE(public.pos_kds_ticket_state.fired_at, now())`,
                  [
                    row.check_line_id,
                    tenantCtx.tenantUuid,
                    pc.vknUuid,
                    rowStationCode,
                    stationTicketCode,
                    Math.max(1, courseNumber),
                    row.allergy_notes ?? combinedAllergyNotes ?? null,
                    JSON.stringify(row.modifiers_jsonb ?? []),
                  ],
                );
              }

              for (const [stCode, stItems] of stationItemsMap.entries()) {
                const stAllergy =
                  stItems
                    .map((i) => i.allergyNotes)
                    .filter((a): a is string => Boolean(a && a.trim()))
                    .join(' | ') || combinedAllergyNotes;
                const stTicketId = resolveStationTicketCode(stCode);
                firedTicketsByStation.push({
                  ticketId: stTicketId,
                  checkId,
                  tableCode,
                  courseNumber,
                  station: stCode,
                  status: 'FIRED',
                  ticketType: 'ORDER',
                  ...(stAllergy ? { allergyNotes: stAllergy } : {}),
                  firedAtIso: nowIso,
                  items: stItems,
                });
              }
              if (firedTicketsByStation.length > 0) {
                ticket = firedTicketsByStation[0]!;
              }
            } else {
              throw new Error('POS_PLU_NOT_FOUND: no active check lines found for course fire.');
            }

            await client.query(
              `UPDATE public.pos_check_header
                  SET check_status = CASE WHEN check_status = 'OPEN' THEN 'FIRED' ELSE check_status END
                WHERE pos_check_id = $1::uuid AND tenant_id = $2::uuid`,
              [posCheckUuid, tenantCtx.tenantUuid],
            );

            const ticketsToStore = firedTicketsByStation.length > 0 ? firedTicketsByStation : [ticket];
            for (const tk of ticketsToStore) {
              const idxInStore = store.kdsTickets.findIndex((t) => t.ticketId === tk.ticketId);
              if (idxInStore >= 0) {
                store.kdsTickets[idxInStore] = tk;
              } else {
                store.kdsTickets.push(tk);
              }
            }
            store.tickets = store.kdsTickets;
            if (existingCheck) {
              for (const ci of existingCheck.items) {
                if (!ci.voided && ci.fireStatus !== 'VOIDED' && (ci.courseNumber ?? 1) === courseNumber) {
                  ci.fireStatus = 'FIRED';
                }
              }
              if (existingCheck.status === 'OPEN') {
                existingCheck.status = 'FIRED';
              }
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
          if (existingCheck) {
            for (const ci of existingCheck.items) {
              if (!ci.voided && ci.fireStatus !== 'VOIDED' && (ci.courseNumber ?? 1) === courseNumber) {
                ci.fireStatus = 'FIRED';
              }
            }
            if (existingCheck.status === 'OPEN') {
              existingCheck.status = 'FIRED';
            }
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
          ...(combinedAllergyNotes ? { allergyNotes: combinedAllergyNotes } : {}),
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            ticket,
            tickets: firedTicketsByStation.length > 0 ? firedTicketsByStation : [ticket],
            firedStations: Array.from(firedStationsSet),
            firedLineIds,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6. POS Settle Check API (Sprint 05: Sub-Check Tendering + Real PG BOM/FEFO + Offline GMP-3 Outbox + Tip GL 335.02.001)
      if (pathname === '/api/pos/settle-check' && method === 'POST') {
        const body = await parseRequestBody(req);
        if (!pgDriver && !isExplicitRamTestMode()) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PERSISTENCE_REQUIRED',
              message: 'POS settlement posts to the folio ledger and requires PostgreSQL persistence; RAM-only success is disabled.',
            }),
          );
          return;
        }
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '');
        const subCheckId =
          typeof body['subCheckId'] === 'string' && body['subCheckId'].trim()
            ? body['subCheckId'].trim()
            : undefined;
        const parseStrictPosTenderType = (raw: unknown): PosTenderType | null => {
          if (typeof raw !== 'string') return null;
          const up = raw.trim().toUpperCase();
          if (!up) return null;
          if (up === 'WRISTBAND' || up === 'MIFARE_WRISTBAND' || up === 'NFC_WRISTBAND' || up.includes('WRISTBAND')) {
            return 'WRISTBAND';
          }
          if (up === 'CASH' || up === 'SETTLED_CASH' || up === 'NAKIT') {
            return 'CASH';
          }
          if (
            up === 'CREDIT_CARD' ||
            up === 'CARD' ||
            up === 'POS_CARD' ||
            up === 'SETTLED_OKC_FISCAL' ||
            up === 'SETTLED_OKC_CARD' ||
            up === 'OKC_FISCAL' ||
            up === 'OKC' ||
            up === 'FISCAL'
          ) {
            return 'CREDIT_CARD';
          }
          if (
            up === 'ROOM_CHARGE' ||
            up === 'SETTLED_ROOM_CHARGE' ||
            up === 'ROOM_FOLIO' ||
            up === 'FOLIO' ||
            up === 'ODAYA_AT'
          ) {
            return 'ROOM_CHARGE';
          }
          return null;
        };

        const hasExplicitTendersArray = Array.isArray(body['tenders']) && body['tenders'].length > 0;
        const rawSettlementInput =
          body['paymentMethod'] ??
          body['tenderType'] ??
          body['settlementType'] ??
          body['status'];
        const parsedPrimaryTender = parseStrictPosTenderType(rawSettlementInput);
        if (!hasExplicitTendersArray && !parsedPrimaryTender) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POS_TENDER_TYPE_REQUIRED',
              message:
                'POS_TENDER_TYPE_REQUIRED: A recognized tenderType (CASH, CREDIT_CARD, WRISTBAND, ROOM_CHARGE, SETTLED_OKC_FISCAL, SETTLED_ROOM_CHARGE) is required.',
            }),
          );
          return;
        }
        if (hasExplicitTendersArray) {
          for (const rawT of body['tenders'] as Array<Record<string, unknown>>) {
            if (!parseStrictPosTenderType(rawT?.['tenderType'])) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'POS_TENDER_TYPE_REQUIRED',
                  message: `POS_TENDER_TYPE_REQUIRED: Unrecognized or missing tenderType '${String(rawT?.['tenderType'] ?? '')}' in tenders[].`,
                }),
              );
              return;
            }
          }
        }
        const firstArrayTender = hasExplicitTendersArray
          ? parseStrictPosTenderType((body['tenders'] as Array<Record<string, unknown>>)[0]?.['tenderType'])
          : null;
        const effectivePrimaryTender: PosTenderType = parsedPrimaryTender ?? firstArrayTender ?? 'CREDIT_CARD';
        const settlementType = String(rawSettlementInput ?? effectivePrimaryTender).trim();
        const tenderType = String(body['paymentMethod'] ?? body['tenderType'] ?? settlementType).trim();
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
          effectivePrimaryTender === 'ROOM_CHARGE' ? 'SETTLED_ROOM_CHARGE' : 'SETTLED_OKC_FISCAL';

        // If subCheckId is specified, resolve its allocated amount from PG or store first
        let targetSubCheckAmountTry: string | undefined;
        if (subCheckId) {
          const memSub = existingChk?.subChecks?.find((s) => s.subCheckId === subCheckId);
          if (memSub) {
            if (memSub.status === 'SETTLED') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SUBCHECK_ALREADY_SETTLED',
                  message: `Sub-check ${subCheckId} is already settled.`,
                }),
              );
              return;
            }
            targetSubCheckAmountTry = memSub.amountTry;
          } else if (pgDriver) {
            const tenantUuidLookup = requirePosTenantUuid(tenantId);
            const pgSub = await pgDriver.withTenantTransaction(tenantUuidLookup, async (client) => {
              const posCheckUuidLookup = toDeterministicUuid(`pos_check:${tenantUuidLookup}`, checkId);
              const subRes = await client.query<{
                allocated_amount_try: string;
                sub_check_status: string;
              }>(
                `SELECT allocated_amount_try::numeric(18,2)::text, sub_check_status
                   FROM public.pos_check_subcheck
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND sub_check_code = $3
                  LIMIT 1`,
                [tenantUuidLookup, posCheckUuidLookup, subCheckId],
              );
              return subRes.rows[0] ?? null;
            });
            if (!pgSub) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SUBCHECK_NOT_FOUND',
                  message: `Sub-check ${subCheckId} not found on check ${checkId}.`,
                }),
              );
              return;
            }
            if (pgSub.sub_check_status === 'SETTLED') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SUBCHECK_ALREADY_SETTLED',
                  message: `Sub-check ${subCheckId} is already settled.`,
                }),
              );
              return;
            }
            targetSubCheckAmountTry = pgSub.allocated_amount_try;
          } else {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBCHECK_NOT_FOUND',
                message: `Sub-check ${subCheckId} not found on check ${checkId}.`,
              }),
            );
            return;
          }
        }

        type SettleDiscountedItem = LivePosCheckItem & {
          netTry?: string;
          kdvTry?: string;
        };
        let pgHeaderFound = false;
        let pgGuestCoverCount: number | null = null;
        let candidateItems: SettleDiscountedItem[] = [];
        let pgTotalAfterDiscountTry: string | undefined;
        let pgSubtotalAfterDiscountTry: string | undefined;
        let pgVatAfterDiscountTry: string | undefined;
        let pgTotalDiscountTry: string | undefined;

        if (pgDriver && checkId) {
          const tenantUuidLines = requirePosTenantUuid(tenantId);
          const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          const posCheckUuidLookup = uuidRe.test(checkId)
            ? checkId.toLowerCase()
            : toDeterministicUuid(`pos_check:${tenantUuidLines}`, checkId);

          const pgCheckState = await pgDriver.withTenantTransaction(tenantUuidLines, async (client) => {
            const headerRes = await client.query<{
              pos_check_id: string;
              check_status: string | null;
              closed_at: Date | string | null;
              guest_cover_count: number | null;
            }>(
              `SELECT pos_check_id::text, check_status, closed_at, guest_cover_count
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid
                  AND pos_check_id = $2::uuid
                LIMIT 1`,
              [tenantUuidLines, posCheckUuidLookup],
            );
            const hdr = headerRes.rows[0] ?? null;
            if (!hdr) {
              return { header: null, lines: [], discounts: [] };
            }

            const businessDateLookup = await resolveBusinessDateTx(client, tenantUuidLines);
            const rowsRes = await client.query<{
              line_code: string | null;
              check_line_id: string;
              plu_code: string;
              item_name_tr: string;
              remaining_quantity: string;
              effective_unit_price_try: string;
              remaining_payable_try: string;
              tax_type_code: string | null;
              is_alcoholic_beverage: boolean;
              scheduled_rate: string | null;
            }>(
              `SELECT l.line_code,
                      l.check_line_id::text,
                      p.plu_code,
                      p.item_name_tr,
                      GREATEST(0, l.quantity - COALESCE(rev.reversed_qty, 0))::numeric(10,3)::text AS remaining_quantity,
                      CASE WHEN l.unit_price_try > 0 THEN l.unit_price_try ELSE p.sale_price_try END::numeric(18,2)::text AS effective_unit_price_try,
                      CASE
                        WHEN l.unit_price_try > 0 THEN ROUND(GREATEST(0, l.quantity - COALESCE(rev.reversed_qty, 0)) * l.unit_price_try, 2)
                        ELSE GREATEST(0, l.net_payable_try - COALESCE(rev.reversed_payable_try, 0))
                      END::numeric(18,2)::text AS remaining_payable_try,
                      p.tax_type_code,
                      p.is_alcoholic_beverage,
                      (
                        SELECT s.rate_percent::numeric(8,4)::text
                          FROM public.statutory_tax_rate_schedule s
                         WHERE s.tenant_id = l.tenant_id
                           AND s.tax_type_code = p.tax_type_code
                           AND s.effective_from <= $3::date
                           AND (s.effective_to IS NULL OR s.effective_to >= $3::date)
                         ORDER BY s.effective_from DESC
                         LIMIT 1
                      ) AS scheduled_rate
                 FROM public.pos_check_line l
                 JOIN public.pos_menu_plu_item p
                   ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                 LEFT JOIN LATERAL (
                   SELECT COALESCE(SUM(ABS(r.quantity)), 0) AS reversed_qty,
                          COALESCE(SUM(ABS(r.net_payable_try)), 0) AS reversed_payable_try
                     FROM public.pos_check_line r
                    WHERE r.tenant_id = l.tenant_id
                      AND r.reverses_check_line_id = l.check_line_id
                 ) rev ON TRUE
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND (l.quantity - COALESCE(rev.reversed_qty, 0)) > 0
                ORDER BY l.created_at ASC, l.line_code ASC NULLS LAST`,
              [tenantUuidLines, posCheckUuidLookup, businessDateLookup],
            );

            const discRes = await client.query<{
              check_line_id: string | null;
              scope: string;
              discount_type: string;
              discount_value: string;
              discount_amount_try: string;
            }>(
              `SELECT check_line_id::text, scope, discount_type, discount_value::text,
                      discount_amount_try::numeric(18,2)::text AS discount_amount_try
                 FROM public.pos_check_discount
                WHERE tenant_id = $1::uuid
                  AND pos_check_id = $2::uuid
                ORDER BY created_at ASC, discount_id ASC`,
              [tenantUuidLines, posCheckUuidLookup],
            );

            return { header: hdr, lines: rowsRes.rows, discounts: discRes.rows };
          });

          if (pgCheckState.header) {
            pgHeaderFound = true;
            pgGuestCoverCount =
              typeof pgCheckState.header.guest_cover_count === 'number' ? pgCheckState.header.guest_cover_count : null;
            const hdrStatus = String(pgCheckState.header.check_status || 'OPEN').toUpperCase();
            if (
              !subCheckId &&
              (pgCheckState.header.closed_at !== null ||
                hdrStatus === 'SETTLED_ROOM_CHARGE' ||
                hdrStatus === 'SETTLED_OKC_FISCAL' ||
                hdrStatus === 'SETTLED_OKC_CARD' ||
                hdrStatus === 'CLOSED' ||
                hdrStatus === 'MERGED_CLOSED' ||
                hdrStatus === 'VOIDED')
            ) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CHECK_ALREADY_SETTLED',
                  message: `Check ${checkId} is already ${hdrStatus} and cannot be settled again.`,
                }),
              );
              return;
            }
            if (pgCheckState.lines.length === 0) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'EMPTY_CHECK_CANNOT_SETTLE',
                  message: `Check ${checkId} has no active billable lines in PostgreSQL.`,
                }),
              );
              return;
            }

            const discountableInputs: DiscountablePosLineInput[] = pgCheckState.lines.map((row) => {
              const schedNum = row.scheduled_rate !== null ? Math.round(Number(row.scheduled_rate)) : null;
              const resolvedKdv: SupportedKdvRate =
                schedNum === 1 || row.tax_type_code === 'KDV_STAPLE_1'
                  ? 1
                  : schedNum === 20 || row.is_alcoholic_beverage || row.tax_type_code === 'KDV_ALCOHOL_GENERAL'
                    ? 20
                    : schedNum === 0 || row.tax_type_code === 'KDV_0'
                      ? 0
                      : 10;
              return {
                lineId: row.check_line_id,
                lineCode: row.line_code || row.check_line_id,
                itemName: row.item_name_tr,
                quantity: Number(row.remaining_quantity) || 1,
                grossBeforeDiscountTry: row.remaining_payable_try,
                kdvRatePct: resolvedKdv,
              };
            });
            const persistedDiscounts: PersistedPosDiscountInput[] = pgCheckState.discounts.map((d) => ({
              scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
              ...(d.check_line_id ? { checkLineId: d.check_line_id } : {}),
              discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
              discountValue: d.discount_value,
              discountAmountTry: d.discount_amount_try,
            }));

            const allocated = allocateDiscountsAcrossPosLines(discountableInputs, persistedDiscounts);
            pgTotalAfterDiscountTry = allocated.totalDiscountedGrossTry;
            pgSubtotalAfterDiscountTry = allocated.totalDiscountedNetTry;
            pgVatAfterDiscountTry = allocated.totalDiscountedKdvTry;
            pgTotalDiscountTry = allocated.totalDiscountTry;

            candidateItems = pgCheckState.lines.map((row, idx) => {
              const allocLine = allocated.lines[idx]!;
              return {
                lineId: row.line_code || row.check_line_id,
                code: row.plu_code,
                name: row.item_name_tr,
                quantity: Number(row.remaining_quantity) || 1,
                unitPriceTry: row.effective_unit_price_try,
                grossTry: `${allocLine.discountedGrossTry} TRY`,
                netTry: allocLine.discountedNetTry,
                kdvTry: allocLine.discountedKdvTry,
                kdvPercent: allocLine.kdvRatePct,
              };
            });
          }
        }

        if (!pgHeaderFound) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POS_CHECK_NOT_FOUND',
              message: `Check ${checkId || '(empty)'} was not found in PostgreSQL.`,
            }),
          );
          return;
        }

        const orderLines: PosOrderLine[] = [];
        if (subCheckId && targetSubCheckAmountTry) {
          const subGross = parseCleanMoneyAmount(targetSubCheckAmountTry, '0.00');
          // W2-4.1: Compute exact item-weighted pro-rata statutory VAT breakdown (1% / 10% / 20%) across active check lines
          const kdvBuckets = new Map<0 | 1 | 10 | 20, Decimal>([
            [0, new Decimal(0)],
            [1, new Decimal(0)],
            [10, new Decimal(0)],
            [20, new Decimal(0)],
          ]);
          for (const it of candidateItems) {
            const qtyDec = Decimal.max(new Decimal(1), new Decimal(String(it.quantity ?? 1)));
            const itemGross = it.grossTry
              ? parseCleanMoneyAmount(it.grossTry, '0.00').amount
              : parseCleanMoneyAmount(it.unitPriceTry, '0.00').amount.times(qtyDec);
            if (!itemGross.gt(0)) continue;
            // P2-3: the rate is authoritative PG/PLU data; never guessed from the item name.
            const rate = normalizeStatutoryKdvPct(it.kdvPercent);
            kdvBuckets.set(rate, (kdvBuckets.get(rate) ?? new Decimal(0)).plus(itemGross));
          }
          const nonZeroBuckets = ([0, 1, 10, 20] as const)
            .map((rate) => ({ rate, weight: kdvBuckets.get(rate) ?? new Decimal(0) }))
            .filter((b) => b.weight.gt(0));

          if (nonZeroBuckets.length > 0) {
            const allocatedBuckets = allocateKurusWaterfall(
              subGross,
              nonZeroBuckets.map((b) => b.weight),
            );
            for (let bIdx = 0; bIdx < nonZeroBuckets.length; bIdx++) {
              const bucket = nonZeroBuckets[bIdx]!;
              const bucketGross = allocatedBuckets[bIdx]!;
              if (!bucketGross.amount.gt(0)) continue;
              const rateDec = new Decimal(bucket.rate).dividedBy(100);
              const baseDec = bucketGross.amount.dividedBy(new Decimal(1).plus(rateDec));
              const bucketKdv = Money.from(bucketGross.amount.minus(baseDec), 'TRY');
              const isAlc = bucket.rate === 20;
              const taxCat: PosPluItem['taxCategory'] =
                bucket.rate === 0
                  ? 'EXEMPT_0'
                  : bucket.rate === 1
                    ? 'STAPLE_RETAIL_1'
                    : isAlc
                      ? 'ALCOHOLIC_BEVERAGE_20'
                      : 'FOOD_NON_ALCOHOLIC_10';
              orderLines.push({
                lineId: `LINE-SUB-${subCheckId}-KDV${bucket.rate}`,
                plu: {
                  pluId: `PLU-SUB-${subCheckId}-KDV${bucket.rate}`,
                  code: `PLU-SUB-${bucket.rate}`,
                  name: `Split Sub-Check ${subCheckId} (KDV %${bucket.rate})`,
                  unitPrice: bucketGross,
                  taxCategory: taxCat,
                  kdvPercent: bucket.rate,
                  isAlcoholic: isAlc,
                  sellerVkn,
                  departmentCode: isAlc ? 3 : bucket.rate === 1 ? 1 : bucket.rate === 0 ? 0 : 2,
                },
                quantity: 1,
                lineGross: bucketGross,
                lineKdv: bucketKdv,
              });
            }
          } else {
            const kdvDec = subGross.amount.minus(subGross.amount.dividedBy('1.10'));
            orderLines.push({
              lineId: `LINE-SUB-${subCheckId}`,
              plu: {
                pluId: `PLU-SUB-${subCheckId}`,
                code: 'PLU-SUB-01',
                name: `Split Sub-Check ${subCheckId}`,
                unitPrice: subGross,
                taxCategory: 'FOOD_NON_ALCOHOLIC_10',
                kdvPercent: 10,
                isAlcoholic: false,
                sellerVkn,
                departmentCode: 2,
              },
              quantity: 1,
              lineGross: subGross,
              lineKdv: Money.from(kdvDec, 'TRY'),
            });
          }
        } else if (candidateItems.length > 0) {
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
            const kdvPercent = normalizeStatutoryKdvPct(it.kdvPercent);
            const lineKdv =
              it.kdvTry !== undefined
                ? Money.from(it.kdvTry, 'TRY')
                : Money.from(computeNetAndKdvFromGross(lineGross.amount, kdvPercent).kdv.toFixed(2), 'TRY');
            const isAlc = kdvPercent === 20;
            const taxCat: PosPluItem['taxCategory'] =
              kdvPercent === 0
                ? 'EXEMPT_0'
                : kdvPercent === 1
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
                departmentCode: isAlc ? 3 : kdvPercent === 0 ? 0 : 2,
              },
              quantity: qty,
              lineGross,
              lineKdv,
            });
          }
        } else {
          // P2-11: unreachable (the PG guard above returns 422 EMPTY_CHECK_CANNOT_SETTLE for line-less checks);
          // never synthesize an 'Adisyon' line or read an amount from the request body.
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POS_CHECK_HAS_NO_LINES',
              message: `Check ${checkId || '(none)'} has no active lines to settle.`,
            }),
          );
          return;
        }

        const tipLiabilityAmount =
          body['tipAmountTry'] !== undefined ||
          body['tipLiabilityTry'] !== undefined ||
          body['tipTry'] !== undefined ||
          body['tipLiabilityAmount'] !== undefined
            ? parseCleanMoneyAmount(
                body['tipAmountTry'] ??
                  body['tipLiabilityTry'] ??
                  body['tipTry'] ??
                  body['tipLiabilityAmount'],
                '0.00',
              )
            : Money.zero('TRY');

        let sumLinesGross = Money.zero('TRY');
        for (const l of orderLines) {
          sumLinesGross = sumLinesGross.add(l.lineGross);
        }
        const computedGrandTotal = sumLinesGross.add(tipLiabilityAmount);

        let splitTenders: SplitTenderItem[];
        if (hasExplicitTendersArray) {
          splitTenders = (body['tenders'] as Array<Record<string, unknown>>).map((t) => ({
            tenderType: parseStrictPosTenderType(t['tenderType'])!,
            amount: parseCleanMoneyAmount(t['amountTry'] ?? t['amount'], '0.00'),
          }));
        } else {
          const singleAmount =
            body['tenderAmountTry'] !== undefined
              ? parseCleanMoneyAmount(body['tenderAmountTry'], '0.00')
              : computedGrandTotal;
          splitTenders = [
            {
              tenderType: effectivePrimaryTender,
              amount: singleAmount,
            },
          ];
        }

        // P1-03: Enforce an OPEN cashier_shift_session for the authenticated cashier on CASH tender
        const hasCashTender = splitTenders.some((t) => t.tenderType === 'CASH');
        if (hasCashTender && pgDriver) {
          const tenantUuidShift = requirePosTenantUuid(tenantId);
          const hasOpenShift = await pgDriver.withTenantTransaction(tenantUuidShift, async (client) => {
            const shiftTenantCtx = await resolveTenantWriteContextTx(client, tenantUuidShift, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const shiftQ = await client.query<{ shift_session_id: string }>(
              `SELECT shift_session_id::text
                 FROM public.cashier_shift_session
                WHERE tenant_id = $1::uuid
                  AND cashier_user_id = $2::uuid
                  AND shift_status = 'OPEN'
                LIMIT 1`,
              [shiftTenantCtx.tenantUuid, shiftTenantCtx.actorStaffUserUuid],
            );
            return shiftQ.rows.length > 0;
          });
          if (!hasOpenShift) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'CASHIER_SHIFT_NOT_OPEN',
                message: 'CASHIER_SHIFT_NOT_OPEN: An OPEN cashier_shift_session for the authenticated cashier is required for CASH settlement.',
              }),
            );
            return;
          }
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

        const settlementRequest = {
          checkId,
          waiterEmployeeId,
          outlet: outletCtx,
          customer: customerCtx,
          lines: orderLines,
          ...(tipLiabilityAmount.amount.greaterThan(0) ? { tipLiabilityAmount } : {}),
          tenders: splitTenders,
          isNetworkOnline,
          ...(offlineEscrowPayload ? { offlineEscrowPayload } : {}),
          ...(subCheckId ? { subCheckId } : {}),
        };

        // P0-08: Pure pre-flight validation BEFORE PG transaction (ZERO ÖKC hardware dispatch, ZERO RAM mutation)
        let activeTouchPosController: TouchPosTerminalController;
        let preFlightResult: ReturnType<TouchPosTerminalController['validateSettlementPreFlight']>;
        try {
          activeTouchPosController = resolveTouchPosController(body['terminalId'], outletCtx.outletId);
          preFlightResult = activeTouchPosController.validateSettlementPreFlight(settlementRequest);
        } catch (settleErr: unknown) {
          const msg = settleErr instanceof Error ? settleErr.message : String(settleErr);
          const isTenderMismatch = msg.includes('Tender balance error');
          const statusCode = isTenderMismatch ? 400 : 422;
          const errorCode = isTenderMismatch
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

        const isPureRoomCharge =
          splitTenders.length > 0 && splitTenders.every((t) => t.tenderType === 'ROOM_CHARGE');
        // ====================================================================================
        // Wave-19 Sprint 02 (P0-3 / P1-9, VUK 598): Tahsilat build, card evidence, ÖKC pre-flight
        // gate and supervisor-gated arıza path. ALL of this runs BEFORE the settlement transaction
        // so a refused sale leaves no header, ledger or outbox row behind.
        // ====================================================================================
        const sendSettleJson = (status: number, payload: Record<string, unknown>): void => {
          res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(payload));
        };
        const hasOkcPaymentTender = splitTenders.some((t) => t.tenderType !== 'ROOM_CHARGE');
        let okcTahsilat: OkcTahsilatRequestV1 | null = null;
        if (hasOkcPaymentTender) {
          try {
            okcTahsilat = activeTouchPosController.buildTahsilatRequest(settlementRequest);
          } catch (tahsilatErr: unknown) {
            sendSettleJson(422, {
              ok: false,
              error: 'GMP3_PAYLOAD_INVALID',
              message: tahsilatErr instanceof Error ? tahsilatErr.message : String(tahsilatErr),
            });
            return;
          }
        }
        const verifySettlementSupervisor = async (rawActor: unknown, rawPin: unknown): Promise<string | null> => {
          const supActorId = String(rawActor ?? '').trim();
          const supPin = String(rawPin ?? '').trim();
          if (!supActorId || !supPin) return null;
          if (pgDriver) {
            try {
              await StaffIamAuthenticator.loadStaffDirectoryFromPostgres(pgDriver, toDeterministicUuid('tenant', tenantId));
            } catch {
              // Best-effort directory hydration before PIN verification
            }
          }
          const supCheck = await verifyPosSupervisorPinAsync(supPin, supActorId);
          return supCheck.authorized ? (supCheck.verifiedActorId ?? null) : null;
        };

        // --- ÖKC arıza (device fault) manual path: supervisor + reason code + note required ---
        const OKC_ARIZA_REASON_CODES = new Set(['DEVICE_FAULT', 'POWER', 'NETWORK', 'SERVICE_VISIT']);
        const rawOkcAriza =
          body['okcAriza'] && typeof body['okcAriza'] === 'object' && !Array.isArray(body['okcAriza'])
            ? (body['okcAriza'] as Record<string, unknown>)
            : null;
        let okcArizaSupervisorActorId: string | null = null;
        let okcArizaReasonCode = '';
        let okcArizaNote = '';
        let okcArizaServiceTicketNo: string | null = null;
        if (rawOkcAriza) {
          if (!hasOkcPaymentTender || !okcTahsilat) {
            sendSettleJson(422, {
              ok: false,
              error: 'OKC_ARIZA_NOT_APPLICABLE',
              message: 'okcAriza applies only to checks with a CASH/CARD/WRISTBAND tender.',
            });
            return;
          }
          okcArizaReasonCode = String(rawOkcAriza['reasonCode'] ?? '').trim().toUpperCase();
          okcArizaNote = String(rawOkcAriza['note'] ?? '').trim();
          if (!OKC_ARIZA_REASON_CODES.has(okcArizaReasonCode) || !okcArizaNote) {
            sendSettleJson(422, {
              ok: false,
              error: 'OKC_ARIZA_REASON_REQUIRED',
              message: 'okcAriza requires reasonCode (DEVICE_FAULT|POWER|NETWORK|SERVICE_VISIT) and a free-text note.',
            });
            return;
          }
          const rawTicketNo = String(rawOkcAriza['serviceTicketNo'] ?? '').trim();
          okcArizaServiceTicketNo = rawTicketNo || null;
          okcArizaSupervisorActorId = await verifySettlementSupervisor(
            rawOkcAriza['supervisorActorId'],
            rawOkcAriza['supervisorPin'],
          );
          if (!okcArizaSupervisorActorId) {
            sendSettleJson(403, {
              ok: false,
              error: 'SUPERVISOR_PIN_REQUIRED',
              message: 'The ÖKC arıza manual path requires a valid supervisor actor ID and PIN.',
            });
            return;
          }
        }

        // --- D3-safe card authorization evidence (no PAN) ---
        let cardAuthEvidence: readonly PosCardAuthEvidence[] = [];
        const cardTenderRows = splitTenders.filter((t) => t.tenderType === 'CREDIT_CARD');
        if (cardTenderRows.length > 0) {
          const cardTenderSum = cardTenderRows.reduce((acc, t) => acc.plus(t.amount.amount), new Decimal(0));
          const parsedEvidence = await parsePosCardAuthEvidence(body, cardTenderSum.toFixed(2), {
            existingSupervisorActorId: okcArizaSupervisorActorId,
            resolveSupervisor: (a) => verifySettlementSupervisor(a['supervisorActorId'], a['supervisorPin']),
          });
          if (!parsedEvidence.ok) {
            sendSettleJson(parsedEvidence.status, {
              ok: false,
              error: parsedEvidence.error,
              message: parsedEvidence.message,
            });
            return;
          }
          cardAuthEvidence = parsedEvidence.evidence;
          okcArizaSupervisorActorId = parsedEvidence.supervisorActorId;
        }

        // --- Pre-flight ÖKC health BEFORE commit (fail closed: offline OR not configured) ---
        if (hasOkcPaymentTender && preFlightResult.isOnline && !rawOkcAriza) {
          const okcHealthResult = await activeTouchPosController.okcHealth();
          if (!okcHealthResult.healthy) {
            const hasRoomContext = Boolean(
              (typeof body['roomNumber'] === 'string' && body['roomNumber'].trim()) ||
                (typeof body['reservationId'] === 'string' && body['reservationId'].trim()) ||
                (typeof body['wristbandId'] === 'string' && body['wristbandId'].trim()),
            );
            sendSettleJson(409, {
              ok: false,
              error: 'OKC_UNAVAILABLE',
              message: `ÖKC terminal ${okcHealthResult.terminalId} is unavailable (${okcHealthResult.reason}); the sale was NOT committed.`,
              reason: okcHealthResult.reason,
              options: [
                'ALTERNATE_TERMINAL',
                'ORCHESTRATOR_LINK',
                ...(hasRoomContext ? ['ROOM_CHARGE'] : []),
                'OKC_ARIZA_MANUAL',
              ],
            });
            return;
          }
        }

        const settledAtUtc = new Date().toISOString();
        const settledTryFormatted = preFlightResult.grandTotalPaid.format();
        let fiscalSyncStatus:
          | 'SYNCED'
          | 'FISCAL_PENDING'
          | 'QUEUED_OFFLINE_RETRY'
          | 'NON_FISCAL_ROOM_TRANSFER'
          | 'OKC_ARIZA_MANUAL'
          | 'FISCAL_REJECTED' = isPureRoomCharge
          ? 'NON_FISCAL_ROOM_TRANSFER'
          : rawOkcAriza
            ? 'OKC_ARIZA_MANUAL'
            : 'FISCAL_PENDING';
        const kdvBreakdownMap = new Map<0 | 1 | 10 | 20, { gross: Decimal; kdv: Decimal }>();
        for (const l of orderLines) {
          const r = l.plu.kdvPercent;
          const prev = kdvBreakdownMap.get(r) ?? { gross: new Decimal(0), kdv: new Decimal(0) };
          kdvBreakdownMap.set(r, {
            gross: prev.gross.plus(l.lineGross.amount),
            kdv: prev.kdv.plus(l.lineKdv.amount),
          });
        }
        const kdvBreakdown = Array.from(kdvBreakdownMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([kdvPercent, v]) => {
            const grossDec = v.gross.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
            const kdvDec = v.kdv.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
            const netDec = Decimal.max(new Decimal(0), grossDec.minus(kdvDec)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
            return {
              kdvPercent,
              grossTry: grossDec.toFixed(2),
              netTry: netDec.toFixed(2),
              kdvTry: kdvDec.toFixed(2),
              vatGlAccountCode:
                resolveOutputKdvGlAccount(kdvPercent),
            };
          });
        const settlementSummary: {
          settlementMode: 'ONLINE_GMP3' | 'OFFLINE_ESCROW_FALLBACK';
          fiscalSyncStatus:
            | 'SYNCED'
            | 'FISCAL_PENDING'
            | 'QUEUED_OFFLINE_RETRY'
            | 'NON_FISCAL_ROOM_TRANSFER'
            | 'OKC_ARIZA_MANUAL'
            | 'FISCAL_REJECTED';
          totalTaxableGrossTry: string;
          totalKdvTry: string;
          tipLiabilityTry: string;
          grandTotalPaidTry: string;
          kdvBreakdown: typeof kdvBreakdown;
          fiscalReceiptNumber?: string;
          settledAtUtc: string;
        } = {
          settlementMode: isNetworkOnline ? 'ONLINE_GMP3' : 'OFFLINE_ESCROW_FALLBACK',
          fiscalSyncStatus,
          totalTaxableGrossTry: preFlightResult.totalTaxableGross.amount.toFixed(2),
          totalKdvTry: preFlightResult.totalKdv.amount.toFixed(2),
          tipLiabilityTry: preFlightResult.tipLiability.amount.toFixed(2),
          grandTotalPaidTry: preFlightResult.grandTotalPaid.amount.toFixed(2),
          kdvBreakdown,
          settledAtUtc,
        };

        const lotQuantityUpdates = new Map<string, string>();
        const bomDepleted: LivePosBomDepletionRecord[] = [];
        const itemsForBom = candidateItems;

        let parentCheckClosed = !subCheckId;
        let remainingCheckBalanceTry = '0.00';

        const effectiveCheckTotalTry =
          pgTotalAfterDiscountTry ??
          (!subCheckId ? preFlightResult.totalTaxableGross.amount.toFixed(2) : existingChk?.totalTry ?? preFlightResult.totalTaxableGross.amount.toFixed(2));
        const nextTotalTryFormatted = `${effectiveCheckTotalTry} TRY`;
        const candidateChk: LivePosCheck = existingChk
          ? {
              ...existingChk,
              status: parentCheckClosed ? newStatus : 'PARTIALLY_SETTLED',
              totalTry: effectiveCheckTotalTry,
              totalTryFormatted: nextTotalTryFormatted,
              ...(pgSubtotalAfterDiscountTry ? { subtotalTryFormatted: `${pgSubtotalAfterDiscountTry} TRY` } : {}),
              ...(pgVatAfterDiscountTry ? { vatTryFormatted: `${pgVatAfterDiscountTry} TRY` } : {}),
              ...(pgTotalDiscountTry && new Decimal(pgTotalDiscountTry).gt(0)
                ? { discountTotalTry: pgTotalDiscountTry }
                : {}),
              items: pgHeaderFound ? [...candidateItems] : existingChk.items,
              lastSettlement: settlementSummary,
            }
          : {
              checkId,
              tableCode,
              outletCode,
              sellerVkn,
              covers:
                pgGuestCoverCount ??
                (() => {
                  throw new Error(`POS_CHECK_STATE_INVARIANT: check ${checkId} has neither a RAM state nor a PG guest_cover_count.`);
                })(),
              status: parentCheckClosed ? newStatus : 'PARTIALLY_SETTLED',
              totalTry: effectiveCheckTotalTry,
              totalTryFormatted: nextTotalTryFormatted,
              ...(pgSubtotalAfterDiscountTry ? { subtotalTryFormatted: `${pgSubtotalAfterDiscountTry} TRY` } : {}),
              ...(pgVatAfterDiscountTry ? { vatTryFormatted: `${pgVatAfterDiscountTry} TRY` } : {}),
              ...(pgTotalDiscountTry && new Decimal(pgTotalDiscountTry).gt(0)
                ? { discountTotalTry: pgTotalDiscountTry }
                : {}),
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
          if (subCheckId && candidateChk.subChecks) {
            for (const sc of candidateChk.subChecks) {
              if (sc.subCheckId === subCheckId) {
                sc.status = 'SETTLED';
                sc.settlementTender = tenderType;
                sc.settledAtIso = settlementSummary.settledAtUtc;
                sc.tipAmountTry = settlementSummary.tipLiabilityTry;
              }
            }
            const openSubs = candidateChk.subChecks.filter((sc) => sc.status !== 'SETTLED');
            parentCheckClosed = openSubs.length === 0;
            remainingCheckBalanceTry = openSubs
              .reduce((acc, sc) => acc.plus(new Decimal(sc.amountTry || '0')), new Decimal(0))
              .toFixed(2);
          }
          candidateChk.status = parentCheckClosed ? newStatus : 'PARTIALLY_SETTLED';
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
        let tipLedgerBatchPosted = false;
        let gmp3OutboxId: string | null = null;
        let committedPosCheckUuid: string | null = null;
        let committedVknUuid: string | null = null;
        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          try {
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            const posCheckUuid = toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, candidateChk.checkId);
            committedPosCheckUuid = posCheckUuid;

            const existingHdrRes = await client.query<{
              profit_center_id: string;
              check_status: string | null;
              closed_at: Date | string | null;
            }>(
              `SELECT profit_center_id::text, check_status, closed_at
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const lockedHdr = existingHdrRes.rows[0];
            if (lockedHdr && !subCheckId) {
              const lockedStatus = String(lockedHdr.check_status || 'OPEN').toUpperCase();
              if (
                lockedHdr.closed_at !== null ||
                lockedStatus.startsWith('SETTLED') ||
                lockedStatus === 'MERGED_CLOSED' ||
                lockedStatus === 'CLOSED'
              ) {
                const alreadyErr = new Error(
                  `CHECK_ALREADY_SETTLED: Check ${candidateChk.checkId} is already ${lockedStatus}.`,
                ) as Error & { statusCode?: number; code?: string };
                alreadyErr.statusCode = 409;
                alreadyErr.code = 'CHECK_ALREADY_SETTLED';
                throw alreadyErr;
              }
            }
            let targetPcUuid = String(
              body['profitCenterId'] ?? body['profitCenterUuid'] ?? lockedHdr?.profit_center_id ?? '',
            ).trim();
            if (!targetPcUuid) {
              const explicitOutlet = typeof body['outletCode'] === 'string' ? body['outletCode'].trim() : '';
              if (explicitOutlet) {
                const fcRes = await client.query<{ profit_center_id: string }>(
                  `SELECT profit_center_id::text FROM public.profit_center_facility
                    WHERE tenant_id = $1::uuid AND facility_code = $2 LIMIT 1`,
                  [tenantCtx.tenantUuid, explicitOutlet],
                );
                targetPcUuid = fcRes.rows[0]?.profit_center_id ?? '';
                if (!targetPcUuid) {
                  throw new Error(`PROFIT_CENTER_NOT_FOUND: outlet ${explicitOutlet} not found for tenant.`);
                }
              }
            }
            if (!targetPcUuid) {
              throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to settle a POS check.');
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, targetPcUuid);
            committedVknUuid = pc.vknUuid;

            const resolvedFolio =
              newStatus === 'SETTLED_ROOM_CHARGE'
                ? await resolveActiveFolioWindowByRoomOrReservation(client, tenantCtx.tenantUuid, {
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
                    sellerVknId: pc.vknUuid,
                  })
                : null;
            if (resolvedFolio) {
              resolvedRoomFolioWindowId = resolvedFolio.folioWindowId;
              resolvedRoomReservationId = resolvedFolio.reservationId;
            }

            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, stay_id, folio_window_id, business_date, guest_cover_count, check_code
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, $8::date, $9, $10)
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 stay_id = COALESCE(EXCLUDED.stay_id, pos_check_header.stay_id),
                 folio_window_id = COALESCE(EXCLUDED.folio_window_id, pos_check_header.folio_window_id),
                 check_code = COALESCE(EXCLUDED.check_code, pos_check_header.check_code)`,
              [
                posCheckUuid,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
                resolvedFolio?.sellerVknId ?? pc.vknUuid,
                tenantCtx.actorStaffUserUuid,
                resolvedFolio?.stayId ?? null,
                resolvedFolio?.folioWindowId ?? null,
                businessDate,
                Math.max(1, candidateChk.covers),
                candidateChk.checkId.slice(0, 64),
              ],
            );

            // Step 5.2: Sub-check partial settlement persistence in public.pos_check_subcheck
            if (subCheckId) {
              await client.query(
                `UPDATE public.pos_check_subcheck
                    SET sub_check_status = 'SETTLED',
                        settled_amount_try = $4::numeric(18,2),
                        tip_amount_try = $5::numeric(18,2),
                        settlement_tender = $6,
                        settled_at = now()
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND sub_check_code = $3`,
                [
                  tenantCtx.tenantUuid,
                  posCheckUuid,
                  subCheckId,
                  settlementSummary.totalTaxableGrossTry,
                  settlementSummary.tipLiabilityTry,
                  tenderType.slice(0, 32),
                ],
              );

              const remRes = await client.query<{ open_count: string; remaining_try: string }>(
                `SELECT COUNT(*) FILTER (WHERE sub_check_status <> 'SETTLED')::text AS open_count,
                        COALESCE(SUM(allocated_amount_try) FILTER (WHERE sub_check_status <> 'SETTLED'), 0)::numeric(18,2)::text AS remaining_try
                   FROM public.pos_check_subcheck
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const openCount = Number(remRes.rows[0]?.open_count ?? 0);
              remainingCheckBalanceTry = remRes.rows[0]?.remaining_try ?? '0.00';
              parentCheckClosed = openCount === 0;
            }

            if (parentCheckClosed) {
              await client.query(
                `UPDATE public.pos_check_header
                 SET closed_at = now(),
                     check_status = $2,
                     settlement_tender = $3,
                     voluntary_tip_amt_try = COALESCE(voluntary_tip_amt_try, 0) + $4::numeric(18,2),
                     e_adisyon_ettn_uuid = NULL,
                     fiscal_sync_status = $5
                 WHERE pos_check_id = $1::uuid`,
                [
                  posCheckUuid,
                  newStatus.slice(0, 32),
                  (subCheckId ? 'SPLIT_SETTLED' : tenderType || newStatus).slice(0, 32),
                  settlementSummary.tipLiabilityTry,
                  fiscalSyncStatus,
                ],
              );
              // Free dining table when parent check closes
              await client.query(
                `UPDATE public.pos_dining_table t
                    SET table_state = 'VACANT'
                   FROM public.pos_check_header h
                  WHERE h.pos_check_id = $1::uuid
                    AND h.tenant_id = $2::uuid
                    AND t.table_id = h.table_id
                    AND t.tenant_id = h.tenant_id`,
                [posCheckUuid, tenantCtx.tenantUuid],
              );
            } else {
              await client.query(
                `UPDATE public.pos_check_header
                 SET check_status = 'PARTIALLY_SETTLED',
                     voluntary_tip_amt_try = COALESCE(voluntary_tip_amt_try, 0) + $2::numeric(18,2),
                     fiscal_sync_status = $3
                 WHERE pos_check_id = $1::uuid`,
                [posCheckUuid, settlementSummary.tipLiabilityTry, fiscalSyncStatus],
              );
            }

            // Wave-19 Sprint 02 (P0-3 / P1-9): the VUK 598 Tahsilat outbox row, the D3-safe card evidence and
            // the arıza register row are written INSIDE the settlement transaction (atomic with the sale).
            if (okcTahsilat) {
              gmp3OutboxId = await enqueueTahsilatOutboxTx(client, {
                tenantUuid: tenantCtx.tenantUuid,
                sellerVknId: pc.vknUuid,
                checkId: candidateChk.checkId,
                subCheckId,
                tahsilat: okcTahsilat,
              });
            }
            const posUuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let evidenceSupervisorUuid: string | null = null;
            if (okcArizaSupervisorActorId) {
              if (!posUuidRe.test(okcArizaSupervisorActorId)) {
                throw new FolioResolutionError(
                  422,
                  'SUPERVISOR_ACTOR_NOT_RESOLVABLE',
                  `Supervisor actor '${okcArizaSupervisorActorId}' is not a staff user UUID.`,
                );
              }
              const supRes = await client.query<{ user_id: string }>(
                `SELECT user_id::text FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND is_active = true`,
                [tenantCtx.tenantUuid, okcArizaSupervisorActorId],
              );
              if (!supRes.rows[0]) {
                throw new FolioResolutionError(
                  422,
                  'SUPERVISOR_ACTOR_NOT_RESOLVABLE',
                  `Supervisor ${okcArizaSupervisorActorId} is not an active staff user of this tenant.`,
                );
              }
              evidenceSupervisorUuid = supRes.rows[0].user_id;
            }
            await insertPosCardAuthEvidenceTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              posCheckId: posCheckUuid,
              subCheckId,
              capturedBy: tenantCtx.actorStaffUserUuid,
              supervisorUuid: evidenceSupervisorUuid,
              evidence: cardAuthEvidence,
            });
            if (rawOkcAriza && okcTahsilat && evidenceSupervisorUuid) {
              await client.query(
                `INSERT INTO public.pos_okc_ariza_register (
                   tenant_id, event_type, seller_vkn_id, outlet_code, terminal_id, pos_check_id, sub_check_code,
                   tenders_jsonb, amount_try, supervisor_user_id, reason_code, reason_note, service_ticket_no, business_date
                 ) VALUES ($1::uuid, 'ARIZA_OPENED', $2::uuid, $3, $4, $5::uuid, $6, $7::jsonb, $8::numeric(18,2),
                           $9::uuid, $10, $11, $12, $13::date)`,
                [
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  outletCode,
                  okcTahsilat.terminalId,
                  posCheckUuid,
                  subCheckId ?? null,
                  JSON.stringify(okcTahsilat.tenders),
                  okcTahsilat.totalTry,
                  evidenceSupervisorUuid,
                  okcArizaReasonCode,
                  okcArizaNote,
                  okcArizaServiceTicketNo,
                  businessDate,
                ],
              );
            }

            // W7-02.3 (D7): Enqueue LOGO_EADISYON in public.integration_transactional_outbox (Logo is sole issuer)
            if (parentCheckClosed) {
              const eAdisyonLines =
                (candidateItems ?? []).length > 0
                  ? (candidateItems ?? []).map((it) => {
                      const lineGrossDec = parseCleanMoneyAmount(it.grossTry, '0.00').amount;
                      const split =
                        it.netTry !== undefined && it.kdvTry !== undefined
                          ? { net: new Decimal(it.netTry), kdv: new Decimal(it.kdvTry) }
                          : computeNetAndKdvFromGross(lineGrossDec, it.kdvPercent);
                      return {
                        itemName: it.name,
                        quantity: it.quantity,
                        unitPriceTry: it.unitPriceTry,
                        kdvRatePct: it.kdvPercent,
                        netAmountTry: split.net.toFixed(2),
                        kdvAmountTry: split.kdv.toFixed(2),
                      };
                    })
                  : [
                      (() => {
                        const grossDec = new Decimal(settlementSummary.totalTaxableGrossTry || candidateChk.totalTry || '0');
                        const kdvDec = new Decimal(settlementSummary.totalKdvTry || '0');
                        const netDec = Decimal.max(new Decimal(0), grossDec.minus(kdvDec));
                        const inferredRate = netDec.gt(0)
                          ? Number(kdvDec.div(netDec).times(100).toFixed(0))
                          : 0;
                        return {
                          itemName: `POS Check ${candidateChk.checkId}`,
                          quantity: 1,
                          unitPriceTry: netDec.toFixed(2),
                          kdvRatePct: inferredRate,
                          netAmountTry: netDec.toFixed(2),
                          kdvAmountTry: kdvDec.toFixed(2),
                        };
                      })(),
                    ];
              await client.query(
                `INSERT INTO public.integration_transactional_outbox (
                   outbox_id, tenant_id, seller_vkn_id, target_system,
                   idempotency_key, payload_jsonb, delivery_status
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_EADISYON', $4, $5::jsonb, 'PENDING')
                 ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                [
                  crypto.randomUUID(),
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  `LOGO_ADS:${candidateChk.checkId}`,
                  JSON.stringify({
                    checkId: candidateChk.checkId,
                    businessDate,
                    tableNumber: candidateChk.tableCode || null,
                    lines: eAdisyonLines,
                  }),
                ],
              );

              // Step 5.3: Real PG BOM recipe resolution & FEFO lot depletion strictly filtered by tenant, sku, non-expired, and outlet depot
              const posOutletDepotRes = await client.query<{ depot_id: string }>(
                `SELECT depot_id::text
                   FROM public.wms_depot_location
                  WHERE tenant_id = $1::uuid
                  ORDER BY CASE WHEN profit_center_id = $2::uuid THEN 0 ELSE 1 END, depot_code ASC
                  LIMIT 1`,
                [tenantCtx.tenantUuid, pc.profitCenterUuid],
              );
              const posOutletDepotId = posOutletDepotRes.rows[0]?.depot_id ?? null;
              for (const item of itemsForBom) {
                if (!posOutletDepotId) break;
                const bomSpecs = await resolvePosBomRecipeIngredientsTx(client, tenantCtx.tenantUuid, {
                  ...(item.code ? { pluCode: item.code } : {}),
                  itemName: item.name,
                });
                for (const spec of bomSpecs) {
                  const totalQtyDec = toDecimal(spec.qtyPerPortion).times(Math.max(1, item.quantity || 1));
                  const fefoRes = await depleteFefoBySkuAtomicTx(
                    client,
                    tenantCtx.tenantUuid,
                    spec.skuId,
                    totalQtyDec.toFixed(4),
                    {
                      depotId: posOutletDepotId,
                      movementType: 'POS_BOM_DEPLETION',
                      businessDate,
                      sellerVknId: pc.vknUuid,
                    },
                  );
                  for (const depleted of fefoRes.depletedLots) {
                    lotQuantityUpdates.set(depleted.lotId, depleted.remainingQty);
                    bomDepleted.push({
                      depletionId: depleted.movementId,
                      checkId: candidateChk.checkId,
                      itemName: item.name,
                      skuCode: spec.skuCode,
                      lotId: depleted.lotId,
                      depletedQty: Number(depleted.depletedQty).toFixed(3),
                      unit: spec.unit.toUpperCase(),
                      movingWeightedAverageCostTry: Number(depleted.unitCostTry).toFixed(2),
                      recordedAtIso: settlementSummary.settledAtUtc,
                    });
                  }
                }
              }
            }

            let directSettlementTenderGlCode: string | null = null;
            if (newStatus === 'SETTLED_ROOM_CHARGE' && resolvedFolio) {
              // W2-4.1: Post exact per-rate net (600.02.001) + VAT (391.01.001 / 391.01.010 / 391.01.020) legs
              for (const b of kdvBreakdown) {
                const bGross = new Decimal(b.grossTry);
                const bNet = new Decimal(b.netTry);
                const bKdv = new Decimal(b.kdvTry);
                if (!bGross.gt(0)) continue;
                const legInsertSql = `INSERT INTO public.folio_ledger_entry (
                   entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
                   trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
                   net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                   gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
                   transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try,
                   posted_by_user_id, reference_no, source_app, source_ref
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, $7::char(1),
                   $8, $9, $10, false,
                   $11::numeric(18,2), $12::numeric(5,2), $13::numeric(18,2), 0.00, 0.00,
                   $14::numeric(18,2), 'TRY', $14::numeric(18,2), 1.000000, NULL, $15::uuid,
                   $16, $17::boolean, false, $18::numeric(18,2), $19::numeric(18,2), $11::numeric(18,2),
                   $20::uuid, $21, $22, $23
                 )`;
                // P0-2: deterministic per-bucket, per-sub-check reference (<checkId>[:<subCheckId>]-KDV<rate>)
                const legRef = buildPosRoomChargeReference(candidateChk.checkId, subCheckId, b.kdvPercent);
                // 1. Debit AR Guest (120.01.001) = Gross
                await client.query(legInsertSql, [
                  randomUUID(),
                  tenantCtx.tenantUuid,
                  resolvedFolio.folioWindowId,
                  resolvedFolio.sellerVknId,
                  resolvedFolio.stayId ?? null,
                  businessDate,
                  'D',
                  'POS_ROOM_CHARGE',
                  'SCH-AR-GUEST',
                  '120.01.001',
                  bNet.toFixed(2),
                  b.kdvPercent.toFixed(2),
                  bKdv.toFixed(2),
                  bGross.toFixed(2),
                  resolvedFolio.unitId ?? null,
                  'RECEIVABLE',
                  false,
                  bGross.toFixed(2),
                  '0.00',
                  tenantCtx.actorStaffUserUuid,
                  legRef,
                  'POS',
                  legRef,
                ]);
                // 2. Credit F&B Revenue (600.02.001) = Net
                if (bNet.gt(0)) {
                  await client.query(legInsertSql, [
                    randomUUID(),
                    tenantCtx.tenantUuid,
                    resolvedFolio.folioWindowId,
                    resolvedFolio.sellerVknId,
                    resolvedFolio.stayId ?? null,
                    businessDate,
                    'C',
                    'FNB_POS_REV',
                    'SCH-02-FNB',
                    '600.02.001',
                    bNet.toFixed(2),
                    b.kdvPercent.toFixed(2),
                    '0.00',
                    bNet.toFixed(2),
                    resolvedFolio.unitId ?? null,
                    'FNB_REVENUE',
                    true,
                    '0.00',
                    bNet.toFixed(2),
                    tenantCtx.actorStaffUserUuid,
                    legRef,
                    null,
                    null,
                  ]);
                }
                // 3. Credit Statutory Output VAT (391.01.001 / 391.01.010 / 391.01.020) = KDV
                if (bKdv.gt(0)) {
                  await client.query(legInsertSql, [
                    randomUUID(),
                    tenantCtx.tenantUuid,
                    resolvedFolio.folioWindowId,
                    resolvedFolio.sellerVknId,
                    resolvedFolio.stayId ?? null,
                    businessDate,
                    'C',
                    `POS_KDV_${b.kdvPercent}`,
                    'SCH-TAX-KDV',
                    b.vatGlAccountCode,
                    '0.00',
                    b.kdvPercent.toFixed(2),
                    bKdv.toFixed(2),
                    bKdv.toFixed(2),
                    resolvedFolio.unitId ?? null,
                    'TAX_LIABILITY',
                    false,
                    '0.00',
                    bKdv.toFixed(2),
                    tenantCtx.actorStaffUserUuid,
                    legRef,
                    null,
                    null,
                  ]);
                }
              }
            } else if (newStatus !== 'SETTLED_ROOM_CHARGE') {
              // Wave-14 Sprint 02 (P0-1 / D8): Direct POS Cash / Credit Card / ÖKC / Wire GL postings
              // Resolve tender GL strictly from public.folio_tender_gl_account (fail closed if unmapped)
              const tenderUpper = tenderType.toUpperCase();
              const canonicalTenderCode =
                effectivePrimaryTender === 'CASH' || tenderUpper.includes('CASH')
                  ? 'CASH'
                  : tenderUpper.includes('WIRE') || tenderUpper.includes('BANK') || tenderUpper.includes('EFT')
                    ? 'BANK'
                    : effectivePrimaryTender === 'CREDIT_CARD' || tenderUpper.includes('CARD') || tenderUpper.includes('OKC')
                      ? 'CREDIT_CARD'
                      : effectivePrimaryTender;

              let resolvedTenderGl: Awaited<ReturnType<typeof resolveTenderGlAccountTx>>;
              try {
                resolvedTenderGl = await resolveTenderGlAccountTx(
                  client,
                  tenantCtx.tenantUuid,
                  canonicalTenderCode,
                );
              } catch (glErr: unknown) {
                const errMsg = glErr instanceof Error ? glErr.message : String(glErr);
                throw new FolioResolutionError(422, 'FOLIO_TENDER_GL_NOT_MAPPED', errMsg);
              }
              directSettlementTenderGlCode = resolvedTenderGl.glAccountCode;

              // Resolve open cashier shift session for the authenticated staff actor
              const shiftRes = await client.query<{ shift_session_id: string }>(
                `SELECT shift_session_id::text
                   FROM public.cashier_shift_session
                  WHERE tenant_id = $1::uuid
                    AND cashier_user_id = $2::uuid
                    AND shift_status = 'OPEN'
                  LIMIT 1`,
                [tenantCtx.tenantUuid, tenantCtx.actorStaffUserUuid],
              );
              const cashierShiftSessionId = shiftRes.rows[0]?.shift_session_id ?? null;
              if (resolvedTenderGl.tenderKind === 'CASH' && !cashierShiftSessionId) {
                throw new FolioResolutionError(
                  409,
                  'CASHIER_SHIFT_NOT_OPEN',
                  `CASHIER_SHIFT_NOT_OPEN: staff user ${tenantCtx.actorStaffUserUuid} has no OPEN cashier shift for cash tender ${resolvedTenderGl.tenderCode}`,
                );
              }

              // Reuse or create the tenant's POS outlet clearing folio_window for profit_center.seller_vkn_id
              const outletClearingWinUuid = toDeterministicUuid(
                `pos_outlet_clearing_window:${tenantCtx.tenantUuid}`,
                pc.vknUuid,
              );
              await client.query(
                `INSERT INTO public.folio_window (
                   folio_window_id, tenant_id, reservation_id, window_number,
                   window_purpose, seller_vkn_id, window_status
                 ) VALUES ($1::uuid, $2::uuid, NULL, 7, 'INCIDENTALS', $3::uuid, 'OPEN')
                 ON CONFLICT (folio_window_id) DO NOTHING`,
                [outletClearingWinUuid, tenantCtx.tenantUuid, pc.vknUuid],
              );

              // Wave-15 Sprint 02 (O-P2-12): Resolve POS outlet revenue GL account strictly from DB config
              const resolvedOutletRevGl = await resolvePosOutletRevenueGlAccountTx(
                client,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
              );

              const directJournalBatchId = randomUUID();
              const directDebitTrxCode =
                resolvedTenderGl.tenderKind === 'CASH'
                  ? 'POS_CASH_SALE'
                  : resolvedTenderGl.tenderKind === 'BANK_TRANSFER'
                    ? 'POS_WIRE_SALE'
                    : 'POS_CARD_SALE';
              const directLegInsertSql = `INSERT INTO public.folio_ledger_entry (
                 entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
                 trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
                 net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                 gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
                 transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try,
                 journal_batch_id, reference_no, posted_by_user_id, cashier_shift_session_id
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, NULL, $5::date, $6::char(1),
                 $7, $8, $9, false,
                 $10::numeric(18,2), $11::numeric(5,2), $12::numeric(18,2), 0.00, 0.00,
                 $13::numeric(18,2), 'TRY', $13::numeric(18,2), 1.000000, NULL, NULL,
                 $14, $15::boolean, false, $16::numeric(18,2), $17::numeric(18,2), $10::numeric(18,2),
                 $18::uuid, $19, $20::uuid, $21::uuid
               )`;

              for (const b of kdvBreakdown) {
                const bGross = new Decimal(b.grossTry);
                const bNet = new Decimal(b.netTry);
                const bKdv = new Decimal(b.kdvTry);
                if (!bGross.gt(0)) continue;
                // 1. Debit Tender GL Account (100.xx Cash / 108.xx Card / 102.xx Wire) = Gross
                await client.query(directLegInsertSql, [
                  randomUUID(),
                  tenantCtx.tenantUuid,
                  outletClearingWinUuid,
                  pc.vknUuid,
                  businessDate,
                  'D',
                  directDebitTrxCode,
                  'SCH-CASH-CLR',
                  resolvedTenderGl.glAccountCode,
                  bNet.toFixed(2),
                  b.kdvPercent.toFixed(2),
                  bKdv.toFixed(2),
                  bGross.toFixed(2),
                  'PAYMENT_CLEARING',
                  false,
                  bGross.toFixed(2),
                  '0.00',
                  directJournalBatchId,
                  // P1-9 (D8): the card (108) clearing leg carries the bank host_ref for reconciliation.
                  resolvedTenderGl.tenderKind !== 'CASH' && cardAuthEvidence.length === 1
                    ? cardAuthEvidence[0]!.hostRef.slice(0, 64)
                    : candidateChk.checkId.slice(0, 64),
                  tenantCtx.actorStaffUserUuid,
                  cashierShiftSessionId,
                ]);
                // 2. Credit DB-configured POS Outlet Revenue GL = Net
                if (bNet.gt(0)) {
                  await client.query(directLegInsertSql, [
                    randomUUID(),
                    tenantCtx.tenantUuid,
                    outletClearingWinUuid,
                    pc.vknUuid,
                    businessDate,
                    'C',
                    'FNB_POS_REV',
                    resolvedOutletRevGl.usaliScheduleCode,
                    resolvedOutletRevGl.glAccountCode,
                    bNet.toFixed(2),
                    b.kdvPercent.toFixed(2),
                    '0.00',
                    bNet.toFixed(2),
                    'FNB_REVENUE',
                    true,
                    '0.00',
                    bNet.toFixed(2),
                    directJournalBatchId,
                    candidateChk.checkId.slice(0, 64),
                    tenantCtx.actorStaffUserUuid,
                    cashierShiftSessionId,
                  ]);
                }
                // 3. Credit Statutory Output VAT (391.01.001 / 391.01.010 / 391.01.020) = KDV
                if (bKdv.gt(0)) {
                  await client.query(directLegInsertSql, [
                    randomUUID(),
                    tenantCtx.tenantUuid,
                    outletClearingWinUuid,
                    pc.vknUuid,
                    businessDate,
                    'C',
                    `POS_KDV_${b.kdvPercent}`,
                    'SCH-TAX-KDV',
                    b.vatGlAccountCode,
                    '0.00',
                    b.kdvPercent.toFixed(2),
                    bKdv.toFixed(2),
                    bKdv.toFixed(2),
                    'TAX_LIABILITY',
                    false,
                    '0.00',
                    bKdv.toFixed(2),
                    directJournalBatchId,
                    candidateChk.checkId.slice(0, 64),
                    tenantCtx.actorStaffUserUuid,
                    cashierShiftSessionId,
                  ]);
                }
              }
            }

            // Step 5.5: Post Tip Liability cleanly to GL 335.02.001 (Staff Tip Pool), separate from 600.02.001 F&B revenue
            const tipDec = Decimal.max(
              new Decimal(0),
              new Decimal(settlementSummary.tipLiabilityTry || '0'),
            ).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
            if (tipDec.gt(0)) {
              let tipFolioWindowId = resolvedFolio?.folioWindowId ?? null;
              const tipSellerVknId = resolvedFolio?.sellerVknId ?? pc.vknUuid;
              if (!tipFolioWindowId) {
                const outletTipWinUuid = toDeterministicUuid(
                  `pos_tip_clearing_window:${tenantCtx.tenantUuid}`,
                  tipSellerVknId,
                );
                await client.query(
                  `INSERT INTO public.folio_window (
                     folio_window_id, tenant_id, reservation_id, window_number,
                     window_purpose, seller_vkn_id, window_status
                   ) VALUES ($1::uuid, $2::uuid, NULL, 8, 'INCIDENTALS', $3::uuid, 'OPEN')
                   ON CONFLICT (folio_window_id) DO NOTHING`,
                  [outletTipWinUuid, tenantCtx.tenantUuid, tipSellerVknId],
                );
                tipFolioWindowId = outletTipWinUuid;
              }
              const debitGl =
                newStatus === 'SETTLED_ROOM_CHARGE'
                  ? '120.01.001'
                  : directSettlementTenderGlCode!;
              await insertBalancedFolioDoubleEntryTx(client, { tenantUuid: tenantCtx.tenantUuid, operatorVknUuid: pc.vknUuid }, {
                folioWindowId: tipFolioWindowId,
                sellerVknId: tipSellerVknId,
                stayId: resolvedFolio?.stayId ?? null,
                unitId: resolvedFolio?.unitId ?? null,
                businessDate,
                netAmountTry: tipDec.toFixed(2),
                kdvRatePct: 0,
                kdvAmountTry: '0.00',
                grossAmountTry: tipDec.toFixed(2),
                debitLeg: {
                  trxCode: 'POS_TIP_TENDER',
                  usaliScheduleCode: newStatus === 'SETTLED_ROOM_CHARGE' ? 'SCH-AR-GUEST' : 'SCH-CASH-CLR',
                  logoGlAccountCode: debitGl,
                  transactionGroup: 'RECEIVABLE',
                  isRevenue: false,
                },
                creditLeg: {
                  trxCode: 'STAFF_TIP_POOL',
                  usaliScheduleCode: 'SCH-TIP-POOL',
                  logoGlAccountCode: '335.02.001',
                  transactionGroup: 'TIP_LIABILITY',
                  isRevenue: false,
                },
              });
              tipLedgerBatchPosted = true;
            }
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
            const pgErrObj = txErr as { code?: unknown; constraint?: unknown };
            if (
              pgErrObj?.code === '23505' &&
              (pgErrObj.constraint === 'uq_folio_ledger_entry_pos_minibar_ref' ||
                pgErrObj.constraint === 'uq_folio_ledger_entry_source_debit')
            ) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'ALREADY_SETTLED',
                  message: `Check ${checkId}${subCheckId ? ` / sub-check ${subCheckId}` : ''} has already been posted to the folio.`,
                }),
              );
              return;
            }
            throw txErr;
          }
        }

        // P0-08: Dispatch the ÖKC Tahsilat & mutate RAM state strictly AFTER the PostgreSQL settlement transaction
        // commits. The outbox row already exists (written atomically in the settlement transaction): a crash here
        // leaves a PENDING row that the worker replays after the 2-minute hold window.
        const settlementResult = await activeTouchPosController.settleCheck({
          ...settlementRequest,
          ...(rawOkcAriza ? { skipFiscalDispatch: true } : {}),
        });
        fiscalSyncStatus = rawOkcAriza
          ? 'OKC_ARIZA_MANUAL'
          : (settlementResult.fiscalSyncStatus ?? (isPureRoomCharge ? 'NON_FISCAL_ROOM_TRANSFER' : 'FISCAL_PENDING'));
        settlementSummary.settlementMode = settlementResult.settlementMode;
        settlementSummary.fiscalSyncStatus = fiscalSyncStatus;
        settlementSummary.settledAtUtc = settlementResult.settledAtUtc;
        const authoritativeOkcNo =
          fiscalSyncStatus === 'SYNCED'
            ? (settlementResult.fiscalReceipt?.okcReceiptNo ?? settlementResult.fiscalReceipt?.fiscalSlipUid ?? null)
            : null;
        if (authoritativeOkcNo) {
          settlementSummary.fiscalReceiptNumber = String(authoritativeOkcNo).slice(0, 32);
        }

        if (pgDriver && committedPosCheckUuid && committedVknUuid) {
          const tenantUuidPost = requirePosTenantUuid(tenantId);
          const okcReceiptNoPost = settlementSummary.fiscalReceiptNumber
            ? settlementSummary.fiscalReceiptNumber.slice(0, 32)
            : null;
          await pgDriver.withTenantTransaction(tenantUuidPost, async (client) => {
            await finalizeTahsilatAttemptTx(client, {
              tenantUuid: tenantUuidPost,
              posCheckId: committedPosCheckUuid!,
              outboxId: gmp3OutboxId,
              fiscalSyncStatus,
              okcReceiptNo: okcReceiptNoPost,
              offlineError: settlementResult.fiscalOfflineError,
              rejectedError: settlementResult.fiscalRejectedError,
            });
          });
        }

        applySettleMemoryState();
        store.revision = nextRevision;

        const chk = candidateChk;
        if (parentCheckClosed && pgDriver) {
          await new ExternalIntegrationHubRepository(pgDriver).dispatchCriticalStatutoryOutboxIfConfigured(
            tenantId,
            { targetSystems: ['LOGO_EADISYON'] },
          );
        }

        await emitCrossAppBridgeEvent('POS_CHECK_SETTLED', {
          checkId: chk.checkId,
          ...(subCheckId ? { subCheckId } : {}),
          settlementType: newStatus,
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
            ...(subCheckId ? { subCheckId, parentCheckClosed, remainingBalanceTry: remainingCheckBalanceTry } : {}),
            fiscalSyncStatus,
            ...(gmp3OutboxId ? { gmp3OutboxId } : {}),
            tipLedgerBatchPosted,
            settlement: settlementSummary,
            bomDepleted,
            ...(resolvedRoomFolioWindowId ? { folioWindowId: resolvedRoomFolioWindowId } : {}),
            ...(resolvedRoomReservationId ? { reservationId: resolvedRoomReservationId } : {}),
            revision: store.revision,
          }),
        );
        return;
      }

      // 6a-2. Wave-5 Sprint 04 (W5-4.2): Check & Item Discounts (% or FIXED_TRY) with Integer Kuruş / Decimal VAT Recalculation
      if (pathname === '/api/pos/apply-discount' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || store.openChecks[0]?.checkId || '').trim();
        const lineId = body['lineId'] ? String(body['lineId']).trim() : '';
        const rawType = String(body['discountType'] || 'PERCENT').trim().toUpperCase();
        const discountType: 'PERCENT' | 'FIXED_TRY' =
          rawType === 'FIXED_TRY' || rawType === 'FIXED' || rawType === 'TRY' ? 'FIXED_TRY' : 'PERCENT';
        const rawValueStr = String(body['discountValue'] ?? '').trim();
        const reason = String(body['reason'] || 'GUEST_RECOVERY').trim();
        const managerPin = String(body['managerPin'] ?? '').trim();

        if (!checkId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'CHECK_ID_REQUIRED', message: 'checkId is required.' }));
          return;
        }
        let discountValueDec: Decimal;
        try {
          discountValueDec = new Decimal(rawValueStr);
        } catch {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_DISCOUNT_VALUE', message: 'discountValue must be a positive decimal.' }));
          return;
        }
        if (!discountValueDec.isFinite() || discountValueDec.lte(0)) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_DISCOUNT_VALUE', message: 'discountValue must be greater than zero.' }));
          return;
        }
        if (discountType === 'PERCENT' && discountValueDec.gt(100)) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_DISCOUNT_PERCENT', message: 'Percent discount cannot exceed 100%.' }));
          return;
        }

        const hasExplicitSupActorKeyDisc =
          Object.prototype.hasOwnProperty.call(body, 'supervisorActorId') ||
          Object.prototype.hasOwnProperty.call(body, 'managerActorId') ||
          Object.prototype.hasOwnProperty.call(body, 'managerBadgeUid');
        const rawSupActorIdDisc = String(
          body['supervisorActorId'] ?? body['managerActorId'] ?? body['managerBadgeUid'] ?? '',
        ).trim();
        const managerActorId = hasExplicitSupActorKeyDisc
          ? rawSupActorIdDisc
          : authenticatedActor?.id?.trim() || '';
        const requiresSupervisorPin =
          (discountType === 'PERCENT' && discountValueDec.gt(10)) ||
          (discountType === 'FIXED_TRY' && discountValueDec.gt(250));
        let authorizedByActor: string | null = null;
        if (requiresSupervisorPin || managerPin || hasExplicitSupActorKeyDisc) {
          if (pgDriver) {
            try {
              await StaffIamAuthenticator.loadStaffDirectoryFromPostgres(
                pgDriver,
                toDeterministicUuid('tenant', tenantId),
              );
            } catch {
              // Best-effort directory load before PIN verification
            }
          }
          const pinCheck = await verifyPosSupervisorPinAsync(managerPin, managerActorId);
          if (!pinCheck.authorized) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUPERVISOR_PIN_REQUIRED',
                message: 'Discounts above 10% or 250 TRY require a valid supervisor actor ID and PIN.',
              }),
            );
            return;
          }
          authorizedByActor = pinCheck.verifiedActorId ?? null;
        }

        const scope: 'CHECK' | 'ITEM' = lineId ? 'ITEM' : 'CHECK';
        const discountId = randomUUID();
        const nowIso = new Date().toISOString();

        const driver = pgDriver ?? getSharedPostgresPoolDriver();
        const tenantUuidDisc = requirePosTenantUuid(tenantId);

        try {
          const discResult = await driver.withTenantTransaction(tenantUuidDisc, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuidDisc, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const posCheckUuid = uuidRe.test(checkId)
              ? checkId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            const hdrPcRes = await client.query<{ profit_center_id: string; check_status: string }>(
              `SELECT profit_center_id::text, check_status FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const discHdrStatus = String(hdrPcRes.rows[0]?.check_status ?? '').toUpperCase();
            if (discHdrStatus.startsWith('SETTLED') || discHdrStatus === 'MERGED_CLOSED') {
              const closedErr = new Error(
                `POS_CHECK_ALREADY_CLOSED: Cannot apply discount to check ${checkId} in status ${discHdrStatus}.`,
              ) as Error & { statusCode?: number; code?: string };
              closedErr.statusCode = 409;
              closedErr.code = 'POS_CHECK_ALREADY_CLOSED';
              throw closedErr;
            }
            const discSellerVknUuid = hdrPcRes.rows[0]?.profit_center_id
              ? (await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdrPcRes.rows[0].profit_center_id)).vknUuid
              : tenantCtx.operatorVknUuid;

            const activeLinesRes = await client.query<{
              check_line_id: string;
              line_code: string | null;
              remaining_payable_try: string;
              tax_type_code: string | null;
              is_alcoholic_beverage: boolean | null;
            }>(
              `SELECT l.check_line_id::text,
                      l.line_code,
                      GREATEST(0, l.net_payable_try - COALESCE(rev.reversed_payable_try, 0))::numeric(18,2)::text AS remaining_payable_try,
                      p.tax_type_code,
                      p.is_alcoholic_beverage
                 FROM public.pos_check_line l
                 LEFT JOIN public.pos_menu_plu_item p
                   ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                 LEFT JOIN LATERAL (
                   SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS reversed_payable_try
                     FROM public.pos_check_line r
                    WHERE r.tenant_id = l.tenant_id
                      AND r.reverses_check_line_id = l.check_line_id
                 ) rev ON TRUE
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND (l.quantity - COALESCE((
                    SELECT SUM(ABS(r2.quantity)) FROM public.pos_check_line r2
                     WHERE r2.tenant_id = l.tenant_id AND r2.reverses_check_line_id = l.check_line_id
                  ), 0)) > 0
                ORDER BY l.created_at ASC`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );

            if (activeLinesRes.rows.length === 0) {
              const err = new Error(`EMPTY_CHECK_NO_ACTIVE_LINES: Check ${checkId} has no active lines to discount.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 422;
              err.code = 'EMPTY_CHECK_NO_ACTIVE_LINES';
              throw err;
            }

            const priorDiscountsRes = await client.query<{
              check_line_id: string | null;
              discount_amount_try: string;
            }>(
              `SELECT check_line_id::text, discount_amount_try::numeric(18,2)::text AS discount_amount_try
                 FROM public.pos_check_discount
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );

            let priorCheckLevelDiscountDec = new Decimal(0);
            const priorItemDiscountByLine = new Map<string, Decimal>();
            for (const pd of priorDiscountsRes.rows) {
              const amt = new Decimal(pd.discount_amount_try || '0');
              if (pd.check_line_id) {
                priorItemDiscountByLine.set(
                  pd.check_line_id,
                  (priorItemDiscountByLine.get(pd.check_line_id) ?? new Decimal(0)).plus(amt),
                );
              } else {
                priorCheckLevelDiscountDec = priorCheckLevelDiscountDec.plus(amt);
              }
            }

            const linesWithKdv = activeLinesRes.rows.map((r) => {
              const taxCode = String(r.tax_type_code || '').toUpperCase();
              const kdvPercent =
                r.is_alcoholic_beverage === true || taxCode === 'KDV_20' || taxCode === 'KDV_ALCOHOL_GENERAL'
                  ? 20
                  : taxCode === 'KDV_1' || taxCode === 'KDV_STAPLE_1'
                    ? 1
                    : taxCode === 'KDV_0'
                      ? 0
                      : 10;
              const priorLineDisc = priorItemDiscountByLine.get(r.check_line_id) ?? new Decimal(0);
              const currentGross = Decimal.max(
                new Decimal(0),
                new Decimal(r.remaining_payable_try || '0').minus(priorLineDisc),
              );
              return {
                checkLineId: r.check_line_id,
                lineCode: r.line_code ?? r.check_line_id,
                currentGross,
                kdvPercent,
              };
            });

            let targetLineRow: (typeof linesWithKdv)[number] | undefined;
            if (scope === 'ITEM') {
              const candidateUuid = uuidRe.test(lineId)
                ? lineId.toLowerCase()
                : toDeterministicUuid(`pos_line:${tenantCtx.tenantUuid}`, `${checkId}:${lineId}`);
              targetLineRow = linesWithKdv.find(
                (l) => l.lineCode === lineId || l.checkLineId === lineId || l.checkLineId === candidateUuid,
              );
              if (!targetLineRow) {
                const err = new Error(`LINE_NOT_FOUND_ON_CHECK: Line ${lineId} not found on check ${checkId}.`) as Error & {
                  statusCode?: number;
                  code?: string;
                };
                err.statusCode = 404;
                err.code = 'LINE_NOT_FOUND_ON_CHECK';
                throw err;
              }
            }

            const sumLineGrossBeforeCheckDisc = linesWithKdv.reduce(
              (acc, l) => acc.plus(l.currentGross),
              new Decimal(0),
            );
            const currentCheckGross = Decimal.max(
              new Decimal(0),
              sumLineGrossBeforeCheckDisc.minus(priorCheckLevelDiscountDec),
            );
            const targetBaseGross = scope === 'ITEM' && targetLineRow ? targetLineRow.currentGross : currentCheckGross;

            if (targetBaseGross.lte(0)) {
              const err = new Error(`ZERO_DISCOUNTABLE_BALANCE: Check ${checkId} has 0.00 discountable balance.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 422;
              err.code = 'ZERO_DISCOUNTABLE_BALANCE';
              throw err;
            }

            // Integer kuruş / Decimal exact discount calculation (zero IEEE-754 float math)
            const targetBaseKurus = targetBaseGross.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
            let discountKurus: Decimal;
            if (discountType === 'PERCENT') {
              discountKurus = targetBaseKurus
                .times(discountValueDec)
                .dividedBy(100)
                .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
            } else {
              const requestedKurus = discountValueDec.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
              discountKurus = Decimal.min(targetBaseKurus, requestedKurus);
            }
            const discountAmountDec = discountKurus.dividedBy(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
            const discountMoney = Money.from(discountAmountDec.toFixed(2), 'TRY');

            // Compute exact net & VAT before and after discount using Decimal math per line KDV rate
            const computeNetAndVat = (grossDec: Decimal, kdvPct: number): { net: Decimal; vat: Decimal } => {
              if (grossDec.lte(0) || kdvPct <= 0) {
                return { net: grossDec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP), vat: new Decimal(0) };
              }
              const divisor = new Decimal(1).plus(new Decimal(kdvPct).dividedBy(100));
              const net = grossDec.dividedBy(divisor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              const vat = grossDec.minus(net).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              return { net, vat };
            };

            const totalCheckDiscBefore = priorCheckLevelDiscountDec;
            const totalCheckDiscAfter =
              scope === 'CHECK' ? priorCheckLevelDiscountDec.plus(discountAmountDec) : priorCheckLevelDiscountDec;

            const lineWeights = linesWithKdv.map((l) => (l.currentGross.gt(0) ? l.currentGross : new Decimal(1)));
            const checkDiscBeforeShares = totalCheckDiscBefore.gt(0)
              ? allocateKurusWaterfall(Money.from(totalCheckDiscBefore.toFixed(2), 'TRY'), lineWeights)
              : linesWithKdv.map(() => Money.zero('TRY'));
            const checkDiscAfterShares = totalCheckDiscAfter.gt(0)
              ? allocateKurusWaterfall(Money.from(totalCheckDiscAfter.toFixed(2), 'TRY'), lineWeights)
              : linesWithKdv.map(() => Money.zero('TRY'));

            let prevNetSum = new Decimal(0);
            let prevVatSum = new Decimal(0);
            let newNetSum = new Decimal(0);
            let newVatSum = new Decimal(0);
            let newTotalSum = new Decimal(0);

            for (let i = 0; i < linesWithKdv.length; i++) {
              const ln = linesWithKdv[i]!;
              const prevGross = Decimal.max(new Decimal(0), ln.currentGross.minus(checkDiscBeforeShares[i]!.amount));
              const afterItemGross =
                scope === 'ITEM' && targetLineRow && ln.checkLineId === targetLineRow.checkLineId
                  ? Decimal.max(new Decimal(0), ln.currentGross.minus(discountAmountDec))
                  : ln.currentGross;
              const nextGross = Decimal.max(new Decimal(0), afterItemGross.minus(checkDiscAfterShares[i]!.amount));
              const prevSplit = computeNetAndVat(prevGross, ln.kdvPercent);
              const nextSplit = computeNetAndVat(nextGross, ln.kdvPercent);
              prevNetSum = prevNetSum.plus(prevSplit.net);
              prevVatSum = prevVatSum.plus(prevSplit.vat);
              newNetSum = newNetSum.plus(nextSplit.net);
              newVatSum = newVatSum.plus(nextSplit.vat);
              newTotalSum = newTotalSum.plus(nextGross);
            }

            const netReductionDec = Decimal.max(new Decimal(0), prevNetSum.minus(newNetSum)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
            const vatReductionDec = Decimal.max(new Decimal(0), prevVatSum.minus(newVatSum)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

            await client.query(
              `INSERT INTO public.pos_check_discount (
                 discount_id, tenant_id, pos_check_id, check_line_id, scope,
                 discount_type, discount_value, discount_amount_try,
                 net_reduction_try, vat_reduction_try, reason, authorized_by_actor
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
                 $6, $7::numeric(18,4), $8::numeric(18,2),
                 $9::numeric(18,2), $10::numeric(18,2), $11, $12
               )`,
              [
                discountId,
                tenantCtx.tenantUuid,
                posCheckUuid,
                targetLineRow ? targetLineRow.checkLineId : null,
                scope,
                discountType,
                discountValueDec.toFixed(4),
                discountMoney.amount.toFixed(2),
                netReductionDec.toFixed(2),
                vatReductionDec.toFixed(2),
                reason,
                authorizedByActor,
              ],
            );

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: discSellerVknUuid,
              actorUserUuid: tenantCtx.actorStaffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: 'POS_DISCOUNT_APPLIED',
              aggregateType: 'POS_CHECK',
              aggregateUuid: posCheckUuid,
              payload: {
                discountId,
                checkId,
                scope,
                lineId: targetLineRow?.lineCode ?? null,
                discountType,
                discountValue: discountValueDec.toFixed(2),
                discountAmountTry: discountMoney.amount.toFixed(2),
                netReductionTry: netReductionDec.toFixed(2),
                vatReductionTry: vatReductionDec.toFixed(2),
                newNetTry: newNetSum.toFixed(2),
                newVatTry: newVatSum.toFixed(2),
                newTotalTry: newTotalSum.toFixed(2),
                reason,
                authorizedByActor,
              },
              reasonCode: reason.slice(0, 64),
            });

            return {
              discountAmountTry: discountMoney.amount.toFixed(2),
              netReductionTry: netReductionDec.toFixed(2),
              vatReductionTry: vatReductionDec.toFixed(2),
              newNetTry: newNetSum.toFixed(2),
              newVatTry: newVatSum.toFixed(2),
              newTotalTry: newTotalSum.toFixed(2),
              resolvedLineCode: targetLineRow?.lineCode ?? null,
            };
          });

          const chk = store.openChecks.find((c) => c.checkId === checkId);
          if (chk) {
            chk.totalTry = discResult.newTotalTry;
            chk.totalTryFormatted = `${discResult.newTotalTry} TRY`;
            chk.subtotalTryFormatted = `${discResult.newNetTry} TRY`;
            chk.vatTryFormatted = `${discResult.newVatTry} TRY`;
            const prevDisc = new Decimal(chk.discountTotalTry || '0');
            chk.discountTotalTry = prevDisc.plus(new Decimal(discResult.discountAmountTry)).toFixed(2);
            if (!Array.isArray(chk.discounts)) chk.discounts = [];
            chk.discounts.push({
              discountId,
              scope,
              ...(discResult.resolvedLineCode ? { lineId: discResult.resolvedLineCode } : {}),
              discountType,
              discountValue: discountValueDec.toFixed(2),
              discountAmountTry: discResult.discountAmountTry,
              netReductionTry: discResult.netReductionTry,
              vatReductionTry: discResult.vatReductionTry,
              reason,
              ...(authorizedByActor ? { authorizedByActor } : {}),
              recordedAtIso: nowIso,
            });
          }
          store.revision += 1;

          await emitCrossAppBridgeEvent('POS_DISCOUNT_APPLIED', {
            discountId,
            checkId,
            scope,
            ...(discResult.resolvedLineCode ? { lineId: discResult.resolvedLineCode } : {}),
            discountType,
            discountValue: discountValueDec.toFixed(2),
            discountAmountTry: discResult.discountAmountTry,
            newTotalTry: discResult.newTotalTry,
            reason,
          });

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: true,
              discountId,
              checkId,
              scope,
              ...(discResult.resolvedLineCode ? { lineId: discResult.resolvedLineCode } : {}),
              discountType,
              discountValue: discountValueDec.toFixed(2),
              discountAmountTry: discResult.discountAmountTry,
              netReductionTry: discResult.netReductionTry,
              vatReductionTry: discResult.vatReductionTry,
              newNetTry: discResult.newNetTry,
              newVatTry: discResult.newVatTry,
              newTotalTry: discResult.newTotalTry,
              reason,
              ...(authorizedByActor ? { authorizedByActor } : {}),
              revision: store.revision,
            }),
          );
          return;
        } catch (err) {
          const e = err as Error & { statusCode?: number; code?: string };
          const safe = toClientSafeError(err, 'DISCOUNT_FAILED');
          if (safe.internal) console.error('[/api/pos/apply-discount]', err);
          res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: safe.internal ? 'DISCOUNT_FAILED' : safe.code,
              message: safe.message,
            }),
          );
          return;
        }
      }

      // 6b. POS Zero-Residual Split-Check API (Hamilton-Hare Kuruş Waterfall + True Item-to-Seat BY_ITEM Split)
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
        const activeCheckItems = chk
          ? chk.items.filter((it) => !it.voided && it.fireStatus !== 'VOIDED' && Number(it.quantity ?? 1) > 0)
          : [];
        const hasExplicitTotal =
          body['totalTry'] !== undefined ||
          body['amountTry'] !== undefined ||
          body['totalTryFormatted'] !== undefined;
        const rawTotalCandidate = String(
          body['totalTry'] ??
            body['amountTry'] ??
            body['totalTryFormatted'] ??
            chk?.totalTryFormatted ??
            '0.00',
        );
        const cleanTotalStr = rawTotalCandidate.replace(/[^0-9.-]/g, '').trim() || '0.00';
        const rawItemIds = Array.isArray(body['itemIds'])
          ? (body['itemIds'] as unknown[]).map((id) => String(id).trim()).filter(Boolean)
          : [];
        const rawSeatAssignments =
          body['seatAssignments'] && typeof body['seatAssignments'] === 'object' && !Array.isArray(body['seatAssignments'])
            ? (body['seatAssignments'] as Record<string, unknown>)
            : null;
        const hasExplicitItemAssignment =
          splitMode === 'BY_ITEM' &&
          (rawItemIds.length > 0 || (rawSeatAssignments !== null && Object.keys(rawSeatAssignments).length > 0));

        let originalMoney = Money.from(cleanTotalStr, 'TRY');
        let subChecks: LivePosSubCheck[] = [];
        let zeroResidualVerified = true;

        if (hasExplicitItemAssignment) {
          // Wave-5 Sprint 04 + Wave-6 Sprint 03: True Item-to-Seat BY_ITEM Split applying persisted pos_check_discount pro-rata via allocateKurusWaterfall
          interface SplitLineRow {
            lineKey: string;
            checkLineUuid: string;
            grossDec: Decimal;
            netDec: Decimal;
            kdvDec: Decimal;
            kdvPercent: SupportedKdvRate;
          }
          let resolvedLines: SplitLineRow[] = [];
          if (pgDriver) {
            const tenantUuidSplit = requirePosTenantUuid(tenantId);
            resolvedLines = await pgDriver.withTenantTransaction(tenantUuidSplit, async (client) => {
              const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
              const posCheckUuid = uuidRe.test(checkId)
                ? checkId.toLowerCase()
                : toDeterministicUuid(`pos_check:${tenantUuidSplit}`, checkId);
              const qRes = await client.query<{
                check_line_id: string;
                line_code: string | null;
                item_name_tr: string | null;
                remaining_quantity: string;
                remaining_payable_try: string;
                tax_type_code: string | null;
                is_alcoholic_beverage: boolean | null;
              }>(
                `SELECT l.check_line_id::text,
                        l.line_code,
                        p.item_name_tr,
                        GREATEST(0, l.quantity - COALESCE(rev.reversed_qty, 0))::numeric(10,3)::text AS remaining_quantity,
                        GREATEST(0, l.net_payable_try - COALESCE(rev.reversed_payable_try, 0))::numeric(18,2)::text AS remaining_payable_try,
                        p.tax_type_code,
                        p.is_alcoholic_beverage
                   FROM public.pos_check_line l
                   LEFT JOIN public.pos_menu_plu_item p
                     ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                   LEFT JOIN LATERAL (
                     SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS reversed_payable_try,
                            COALESCE(SUM(ABS(r.quantity)), 0) AS reversed_qty
                       FROM public.pos_check_line r
                      WHERE r.tenant_id = l.tenant_id
                        AND r.reverses_check_line_id = l.check_line_id
                   ) rev ON TRUE
                  WHERE l.tenant_id = $1::uuid
                    AND l.pos_check_id = $2::uuid
                    AND l.quantity > 0
                    AND l.reverses_check_line_id IS NULL
                    AND (l.quantity - COALESCE(rev.reversed_qty, 0)) > 0
                  ORDER BY l.created_at ASC`,
                [tenantUuidSplit, posCheckUuid],
              );
              const discRes = await client.query<{
                check_line_id: string | null;
                scope: string;
                discount_type: string;
                discount_value: string;
                discount_amount_try: string;
              }>(
                `SELECT check_line_id::text, scope, discount_type, discount_value::text,
                        discount_amount_try::numeric(18,2)::text AS discount_amount_try
                   FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                  ORDER BY created_at ASC, discount_id ASC`,
                [tenantUuidSplit, posCheckUuid],
              );
              const discInputs: DiscountablePosLineInput[] = qRes.rows.map((r) => {
                const taxCode = String(r.tax_type_code || '').toUpperCase();
                const kdvPercent: SupportedKdvRate =
                  r.is_alcoholic_beverage === true || taxCode === 'KDV_20' || taxCode === 'KDV_ALCOHOL_GENERAL'
                    ? 20
                    : taxCode === 'KDV_1' || taxCode === 'KDV_STAPLE_1'
                      ? 1
                      : taxCode === 'KDV_0'
                        ? 0
                        : 10;
                return {
                  lineId: r.check_line_id,
                  lineCode: r.line_code || r.check_line_id,
                  itemName: r.item_name_tr || r.line_code || 'POS Item',
                  quantity: Number(r.remaining_quantity) || 1,
                  grossBeforeDiscountTry: r.remaining_payable_try || '0.00',
                  kdvRatePct: kdvPercent,
                };
              });
              const persistedDiscs: PersistedPosDiscountInput[] = discRes.rows.map((d) => ({
                scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
                ...(d.check_line_id ? { checkLineId: d.check_line_id } : {}),
                discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
                discountValue: d.discount_value,
                discountAmountTry: d.discount_amount_try,
              }));
              const alloc = allocateDiscountsAcrossPosLines(discInputs, persistedDiscs);
              return qRes.rows.map((r, idx) => {
                const aLine = alloc.lines[idx]!;
                return {
                  lineKey: r.line_code || r.check_line_id,
                  checkLineUuid: r.check_line_id,
                  grossDec: new Decimal(aLine.discountedGrossTry),
                  netDec: new Decimal(aLine.discountedNetTry),
                  kdvDec: new Decimal(aLine.discountedKdvTry),
                  kdvPercent: aLine.kdvRatePct,
                };
              });
            });
          } else {
            const memInputs: DiscountablePosLineInput[] = activeCheckItems.map((it) => {
              const rate: SupportedKdvRate =
                it.kdvPercent === 1 ? 1 : it.kdvPercent === 20 ? 20 : it.kdvPercent === 0 ? 0 : 10;
              return {
                lineId: it.lineId,
                lineCode: it.lineId,
                itemName: it.name,
                quantity: Number(it.quantity ?? 1) || 1,
                grossBeforeDiscountTry: String(it.grossTry || it.unitPriceTry || '0').replace(/[^0-9.-]/g, '') || '0',
                kdvRatePct: rate,
              };
            });
            const memDiscs: PersistedPosDiscountInput[] = (chk?.discounts ?? []).map((d) => ({
              scope: d.scope,
              ...(d.lineId ? { checkLineId: d.lineId } : {}),
              discountType: d.discountType,
              discountValue: d.discountValue,
              discountAmountTry: d.discountAmountTry,
            }));
            const memAlloc = allocateDiscountsAcrossPosLines(memInputs, memDiscs);
            resolvedLines = activeCheckItems.map((it, idx) => {
              const aLine = memAlloc.lines[idx]!;
              return {
                lineKey: it.lineId,
                checkLineUuid: it.lineId,
                grossDec: new Decimal(aLine.discountedGrossTry),
                netDec: new Decimal(aLine.discountedNetTry),
                kdvDec: new Decimal(aLine.discountedKdvTry),
                kdvPercent: aLine.kdvRatePct,
              };
            });
          }

          if (resolvedLines.length === 0) {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'EMPTY_CHECK_CANNOT_SPLIT',
                message: `Check ${checkId} has no active lines in PostgreSQL to split.`,
              }),
            );
            return;
          }

          const findMatchingLine = (id: string): SplitLineRow | undefined =>
            resolvedLines.find((l) => l.lineKey === id || l.checkLineUuid === id);

          const computeBucketTotals = (bucketLines: SplitLineRow[]): { gross: Decimal; net: Decimal; vat: Decimal } => {
            let gross = new Decimal(0);
            let net = new Decimal(0);
            let vat = new Decimal(0);
            for (const ln of bucketLines) {
              gross = gross.plus(ln.grossDec);
              net = net.plus(ln.netDec);
              vat = vat.plus(ln.kdvDec);
            }
            return {
              gross: gross.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
              net: net.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
              vat: vat.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
            };
          };

          const buckets: Array<{ seatLabel: string; lines: SplitLineRow[] }> = [];
          const assignedSet = new Set<string>();

          if (rawSeatAssignments && Object.keys(rawSeatAssignments).length > 0) {
            const seatKeys = Object.keys(rawSeatAssignments).sort((a, b) => Number(a) - Number(b));
            for (const seatKey of seatKeys) {
              const idsRaw = rawSeatAssignments[seatKey];
              const ids = Array.isArray(idsRaw) ? idsRaw.map((x) => String(x).trim()).filter(Boolean) : [];
              const bucketLines: SplitLineRow[] = [];
              for (const id of ids) {
                const matched = findMatchingLine(id);
                if (!matched) {
                  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'ITEM_NOT_FOUND_ON_CHECK',
                      message: `Line ${id} was not found on check ${checkId}.`,
                    }),
                  );
                  return;
                }
                if (!assignedSet.has(matched.checkLineUuid)) {
                  assignedSet.add(matched.checkLineUuid);
                  bucketLines.push(matched);
                }
              }
              if (bucketLines.length > 0) {
                buckets.push({ seatLabel: `Seat ${seatKey}`, lines: bucketLines });
              }
            }
          } else {
            const selectedLines: SplitLineRow[] = [];
            for (const id of rawItemIds) {
              const matched = findMatchingLine(id);
              if (!matched) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'ITEM_NOT_FOUND_ON_CHECK',
                    message: `Line ${id} was not found on check ${checkId}.`,
                  }),
                );
                return;
              }
              if (!assignedSet.has(matched.checkLineUuid)) {
                assignedSet.add(matched.checkLineUuid);
                selectedLines.push(matched);
              }
            }
            if (selectedLines.length > 0) {
              buckets.push({ seatLabel: 'Seat 1 (Selected Items)', lines: selectedLines });
            }
          }

          const remainingLines = resolvedLines.filter((l) => !assignedSet.has(l.checkLineUuid));
          if (remainingLines.length > 0) {
            buckets.push({
              seatLabel: `Seat ${buckets.length + 1} (Remaining Items)`,
              lines: remainingLines,
            });
          }

          const totalFromLinesDec = resolvedLines.reduce((acc, l) => acc.plus(l.grossDec), new Decimal(0));
          originalMoney = Money.from(totalFromLinesDec.toFixed(2), 'TRY');

          let sumBucketsDec = new Decimal(0);
          subChecks = buckets.map((bucket, idx) => {
            const totals = computeBucketTotals(bucket.lines);
            sumBucketsDec = sumBucketsDec.plus(totals.gross);
            const shareMoney = Money.from(totals.gross.toFixed(2), 'TRY');
            return {
              subCheckId: `${checkId}-S${idx + 1}`,
              shareIndex: idx + 1,
              seatLabel: bucket.seatLabel,
              amountTry: totals.gross.toFixed(2),
              amountTryFormatted: shareMoney.format(),
              subtotalTry: totals.net.toFixed(2),
              vatTry: totals.vat.toFixed(2),
              assignedLineIds: bucket.lines.map((l) => l.lineKey),
            };
          });
          zeroResidualVerified = sumBucketsDec.toFixed(2) === originalMoney.amount.toFixed(2);
        } else {
          let pgAllocFallback: ReturnType<typeof allocateDiscountsAcrossPosLines> | null = null;
          if (!hasExplicitTotal && pgDriver && checkId) {
            const tenantUuidSplit = requirePosTenantUuid(tenantId);
            pgAllocFallback = await pgDriver.withTenantTransaction(tenantUuidSplit, async (client) => {
              const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
              const posCheckUuid = uuidRe.test(checkId)
                ? checkId.toLowerCase()
                : toDeterministicUuid(`pos_check:${tenantUuidSplit}`, checkId);
              const qRes = await client.query<{
                check_line_id: string;
                line_code: string | null;
                item_name_tr: string | null;
                remaining_quantity: string;
                remaining_payable_try: string;
                tax_type_code: string | null;
                is_alcoholic_beverage: boolean | null;
              }>(
                `SELECT l.check_line_id::text,
                        l.line_code,
                        p.item_name_tr,
                        GREATEST(0, l.quantity - COALESCE(rev.reversed_qty, 0))::numeric(10,3)::text AS remaining_quantity,
                        GREATEST(0, l.net_payable_try - COALESCE(rev.reversed_payable_try, 0))::numeric(18,2)::text AS remaining_payable_try,
                        p.tax_type_code,
                        p.is_alcoholic_beverage
                   FROM public.pos_check_line l
                   LEFT JOIN public.pos_menu_plu_item p
                     ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                   LEFT JOIN LATERAL (
                     SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS reversed_payable_try,
                            COALESCE(SUM(ABS(r.quantity)), 0) AS reversed_qty
                       FROM public.pos_check_line r
                      WHERE r.tenant_id = l.tenant_id
                        AND r.reverses_check_line_id = l.check_line_id
                   ) rev ON TRUE
                  WHERE l.tenant_id = $1::uuid
                    AND l.pos_check_id = $2::uuid
                    AND l.quantity > 0
                    AND l.reverses_check_line_id IS NULL
                    AND (l.quantity - COALESCE(rev.reversed_qty, 0)) > 0
                  ORDER BY l.created_at ASC`,
                [tenantUuidSplit, posCheckUuid],
              );
              if (qRes.rows.length === 0) return null;
              const discRes = await client.query<{
                check_line_id: string | null;
                scope: string;
                discount_type: string;
                discount_value: string;
                discount_amount_try: string;
              }>(
                `SELECT check_line_id::text, scope, discount_type, discount_value::text,
                        discount_amount_try::numeric(18,2)::text AS discount_amount_try
                   FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                  ORDER BY created_at ASC, discount_id ASC`,
                [tenantUuidSplit, posCheckUuid],
              );
              const inputs: DiscountablePosLineInput[] = qRes.rows.map((r) => {
                const taxCode = String(r.tax_type_code || '').toUpperCase();
                const kdvPercent: SupportedKdvRate =
                  r.is_alcoholic_beverage === true || taxCode === 'KDV_20' || taxCode === 'KDV_ALCOHOL_GENERAL'
                    ? 20
                    : taxCode === 'KDV_1' || taxCode === 'KDV_STAPLE_1'
                      ? 1
                      : taxCode === 'KDV_0'
                        ? 0
                        : 10;
                return {
                  lineId: r.check_line_id,
                  lineCode: r.line_code || r.check_line_id,
                  itemName: r.item_name_tr || r.line_code || 'POS Item',
                  quantity: Number(r.remaining_quantity) || 1,
                  grossBeforeDiscountTry: r.remaining_payable_try || '0.00',
                  kdvRatePct: kdvPercent,
                };
              });
              const discs: PersistedPosDiscountInput[] = discRes.rows.map((d) => ({
                scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
                ...(d.check_line_id ? { checkLineId: d.check_line_id } : {}),
                discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
                discountValue: d.discount_value,
                discountAmountTry: d.discount_amount_try,
              }));
              return allocateDiscountsAcrossPosLines(inputs, discs);
            });
            if (pgAllocFallback && pgAllocFallback.lines.length > 0) {
              originalMoney = Money.from(pgAllocFallback.totalDiscountedGrossTry, 'TRY');
            }
          }

          // P0-09: Subtract already 'SETTLED' subchecks from remaining splittable balance so paid subchecks are never double-charged
          let settledSubchecksTotalMoney = Money.zero('TRY');
          let maxSettledShareIndex = 0;
          const settledSubCheckCodes = new Set<string>();
          if (pgDriver && checkId) {
            const tenantUuidSettled = requirePosTenantUuid(tenantId);
            const uuidReSettled = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const posCheckUuidSettled = uuidReSettled.test(checkId)
              ? checkId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantUuidSettled}`, checkId);
            const settledSubs = await pgDriver.withTenantTransaction(tenantUuidSettled, async (client) => {
              const sRes = await client.query<{
                sub_check_code: string;
                share_index: number;
                paid_try: string;
              }>(
                `SELECT sub_check_code, share_index,
                        COALESCE(settled_amount_try, allocated_amount_try, 0)::numeric(18,2)::text AS paid_try
                   FROM public.pos_check_subcheck
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND sub_check_status = 'SETTLED'`,
                [tenantUuidSettled, posCheckUuidSettled],
              );
              return sRes.rows;
            });
            for (const ss of settledSubs) {
              settledSubCheckCodes.add(ss.sub_check_code);
              if (Number(ss.share_index) > maxSettledShareIndex) {
                maxSettledShareIndex = Number(ss.share_index);
              }
              settledSubchecksTotalMoney = settledSubchecksTotalMoney.add(Money.from(ss.paid_try || '0.00', 'TRY'));
            }
          } else if (chk?.subChecks) {
            for (const ss of chk.subChecks) {
              if (ss.status === 'SETTLED') {
                settledSubCheckCodes.add(ss.subCheckId);
                if (ss.shareIndex > maxSettledShareIndex) {
                  maxSettledShareIndex = ss.shareIndex;
                }
                settledSubchecksTotalMoney = settledSubchecksTotalMoney.add(Money.from(ss.amountTry || '0.00', 'TRY'));
              }
            }
          }

          if (settledSubchecksTotalMoney.toKurus() > 0n) {
            if (originalMoney.toKurus() <= settledSubchecksTotalMoney.toKurus()) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CHECK_BALANCE_ALREADY_SETTLED',
                  message: `Check ${checkId} has no remaining unpaid balance after subtracting settled sub-checks (${settledSubchecksTotalMoney.format()}).`,
                }),
              );
              return;
            }
            originalMoney = originalMoney.subtract(settledSubchecksTotalMoney);
          }

          if (
            !originalMoney.amount.greaterThan(0) ||
            (chk && !hasExplicitTotal && activeCheckItems.length === 0 && !(pgAllocFallback && pgAllocFallback.lines.length > 0))
          ) {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'EMPTY_CHECK_CANNOT_SPLIT',
                message: `Check ${checkId || '(none)'} has 0.00 balance or no active lines and cannot be split.`,
              }),
            );
            return;
          }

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
            } else if (splitMode === 'BY_ITEM' && pgAllocFallback && pgAllocFallback.lines.length > 1) {
              weights = pgAllocFallback.lines.map((ln) => {
                const d = toDecimal(ln.discountedGrossTry || '1');
                return d.isPositive() ? d : new Decimal(1);
              });
            } else if (splitMode === 'BY_ITEM' && activeCheckItems.length > 1) {
              weights = activeCheckItems.map((it) => {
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
          zeroResidualVerified = sumAllocated.equals(originalMoney);

          let nextShareIdx = maxSettledShareIndex;
          subChecks = allocatedMoneyShares.map((share) => {
            nextShareIdx += 1;
            let candidateCode = `${checkId}-S${nextShareIdx}`;
            while (settledSubCheckCodes.has(candidateCode)) {
              nextShareIdx += 1;
              candidateCode = `${checkId}-S${nextShareIdx}`;
            }
            return {
              subCheckId: candidateCode,
              shareIndex: nextShareIdx,
              seatLabel: `Seat ${nextShareIdx}`,
              amountTry: share.amount.toFixed(2),
              amountTryFormatted: share.format(),
            };
          });
        }

        const nextRevision = store.revision + 1;
        const applySplitMemory = (): void => {
          if (chk) {
            const preservedSettled = (chk.subChecks ?? []).filter((sc) => sc.status === 'SETTLED');
            chk.splitMode = splitMode;
            chk.subChecks = [...preservedSettled, ...subChecks];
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
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const posCheckUuid = toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            const existingHdrRes = await client.query<{ profit_center_id: string }>(
              `SELECT profit_center_id::text FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid LIMIT 1`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            let targetPcUuid = String(
              body['profitCenterId'] ?? body['profitCenterUuid'] ?? existingHdrRes.rows[0]?.profit_center_id ?? '',
            ).trim();
            if (!targetPcUuid) {
              const explicitOutlet = typeof body['outletCode'] === 'string' ? body['outletCode'].trim() : '';
              if (explicitOutlet) {
                const fcRes = await client.query<{ profit_center_id: string }>(
                  `SELECT profit_center_id::text FROM public.profit_center_facility
                    WHERE tenant_id = $1::uuid AND facility_code = $2 LIMIT 1`,
                  [tenantCtx.tenantUuid, explicitOutlet],
                );
                targetPcUuid = fcRes.rows[0]?.profit_center_id ?? '';
                if (!targetPcUuid) {
                  throw new Error(`PROFIT_CENTER_NOT_FOUND: outlet ${explicitOutlet} not found for tenant.`);
                }
              }
            }
            if (!targetPcUuid) {
              throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to split a POS check.');
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, targetPcUuid);

            const splitCheckBusinessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            await client.query(
              `INSERT INTO public.pos_check_header (
                 pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, folio_window_id, business_date, guest_cover_count
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::date, $8)
               ON CONFLICT (pos_check_id) DO UPDATE SET
                 guest_cover_count = EXCLUDED.guest_cover_count`,
              [
                posCheckUuid,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
                pc.vknUuid,
                tenantCtx.actorStaffUserUuid,
                null,
                splitCheckBusinessDate,
                Math.max(1, subChecks.length),
              ],
            );

            const activeSubCodes = subChecks.map((s) => s.subCheckId);
            await client.query(
              `DELETE FROM public.pos_check_subcheck
                WHERE tenant_id = $1::uuid
                  AND pos_check_id = $2::uuid
                  AND sub_check_status = 'OPEN'
                  AND NOT (sub_check_code = ANY($3::varchar[]))`,
              [tenantCtx.tenantUuid, posCheckUuid, activeSubCodes],
            );

            for (const sub of subChecks) {
              await client.query(
                `INSERT INTO public.pos_check_subcheck (
                   tenant_id, pos_check_id, sub_check_code, share_index, seat_label,
                   split_mode, allocated_amount_try, subtotal_try, vat_try,
                   assigned_line_ids_jsonb, sub_check_status
                 ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::numeric(18,2), $8::numeric(18,2), $9::numeric(18,2), $10::jsonb, 'OPEN')
                 ON CONFLICT (tenant_id, pos_check_id, sub_check_code) DO UPDATE SET
                   seat_label = EXCLUDED.seat_label,
                   allocated_amount_try = EXCLUDED.allocated_amount_try,
                   subtotal_try = EXCLUDED.subtotal_try,
                   vat_try = EXCLUDED.vat_try,
                   assigned_line_ids_jsonb = EXCLUDED.assigned_line_ids_jsonb,
                   split_mode = EXCLUDED.split_mode
                 WHERE public.pos_check_subcheck.sub_check_status <> 'SETTLED'`,
                [
                  tenantCtx.tenantUuid,
                  posCheckUuid,
                  sub.subCheckId,
                  Math.max(1, sub.shareIndex),
                  sub.seatLabel ?? `Seat ${sub.shareIndex}`,
                  splitMode,
                  sub.amountTry,
                  sub.subtotalTry ?? null,
                  sub.vatTry ?? null,
                  JSON.stringify(sub.assignedLineIds ?? []),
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

      // 6c. POS Manager Void / VIP Comp Item API (Sprint 05 Step 5.1: Exact lineId + Manager PIN + VOID_ALERT KDS Ticket)
      if (pathname === '/api/pos/void-or-comp-item' && method === 'POST') {
        const body = await parseRequestBody(req);
        const managerPin = String(body['managerPin'] ?? '').trim();
        const hasExplicitSupActorKeyVoid =
          Object.prototype.hasOwnProperty.call(body, 'supervisorActorId') ||
          Object.prototype.hasOwnProperty.call(body, 'managerActorId') ||
          Object.prototype.hasOwnProperty.call(body, 'managerBadgeUid');
        const rawSupActorIdVoid = String(
          body['supervisorActorId'] ?? body['managerActorId'] ?? body['managerBadgeUid'] ?? '',
        ).trim();
        const managerActorId = hasExplicitSupActorKeyVoid
          ? rawSupActorIdVoid
          : authenticatedActor?.id?.trim() || '';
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
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_MANAGER_PIN',
              message: 'Supervisor badge/PIN authorization required to void or comp a check line.',
            }),
          );
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        const checkId = String(body['checkId'] || '').trim();
        const lineId = String(body['lineId'] || '').trim();
        if (!checkId || !lineId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_LINE_ID',
              message: 'Both checkId and exact lineId are required for item void/comp.',
            }),
          );
          return;
        }

        const existingChk = store.openChecks.find((c) => c.checkId === checkId);
        const targetMemLine = existingChk?.items.find((it) => it.lineId === lineId);
        if (existingChk && !targetMemLine) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'LINE_NOT_FOUND_ON_CHECK',
              checkId,
              lineId,
              message: `Line ${lineId} does not exist on check ${checkId}.`,
            }),
          );
          return;
        }
        if (targetMemLine && (targetMemLine.voided || targetMemLine.fireStatus === 'VOIDED')) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'LINE_ALREADY_VOIDED',
              checkId,
              lineId,
              message: `Line ${lineId} on check ${checkId} is already VOIDED.`,
            }),
          );
          return;
        }

        const itemCode = targetMemLine?.code ?? (body['itemCode'] ? String(body['itemCode']) : undefined);
        const itemName = targetMemLine?.name ?? String(body['itemName'] || 'Menu Item');
        const rawAmountStr =
          String(targetMemLine?.grossTry || body['amountTry'] || '0.00')
            .replace(/[^0-9.-]/g, '')
            .trim() || '0.00';
        const deductedMoney = Money.from(rawAmountStr, 'TRY');
        const deductedTry = deductedMoney.amount.toFixed(2);
        const rawOp = String(body['operation'] || 'MANAGER_VOID').toUpperCase();
        const operation: 'MANAGER_VOID' | 'VIP_COMP_TREAT' =
          rawOp === 'VIP_COMP_TREAT' ? 'VIP_COMP_TREAT' : 'MANAGER_VOID';
        const reasonCode = String(body['reasonCode'] || 'GUEST_CHANGED_MIND');
        const seatNumber =
          targetMemLine?.seatNumber ??
          (typeof body['seatNumber'] === 'number'
            ? body['seatNumber']
            : body['seatNumber'] !== undefined
              ? parseInt(String(body['seatNumber']), 10) || 1
              : 1);
        const modifiers: string[] = Array.isArray(body['modifiers'])
          ? (body['modifiers'] as unknown[]).map((m) => String(m))
          : [...(targetMemLine?.modifiers ?? [])];
        const wasAlreadyFired =
          targetMemLine?.fireStatus === 'FIRED' ||
          targetMemLine?.fireStatus === 'IN_PREP' ||
          targetMemLine?.fireStatus === 'READY' ||
          store.kdsTickets.some(
            (t) =>
              t.checkId === checkId &&
              t.status !== 'HELD' &&
              t.status !== 'HOLD' &&
              t.items.some((i) => i.itemId === lineId),
          );
        const wasteTracked =
          body['wasteTracked'] === true ||
          body['wasteTracked'] === 'true' ||
          (wasAlreadyFired && (reasonCode === 'KITCHEN_ERROR' || reasonCode === 'WAIT_TIME'));

        let newCheckTotalTry = '0.00';
        let updatedTotalMoney = Money.zero('TRY');
        if (existingChk) {
          let sum = Money.zero('TRY');
          for (const it of existingChk.items) {
            if (it.lineId === lineId || it.voided || it.fireStatus === 'VOIDED') continue;
            sum = sum.add(parseCleanMoneyAmount(it.grossTry || it.unitPriceTry, '0.00'));
          }
          updatedTotalMoney = sum;
          newCheckTotalTry = sum.amount.toFixed(2);
        }

        const auditEntry: LivePosVoidCompEntry = {
          auditId: `VOID-${Date.now().toString(36).toUpperCase()}`,
          lineId,
          ...(itemCode ? { itemCode } : {}),
          itemName,
          deductedTry,
          operation,
          reasonCode,
          seatNumber,
          modifiers,
          wasteTracked,
          recordedAtIso: new Date().toISOString(),
        };

        const rawVoidQuantity = body['voidQuantity'];
        let requestedVoidQty: Decimal | null = null;
        if (rawVoidQuantity !== undefined && rawVoidQuantity !== null && String(rawVoidQuantity).trim() !== '') {
          try {
            const parsedVQ = new Decimal(String(rawVoidQuantity).trim());
            if (!parsedVQ.isFinite() || parsedVQ.lte(0)) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INVALID_VOID_QUANTITY',
                  message: 'voidQuantity must be a positive number.',
                }),
              );
              return;
            }
            requestedVoidQty = parsedVQ;
          } catch {
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'INVALID_VOID_QUANTITY',
                message: 'voidQuantity must be a valid number.',
              }),
            );
            return;
          }
        }

        let actualDeductedTry = deductedTry;
        let isPartialVoid = false;
        let voidedQuantityNum = requestedVoidQty ? Number(requestedVoidQty.toFixed(3)) : (targetMemLine?.quantity ?? 1);
        let remainingQuantityNum = 0;
        let remainingLineTotalTry = '0.00';

        const voidAlertHolder: { ticket: LiveKdsTicket | null } = { ticket: null };
        const nextRevision = store.revision + 1;
        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
            const uuidReVoid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const posCheckUuid = uuidReVoid.test(checkId)
              ? checkId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            // Serialize concurrent voids on the same check via header + target line row locks
            const hdrPcRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string }>(
              `SELECT pos_check_id::text, profit_center_id::text, check_status
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const voidHdrStatus = String(hdrPcRes.rows[0]?.check_status ?? '').toUpperCase();
            if (voidHdrStatus.startsWith('SETTLED') || voidHdrStatus === 'MERGED_CLOSED') {
              const closedErr = new Error(
                `POS_CHECK_ALREADY_CLOSED: Cannot void or comp item on check ${checkId} in status ${voidHdrStatus}.`,
              ) as Error & { statusCode?: number; code?: string };
              closedErr.statusCode = 409;
              closedErr.code = 'POS_CHECK_ALREADY_CLOSED';
              throw closedErr;
            }
            const voidSellerVknUuid = hdrPcRes.rows[0]?.profit_center_id
              ? (await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdrPcRes.rows[0].profit_center_id)).vknUuid
              : tenantCtx.operatorVknUuid;

            // Resolve exact line row in PG by line_code or deterministic UUID with FOR UPDATE OF l
            const candidateLineUuid = toDeterministicUuid(
              `pos_line:${tenantCtx.tenantUuid}`,
              `${checkId}:${lineId}`,
            );
            const pgLineRes = await client.query<{
              check_line_id: string;
              plu_id: string;
              seat_no: number;
              course_no: number;
              quantity: string;
              unit_price_try: string;
              net_payable_try: string;
              fire_status: string;
              kds_status: string | null;
              ticket_kds_station_code: string | null;
              plu_kds_station_code: string | null;
              plu_code: string | null;
              item_name_tr: string | null;
            }>(
              `SELECT l.check_line_id::text, l.plu_id::text, l.seat_no, l.course_no,
                      l.quantity::text, l.unit_price_try::numeric(18,2)::text,
                      l.net_payable_try::numeric(18,2)::text, l.fire_status,
                      k.kds_status,
                      k.kds_station_code AS ticket_kds_station_code,
                      p.kds_station_code AS plu_kds_station_code,
                      p.plu_code, p.item_name_tr
                 FROM public.pos_check_line l
                 LEFT JOIN public.pos_kds_ticket_state k
                   ON k.check_line_id = l.check_line_id AND k.tenant_id = l.tenant_id
                 LEFT JOIN public.pos_menu_plu_item p
                   ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND (l.line_code = $3 OR l.check_line_id = $4::uuid)
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                LIMIT 1
                FOR UPDATE OF l`,
              [tenantCtx.tenantUuid, posCheckUuid, lineId, candidateLineUuid],
            );
            const pgLine = pgLineRes.rows[0];
            if (!pgLine) {
              const notFoundErr = new Error(
                `LINE_NOT_FOUND_ON_CHECK: Line ${lineId} not found in PostgreSQL for check ${checkId}.`,
              ) as Error & { statusCode?: number; code?: string };
              notFoundErr.statusCode = 404;
              notFoundErr.code = 'LINE_NOT_FOUND_ON_CHECK';
              throw notFoundErr;
            }

            // Compute already-reversed qty/payable in PG so partial-quantity voids are supported on append-only ledger
            const revAggRes = await client.query<{
              cnt: string;
              reversed_qty: string;
              reversed_payable_try: string;
            }>(
              `SELECT COUNT(*)::text AS cnt,
                      COALESCE(SUM(ABS(quantity)), 0)::numeric(10,3)::text AS reversed_qty,
                      COALESCE(SUM(ABS(net_payable_try)), 0)::numeric(18,2)::text AS reversed_payable_try
                 FROM public.pos_check_line
                WHERE tenant_id = $1::uuid
                  AND reverses_check_line_id = $2::uuid`,
              [tenantCtx.tenantUuid, pgLine.check_line_id],
            );
            const existingRevCount = Number(revAggRes.rows[0]?.cnt ?? 0);
            const originalQtyDec = new Decimal(pgLine.quantity || '1').abs();
            const alreadyReversedQtyDec = new Decimal(revAggRes.rows[0]?.reversed_qty ?? '0');
            const remainingQtyBeforeDec = originalQtyDec.minus(alreadyReversedQtyDec);
            if (remainingQtyBeforeDec.lte(0)) {
              const dupErr = new Error(
                `LINE_ALREADY_VOIDED: Line ${lineId} on check ${checkId} is already voided.`,
              ) as Error & { statusCode?: number; code?: string };
              dupErr.statusCode = 409;
              dupErr.code = 'LINE_ALREADY_VOIDED';
              throw dupErr;
            }

            const originalPayableDec = new Decimal(pgLine.net_payable_try || deductedTry).abs();
            const alreadyReversedPayableDec = new Decimal(revAggRes.rows[0]?.reversed_payable_try ?? '0');
            const remainingPayableBeforeDec = Decimal.max(
              new Decimal(0),
              originalPayableDec.minus(alreadyReversedPayableDec),
            );

            let voidQtyDec = remainingQtyBeforeDec;
            if (requestedVoidQty !== null) {
              if (requestedVoidQty.gt(remainingQtyBeforeDec)) {
                const qtyErr = new Error(
                  `INVALID_VOID_QUANTITY: Requested voidQuantity (${requestedVoidQty.toString()}) exceeds remaining line quantity (${remainingQtyBeforeDec.toString()}).`,
                ) as Error & { statusCode?: number; code?: string };
                qtyErr.statusCode = 422;
                qtyErr.code = 'INVALID_VOID_QUANTITY';
                throw qtyErr;
              }
              voidQtyDec = requestedVoidQty;
            }

            const newRemainingQtyDec = remainingQtyBeforeDec.minus(voidQtyDec);
            isPartialVoid = newRemainingQtyDec.gt(0);

            const pgLineFired =
              wasAlreadyFired ||
              pgLine.fire_status === 'FIRED' ||
              pgLine.kds_status === 'FIRED' ||
              pgLine.kds_status === 'IN_PREP' ||
              pgLine.kds_status === 'READY';

            const exactLineDeducted = isPartialVoid
              ? Decimal.min(
                  remainingPayableBeforeDec,
                  new Decimal(pgLine.unit_price_try || '0').abs().times(voidQtyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
                )
              : remainingPayableBeforeDec;
            const newRemainingPayableDec = Decimal.max(
              new Decimal(0),
              remainingPayableBeforeDec.minus(exactLineDeducted),
            );
            actualDeductedTry = exactLineDeducted.toFixed(2);
            voidedQuantityNum = Number(voidQtyDec.toFixed(3));
            remainingQuantityNum = Number(newRemainingQtyDec.toFixed(3));
            remainingLineTotalTry = newRemainingPayableDec.toFixed(2);

            const negPayable = exactLineDeducted.negated().toFixed(2);
            const negQty = voidQtyDec.negated().toFixed(3);
            const reversalLineUuid = randomUUID();
            const reversalLineCode =
              existingRevCount > 0
                ? `${lineId}:VOID:${existingRevCount + 1}`.slice(0, 64)
                : `${lineId}:VOID`.slice(0, 64);

            // Append-only negative reversal line (NEVER UPDATE/DELETE existing pos_check_line rows)
            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                 seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb,
                 reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id,
                 fire_status, line_code, void_waste_tracked
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb,
                 $12::uuid, $13, $14, $15::uuid,
                 'VOIDED', $16, $17
               )`,
              [
                reversalLineUuid,
                tenantCtx.tenantUuid,
                voidSellerVknUuid,
                posCheckUuid,
                pgLine.plu_id,
                pgLine.seat_no,
                pgLine.course_no,
                negQty,
                pgLine.unit_price_try,
                negPayable,
                JSON.stringify(modifiers),
                pgLine.check_line_id,
                operation.slice(0, 24),
                reasonCode.slice(0, 32),
                tenantCtx.actorStaffUserUuid,
                reversalLineCode,
                wasteTracked,
              ],
            );

            // Emit VOID_ALERT KDS ticket if the line was already fired to kitchen (preserving real item KDS station)
            if (pgLineFired) {
              const voidTicketCode = `VOID-TKT-${Date.now().toString(36).toUpperCase()}`;
              const resolvedVoidStation = (
                pgLine.ticket_kds_station_code?.trim() ||
                pgLine.plu_kds_station_code?.trim() ||
                'HOT_LINE'
              ).slice(0, 24);
              await client.query(
                `INSERT INTO public.pos_kds_ticket_state (
                   check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status,
                   ticket_code, course_number, ticket_type, fired_at
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $6, 'VOID_ALERT', $4, $5, 'VOID_ALERT', now())
                 ON CONFLICT (check_line_id) DO UPDATE SET
                   kds_station_code = COALESCE(NULLIF(TRIM(public.pos_kds_ticket_state.kds_station_code), ''), EXCLUDED.kds_station_code),
                   kds_status = 'VOID_ALERT',
                   ticket_type = 'VOID_ALERT',
                   ticket_code = EXCLUDED.ticket_code`,
                [
                  reversalLineUuid,
                  tenantCtx.tenantUuid,
                  voidSellerVknUuid,
                  voidTicketCode,
                  pgLine.course_no,
                  resolvedVoidStation,
                ],
              );
              if (!isPartialVoid) {
                await client.query(
                  `UPDATE public.pos_kds_ticket_state
                      SET kds_status = 'VOIDED'
                    WHERE tenant_id = $1::uuid AND check_line_id = $2::uuid`,
                  [tenantCtx.tenantUuid, pgLine.check_line_id],
                );
              }
              voidAlertHolder.ticket = {
                ticketId: voidTicketCode,
                checkId,
                tableCode: existingChk?.tableCode ?? '',
                courseNumber: pgLine.course_no,
                station: resolvedVoidStation,
                status: 'VOID_ALERT',
                ticketType: 'VOID_ALERT',
                firedAtIso: new Date().toISOString(),
                items: [
                  {
                    itemId: lineId,
                    name: `${isPartialVoid ? `PARTIAL VOID (${voidQtyDec.toString()}×): ` : 'VOID: '}${pgLine.item_name_tr ?? itemName} (${reasonCode})`,
                    quantity: Number(voidQtyDec.toFixed(3)),
                    courseIndex: pgLine.course_no,
                  },
                ],
              };
            } else if (!isPartialVoid) {
              await client.query(
                `UPDATE public.pos_kds_ticket_state
                    SET kds_status = 'VOIDED'
                  WHERE tenant_id = $1::uuid AND check_line_id = $2::uuid`,
                [tenantCtx.tenantUuid, pgLine.check_line_id],
              );
            }

            // Waste tracking / COGS movement if line was prepared and marked waste
            if (wasteTracked) {
              const wasteDepotRes = await client.query<{ depot_id: string }>(
                `SELECT depot_id::text
                   FROM public.wms_depot_location
                  WHERE tenant_id = $1::uuid
                  ORDER BY depot_code ASC
                  LIMIT 1`,
                [tenantCtx.tenantUuid],
              );
              const wasteDepotId = wasteDepotRes.rows[0]?.depot_id ?? null;
              const bomSpecs = wasteDepotId
                ? await resolvePosBomRecipeIngredientsTx(client, tenantCtx.tenantUuid, {
                    pluId: pgLine.plu_id,
                    ...(pgLine.plu_code ? { pluCode: pgLine.plu_code } : {}),
                  })
                : [];
              for (const spec of bomSpecs) {
                const wasteQty = toDecimal(spec.qtyPerPortion).times(voidQtyDec);
                await depleteFefoBySkuAtomicTx(
                  client,
                  tenantCtx.tenantUuid,
                  spec.skuId,
                  wasteQty.toFixed(4),
                  {
                    depotId: wasteDepotId!,
                    movementType: 'VOID_WASTE',
                    businessDate,
                    sellerVknId: voidSellerVknUuid,
                    actualConsumptionQty: wasteQty.toFixed(4),
                    theoreticalRecipeQty: '0.0000',
                  },
                );
              }
            }

            // P0-09: Cascade ITEM-scoped pos_check_discount rows when an item is voided (full delete or partial rescale)
            if (!isPartialVoid) {
              await client.query(
                `DELETE FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND UPPER(scope) = 'ITEM'
                    AND check_line_id = $3::uuid`,
                [tenantCtx.tenantUuid, posCheckUuid, pgLine.check_line_id],
              );
            } else {
              const itemDiscRes = await client.query<{
                discount_id: string;
                discount_type: string;
                discount_value: string;
                discount_amount_try: string;
                net_reduction_try: string;
                vat_reduction_try: string;
              }>(
                `SELECT discount_id::text, discount_type, discount_value::text,
                        discount_amount_try::numeric(18,2)::text AS discount_amount_try,
                        net_reduction_try::numeric(18,2)::text AS net_reduction_try,
                        vat_reduction_try::numeric(18,2)::text AS vat_reduction_try
                   FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND UPPER(scope) = 'ITEM'
                    AND check_line_id = $3::uuid`,
                [tenantCtx.tenantUuid, posCheckUuid, pgLine.check_line_id],
              );
              for (const d of itemDiscRes.rows) {
                const oldAmt = new Decimal(d.discount_amount_try || '0');
                const newAmt =
                  d.discount_type.toUpperCase() === 'PERCENT'
                    ? newRemainingPayableDec.times(new Decimal(d.discount_value || '0')).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
                    : Decimal.min(oldAmt, newRemainingPayableDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                if (newAmt.lte(0)) {
                  await client.query(
                    `DELETE FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND discount_id = $2::uuid`,
                    [tenantCtx.tenantUuid, d.discount_id],
                  );
                } else if (!newAmt.eq(oldAmt) && oldAmt.gt(0)) {
                  const ratio = newAmt.div(oldAmt);
                  const newNet = new Decimal(d.net_reduction_try || '0').times(ratio).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                  const newVat = Decimal.max(new Decimal(0), newAmt.minus(newNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                  await client.query(
                    `UPDATE public.pos_check_discount
                        SET discount_amount_try = $3::numeric(18,2),
                            net_reduction_try = $4::numeric(18,2),
                            vat_reduction_try = $5::numeric(18,2)
                      WHERE tenant_id = $1::uuid AND discount_id = $2::uuid`,
                    [tenantCtx.tenantUuid, d.discount_id, newAmt.toFixed(2), newNet.toFixed(2), newVat.toFixed(2)],
                  );
                }
              }
            }

            // Recalculate true remaining check total from PostgreSQL append-only lines minus persisted discounts
            const totalRes = await client.query<{ net_total: string }>(
              `SELECT (
                 COALESCE((SELECT SUM(net_payable_try) FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                 - COALESCE((SELECT SUM(discount_amount_try) FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
               )::numeric(18,2)::text AS net_total`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            newCheckTotalTry = Decimal.max(
              new Decimal(0),
              new Decimal(totalRes.rows[0]?.net_total ?? '0.00'),
            ).toFixed(2);
            updatedTotalMoney = Money.from(newCheckTotalTry, 'TRY');

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: voidSellerVknUuid,
              actorUserUuid: tenantCtx.actorStaffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: operation,
              aggregateType: 'POS_CHECK',
              aggregateUuid: posCheckUuid,
              payload: {
                checkId,
                lineId,
                originalLineUuid: pgLine.check_line_id,
                reversalLineUuid,
                itemCode: itemCode ?? pgLine.plu_code ?? null,
                itemName: pgLine.item_name_tr ?? itemName,
                voidQuantity: Number(voidQtyDec.toFixed(3)),
                remainingQuantity: Number(newRemainingQtyDec.toFixed(3)),
                isPartialVoid,
                deductedTry: exactLineDeducted.toFixed(2),
                newCheckTotalTry,
                seatNumber: pgLine.seat_no,
                modifiers,
                wasAlreadyFired: pgLineFired,
                wasteTracked,
                voidAlertTicketId: voidAlertHolder.ticket?.ticketId ?? null,
                verifiedActorId: pinCheck.verifiedActorId ?? null,
              },
              reasonCode,
            });

            if (existingChk && targetMemLine) {
              if (isPartialVoid) {
                targetMemLine.quantity = Number(newRemainingQtyDec.toFixed(3));
                targetMemLine.grossTry = `${newRemainingPayableDec.toFixed(2)} TRY`;
                targetMemLine.voided = false;
              } else {
                targetMemLine.voided = true;
                targetMemLine.fireStatus = 'VOIDED';
                targetMemLine.voidReasonCode = reasonCode;
                targetMemLine.voidWasteTracked = wasteTracked;
              }
              existingChk.totalTry = newCheckTotalTry;
              existingChk.totalTryFormatted = updatedTotalMoney.format();
              if (!Array.isArray(existingChk.voidCompEntries)) {
                existingChk.voidCompEntries = [];
              }
              existingChk.voidCompEntries.push({
                ...auditEntry,
                deductedTry: actualDeductedTry,
              });
            }
            if (voidAlertHolder.ticket) {
              store.kdsTickets.push(voidAlertHolder.ticket);
              store.tickets = store.kdsTickets;
            }
            store.checks = store.openChecks;
            store.revision = nextRevision;
          });
        } else {
          if (existingChk && targetMemLine) {
            targetMemLine.voided = true;
            targetMemLine.fireStatus = 'VOIDED';
            targetMemLine.voidReasonCode = reasonCode;
            targetMemLine.voidWasteTracked = wasteTracked;
            existingChk.totalTry = newCheckTotalTry;
            existingChk.totalTryFormatted = updatedTotalMoney.format();
            if (!Array.isArray(existingChk.voidCompEntries)) {
              existingChk.voidCompEntries = [];
            }
            existingChk.voidCompEntries.push(auditEntry);
          }
          store.checks = store.openChecks;
          store.revision = nextRevision;
        }

        const emittedVoidTicket = voidAlertHolder.ticket;
        await emitCrossAppBridgeEvent('POS_ITEM_VOIDED_OR_COMPED', {
          checkId,
          lineId,
          ...(itemCode ? { itemCode } : {}),
          itemName,
          operation,
          deductedTry,
          newCheckTotalTry,
          reasonCode,
          seatNumber,
          modifiers,
          wasteTracked,
          ...(emittedVoidTicket ? { voidAlertTicketId: emittedVoidTicket.ticketId } : {}),
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkId,
            lineId,
            ...(itemCode ? { itemCode } : {}),
            itemName,
            operation,
            deductedTry: actualDeductedTry,
            voidQuantity: voidedQuantityNum,
            remainingQuantity: remainingQuantityNum,
            remainingLineTotalTry,
            isPartialVoid,
            newCheckTotalTry,
            reasonCode,
            seatNumber,
            modifiers,
            wasteTracked,
            ...(emittedVoidTicket ? { voidAlertTicket: emittedVoidTicket } : {}),
            auditEntry: { ...auditEntry, deductedTry: actualDeductedTry },
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c-2. POS Transfer Table API (Sprint 05 Step 5.2)
      if (pathname === '/api/pos/transfer-table' && method === 'POST') {
        const body = await parseRequestBody(req);
        const checkId = String(body['checkId'] || '').trim();
        const targetTableCode = String(body['targetTableId'] || body['targetTableCode'] || '').trim();
        if (!checkId || !targetTableCode) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_TRANSFER_PARAMS',
              message: 'Both checkId and targetTableId are required.',
            }),
          );
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        const existingChk = store.openChecks.find((c) => c.checkId === checkId);
        const previousTableCode = existingChk?.tableCode ?? '';

        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const posCheckUuid = toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            const chkRes = await client.query<{
              pos_check_id: string;
              profit_center_id: string;
              table_id: string | null;
              check_status: string;
              guest_cover_count: number;
            }>(
              `SELECT pos_check_id::text, profit_center_id::text, table_id::text, check_status, guest_cover_count
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const hdr = chkRes.rows[0];
            if (!hdr) {
              const err = new Error(`CHECK_NOT_FOUND: Check ${checkId} not found.`) as Error & { statusCode?: number; code?: string };
              err.statusCode = 404;
              err.code = 'CHECK_NOT_FOUND';
              throw err;
            }
            if (hdr.check_status.startsWith('SETTLED') || hdr.check_status === 'MERGED_CLOSED') {
              const err = new Error(`CHECK_CLOSED: Cannot transfer closed check ${checkId}.`) as Error & { statusCode?: number; code?: string };
              err.statusCode = 409;
              err.code = 'CHECK_CLOSED';
              throw err;
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdr.profit_center_id);

            const targetTableUuid = toDeterministicUuid(`pos_table:${tenantCtx.tenantUuid}`, targetTableCode);
            const occRes = await client.query<{ pos_check_id: string }>(
              `SELECT pos_check_id::text
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid
                  AND table_id = $2::uuid
                  AND pos_check_id <> $3::uuid
                  AND closed_at IS NULL
                  AND check_status NOT IN ('SETTLED_ROOM_CHARGE', 'SETTLED_OKC_FISCAL', 'MERGED_CLOSED')
                LIMIT 1`,
              [tenantCtx.tenantUuid, targetTableUuid, posCheckUuid],
            );
            if (occRes.rows[0]) {
              const err = new Error(
                `TARGET_TABLE_OCCUPIED: Table ${targetTableCode} already has an open check. Use /api/pos/merge-tables instead.`,
              ) as Error & { statusCode?: number; code?: string };
              err.statusCode = 409;
              err.code = 'TARGET_TABLE_OCCUPIED';
              throw err;
            }

            // Ensure target table row exists and mark OCCUPIED
            await client.query(
              `INSERT INTO public.pos_dining_table (
                 table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'OCCUPIED')
               ON CONFLICT (table_id) DO UPDATE SET table_state = 'OCCUPIED'`,
              [
                targetTableUuid,
                tenantCtx.tenantUuid,
                pc.profitCenterUuid,
                targetTableCode.slice(0, 16),
                Math.max(2, hdr.guest_cover_count),
              ],
            );

            // Free old table if different
            if (hdr.table_id && hdr.table_id !== targetTableUuid) {
              await client.query(
                `UPDATE public.pos_dining_table
                    SET table_state = 'VACANT'
                  WHERE tenant_id = $1::uuid AND table_id = $2::uuid`,
                [tenantCtx.tenantUuid, hdr.table_id],
              );
            }

            // Move check header to new table atomically
            await client.query(
              `UPDATE public.pos_check_header
                  SET table_id = $3::uuid
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, posCheckUuid, targetTableUuid],
            );

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: pc.vknUuid,
              actorUserUuid: tenantCtx.actorStaffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: 'POS_TABLE_TRANSFER',
              aggregateType: 'POS_CHECK',
              aggregateUuid: posCheckUuid,
              payload: {
                checkId,
                previousTableCode,
                targetTableCode,
                targetTableUuid,
              },
              reasonCode: 'TABLE_TRANSFER',
            });
          });
        }

        if (existingChk) {
          existingChk.tableCode = targetTableCode;
        }
        for (const tkt of store.kdsTickets) {
          if (tkt.checkId === checkId) {
            tkt.tableCode = targetTableCode;
          }
        }
        store.revision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkId,
            previousTableCode,
            targetTableCode,
            check: existingChk ?? null,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c-3. POS Merge Tables API (Sprint 05 Step 5.2)
      if (pathname === '/api/pos/merge-tables' && method === 'POST') {
        const body = await parseRequestBody(req);
        const sourceCheckId = String(body['sourceCheckId'] || '').trim();
        const targetCheckId = String(body['targetCheckId'] || '').trim();
        if (!sourceCheckId || !targetCheckId || sourceCheckId === targetCheckId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_MERGE_PARAMS',
              message: 'Distinct sourceCheckId and targetCheckId are required.',
            }),
          );
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        const sourceChk = store.openChecks.find((c) => c.checkId === sourceCheckId);
        const targetChk = store.openChecks.find((c) => c.checkId === targetCheckId);
        let mergedLinesCount = 0;
        let newTargetTotalTry = '0.00';

        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const uuidReMerge = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const sourceUuid = uuidReMerge.test(sourceCheckId)
              ? sourceCheckId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, sourceCheckId);
            const targetUuid = uuidReMerge.test(targetCheckId)
              ? targetCheckId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, targetCheckId);

            const hdrs = await client.query<{
              pos_check_id: string;
              profit_center_id: string;
              table_id: string | null;
              check_status: string;
              guest_cover_count: number;
            }>(
              `SELECT pos_check_id::text, profit_center_id::text, table_id::text, check_status, guest_cover_count
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid
                  AND pos_check_id IN ($2::uuid, $3::uuid)
                FOR UPDATE`,
              [tenantCtx.tenantUuid, sourceUuid, targetUuid],
            );
            const srcHdr = hdrs.rows.find((r) => r.pos_check_id === sourceUuid);
            const tgtHdr = hdrs.rows.find((r) => r.pos_check_id === targetUuid);
            if (!srcHdr || !tgtHdr) {
              const err = new Error(
                `CHECK_NOT_FOUND: Both sourceCheckId (${sourceCheckId}) and targetCheckId (${targetCheckId}) must exist.`,
              ) as Error & { statusCode?: number; code?: string };
              err.statusCode = 404;
              err.code = 'CHECK_NOT_FOUND';
              throw err;
            }
            if (
              srcHdr.check_status.startsWith('SETTLED') ||
              srcHdr.check_status === 'MERGED_CLOSED' ||
              tgtHdr.check_status.startsWith('SETTLED') ||
              tgtHdr.check_status === 'MERGED_CLOSED'
            ) {
              const err = new Error('CHECK_CLOSED: Both source and target checks must be open to merge.') as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 409;
              err.code = 'CHECK_CLOSED';
              throw err;
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, tgtHdr.profit_center_id);

            // Select active (non-reversed) positive lines from source check
            const srcLines = await client.query<{
              check_line_id: string;
              plu_id: string;
              seat_no: number;
              course_no: number;
              quantity: string;
              unit_price_try: string;
              net_payable_try: string;
              modifiers_jsonb: unknown;
              allergy_clean_protocol: boolean;
              allergy_notes: string | null;
              fire_status: string;
              line_code: string | null;
            }>(
              `SELECT l.check_line_id::text, l.plu_id::text, l.seat_no, l.course_no,
                      l.quantity::text, l.unit_price_try::numeric(18,2)::text,
                      l.net_payable_try::numeric(18,2)::text, l.modifiers_jsonb,
                      l.allergy_clean_protocol, l.allergy_notes, l.fire_status, l.line_code
                 FROM public.pos_check_line l
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM public.pos_check_line rev
                     WHERE rev.tenant_id = l.tenant_id
                       AND rev.reverses_check_line_id = l.check_line_id
                  )`,
              [tenantCtx.tenantUuid, sourceUuid],
            );

            // Append-only transfer: insert mirror lines into target check + negative transfer-out lines on source check
            for (const sl of srcLines.rows) {
              const newTargetLineUuid = randomUUID();
              const transferOutUuid = randomUUID();
              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try,
                   modifiers_jsonb, allergy_clean_protocol, allergy_notes, fire_status, line_code
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2),
                   $11::jsonb, $12, $13, $14, $15
                 )`,
                [
                  newTargetLineUuid,
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  targetUuid,
                  sl.plu_id,
                  sl.seat_no,
                  sl.course_no,
                  sl.quantity,
                  sl.unit_price_try,
                  sl.net_payable_try,
                  JSON.stringify(sl.modifiers_jsonb ?? []),
                  sl.allergy_clean_protocol,
                  sl.allergy_notes,
                  sl.fire_status,
                  sl.line_code,
                ],
              );

              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try,
                   modifiers_jsonb, reverses_check_line_id, void_classification, void_reason_code, fire_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                   $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2),
                   $11::jsonb, $12::uuid, 'TABLE_MERGE_OUT', 'TABLE_MERGED', 'VOIDED'
                 )`,
                [
                  transferOutUuid,
                  tenantCtx.tenantUuid,
                  pc.vknUuid,
                  sourceUuid,
                  sl.plu_id,
                  sl.seat_no,
                  sl.course_no,
                  new Decimal(sl.quantity).abs().negated().toFixed(3),
                  sl.unit_price_try,
                  new Decimal(sl.net_payable_try).abs().negated().toFixed(2),
                  JSON.stringify({ mergedIntoCheckId: targetCheckId }),
                  sl.check_line_id,
                ],
              );

              // P1-01: Re-parent KDS kitchen tickets and item-scoped discounts to the new target line
              await client.query(
                `UPDATE public.pos_kds_ticket_state
                    SET check_line_id = $3::uuid
                  WHERE tenant_id = $1::uuid
                    AND check_line_id = $2::uuid`,
                [tenantCtx.tenantUuid, sl.check_line_id, newTargetLineUuid],
              );
              await client.query(
                `UPDATE public.pos_check_discount
                    SET pos_check_id = $3::uuid,
                        check_line_id = $4::uuid
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND check_line_id = $5::uuid`,
                [tenantCtx.tenantUuid, sourceUuid, targetUuid, newTargetLineUuid, sl.check_line_id],
              );
              mergedLinesCount += 1;
            }

            // P1-01: Migrate check-scoped (and any remaining) discounts from source check to target check
            await client.query(
              `UPDATE public.pos_check_discount
                  SET pos_check_id = $3::uuid
                WHERE tenant_id = $1::uuid
                  AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, sourceUuid, targetUuid],
            );

            // Close source check as MERGED_CLOSED and free source table
            await client.query(
              `UPDATE public.pos_check_header
                  SET check_status = 'MERGED_CLOSED',
                      merged_into_check_id = $3::uuid,
                      closed_at = now(),
                      settlement_tender = 'MERGED_CLOSED'
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, sourceUuid, targetUuid],
            );
            if (srcHdr.table_id) {
              await client.query(
                `UPDATE public.pos_dining_table
                    SET table_state = 'VACANT'
                  WHERE tenant_id = $1::uuid AND table_id = $2::uuid`,
                [tenantCtx.tenantUuid, srcHdr.table_id],
              );
            }

            // Update target check cover count
            await client.query(
              `UPDATE public.pos_check_header
                  SET guest_cover_count = guest_cover_count + $3
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, targetUuid, Math.max(0, srcHdr.guest_cover_count)],
            );

            // Recompute target check total directly from PostgreSQL (including migrated discounts)
            const totalRes = await client.query<{ net_total: string }>(
              `SELECT GREATEST(
                 0,
                 COALESCE((SELECT SUM(net_payable_try) FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                 - COALESCE((SELECT SUM(discount_amount_try) FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
               )::numeric(18,2)::text AS net_total`,
              [tenantCtx.tenantUuid, targetUuid],
            );
            newTargetTotalTry = Decimal.max(
              new Decimal(0),
              new Decimal(totalRes.rows[0]?.net_total ?? '0.00'),
            ).toFixed(2);

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: pc.vknUuid,
              actorUserUuid: tenantCtx.actorStaffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: 'POS_TABLE_MERGE',
              aggregateType: 'POS_CHECK',
              aggregateUuid: targetUuid,
              payload: {
                sourceCheckId,
                targetCheckId,
                mergedLinesCount,
                newTargetTotalTry,
              },
              reasonCode: 'TABLE_MERGE',
            });
          });
        }

        if (sourceChk && targetChk) {
          const activeSourceItems = sourceChk.items.filter((it) => !it.voided && it.fireStatus !== 'VOIDED');
          targetChk.items = [...targetChk.items, ...activeSourceItems];
          targetChk.covers = (targetChk.covers || 0) + (sourceChk.covers || 0);
          const computedMoney = Money.from(newTargetTotalTry || '0.00', 'TRY');
          targetChk.totalTry = computedMoney.amount.toFixed(2);
          targetChk.totalTryFormatted = computedMoney.format();
          sourceChk.status = 'MERGED_CLOSED';
          sourceChk.mergedIntoCheckId = targetCheckId;
          sourceChk.totalTry = '0.00';
          sourceChk.totalTryFormatted = '0.00 TRY';
          for (const ticket of store.kdsTickets) {
            if (ticket.checkId === sourceCheckId) {
              ticket.checkId = targetCheckId;
              if (targetChk.tableCode) {
                ticket.tableCode = targetChk.tableCode;
              }
            }
          }
        }
        store.revision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            sourceCheckId,
            targetCheckId,
            sourceStatus: 'MERGED_CLOSED',
            mergedLinesCount,
            targetTotalTry: newTargetTotalTry,
            targetCheck: targetChk ?? null,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c-3a. POS Single-Item Transfer Between Checks (W6-3.2: Append-only reversal on source + new positive line on target)
      if (pathname === '/api/pos/transfer-item' && method === 'POST') {
        const body = await parseRequestBody(req);
        const sourceCheckId = String(body['sourceCheckId'] || body['checkId'] || '').trim();
        const targetCheckId = String(body['targetCheckId'] || '').trim();
        const lineId = String(body['lineId'] || '').trim();
        if (!sourceCheckId || !targetCheckId || !lineId || sourceCheckId === targetCheckId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_TRANSFER_ITEM_PARAMS',
              message: 'Distinct sourceCheckId, targetCheckId, and lineId are required.',
            }),
          );
          return;
        }
        const requestedMoveQty =
          body['quantity'] !== undefined && body['quantity'] !== ''
            ? new Decimal(String(body['quantity']))
            : null;
        if (requestedMoveQty && (!requestedMoveQty.isFinite() || requestedMoveQty.lte(0))) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_TRANSFER_QUANTITY',
              message: 'Transfer quantity must be positive.',
            }),
          );
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        let movedLineId = `${lineId}-XFER-${Date.now().toString(36).slice(-4)}`;
        let transferredQty = 1;
        let transferredAmountTry = '0.00';
        let newSourceTotalTry = '0.00';
        let newTargetTotalTry = '0.00';

        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          const xferRes = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const sourceUuid = uuidRe.test(sourceCheckId)
              ? sourceCheckId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, sourceCheckId);
            const targetUuid = uuidRe.test(targetCheckId)
              ? targetCheckId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, targetCheckId);

            // Lock source and target headers in deterministic UUID order to prevent deadlocks
            const orderedIds = [sourceUuid, targetUuid].sort();
            const hdrRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string }>(
              `SELECT pos_check_id::text, profit_center_id::text, check_status
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = ANY($2::uuid[])
                ORDER BY pos_check_id ASC
                FOR UPDATE`,
              [tenantCtx.tenantUuid, orderedIds],
            );
            const srcHdr = hdrRes.rows.find((r) => r.pos_check_id === sourceUuid);
            const tgtHdr = hdrRes.rows.find((r) => r.pos_check_id === targetUuid);
            if (!srcHdr || !tgtHdr) {
              const err = new Error('CHECK_NOT_FOUND: Both source and target checks must exist in PostgreSQL.') as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 404;
              err.code = 'CHECK_NOT_FOUND';
              throw err;
            }
            if (
              srcHdr.check_status.startsWith('SETTLED') ||
              srcHdr.check_status === 'MERGED_CLOSED' ||
              tgtHdr.check_status.startsWith('SETTLED') ||
              tgtHdr.check_status === 'MERGED_CLOSED'
            ) {
              const err = new Error('POS_CHECK_ALREADY_CLOSED: Cannot transfer items between settled or merged checks.') as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 409;
              err.code = 'POS_CHECK_ALREADY_CLOSED';
              throw err;
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, srcHdr.profit_center_id);

            const candidateLineUuid = uuidRe.test(lineId)
              ? lineId.toLowerCase()
              : toDeterministicUuid(`pos_line:${tenantCtx.tenantUuid}`, `${sourceCheckId}:${lineId}`);
            const lineRes = await client.query<{
              check_line_id: string;
              plu_id: string;
              seat_no: number;
              course_no: number;
              quantity: string;
              unit_price_try: string;
              net_payable_try: string;
              modifiers_jsonb: unknown;
              allergy_notes: string | null;
              fire_status: string;
              line_code: string | null;
            }>(
              `SELECT check_line_id::text, plu_id::text, seat_no, course_no,
                      quantity::text, unit_price_try::numeric(18,2)::text,
                      net_payable_try::numeric(18,2)::text, modifiers_jsonb, allergy_notes,
                      fire_status, line_code
                 FROM public.pos_check_line
                WHERE tenant_id = $1::uuid
                  AND pos_check_id = $2::uuid
                  AND (line_code = $3 OR check_line_id = $4::uuid)
                  AND quantity > 0
                  AND reverses_check_line_id IS NULL
                LIMIT 1
                FOR UPDATE`,
              [tenantCtx.tenantUuid, sourceUuid, lineId, candidateLineUuid],
            );
            const srcLine = lineRes.rows[0];
            if (!srcLine) {
              const err = new Error(`LINE_NOT_FOUND_ON_CHECK: Line ${lineId} not found on check ${sourceCheckId}.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 404;
              err.code = 'LINE_NOT_FOUND_ON_CHECK';
              throw err;
            }

            const revAgg = await client.query<{
              cnt: string;
              reversed_qty: string;
              reversed_payable_try: string;
            }>(
              `SELECT COUNT(*)::text AS cnt,
                      COALESCE(SUM(ABS(quantity)), 0)::numeric(10,3)::text AS reversed_qty,
                      COALESCE(SUM(ABS(net_payable_try)), 0)::numeric(18,2)::text AS reversed_payable_try
                 FROM public.pos_check_line
                WHERE tenant_id = $1::uuid
                  AND reverses_check_line_id = $2::uuid`,
              [tenantCtx.tenantUuid, srcLine.check_line_id],
            );
            const revCnt = Number(revAgg.rows[0]?.cnt ?? 0);
            const remQtyDec = new Decimal(srcLine.quantity).abs().minus(new Decimal(revAgg.rows[0]?.reversed_qty ?? '0'));
            const remPayDec = Decimal.max(
              new Decimal(0),
              new Decimal(srcLine.net_payable_try).abs().minus(new Decimal(revAgg.rows[0]?.reversed_payable_try ?? '0')),
            );
            if (remQtyDec.lte(0)) {
              const err = new Error(`LINE_NOT_ACTIVE: Line ${lineId} has zero remaining transferable quantity.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 409;
              err.code = 'LINE_NOT_ACTIVE';
              throw err;
            }
            const moveQtyDec = requestedMoveQty ?? remQtyDec;
            if (moveQtyDec.gt(remQtyDec)) {
              const err = new Error(
                `INVALID_TRANSFER_QUANTITY: Requested ${moveQtyDec.toString()} exceeds remaining ${remQtyDec.toString()}.`,
              ) as Error & { statusCode?: number; code?: string };
              err.statusCode = 422;
              err.code = 'INVALID_TRANSFER_QUANTITY';
              throw err;
            }
            const movePayDec = moveQtyDec.eq(remQtyDec)
              ? remPayDec
              : Decimal.min(
                  remPayDec,
                  new Decimal(srcLine.unit_price_try).abs().times(moveQtyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
                );

            const reversalLineUuid = randomUUID();
            const reversalCode = `${lineId}:XOUT:${revCnt + 1}`.slice(0, 64);
            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                 seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb,
                 reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id,
                 fire_status, line_code, void_waste_tracked
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb,
                 $12::uuid, 'ITEM_TRANSFER_OUT', 'ITEM_TRANSFER', $13::uuid,
                 'VOIDED', $14, FALSE
               )`,
              [
                reversalLineUuid,
                tenantCtx.tenantUuid,
                pc.vknUuid,
                sourceUuid,
                srcLine.plu_id,
                srcLine.seat_no,
                srcLine.course_no,
                moveQtyDec.negated().toFixed(3),
                srcLine.unit_price_try,
                movePayDec.negated().toFixed(2),
                JSON.stringify({ transferredFromCheckId: sourceCheckId, transferredToCheckId: targetCheckId, originalLineId: lineId }),
                srcLine.check_line_id,
                tenantCtx.actorStaffUserUuid,
                reversalCode,
              ],
            );

            const newTargetLineUuid = randomUUID();
            const newTargetLineCode = `${(srcLine.line_code || lineId).slice(0, 44)}-X${Date.now().toString(36).slice(-4)}`;
            const targetModMeta =
              srcLine.modifiers_jsonb && typeof srcLine.modifiers_jsonb === 'object' && !Array.isArray(srcLine.modifiers_jsonb)
                ? { ...(srcLine.modifiers_jsonb as Record<string, unknown>), checkId: targetCheckId, transferredFromCheckId: sourceCheckId }
                : { checkId: targetCheckId, transferredFromCheckId: sourceCheckId, modifiers: srcLine.modifiers_jsonb ?? [] };
            await client.query(
              `INSERT INTO public.pos_check_line (
                 check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                 seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb,
                 allergy_notes, fire_status, line_code
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb,
                 $12, $13, $14
               )`,
              [
                newTargetLineUuid,
                tenantCtx.tenantUuid,
                pc.vknUuid,
                targetUuid,
                srcLine.plu_id,
                srcLine.seat_no,
                srcLine.course_no,
                moveQtyDec.toFixed(3),
                srcLine.unit_price_try,
                movePayDec.toFixed(2),
                JSON.stringify(targetModMeta),
                srcLine.allergy_notes,
                srcLine.fire_status,
                newTargetLineCode,
              ],
            );

            // P0-09: Move or proportionally split ITEM-scoped pos_check_discount rows when an item is transferred
            const remAfterMoveDec = remQtyDec.minus(moveQtyDec);
            if (remAfterMoveDec.lte(0)) {
              await client.query(
                `UPDATE public.pos_check_discount
                    SET pos_check_id = $3::uuid,
                        check_line_id = $4::uuid
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND UPPER(scope) = 'ITEM'
                    AND check_line_id = $5::uuid`,
                [tenantCtx.tenantUuid, sourceUuid, targetUuid, newTargetLineUuid, srcLine.check_line_id],
              );
            } else {
              const xferDiscRes = await client.query<{
                discount_id: string;
                discount_type: string;
                discount_value: string;
                discount_amount_try: string;
                net_reduction_try: string;
                vat_reduction_try: string;
                reason: string | null;
                authorized_by_actor: string | null;
              }>(
                `SELECT discount_id::text, discount_type, discount_value::text,
                        discount_amount_try::numeric(18,2)::text AS discount_amount_try,
                        net_reduction_try::numeric(18,2)::text AS net_reduction_try,
                        vat_reduction_try::numeric(18,2)::text AS vat_reduction_try,
                        reason, authorized_by_actor
                   FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid
                    AND pos_check_id = $2::uuid
                    AND UPPER(scope) = 'ITEM'
                    AND check_line_id = $3::uuid`,
                [tenantCtx.tenantUuid, sourceUuid, srcLine.check_line_id],
              );
              const moveRatio = moveQtyDec.div(remQtyDec);
              for (const d of xferDiscRes.rows) {
                const origAmt = new Decimal(d.discount_amount_try || '0');
                const origNet = new Decimal(d.net_reduction_try || '0');
                const movedAmt = origAmt.times(moveRatio).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const movedNet = origNet.times(moveRatio).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const movedVat = Decimal.max(new Decimal(0), movedAmt.minus(movedNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const keptAmt = Decimal.max(new Decimal(0), origAmt.minus(movedAmt)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const keptNet = Decimal.max(new Decimal(0), origNet.minus(movedNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const keptVat = Decimal.max(new Decimal(0), keptAmt.minus(keptNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);

                await client.query(
                  `UPDATE public.pos_check_discount
                      SET discount_amount_try = $3::numeric(18,2),
                          net_reduction_try = $4::numeric(18,2),
                          vat_reduction_try = $5::numeric(18,2)
                    WHERE tenant_id = $1::uuid AND discount_id = $2::uuid`,
                  [tenantCtx.tenantUuid, d.discount_id, keptAmt.toFixed(2), keptNet.toFixed(2), keptVat.toFixed(2)],
                );
                if (movedAmt.gt(0)) {
                  await client.query(
                    `INSERT INTO public.pos_check_discount (
                       discount_id, tenant_id, pos_check_id, check_line_id, scope,
                       discount_type, discount_value, discount_amount_try,
                       net_reduction_try, vat_reduction_try, reason, authorized_by_actor
                     ) VALUES (
                       $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'ITEM',
                       $5, $6::numeric(18,4), $7::numeric(18,2),
                       $8::numeric(18,2), $9::numeric(18,2), $10, $11
                     )`,
                    [
                      randomUUID(),
                      tenantCtx.tenantUuid,
                      targetUuid,
                      newTargetLineUuid,
                      d.discount_type,
                      d.discount_value,
                      movedAmt.toFixed(2),
                      movedNet.toFixed(2),
                      movedVat.toFixed(2),
                      d.reason,
                      d.authorized_by_actor,
                    ],
                  );
                }
              }
            }

            const totalsRes = await client.query<{ pos_check_id: string; total_try: string }>(
              `SELECT c.pos_check_id::text,
                      GREATEST(
                        0,
                        COALESCE((SELECT SUM(l.net_payable_try) FROM public.pos_check_line l WHERE l.tenant_id = $1::uuid AND l.pos_check_id = c.pos_check_id), 0)
                        - COALESCE((SELECT SUM(d.discount_amount_try) FROM public.pos_check_discount d WHERE d.tenant_id = $1::uuid AND d.pos_check_id = c.pos_check_id), 0)
                      )::numeric(18,2)::text AS total_try
                 FROM (SELECT unnest($2::uuid[]) AS pos_check_id) c`,
              [tenantCtx.tenantUuid, [sourceUuid, targetUuid]],
            );
            const srcTot = totalsRes.rows.find((r) => r.pos_check_id === sourceUuid)?.total_try ?? '0.00';
            const tgtTot = totalsRes.rows.find((r) => r.pos_check_id === targetUuid)?.total_try ?? '0.00';

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: pc.vknUuid,
              actorUserUuid: tenantCtx.actorStaffUserUuid,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: 'POS_ITEM_TRANSFERRED',
              aggregateType: 'POS_CHECK',
              aggregateUuid: targetUuid,
              payload: {
                sourceCheckId,
                targetCheckId,
                originalLineId: lineId,
                newTargetLineCode,
                quantity: moveQtyDec.toFixed(3),
                amountTry: movePayDec.toFixed(2),
              },
              reasonCode: 'ITEM_TRANSFER',
            });

            return {
              newTargetLineCode,
              movedQty: Number(moveQtyDec.toFixed(3)),
              movedAmountTry: movePayDec.toFixed(2),
              srcTot,
              tgtTot,
            };
          });
          movedLineId = xferRes.newTargetLineCode;
          transferredQty = xferRes.movedQty;
          transferredAmountTry = xferRes.movedAmountTry;
          newSourceTotalTry = xferRes.srcTot;
          newTargetTotalTry = xferRes.tgtTot;
          await ensurePosHydratedFromPostgres();
        }
        store.revision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            sourceCheckId,
            targetCheckId,
            originalLineId: lineId,
            movedLineId,
            quantity: transferredQty,
            transferredAmountTry,
            sourceTotalTry: newSourceTotalTry,
            targetTotalTry: newTargetTotalTry,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c-3b. POS Waiter / Server Reassignment API (W6-3.2)
      if (pathname === '/api/pos/reassign-server' && method === 'POST') {
        const body = await parseRequestBody(req);
        const checkId = String(body['checkId'] || '').trim();
        const waiterCandidate = String(
          body['newWaiterActorId'] || body['waiterActorId'] || body['serverActorId'] || body['waiterUsername'] || '',
        ).trim();
        if (!checkId || !waiterCandidate) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_REASSIGN_PARAMS',
              message: 'Both checkId and newWaiterActorId are required.',
            }),
          );
          return;
        }

        const store = getLivePosKdsStore(tenantId);
        let assignedWaiterUserId = '';
        let assignedServerName = waiterCandidate;

        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          try {
            await StaffIamAuthenticator.loadStaffDirectoryFromPostgres(pgDriver, tenantUuid);
          } catch {
            // Non-fatal if PG staff directory already hydrated
          }
          const reassignRes = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
              staffUserUuid: authenticatedActor?.staffUserUuid,
            });
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const posCheckUuid = uuidRe.test(checkId)
              ? checkId.toLowerCase()
              : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

            const chkRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string; waiter_user_id: string }>(
              `SELECT pos_check_id::text, profit_center_id::text, check_status, waiter_user_id::text
                 FROM public.pos_check_header
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                FOR UPDATE`,
              [tenantCtx.tenantUuid, posCheckUuid],
            );
            const hdr = chkRes.rows[0];
            if (!hdr) {
              const err = new Error(`CHECK_NOT_FOUND: Check ${checkId} not found.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 404;
              err.code = 'CHECK_NOT_FOUND';
              throw err;
            }
            if (hdr.check_status.startsWith('SETTLED') || hdr.check_status === 'MERGED_CLOSED') {
              const err = new Error(`CHECK_CLOSED: Cannot reassign server on closed check ${checkId}.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 409;
              err.code = 'CHECK_CLOSED';
              throw err;
            }
            const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdr.profit_center_id);

            const staffRes = await client.query<{ user_id: string; full_name: string; username: string }>(
              `SELECT user_id::text, full_name, username
                 FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid
                  AND is_active = TRUE
                  AND (user_id::text = $2 OR UPPER(username) = UPPER($2) OR UPPER(full_name) = UPPER($2))
                LIMIT 1`,
              [tenantCtx.tenantUuid, waiterCandidate],
            );
            let targetUser = staffRes.rows[0];
            if (!targetUser) {
              const memStaff = StaffIamAuthenticator.getStaffDirectoryMember(waiterCandidate);
              if (memStaff && memStaff.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED') {
                const staffUuid = uuidRe.test(memStaff.actorId)
                  ? memStaff.actorId.toLowerCase()
                  : toDeterministicUuid(`staff:${tenantCtx.tenantUuid}`, memStaff.actorId);
                await client.query(
                  `INSERT INTO public.iam_staff_user (
                     user_id, tenant_id, username, full_name, role_code, department_no, is_active
                   ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, 9, TRUE)
                   ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name`,
                  [
                    staffUuid,
                    tenantCtx.tenantUuid,
                    memStaff.actorId.slice(0, 64),
                    memStaff.displayName,
                    memStaff.roleCode.slice(0, 48),
                  ],
                );
                targetUser = { user_id: staffUuid, full_name: memStaff.displayName, username: memStaff.actorId };
              }
            }
            if (!targetUser) {
              const err = new Error(`STAFF_MEMBER_NOT_FOUND: Active staff member '${waiterCandidate}' not found.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 404;
              err.code = 'STAFF_MEMBER_NOT_FOUND';
              throw err;
            }

            await client.query(
              `UPDATE public.pos_check_header
                  SET waiter_user_id = $3::uuid
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantCtx.tenantUuid, posCheckUuid, targetUser.user_id],
            );

            await recordAuditTrailEventTx(client, {
              tenantUuid: tenantCtx.tenantUuid,
              vknUuid: pc.vknUuid,
              actorUserUuid: targetUser.user_id,
              departmentCode: 'FNB',
              screenCode: 'FNB-01',
              actionType: 'POS_SERVER_REASSIGNED',
              aggregateType: 'POS_CHECK',
              aggregateUuid: posCheckUuid,
              payload: {
                checkId,
                previousWaiterUserId: hdr.waiter_user_id,
                newWaiterUserId: targetUser.user_id,
                newWaiterUsername: targetUser.username,
                newServerName: targetUser.full_name,
              },
              reasonCode: 'SERVER_REASSIGN',
            });

            return {
              waiterUserId: targetUser.user_id,
              serverName: targetUser.full_name || targetUser.username,
            };
          });
          assignedWaiterUserId = reassignRes.waiterUserId;
          assignedServerName = reassignRes.serverName;
        }
        const memChk = store.openChecks.find((c) => c.checkId === checkId);
        if (memChk) {
          memChk.waiterUserId = assignedWaiterUserId || waiterCandidate;
          memChk.serverName = assignedServerName;
        }
        store.revision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            checkId,
            waiterUserId: assignedWaiterUserId || waiterCandidate,
            serverName: assignedServerName,
            revision: store.revision,
          }),
        );
        return;
      }

      // 6c-4. POS Blind-Drop Z-Report Reconciliation API (Sprint 05 Step 5.4)
      if (pathname === '/api/pos/z-report/blind-drop' && method === 'POST') {
        const body = await parseRequestBody(req);
        const shiftId = String(body['shiftId'] || '').trim();
        const declaredCashDec = new Decimal(
          String(body['declaredCashTry'] ?? '0').replace(/[^0-9.-]/g, '') || '0',
        ).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const declaredCardDec = new Decimal(
          String(body['declaredCardTry'] ?? '0').replace(/[^0-9.-]/g, '') || '0',
        ).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
        const varianceReasonCode =
          typeof body['varianceReasonCode'] === 'string' && body['varianceReasonCode'].trim()
            ? body['varianceReasonCode'].trim().slice(0, 32)
            : null;

        if (!shiftId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'MISSING_SHIFT_ID', message: 'shiftId is required.' }));
          return;
        }
        if (!pgDriver) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'POSTGRES_REQUIRED' }));
          return;
        }

        const tenantUuid = requirePosTenantUuid(tenantId);
        const report = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
          const tenantCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
            staffUserUuid: authenticatedActor?.staffUserUuid,
          });
          const shiftRes = await client.query<{
            shift_session_id: string;
            cashier_user_id: string;
            profit_center_id: string;
            business_date: string;
            opening_float_try: string;
            shift_status: string;
            opened_at: Date | string;
          }>(
            `SELECT shift_session_id::text, cashier_user_id::text, profit_center_id::text, business_date::text,
                    opening_float_try::numeric(18,2)::text, shift_status, opened_at
               FROM public.cashier_shift_session
              WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid
              FOR UPDATE`,
            [tenantCtx.tenantUuid, shiftId],
          );
          const shift = shiftRes.rows[0];
          if (!shift) {
            const err = new Error(`SHIFT_NOT_FOUND: Shift ${shiftId} not found.`) as Error & { statusCode?: number; code?: string };
            err.statusCode = 404;
            err.code = 'SHIFT_NOT_FOUND';
            throw err;
          }
          if (shift.shift_status === 'CLOSED') {
            const err = new Error(`SHIFT_ALREADY_CLOSED: Shift ${shiftId} is already closed.`) as Error & { statusCode?: number; code?: string };
            err.statusCode = 409;
            err.code = 'SHIFT_ALREADY_CLOSED';
            throw err;
          }
          const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, shift.profit_center_id);

          // P0-09: Optional cashier_staff_id / shift_id scoping + discount deductions + tip amounts + SPLIT_SETTLED checks
          const rawCashierFilter = String(body['cashierStaffId'] ?? body['cashierUserId'] ?? '').trim();
          const scopeToShiftCashier = body['scopeToShiftCashier'] === true || body['scopeToShiftCashier'] === 'true';
          let cashierFilterUuid: string | null = null;
          if (rawCashierFilter) {
            const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (uuidPattern.test(rawCashierFilter)) {
              cashierFilterUuid = rawCashierFilter.toLowerCase();
            } else {
              const staffLookup = await client.query<{ user_id: string }>(
                `SELECT user_id::text FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND (employee_code = $2 OR email = $2)
                  LIMIT 1`,
                [tenantCtx.tenantUuid, rawCashierFilter],
              );
              cashierFilterUuid =
                staffLookup.rows[0]?.user_id ?? toDeterministicUuid(`staff_user:${tenantCtx.tenantUuid}`, rawCashierFilter);
            }
          } else if (scopeToShiftCashier) {
            cashierFilterUuid = shift.cashier_user_id;
          }
          const filterByShiftWindow = body['filterByShiftWindow'] === true || body['filterByShiftWindow'] === 'true';
          const shiftOpenedAtParam = filterByShiftWindow ? shift.opened_at : null;

          // Compute real PG settled cash & card totals net of pos_check_discount + tips + SPLIT_SETTLED checks
          const settledFull = await client.query<{
            expected_cash: string;
            expected_card: string;
          }>(
            `WITH full_checks AS (
               SELECT h.pos_check_id,
                      UPPER(COALESCE(h.settlement_tender, '')) AS tender,
                      UPPER(COALESCE(h.check_status, '')) AS status,
                      GREATEST(
                        0,
                        COALESCE(SUM(l.net_payable_try), 0)
                        - COALESCE((
                            SELECT SUM(d.discount_amount_try)
                              FROM public.pos_check_discount d
                             WHERE d.tenant_id = h.tenant_id AND d.pos_check_id = h.pos_check_id
                          ), 0)
                      ) + COALESCE(h.voluntary_tip_amt_try, 0) AS check_total
                 FROM public.pos_check_header h
                 LEFT JOIN public.pos_check_line l
                   ON l.pos_check_id = h.pos_check_id AND l.tenant_id = h.tenant_id
                WHERE h.tenant_id = $1::uuid
                  AND h.profit_center_id = $2::uuid
                  AND h.business_date = $3::date
                  AND h.closed_at IS NOT NULL
                  AND COALESCE(h.check_status, '') <> 'MERGED_CLOSED'
                  AND ($4::uuid IS NULL OR h.waiter_user_id = $4::uuid)
                  AND ($5::timestamptz IS NULL OR h.closed_at >= $5::timestamptz)
                  AND (
                    COALESCE(h.settlement_tender, '') <> 'SPLIT_SETTLED'
                    OR NOT EXISTS (
                      SELECT 1 FROM public.pos_check_subcheck sc0
                       WHERE sc0.tenant_id = h.tenant_id
                         AND sc0.pos_check_id = h.pos_check_id
                         AND sc0.sub_check_status = 'SETTLED'
                    )
                  )
                GROUP BY h.pos_check_id, h.settlement_tender, h.check_status, h.voluntary_tip_amt_try, h.tenant_id
             ),
             sub_checks AS (
               SELECT UPPER(COALESCE(sc.settlement_tender, '')) AS tender,
                      COALESCE(sc.settled_amount_try, 0) + COALESCE(sc.tip_amount_try, 0) AS amt
                 FROM public.pos_check_subcheck sc
                 JOIN public.pos_check_header h
                   ON h.pos_check_id = sc.pos_check_id AND h.tenant_id = sc.tenant_id
                WHERE sc.tenant_id = $1::uuid
                  AND h.profit_center_id = $2::uuid
                  AND h.business_date = $3::date
                  AND sc.sub_check_status = 'SETTLED'
                  AND ($4::uuid IS NULL OR h.waiter_user_id = $4::uuid)
                  AND ($5::timestamptz IS NULL OR sc.settled_at >= $5::timestamptz)
             )
             SELECT (
               COALESCE((SELECT SUM(check_total) FROM full_checks WHERE tender LIKE '%CASH%'), 0)
               + COALESCE((SELECT SUM(amt) FROM sub_checks WHERE tender LIKE '%CASH%'), 0)
             )::numeric(18,2)::text AS expected_cash,
             (
               COALESCE((
                 SELECT SUM(check_total) FROM full_checks
                  WHERE tender LIKE '%CARD%'
                     OR tender LIKE '%OKC%'
                     OR tender LIKE '%FISCAL%'
                     OR tender LIKE '%WRISTBAND%'
                     OR (tender = 'SPLIT_SETTLED' AND status = 'SETTLED_OKC_FISCAL')
               ), 0)
               + COALESCE((
                 SELECT SUM(amt) FROM sub_checks
                  WHERE tender LIKE '%CARD%'
                     OR tender LIKE '%OKC%'
                     OR tender LIKE '%FISCAL%'
                     OR tender LIKE '%WRISTBAND%'
               ), 0)
             )::numeric(18,2)::text AS expected_card`,
            [tenantCtx.tenantUuid, shift.profit_center_id, shift.business_date, cashierFilterUuid, shiftOpenedAtParam],
          );

          const openingFloatDec = new Decimal(shift.opening_float_try || '0');
          const expectedCashDec = openingFloatDec.plus(new Decimal(settledFull.rows[0]?.expected_cash ?? '0'));
          const expectedCardDec = new Decimal(settledFull.rows[0]?.expected_card ?? '0');
          const cashVarianceDec = declaredCashDec.minus(expectedCashDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
          const cardVarianceDec = declaredCardDec.minus(expectedCardDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
          const totalVarianceDec = cashVarianceDec.plus(cardVarianceDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);

          await client.query(
            `UPDATE public.cashier_shift_session
                SET system_expected_cash = $3::numeric(18,2),
                    system_expected_card = $4::numeric(18,2),
                    blind_declared_cash = $5::numeric(18,2),
                    blind_declared_card = $6::numeric(18,2),
                    over_short_variance_try = $7::numeric(18,2),
                    card_variance_try = $8::numeric(18,2),
                    total_variance_try = $9::numeric(18,2),
                    variance_reason_code = COALESCE($10, variance_reason_code),
                    shift_status = 'CLOSED',
                    closed_at = now(),
                    z_report_closed_at = now(),
                    closed_by_user_id = $11::uuid
              WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid`,
            [
              tenantCtx.tenantUuid,
              shift.shift_session_id,
              expectedCashDec.toFixed(2),
              expectedCardDec.toFixed(2),
              declaredCashDec.toFixed(2),
              declaredCardDec.toFixed(2),
              cashVarianceDec.toFixed(2),
              cardVarianceDec.toFixed(2),
              totalVarianceDec.toFixed(2),
              varianceReasonCode,
              tenantCtx.actorStaffUserUuid,
            ],
          );

          await recordAuditTrailEventTx(client, {
            tenantUuid: tenantCtx.tenantUuid,
            vknUuid: pc.vknUuid,
            actorUserUuid: tenantCtx.actorStaffUserUuid,
            departmentCode: 'FNB',
            screenCode: 'FNB-06',
            actionType: 'POS_Z_REPORT_BLIND_DROP',
            aggregateType: 'CASHIER_SHIFT',
            aggregateUuid: shift.shift_session_id,
            payload: {
              shiftId: shift.shift_session_id,
              businessDate: shift.business_date,
              openingFloatTry: openingFloatDec.toFixed(2),
              expectedCashTry: expectedCashDec.toFixed(2),
              declaredCashTry: declaredCashDec.toFixed(2),
              cashVarianceTry: cashVarianceDec.toFixed(2),
              expectedCardTry: expectedCardDec.toFixed(2),
              declaredCardTry: declaredCardDec.toFixed(2),
              cardVarianceTry: cardVarianceDec.toFixed(2),
              totalVarianceTry: totalVarianceDec.toFixed(2),
            },
            reasonCode: varianceReasonCode ?? 'Z_REPORT_CLOSE',
          });

          return {
            shiftId: shift.shift_session_id,
            businessDate: shift.business_date,
            shiftStatus: 'CLOSED',
            openingFloatTry: openingFloatDec.toFixed(2),
            systemExpectedCashTry: expectedCashDec.toFixed(2),
            declaredCashTry: declaredCashDec.toFixed(2),
            cashVarianceTry: cashVarianceDec.toFixed(2),
            systemExpectedCardTry: expectedCardDec.toFixed(2),
            declaredCardTry: declaredCardDec.toFixed(2),
            cardVarianceTry: cardVarianceDec.toFixed(2),
            totalVarianceTry: totalVarianceDec.toFixed(2),
          };
        });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, zReport: report }));
        return;
      }

      // 6d. POS Fiscal Adisyon PDF Download API (P0-09: Hydrate from PostgreSQL when not in RAM store.openChecks)
      if (pathname === '/api/pos/adisyon-pdf' && method === 'GET') {
        const store = getLivePosKdsStore(tenantId);
        const requestedCheckId = String(parsedUrl.searchParams.get('checkId') || '').trim();
        const checkId = requestedCheckId || store.openChecks[0]?.checkId || '';
        let chk = store.openChecks.find((c) => c.checkId === checkId);

        if (!chk && checkId && pgDriver) {
          const tenantUuidPdf = requirePosTenantUuid(tenantId);
          const uuidRePdf = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          const posCheckUuidPdf = uuidRePdf.test(checkId)
            ? checkId.toLowerCase()
            : toDeterministicUuid(`pos_check:${tenantUuidPdf}`, checkId);

          chk = await pgDriver.withTenantTransaction(tenantUuidPdf, async (client) => {
            const hdrRes = await client.query<{
              pos_check_id: string;
              check_code: string | null;
              check_status: string | null;
              guest_cover_count: number;
              table_number: string | null;
              facility_code: string | null;
              vkn_tax_number: string | null;
            }>(
              `SELECT h.pos_check_id::text, h.check_code, h.check_status, h.guest_cover_count,
                      dt.table_number, pc.facility_code, v.vkn_tax_number
                 FROM public.pos_check_header h
                 LEFT JOIN public.pos_dining_table dt
                   ON dt.table_id = h.table_id AND dt.tenant_id = h.tenant_id
                 LEFT JOIN public.profit_center_facility pc
                   ON pc.profit_center_id = h.profit_center_id AND pc.tenant_id = h.tenant_id
                 LEFT JOIN public.legal_entity_vkn v
                   ON v.vkn_id = h.seller_vkn_id AND v.tenant_id = h.tenant_id
                WHERE h.tenant_id = $1::uuid
                  AND (h.pos_check_id = $2::uuid OR h.check_code = $3)
                LIMIT 1`,
              [tenantUuidPdf, posCheckUuidPdf, checkId],
            );
            const hdr = hdrRes.rows[0];
            if (!hdr) return undefined;

            const lineRes = await client.query<{
              check_line_id: string;
              line_code: string | null;
              plu_code: string | null;
              item_name_tr: string | null;
              rem_qty: string;
              unit_price_try: string;
              rem_pay_try: string;
              tax_type_code: string | null;
              is_alcoholic_beverage: boolean | null;
            }>(
              `SELECT l.check_line_id::text, l.line_code, p.plu_code, p.item_name_tr,
                      GREATEST(0, l.quantity - COALESCE(rev.rev_qty, 0))::numeric(10,3)::text AS rem_qty,
                      l.unit_price_try::numeric(18,2)::text AS unit_price_try,
                      GREATEST(0, l.net_payable_try - COALESCE(rev.rev_pay, 0))::numeric(18,2)::text AS rem_pay_try,
                      p.tax_type_code, p.is_alcoholic_beverage
                 FROM public.pos_check_line l
                 LEFT JOIN public.pos_menu_plu_item p
                   ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                 LEFT JOIN LATERAL (
                   SELECT COALESCE(SUM(ABS(r.quantity)), 0) AS rev_qty,
                          COALESCE(SUM(ABS(r.net_payable_try)), 0) AS rev_pay
                     FROM public.pos_check_line r
                    WHERE r.tenant_id = l.tenant_id AND r.reverses_check_line_id = l.check_line_id
                 ) rev ON TRUE
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND (l.quantity - COALESCE(rev.rev_qty, 0)) > 0
                ORDER BY l.created_at ASC`,
              [tenantUuidPdf, hdr.pos_check_id],
            );

            const discSumRes = await client.query<{ disc_sum: string }>(
              `SELECT COALESCE(SUM(discount_amount_try), 0)::numeric(18,2)::text AS disc_sum
                 FROM public.pos_check_discount
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantUuidPdf, hdr.pos_check_id],
            );

            const subRes = await client.query<{
              sub_check_code: string;
              share_index: number;
              seat_label: string | null;
              allocated_amount_try: string;
              sub_check_status: string;
              settlement_tender: string | null;
            }>(
              `SELECT sub_check_code, share_index, seat_label,
                      allocated_amount_try::numeric(18,2)::text AS allocated_amount_try,
                      sub_check_status, settlement_tender
                 FROM public.pos_check_subcheck
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                ORDER BY share_index ASC`,
              [tenantUuidPdf, hdr.pos_check_id],
            );

            let grossSum = new Decimal(0);
            const hydratedItems: LivePosCheckItem[] = lineRes.rows.map((r) => {
              const payDec = new Decimal(r.rem_pay_try || '0.00');
              grossSum = grossSum.plus(payDec);
              const taxCode = String(r.tax_type_code || '').toUpperCase();
              const kdvPct =
                r.is_alcoholic_beverage === true || taxCode === 'KDV_20' || taxCode === 'KDV_ALCOHOL_GENERAL'
                  ? 20
                  : taxCode === 'KDV_1' || taxCode === 'KDV_STAPLE_1'
                    ? 1
                    : 10;
              return {
                lineId: r.line_code || r.check_line_id,
                ...(r.plu_code ? { code: r.plu_code } : {}),
                name: r.item_name_tr || r.line_code || 'POS Item',
                quantity: Number(r.rem_qty) || 1,
                unitPriceTry: r.unit_price_try || '0.00',
                grossTry: `${payDec.toFixed(2)} TRY`,
                kdvPercent: kdvPct,
              };
            });

            const netTotalDec = Decimal.max(
              new Decimal(0),
              grossSum.minus(new Decimal(discSumRes.rows[0]?.disc_sum ?? '0.00')),
            ).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);

            const hydratedSubs: LivePosSubCheck[] | undefined =
              subRes.rows.length > 0
                ? subRes.rows.map((s) => ({
                    subCheckId: s.sub_check_code,
                    shareIndex: s.share_index,
                    seatLabel: s.seat_label ?? `Seat ${s.share_index}`,
                    amountTry: s.allocated_amount_try,
                    amountTryFormatted: `${s.allocated_amount_try} TRY`,
                    status: s.sub_check_status === 'SETTLED' ? 'SETTLED' : 'OPEN',
                    ...(s.settlement_tender ? { settlementTender: s.settlement_tender } : {}),
                  }))
                : undefined;

            return {
              checkId: hdr.check_code || hdr.pos_check_id,
              tableCode: hdr.table_number || '',
              outletCode: hdr.facility_code || '',
              sellerVkn: hdr.vkn_tax_number || '',
              covers: hdr.guest_cover_count || 1,
              status: (hdr.check_status || 'OPEN') as PosCheckStatus,
              totalTry: netTotalDec.toFixed(2),
              totalTryFormatted: `${netTotalDec.toFixed(2)} TRY`,
              items: hydratedItems,
              ...(hydratedSubs ? { subChecks: hydratedSubs } : {}),
            };
          });
        }

        if (!chk) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'POS_CHECK_NOT_FOUND',
              message: `POS check '${checkId || '(missing)'}' not found.`,
            }),
          );
          return;
        }

        const tableCode = chk.tableCode;
        const sellerVkn = chk.sellerVkn || 'VKN_HOTEL_OPCO_01';
        const totalFormatted = chk.totalTryFormatted;

        const pdfBuffer = buildFiscalAdisyonPdfBuffer({
          checkId: chk.checkId,
          tableCode,
          sellerVkn,
          totalFormatted,
          items: chk.items,
          subChecks: chk.subChecks,
        });
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="adisyon-${chk.checkId}.pdf"`,
          'X-Panoptesh-Pdf-Encoding': 'WINANSI_TR_ISO8859_9_DIFFERENCES',
          'Content-Length': String(pdfBuffer.length),
          'Cache-Control': 'no-cache',
        });
        res.end(pdfBuffer);
        return;
      }

      // 7. KDS Bump / State Progression Ticket API (Sprint 05 Step 5.5 + W6-3.2: station-scoped matching + strict 404, never phantom 0.00 TRY inserts)
      if ((pathname === '/api/kds/bump-ticket' || pathname === '/api/kds/stage-ticket') && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const ticketId = String(body['ticketId'] || '').trim();
        if (!ticketId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'MISSING_TICKET_ID',
              message: 'ticketId is required to stage or bump a KDS ticket.',
            }),
          );
          return;
        }
        const stationFilter =
          typeof body['station'] === 'string' && body['station'].trim()
            ? body['station'].trim().slice(0, 24)
            : null;
        const rawNextStatus = String(body['nextStatus'] || body['status'] || 'SERVED').toUpperCase();
        const nextStatus: 'IN_PREP' | 'READY' | 'SERVED' | 'BUMPED' =
          rawNextStatus === 'IN_PREP'
            ? 'IN_PREP'
            : rawNextStatus === 'READY'
              ? 'READY'
              : rawNextStatus === 'BUMPED'
                ? 'BUMPED'
                : 'SERVED';
        const nowIso = new Date().toISOString();

        let existingTicket = store.kdsTickets.find(
          (t) =>
            (t.ticketId === ticketId || `${t.ticketId}-${t.station}` === ticketId) &&
            (!stationFilter || t.station === stationFilter),
        );

        const nextRevision = store.revision + 1;
        let bumpedTicketFromPg: {
          ticketCode: string;
          station: string;
          courseNumber: number;
          checkId: string;
          tableCode: string;
          firedAtIso: string | undefined;
          prepStartedAtIso: string | undefined;
          expoReadyAtIso: string | undefined;
          tableDeliveredAtIso: string | undefined;
        } | null = null;

        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          bumpedTicketFromPg = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const kdsLineUuid = toDeterministicUuid(`kds_line:${tenantUuid}`, ticketId);
            const updByCode = await client.query<{
              ticket_code: string | null;
              kds_station_code: string;
              course_number: number | null;
              check_line_id: string;
              fired_at: Date | string | null;
              prep_started_at: Date | string | null;
              expo_ready_at: Date | string | null;
              table_delivered_at: Date | string | null;
            }>(
              `UPDATE public.pos_kds_ticket_state
                  SET kds_status = $3::varchar,
                      prep_started_at = CASE WHEN $3::varchar IN ('IN_PREP','READY','SERVED','BUMPED') THEN COALESCE(prep_started_at, now()) ELSE prep_started_at END,
                      expo_ready_at = CASE WHEN $3::varchar IN ('READY','SERVED','BUMPED') THEN COALESCE(expo_ready_at, now()) ELSE expo_ready_at END,
                      bumped_ready_at = CASE WHEN $3::varchar IN ('READY','SERVED','BUMPED') THEN COALESCE(bumped_ready_at, now()) ELSE bumped_ready_at END,
                      bumped_at = CASE WHEN $3::varchar IN ('SERVED','BUMPED') THEN now() ELSE bumped_at END,
                      table_delivered_at = CASE WHEN $3::varchar IN ('SERVED','BUMPED') THEN now() ELSE table_delivered_at END,
                      delivered_at = CASE WHEN $3::varchar IN ('SERVED','BUMPED') THEN now() ELSE delivered_at END
                WHERE tenant_id = $1::uuid
                  AND (ticket_code = $2 OR ticket_code || '-' || kds_station_code = $2 OR check_line_id = $4::uuid)
                  AND ($5::varchar IS NULL OR kds_station_code = $5::varchar)
                RETURNING ticket_code, kds_station_code, course_number, check_line_id::text, fired_at, prep_started_at, expo_ready_at, table_delivered_at`,
              [tenantUuid, ticketId, nextStatus, kdsLineUuid, stationFilter],
            );

            if ((updByCode.rowCount ?? 0) === 0 || updByCode.rows.length === 0) {
              const err = new Error(
                `KDS_TICKET_NOT_FOUND: Ticket ${ticketId} was not found in PostgreSQL pos_kds_ticket_state.`,
              ) as Error & { statusCode?: number; code?: string };
              err.statusCode = 404;
              err.code = 'KDS_TICKET_NOT_FOUND';
              throw err;
            }

            const firstRow = updByCode.rows[0]!;
            const hdrMeta = await client.query<{ check_code: string | null; table_number: string | null }>(
              `SELECT h.check_code, dt.table_number
                 FROM public.pos_check_line l
                 JOIN public.pos_check_header h
                   ON h.pos_check_id = l.pos_check_id AND h.tenant_id = l.tenant_id
                 LEFT JOIN public.pos_dining_table dt
                   ON dt.table_id = h.table_id AND dt.tenant_id = h.tenant_id
                WHERE l.tenant_id = $1::uuid AND l.check_line_id = $2::uuid
                LIMIT 1`,
              [tenantUuid, firstRow.check_line_id],
            );

            return {
              ticketCode: firstRow.ticket_code || ticketId,
              station: firstRow.kds_station_code,
              courseNumber: Math.max(1, Number(firstRow.course_number ?? 1)),
              checkId: hdrMeta.rows[0]?.check_code || existingTicket?.checkId || String(body['checkId'] || ''),
              tableCode: hdrMeta.rows[0]?.table_number || existingTicket?.tableCode || String(body['tableCode'] || ''),
              firedAtIso: firstRow.fired_at ? new Date(firstRow.fired_at).toISOString() : undefined,
              prepStartedAtIso: firstRow.prep_started_at ? new Date(firstRow.prep_started_at).toISOString() : undefined,
              expoReadyAtIso: firstRow.expo_ready_at ? new Date(firstRow.expo_ready_at).toISOString() : undefined,
              tableDeliveredAtIso: firstRow.table_delivered_at ? new Date(firstRow.table_delivered_at).toISOString() : undefined,
            };
          });
        } else if (!existingTicket) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KDS_TICKET_NOT_FOUND',
              message: `Ticket ${ticketId} was not found.`,
            }),
          );
          return;
        }

        const resolvedTicketId = bumpedTicketFromPg?.ticketCode ?? existingTicket?.ticketId ?? ticketId;
        const ticket: LiveKdsTicket = existingTicket
          ? {
              ...existingTicket,
              ticketId: resolvedTicketId,
              firedAtIso: bumpedTicketFromPg?.firedAtIso ?? existingTicket.firedAtIso ?? nowIso,
              ...(bumpedTicketFromPg?.prepStartedAtIso || existingTicket.prepStartedAtIso || nextStatus === 'IN_PREP' || nextStatus === 'READY' || nextStatus === 'SERVED' || nextStatus === 'BUMPED'
                ? { prepStartedAtIso: bumpedTicketFromPg?.prepStartedAtIso ?? existingTicket.prepStartedAtIso ?? nowIso }
                : {}),
              ...(bumpedTicketFromPg?.expoReadyAtIso || existingTicket.expoReadyAtIso || nextStatus === 'READY' || nextStatus === 'SERVED' || nextStatus === 'BUMPED'
                ? { expoReadyAtIso: bumpedTicketFromPg?.expoReadyAtIso ?? existingTicket.expoReadyAtIso ?? nowIso }
                : {}),
              ...(bumpedTicketFromPg?.tableDeliveredAtIso || nextStatus === 'SERVED' || nextStatus === 'BUMPED'
                ? { tableDeliveredAtIso: bumpedTicketFromPg?.tableDeliveredAtIso ?? nowIso }
                : {}),
              status: nextStatus,
            }
          : {
              ticketId: resolvedTicketId,
              checkId: bumpedTicketFromPg?.checkId ?? String(body['checkId'] || ''),
              tableCode: bumpedTicketFromPg?.tableCode ?? String(body['tableCode'] || ''),
              courseNumber: bumpedTicketFromPg?.courseNumber ?? 1,
              station: bumpedTicketFromPg?.station ?? stationFilter ?? 'HOT_LINE',
              status: nextStatus,
              items: [],
              firedAtIso: bumpedTicketFromPg?.firedAtIso ?? nowIso,
              ...(bumpedTicketFromPg?.prepStartedAtIso ? { prepStartedAtIso: bumpedTicketFromPg.prepStartedAtIso } : {}),
              ...(bumpedTicketFromPg?.expoReadyAtIso ? { expoReadyAtIso: bumpedTicketFromPg.expoReadyAtIso } : {}),
              ...(bumpedTicketFromPg?.tableDeliveredAtIso ? { tableDeliveredAtIso: bumpedTicketFromPg.tableDeliveredAtIso } : {}),
            };

        const idx = store.kdsTickets.findIndex(
          (t) =>
            (t.ticketId === ticketId || t.ticketId === ticket.ticketId || `${t.ticketId}-${t.station}` === ticketId) &&
            (!stationFilter || t.station === stationFilter),
        );
        if (idx >= 0) {
          store.kdsTickets[idx] = ticket;
        } else {
          store.kdsTickets.push(ticket);
        }
        const chk = store.openChecks.find((c) => c.checkId === ticket.checkId);
        if (chk) {
          for (const it of chk.items) {
            if (!it.voided && ticket.items.some((ti) => ti.itemId === it.lineId)) {
              it.fireStatus = nextStatus;
            }
          }
        }
        store.tickets = store.kdsTickets;
        store.revision = nextRevision;

        await emitCrossAppBridgeEvent('KDS_TICKET_BUMPED', {
          ticketId: ticket.ticketId,
          checkId: ticket.checkId,
          station: ticket.station,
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

      // 7b. KDS Recall Ticket API (Sprint 05 Step 5.5 + W6-3.2: station-scoped match)
      if (pathname === '/api/kds/recall-ticket' && method === 'POST') {
        const body = await parseRequestBody(req);
        const store = getLivePosKdsStore(tenantId);
        const ticketId = String(body['ticketId'] || '').trim();
        const stationFilter =
          typeof body['station'] === 'string' && body['station'].trim()
            ? body['station'].trim().slice(0, 24)
            : null;
        if (!ticketId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'MISSING_TICKET_ID' }));
          return;
        }
        const nowIso = new Date().toISOString();
        let recalledCount = 1;
        if (pgDriver) {
          const tenantUuid = requirePosTenantUuid(tenantId);
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const kdsLineUuid = toDeterministicUuid(`kds_line:${tenantUuid}`, ticketId);
            const recRes = await client.query<{ recall_count: number }>(
              `UPDATE public.pos_kds_ticket_state
                  SET kds_status = 'IN_PREP',
                      recalled_at = now(),
                      recall_count = COALESCE(recall_count, 0) + 1
                WHERE tenant_id = $1::uuid
                  AND (ticket_code = $2 OR ticket_code || '-' || kds_station_code = $2 OR check_line_id = $3::uuid)
                  AND ($4::varchar IS NULL OR kds_station_code = $4::varchar)
                RETURNING recall_count`,
              [tenantUuid, ticketId, kdsLineUuid, stationFilter],
            );
            if (recRes.rowCount === 0) {
              const err = new Error(`KDS_TICKET_NOT_FOUND: Ticket ${ticketId} not found in PostgreSQL.`) as Error & {
                statusCode?: number;
                code?: string;
              };
              err.statusCode = 404;
              err.code = 'KDS_TICKET_NOT_FOUND';
              throw err;
            }
            recalledCount = recRes.rows[0]?.recall_count ?? 1;
          });
        }
        const existingTicket = store.kdsTickets.find((t) => t.ticketId === ticketId);
        if (existingTicket) {
          existingTicket.status = 'IN_PREP';
          existingTicket.recalledAtIso = nowIso;
          existingTicket.recallCount = recalledCount;
          const chk = store.openChecks.find((c) => c.checkId === existingTicket.checkId);
          if (chk) {
            for (const it of chk.items) {
              if (!it.voided && existingTicket.items.some((ti) => ti.itemId === it.lineId)) {
                it.fireStatus = 'IN_PREP';
              }
            }
          }
        }
        store.revision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            ticketId,
            status: 'IN_PREP',
            recallCount: recalledCount,
            recalledAtIso: nowIso,
            ticket: existingTicket ?? null,
            revision: store.revision,
          }),
        );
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
        const portalBase = (
          process.env['PANOPTESH_PORTAL_URL'] ??
          (process.env['VERCEL'] ? '' : 'http://127.0.0.1:4100')
        ).replace(/\/$/, '');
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
          serverNowIso: new Date().toISOString(),
        });

        const bumpFormsHtml = `
          <div class="rpc-form-card">
            <h4>BUMP KDS TICKET</h4>
            <form action="/api/kds/bump-ticket" method="POST" data-rpc-form="true" data-screen-code="FNB-01">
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
        const liveMenuTiles = (store.livePgMenuItems ?? []).map((m) => {
          const taxCode = String(m.tax_type_code || '').toUpperCase();
          const isAlcoholTile =
            m.is_alcoholic_beverage === true ||
            taxCode === 'KDV_ALCOHOL_GENERAL' ||
            taxCode === 'KDV_20';
          const resolvedKdvPercent: 0 | 1 | 10 | 20 = isAlcoholTile
            ? 20
            : taxCode === 'KDV_STAPLE_1' || taxCode === 'KDV_1'
              ? 1
              : 10;
          return {
            code: m.plu_code,
            name: m.item_name_tr,
            category: (m.kds_station_code === 'COLD_BAR' || m.kds_station_code === 'BAR'
              ? 'Thermal Detox & Spa'
              : m.kds_station_code === 'PASTRY'
                ? 'Desserts & Tea'
                : 'Anatolian Grill') as 'Anatolian Grill' | 'Thermal Detox & Spa' | 'Desserts & Tea',
            priceTry: Number(m.sale_price_try || 0).toFixed(2),
            kdvPercent: resolvedKdvPercent,
            isAlcoholic: isAlcoholTile,
            courseNumber: 1 as 1 | 2 | 3,
            station: m.kds_station_code || 'HOT_LINE',
          };
        });
        const requestedCheckId = parsedUrl.searchParams.get('checkId')?.trim() || '';
        const orderedChecks = requestedCheckId
          ? [
              ...store.openChecks.filter((c) => c.checkId === requestedCheckId),
              ...store.openChecks.filter((c) => c.checkId !== requestedCheckId),
            ]
          : store.openChecks;
        const posVNode = h(TouchPosTerminalScreen, {
          terminalId: configuredTerminalId || parsedUrl.searchParams.get('terminalId')?.trim() || '',
          tenantId,
          liveState: { ...store, openChecks: orderedChecks, checks: orderedChecks },
          menuItems: liveMenuTiles,
        });

        const posFormsHtml = `
          <div class="rpc-form-card">
            <h4>Open / Update Check</h4>
            <form action="/api/pos/open-check" method="POST" data-rpc-form="true" data-screen-code="FNB-01">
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
            <form action="/api/pos/fire-course" method="POST" data-rpc-form="true" data-screen-code="FNB-01">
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
            <form action="/api/pos/settle-check" method="POST" data-rpc-form="true" data-screen-code="FNB-01">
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
      const ctxStatus = resolveTenantContextErrorHttpStatus(err);
      if (ctxStatus !== null) {
        const safe = toClientSafeError(err, 'TENANT_CONTEXT_ERROR');
        res.writeHead(ctxStatus, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      const typedErr = err as { statusCode?: number; code?: string };
      if (typeof typedErr?.statusCode === 'number' && typedErr.statusCode >= 400 && typedErr.statusCode < 500) {
        res.writeHead(typedErr.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: false,
            error: typedErr.code ?? 'REQUEST_REJECTED',
            message,
          }),
        );
        return;
      }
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
