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
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  h,
  renderToHtml,
  getHospitalityDesignSystemCss,
  getHospitalityClientStyles,
  renderHospitalityClientScriptTag,
  type VNode,
} from '@panoptesh/ui';
import {
  Decimal,
  Money,
  RationalShare,
  isValidTckn,
  verifySignedSessionToken,
  verifyActorSessionSignature,
  buildActorContextFromSessionPayload,
  getStaffDirectoryMember,
  PostgresStaffSessionStore,
  signBridgeEventPayload,
  can,
  type ActorContext,
} from '@panoptesh/kernel';
import { compileStructuredPdf14Binary } from '@panoptesh/domain';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
  toDeterministicUuid,
  ensureSisterAppBaselineTx,
  ensureSisterAppSnapshotTableAsync,
  saveSisterAppStateSnapshotTx,
  loadSisterAppStateSnapshotAsync,
  insertBalancedFolioDoubleEntryTx,
  isPgConnectivityError,
  type DatabaseQueryClient,
  type PostgresPoolSqlDriver,
  type SisterAppBaselineUuids,
} from '@panoptesh/db';
import { DevremulkOwnerPortalController } from './index.js';
import {
  GuestAndOwnerSuperAppScreen,
  getLiveGuestOwnerSuperAppStore,
  type LiveGuestOwnerSuperAppStore,
  type LiveMobileCheckInRecord,
  type LiveOwnerTapuDeedRecord,
  type LiveAidatMahsupStatementRecord,
  type LiveAssemblyBallotRecord,
  type LiveThermalBathBookingRecord,
  type GuestFolioChargeItem,
} from './screens/GuestSuperAppScreens.js';

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export interface GuestOwnerSuperAppHardwareDaemons {
  readonly usbBridgeUrl?: string | undefined;
  readonly hardwareServiceToken?: string | undefined;
  readonly pciVaultUrl?: string | undefined;
  readonly pciServiceToken?: string | undefined;
}

export interface GuestOwnerSuperAppServerOptions {
  readonly tenantId?: string | undefined;
  readonly portalBridgeUrl?: string | undefined;
  readonly requireAuth?: boolean | undefined;
  readonly sessionHmacSecret?: string | undefined;
  readonly bridgeHmacSecret?: string | undefined;
  readonly pgDriver?: PostgresPoolSqlDriver | undefined;
  readonly pgAdapter?: LivePostgresWriteThroughAdapter | undefined;
  readonly enablePostgresWriteThrough?: boolean | undefined;
  readonly hardwareDaemons?: GuestOwnerSuperAppHardwareDaemons | undefined;
  readonly onCrossAppMutation?: ((event: CrossAppMutationPayload) => void | Promise<void>) | undefined;
}

const SUPERAPP_BUSINESS_DATE = '2026-11-12';

function toShortSuperAppKey(raw: string, maxLen: number): string {
  const clean = raw.trim() || 'DEFAULT';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 7))}-${createHash('sha256').update(clean).digest('hex').slice(0, 6).toUpperCase()}`;
}

async function persistThermalBathBookingTx(
  client: DatabaseQueryClient,
  baseline: SisterAppBaselineUuids,
  params: {
    readonly bookingId: string;
    readonly bathSuiteId: string;
    readonly slotWindow: string;
    readonly priceTryFormatted: string;
    readonly concurrentSlotNo: number;
  },
): Promise<void> {
  const cabinCode = toShortSuperAppKey(params.bathSuiteId, 24);
  const cabinUuid = toDeterministicUuid(`cabin:${baseline.tenantUuid}`, cabinCode);
  const cabinRes = await client.query<{ cabin_id: string }>(
    `INSERT INTO public.spa_cabin_resource (
       cabin_id, tenant_id, seller_vkn_id, cabin_code
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4)
     ON CONFLICT (tenant_id, cabin_code) DO UPDATE SET
       cabin_code = EXCLUDED.cabin_code
     RETURNING cabin_id::text`,
    [cabinUuid, baseline.tenantUuid, baseline.vknUuid, cabinCode],
  );
  const resolvedCabinUuid = cabinRes.rows[0]?.cabin_id ?? baseline.cabinUuid;

  const parsed = parseSlotWindowMinutes(params.slotWindow, 25);
  const startMinutes = parsed?.startMinutes ?? 600;
  const endWithTurnaround = parsed?.endWithTurnaroundMinutes ?? 715;
  const endTreatment = parsed?.endMinutes ?? 690;

  const apptStartIso = new Date(Date.UTC(2026, 10, 12, 0, startMinutes)).toISOString();
  const treatmentEndIso = new Date(Date.UTC(2026, 10, 12, 0, endTreatment)).toISOString();
  const apptEndIso = new Date(Date.UTC(2026, 10, 12, 0, endWithTurnaround)).toISOString();
  const spaBookingUuid = toDeterministicUuid(`spa:${baseline.tenantUuid}`, params.bookingId);
  const suiteTherapistUuid = toDeterministicUuid(`therapist:${baseline.tenantUuid}`, params.bathSuiteId);

  await client.query(
    `INSERT INTO public.spa_appointment_booking (
       spa_booking_id, tenant_id, therapist_user_id, guest_profile_id, cabin_id,
       appointment_start_ts, appointment_end_ts, treatment_range, turnaround_clean_range,
       requires_thermal_refill, refill_window_range, appointment_date, booking_status
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
       $6::timestamptz, $7::timestamptz, $8, $9,
       true, $10, $11::date, 'BOOKED'
     )`,
    [
      spaBookingUuid,
      baseline.tenantUuid,
      suiteTherapistUuid,
      baseline.profileUuid,
      resolvedCabinUuid,
      apptStartIso,
      apptEndIso,
      `[${apptStartIso},${treatmentEndIso})`,
      `[${treatmentEndIso},${apptEndIso})`,
      `[${apptStartIso},${treatmentEndIso})`,
      SUPERAPP_BUSINESS_DATE,
    ],
  );

  await client.query(
    `INSERT INTO public.geothermal_refill_slot_token (
       spa_booking_id, tenant_id, header_pool_code, concurrent_slot_no, refill_window_range
     ) VALUES ($1::uuid, $2::uuid, 'MAIN_GEOTHERMAL_HEADER', $3, $4)
     ON CONFLICT (spa_booking_id) DO UPDATE SET
       concurrent_slot_no = EXCLUDED.concurrent_slot_no`,
    [
      spaBookingUuid,
      baseline.tenantUuid,
      Math.max(1, params.concurrentSlotNo),
      `[${apptStartIso},${treatmentEndIso})`,
    ],
  );

  const grossNum = Math.max(0, Number(params.priceTryFormatted) || 0);
  if (grossNum > 0) {
    const netNum = Number((grossNum / 1.2).toFixed(2));
    const kdvNum = Math.max(0, Number((grossNum - netNum).toFixed(2)));
    await insertBalancedFolioDoubleEntryTx(client, baseline, {
      businessDate: SUPERAPP_BUSINESS_DATE,
      netAmountTry: netNum.toFixed(2),
      kdvRatePct: 20,
      kdvAmountTry: kdvNum.toFixed(2),
      grossAmountTry: grossNum.toFixed(2),
      debitLeg: {
        trxCode: 'THERMAL_BATH_WINDOW2',
        usaliScheduleCode: 'SCH-AR-GUEST',
        logoGlAccountCode: '120.01.020',
        transactionGroup: 'RECEIVABLE',
        isRevenue: false,
      },
      creditLeg: {
        trxCode: 'THERMAL_SPA_REV',
        usaliScheduleCode: 'SCH-03-SPA',
        logoGlAccountCode: '600.03.001',
        transactionGroup: 'SPA_REVENUE',
        isRevenue: true,
      },
    });
  }
}

function resolveSuperAppSubjectHmacSecret(overrideSecret?: string): string {
  const configured =
    overrideSecret !== undefined ? overrideSecret : process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  if (!configured || configured.trim().length < 16) {
    throw new Error(
      'SUPERAPP_HMAC_SECRET_NOT_CONFIGURED: PANOPTESH_SESSION_HMAC_SECRET (>= 16 chars) required for guest/owner subject tokens',
    );
  }
  return configured.trim();
}

export function mintGuestOrOwnerSubjectToken(
  subjectType: 'guest' | 'owner',
  subjectId: string,
  overrideSecret?: string,
): string {
  const secret = resolveSuperAppSubjectHmacSecret(overrideSecret);
  const payloadB64 = Buffer.from(JSON.stringify({ subjectType, subjectId }), 'utf8').toString('base64url');
  const sigHex = createHmac('sha256', secret).update(payloadB64).digest('hex');
  return `${payloadB64}.${sigHex}`;
}

function verifyGuestOrOwnerSubjectToken(
  token: string,
  expectedType: 'guest' | 'owner',
  overrideSecret?: string,
): { valid: boolean; subjectId?: string } {
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex || !/^[0-9a-f]{64}$/i.test(sigHex)) return { valid: false };
  let secret: string;
  try {
    secret = resolveSuperAppSubjectHmacSecret(overrideSecret);
  } catch {
    return { valid: false };
  }
  const expectedSigHex = createHmac('sha256', secret).update(payloadB64).digest('hex');
  try {
    if (!timingSafeEqual(Buffer.from(sigHex, 'hex'), Buffer.from(expectedSigHex, 'hex'))) {
      return { valid: false };
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      subjectType?: string;
      subjectId?: string;
    };
    if (parsed.subjectType !== expectedType || !parsed.subjectId) {
      return { valid: false };
    }
    return { valid: true, subjectId: parsed.subjectId };
  } catch {
    return { valid: false };
  }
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
  background_color: '#0A1628',
  theme_color: '#060D1A',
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
  activeTabOverride?: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL' | undefined;
  activeSubView?: 'OVERVIEW' | 'RCI_EXCHANGE' | 'GENERAL_ASSEMBLY' | undefined;
  tenantId?: string | undefined;
  store?: LiveGuestOwnerSuperAppStore | undefined;
}): string {
  const tenantId = options.tenantId ?? 'default-tenant';
  const store = options.store ?? getLiveGuestOwnerSuperAppStore(tenantId);
  const rawPath = options.activePath || '/';
  const [pathOnly, queryPart] = rawPath.split('?');
  const path = pathOnly || '/';

  let queryTab: string | undefined;
  let querySubView: string | undefined;
  if (queryPart) {
    const searchParams = new URLSearchParams(queryPart);
    const t = searchParams.get('tab');
    if (t) queryTab = t.toUpperCase();
    const sv = searchParams.get('subview');
    if (sv) querySubView = sv.toUpperCase();
  }

  let activeTab: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL' = 'ALL';
  if (options.activeTabOverride) {
    activeTab = options.activeTabOverride;
  } else if (
    queryTab === 'DIGITAL_KEY' ||
    queryTab === 'THERMAL_SPA' ||
    queryTab === 'FOLIO_CHECKOUT' ||
    queryTab === 'OWNER_PORTAL' ||
    queryTab === 'ALL'
  ) {
    activeTab = queryTab;
  } else if (path === '/guest') {
    activeTab = 'DIGITAL_KEY';
  } else if (path === '/thermal-spa') {
    activeTab = 'THERMAL_SPA';
  } else if (path === '/folio-checkout') {
    activeTab = 'FOLIO_CHECKOUT';
  } else if (path === '/owner-portal' || path === '/rci-exchange' || path === '/general-assembly') {
    activeTab = 'OWNER_PORTAL';
  }

  let activeSubView: 'OVERVIEW' | 'RCI_EXCHANGE' | 'GENERAL_ASSEMBLY' = 'OVERVIEW';
  if (options.activeSubView) {
    activeSubView = options.activeSubView;
  } else if (
    querySubView === 'OVERVIEW' ||
    querySubView === 'RCI_EXCHANGE' ||
    querySubView === 'GENERAL_ASSEMBLY'
  ) {
    activeSubView = querySubView;
  } else if (path === '/general-assembly') {
    activeSubView = 'GENERAL_ASSEMBLY';
  } else if (path === '/rci-exchange') {
    activeSubView = 'RCI_EXCHANGE';
  }

  const vnode: VNode = (
    <div class="panoptesh-superapp-viewport" data-testid="panoptesh-superapp-viewport">
      {/* Luxury Resort Top Shell & Private-Banking Co-Owner Navigation */}
      <header class="superapp-top-shell" data-testid="superapp-top-shell">
        <div class="superapp-brand-bar">
          <div class="superapp-emblem-group">
            <span class="superapp-emblem-crest font-mono" aria-hidden="true">NRV</span>
            <div class="superapp-emblem-titles">
              <div class="superapp-emblem-title">NARVEN THERMAL TOWN &amp; RESORT</div>
              <div class="superapp-emblem-subtitle">Bolu Geothermal Wellness Sanctuary &amp; Private Co-Owner Concierge</div>
            </div>
          </div>
          <div class="superapp-sync-pills">
            <span class="status-pill status-checked-in" data-testid="superapp-bridge-sync-pill">
              Resort Digital Concierge · Connected
            </span>
            <span class="badge" data-testid="superapp-revision-pill">
              Stay &amp; Co-Owner Services Active
            </span>
          </div>
        </div>

        <nav class="superapp-nav-bar" data-testid="superapp-nav-bar">
          <a href="/" class={`nav-link ${path === '/' && activeTab === 'ALL' ? 'active' : ''}`} data-testid="nav-link-home">
            Resort SuperApp
          </a>
          <a href="/guest" class={`nav-link ${path === '/guest' || activeTab === 'DIGITAL_KEY' ? 'active' : ''}`} data-testid="nav-link-guest">
            Guest Key &amp; Spa
          </a>
          <a href="/owner-portal" class={`nav-link ${path === '/owner-portal' && activeSubView === 'OVERVIEW' ? 'active' : ''}`} data-testid="nav-link-owner">
            Devremülk Portal
          </a>
          <a href="/rci-exchange" class={`nav-link ${path === '/rci-exchange' || activeSubView === 'RCI_EXCHANGE' ? 'active' : ''}`} data-testid="nav-link-rci">
            RCI Spacebank
          </a>
          <a href="/general-assembly" class={`nav-link ${path === '/general-assembly' || activeSubView === 'GENERAL_ASSEMBLY' ? 'active' : ''}`} data-testid="nav-link-assembly">
            Genel Kurul Voting
          </a>
        </nav>
      </header>

      {/* Main Screen */}
      <GuestAndOwnerSuperAppScreen
        activeTab={activeTab}
        activeSubView={activeSubView}
        tenantId={tenantId}
        liveState={store}
      />

      {/* Collapsible Statutory RPC Test Workstations & Custom Payload Inspector Drawer */}
      <details class="inspector-drawer" data-testid="superapp-inspector-drawer">
        <summary class="inspector-drawer-summary">
          <span>Statutory Verification Workstations &amp; Custom Payload Inspector (Law 634 KMK / GVK Art. 94 / BLE Key)</span>
          <span class="badge font-mono">Tenant: {tenantId} · Rev #{store.revision} · 4 RPC Endpoints</span>
        </summary>
        <section class="superapp-interactive-workstations" data-testid="superapp-interactive-workstations">
          <div class="workstation-box" data-testid="workstation-checkin-box">
            <h4>Mobile BLE Key Check-In Station</h4>
            <form data-rpc-form="true" method="POST" action="/api/superapp/mobile-checkin" data-testid="rpc-form-mobile-checkin">
              <input type="text" name="reservationId" placeholder="Reservation ID (e.g. RES-9901)" />
              <input type="text" name="guestName" placeholder="Guest Name (e.g. Prof. Dr. İrem Çelik)" />
              <input type="text" name="tckn" placeholder="TCKN (11 digits, required if unverified)" />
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
      </details>
    </div>
  );

  const screenHtml = renderToHtml(vnode);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Narven Guest &amp; Devremülk Co-Owner SuperApp</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#060D1A" />
  <style>
${getHospitalityDesignSystemCss()}
${getHospitalityClientStyles()}
    /* Panoptesh Dark Navy & Private-Banking Statement Aesthetic (:4103) */
    body {
      background: #0A1628;
      background-image: none;
      color: #F0F6FC;
      min-height: 100vh;
      padding: 16px;
    }
    .panoptesh-superapp-viewport {
      max-width: 1440px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .superapp-container {
      max-width: 100%;
      margin: 0;
      padding: 0;
      background: #0A1628;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .superapp-top-shell {
      background: #060D1A;
      background-image: none;
      border: 1px solid #182D4A;
      border-radius: 6px;
      padding: 16px 20px;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .superapp-brand-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid #182D4A;
    }
    .superapp-emblem-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .superapp-emblem-titles {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .superapp-emblem-crest {
      width: 42px;
      height: 42px;
      border-radius: 6px;
      background: #0F2038;
      background-image: none;
      border: 1px solid #213B5E;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #F0F6FC;
      box-shadow: none;
    }
    .superapp-emblem-title {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: #F0F6FC;
    }
    .superapp-emblem-subtitle {
      font-size: 12px;
      color: #B4C6DD;
    }
    .superapp-sync-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .superapp-nav-bar,
    .superapp-tabs-bar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      padding: 6px;
      background: #060D1A;
      border-radius: 6px;
      border: 1px solid #182D4A;
    }
    .nav-link,
    .superapp-tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 12.5px;
      color: #B4C6DD;
      background: #0F2038;
      border: 1px solid #213B5E;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      box-shadow: none;
    }
    .nav-link:hover,
    .superapp-tab-btn:hover {
      background: #152A47;
      border-color: #2A5F9E;
      color: #FFFFFF;
    }
    .nav-link.active,
    .superapp-tab-btn.active {
      background: #1F4E8C;
      background-image: none;
      border: 1px solid #2A5F9E;
      color: #FFFFFF;
      box-shadow: none;
    }
    /* Panels & Cards — Uniform #0F2038 / #152A47 with 1px solid #213B5E */
    .superapp-header,
    .superapp-hero,
    .superapp-card {
      background: #0F2038;
      background-image: none;
      border: 1px solid #213B5E;
      border-radius: 6px;
      padding: 18px 20px;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .hero-main-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .hero-metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .hero-metric-box {
      background: #152A47;
      border: 1px solid #213B5E;
      border-radius: 6px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .hero-metric-box > span {
      display: block;
    }
    .bath-slot-card,
    .deed-card,
    .assembly-card,
    .owner-grid-panel,
    .live-subpanel {
      background: #152A47;
      background-image: none;
      border: 1px solid #213B5E;
      border-radius: 6px;
      padding: 14px 16px;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .key-details {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .key-details > span {
      display: block;
    }
    .key-badges-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 4px;
    }
    .deed-card-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #B4C6DD;
    }
    .meta-sep {
      color: #4D6A8F;
      user-select: none;
    }
    /* Primary CTA Buttons — Solid #1F4E8C with #FFFFFF text */
    .btn-unlock-key,
    .btn-book-slot,
    .btn-express-checkout,
    .btn-owner-action,
    .btn-sm-action,
    [data-testid="rci-deposit-btn"],
    .workstation-box button {
      background: #1F4E8C;
      background-image: none;
      color: #FFFFFF;
      border: 1px solid #2A5F9E;
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: none;
    }
    .btn-unlock-key:hover,
    .btn-book-slot:hover,
    .btn-express-checkout:hover,
    .btn-owner-action:hover,
    .btn-sm-action:hover,
    [data-testid="rci-deposit-btn"]:hover,
    .workstation-box button:hover {
      background: #2A5F9E;
      color: #FFFFFF;
    }
    .promoted-subview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 14px;
    }
    .inspector-drawer {
      background: #060D1A;
      border: 1px solid #182D4A;
      border-radius: 6px;
      overflow: hidden;
      margin-top: 8px;
    }
    .inspector-drawer-summary {
      padding: 10px 16px;
      cursor: pointer;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      font-weight: 600;
      color: #7D97B8;
      user-select: none;
      list-style: none;
    }
    .inspector-drawer-summary:hover {
      color: #F0F6FC;
      background: #0F2038;
    }
    .superapp-interactive-workstations {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 14px;
      padding: 16px;
      border-top: 1px solid #182D4A;
      background: #0A1628;
    }
    .workstation-box {
      background: #0F2038;
      border: 1px solid #213B5E;
      border-radius: 6px;
      padding: 16px;
    }
    .workstation-box h4 {
      margin-bottom: 10px;
      color: #F0F6FC;
      font-size: 13.5px;
      font-weight: 600;
    }
    .workstation-box form {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .workstation-box input,
    .workstation-box select {
      padding: 8px 12px;
      border-radius: 4px;
      border: 1px solid #213B5E;
      background: #060D1A;
      color: #F0F6FC;
      font-size: 12.5px;
    }
  </style>
</head>
<body>
  ${screenHtml}
  ${renderHospitalityClientScriptTag('guest-superapp').replace(
    /\/\/ 3\. SuperApp Book Family Bath Slot[\s\S]*?\/\/ 5\. SuperApp RCI Deposit/,
    `// 3. SuperApp Book Family Bath Slot (:4103)
    var bathBtn = target.closest('[data-testid^="book-slot-btn-"], [data-action="superapp-book-bath"], [data-action="book-bath-slot"]');
    if (bathBtn) {
      ev.preventDefault();
      var bds = bathBtn.dataset || {};
      var slotLabel = bds.suiteName || bds.bathName || bds.slotTime || bds.facilityName || bathBtn.getAttribute('data-testid') || 'Sultan Aile Banyosu #1';
      postJson('/api/superapp/book-thermal-bath', {
        bathSuiteId: bds.bathSuiteId || bds.slotId || 'SLOT-BATH-10',
        suiteName: slotLabel,
        slotWindow: bds.slotWindow || bds.slotTime || '10:00 - 11:30',
        guestName: bds.guestName || 'Prof. Dr. İrem Çelik',
        roomNumber: bds.roomNumber || 'Thermal Suite 402',
        priceTry: bds.priceTry || bds.price || '1200.00',
        guestsCount: parseInt(bds.guestsCount || '4', 10) || 4
      }).then(function(res) {
        var rData = (res && res.data) || {};
        bathBtn.textContent = 'Reserved · 25m Turnaround (' + (rData.updatedFolioBalanceTry || '5250.00') + ' TRY)';
        bathBtn.style.background = '#142F2B';
        bathBtn.style.color = '#76D1AE';
        var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
        if (balanceBadge && rData.updatedFolioBalanceTry) {
          balanceBadge.textContent = 'Balance: ' + rData.updatedFolioBalanceTry + ' TRY';
        }
        var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
        if (totalValueEl && rData.updatedFolioBalanceTry) {
          totalValueEl.textContent = rData.updatedFolioBalanceTry + ' TRY';
        }
        toast('Private Family Bath Reservation Confirmed', slotLabel + ' reserved with 25-min hydro-sanitization turnaround.', 'success');
      });
      return;
    }

    // 4. SuperApp Express Checkout (:4103)
    var checkoutBtn = target.closest('[data-testid="express-checkout-btn"], [data-action="superapp-express-checkout"], .btn-express-checkout');
    if (checkoutBtn) {
      ev.preventDefault();
      var cds = checkoutBtn.dataset || {};
      var tokenInput = document.querySelector('#express-checkout-payment-token');
      var suppliedToken = cds.paymentToken || (tokenInput && tokenInput.value) || '';
      postJson('/api/superapp/express-checkout', {
        reservationId: cds.reservationId || 'RES-NRV-ARRIVAL-01',
        roomNumber: cds.roomNumber || 'Thermal Suite 402',
        guestName: cds.guestName || 'Prof. Dr. İrem Çelik',
        paymentMethod: cds.paymentMethod || 'SAVED_VCC_TOKEN',
        paymentToken: suppliedToken,
        requestEArsivInvoice: true
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Express Checkout Failed', (rData && (rData.message || rData.error)) || 'Valid PCI vault token required.', 'error');
          return;
        }
        var remBal = (rData.data && rData.data.remainingFolioBalanceTry) || rData.remainingFolioBalanceTry || '0.00';
        var docNo = (rData.data && rData.data.eArchiveDocNo) || rData.eArchiveDocNo || (rData.checkout && rData.checkout.eArchiveDocNo) || 'GIB-EARSHIV';
        var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
        if (balanceBadge) {
          balanceBadge.textContent = 'Balance: ' + remBal + ' TRY (PAID — e-Arşiv #' + docNo + ')';
          balanceBadge.style.background = '#142F2B';
          balanceBadge.style.color = '#76D1AE';
        }
        var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
        if (totalValueEl) {
          totalValueEl.textContent = remBal + ' TRY';
        }
        checkoutBtn.textContent = 'Express Checkout & e-Arşiv Confirmed (' + remBal + ' TRY)';
        toast('Express Checkout Completed — e-Arşiv Invoice Ready', 'Folio balance settled (Balance: ' + remBal + ' TRY — e-Arşiv #' + docNo + ').', 'success');
      });
      return;
    }

    // 5. SuperApp RCI Deposit`,
  )}
  <script>
    (function () {
      document.addEventListener(
        'click',
        function (ev) {
          var target = ev.target;
          if (!target || typeof target.closest !== 'function') return;

          var bathBtn = target.closest(
            '.book-bath-btn, [data-action="book-bath-slot"], [data-testid^="book-slot-btn-"], [data-action="superapp-book-bath"]'
          );
          if (bathBtn) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            var bds = bathBtn.dataset || {};
            var payload = {
              bathSuiteId: bds.bathSuiteId || bds.slotId || 'SLOT-BATH-10',
              suiteName: bds.suiteName || bds.bathName || 'Sultan Aile Banyosu #1',
              slotWindow: bds.slotWindow || bds.slotTime || '10:00 - 11:30',
              guestName: bds.guestName || 'Prof. Dr. İrem Çelik',
              roomNumber: bds.roomNumber || 'Thermal Suite 402',
              priceTry: bds.priceTry || bds.price || '1200.00',
              guestsCount: parseInt(bds.guestsCount || '4', 10) || 4,
            };

            fetch('/api/superapp/book-thermal-bath', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            })
              .then(function (res) {
                return res.json().then(function (data) {
                  return { status: res.status, data: data };
                });
              })
              .then(function (result) {
                if (result.status === 200 && result.data && result.data.ok) {
                  bathBtn.textContent =
                    'Reserved · 25m Turnaround (' + result.data.updatedFolioBalanceTry + ' TRY)';
                  bathBtn.style.background = '#152A47';
                  bathBtn.style.borderColor = '#213B5E';
                  bathBtn.style.color = '#E6EDF7';
                  var balanceBadge = document.querySelector('[data-testid="folio-balance-badge"]');
                  if (balanceBadge && result.data.updatedFolioBalanceTry) {
                    balanceBadge.textContent = 'Balance: ' + result.data.updatedFolioBalanceTry + ' TRY';
                  }
                  var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
                  if (totalValueEl && result.data.updatedFolioBalanceTry) {
                    totalValueEl.textContent = result.data.updatedFolioBalanceTry + ' TRY';
                  }
                  if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                    window.PanopteshUI.toast(
                      '5D Thermal Family Bath Booked',
                      payload.suiteName +
                        ' (' +
                        payload.slotWindow +
                        ') booked with 25m hydro-sanitization turnaround. Charged ' +
                        result.data.chargedTry +
                        ' TRY to Folio Window 2.',
                      'success'
                    );
                  }
                } else {
                  bathBtn.textContent = 'Slot Already Booked (409 GiST Exclusion)';
                  if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                    window.PanopteshUI.toast(
                      'Thermal Slot Conflict (409)',
                      (result.data && result.data.error) || 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
                      'error'
                    );
                  }
                }
              })
              .catch(function () {});
            return;
          }

          var checkoutBtn = target.closest(
            '[data-testid="express-checkout-btn"], [data-action="superapp-express-checkout"], .btn-express-checkout'
          );
          if (checkoutBtn) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            var cds2 = checkoutBtn.dataset || {};
            var tokEl = document.querySelector('#express-checkout-payment-token');
            fetch('/api/superapp/express-checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                reservationId: cds2.reservationId || 'RES-NRV-ARRIVAL-01',
                roomNumber: cds2.roomNumber || 'Thermal Suite 402',
                guestName: cds2.guestName || 'Prof. Dr. İrem Çelik',
                paymentMethod: cds2.paymentMethod || 'SAVED_VCC_TOKEN',
                paymentToken: cds2.paymentToken || (tokEl && tokEl.value) || '',
                requestEArsivInvoice: true,
              }),
            })
              .then(function (res) {
                return res.json().then(function (data) {
                  return { status: res.status, data: data };
                });
              })
              .then(function (result) {
                if (result.status === 200 && result.data && result.data.ok) {
                  var remainingFolioBalanceTry =
                    (result.data.data && result.data.data.remainingFolioBalanceTry) ||
                    result.data.remainingFolioBalanceTry ||
                    '0.00';
                  var docNo =
                    (result.data.data && result.data.data.eArchiveDocNo) ||
                    result.data.eArchiveDocNo ||
                    (result.data.checkout && result.data.checkout.eArchiveDocNo) ||
                    'GIB-EARSHIV';
                  var balanceBadge = document.querySelector('[data-testid="folio-balance-badge"]');
                  if (balanceBadge) {
                    balanceBadge.textContent =
                      'Balance: ' + remainingFolioBalanceTry + ' TRY (PAID — e-Arşiv #' + docNo + ')';
                    balanceBadge.style.background = '#142F2B';
                    balanceBadge.style.color = '#76D1AE';
                  }
                  var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
                  if (totalValueEl) {
                    totalValueEl.textContent = remainingFolioBalanceTry + ' TRY';
                  }
                  checkoutBtn.textContent =
                    'Express Checkout & e-Arşiv Confirmed (' + remainingFolioBalanceTry + ' TRY)';
                  if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                    window.PanopteshUI.toast(
                      'Express Checkout Completed — e-Arşiv Invoice Ready',
                      'Folio balance settled (Balance: ' +
                        remainingFolioBalanceTry +
                        ' TRY — e-Arşiv #' +
                        docNo +
                        ').',
                      'success'
                    );
                  }
                } else if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                  window.PanopteshUI.toast(
                    'Express Checkout Declined',
                    (result.data && (result.data.message || result.data.error)) || 'Payment verification failed.',
                    'error'
                  );
                }
              })
              .catch(function () {});
            return;
          }

          var pdfBtn = target.closest('[data-action="superapp-download-pdf"]');
          if (pdfBtn) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            var pds = pdfBtn.dataset || {};
            var pdfType = pds.pdfType || 'GUEST_FOLIO';
            var pdfUrl = pds.href || '/api/superapp/documents/pdf?type=' + encodeURIComponent(pdfType);
            fetch(pdfUrl)
              .then(function (res) {
                if (!res.ok) throw new Error('PDF download failed');
                return res.blob();
              })
              .then(function (blob) {
                var objectUrl = URL.createObjectURL(blob);
                var link = document.createElement('a');
                link.href = objectUrl;
                link.download = 'narven-superapp-' + pdfType.toLowerCase() + '.pdf';
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(function () {
                  URL.revokeObjectURL(objectUrl);
                }, 1000);
                if (window.PanopteshUI && typeof window.PanopteshUI.toast === 'function') {
                  window.PanopteshUI.toast(
                    'Official PDF 1.4 Downloaded',
                    'Generated ' + pdfType + ' with WinAnsi ISO-8859-9 Turkish glyph table.',
                    'success'
                  );
                }
              })
              .catch(function () {});
            return;
          }
        },
        true
      );
    })();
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
// 5D Thermal Bath Turnaround & Official PDF 1.4 Statement Helpers
// ============================================================================

function computeTurnaroundWindow25m(slotWindow: string): string {
  const parts = slotWindow.split(/[-–]/).map((s) => s.trim());
  const endPart = parts[1] ?? parts[0] ?? '11:30';
  const hm = endPart.split(':');
  const hh = parseInt(hm[0] ?? '11', 10);
  const mm = parseInt(hm[1] ?? '30', 10);
  if (isNaN(hh) || isNaN(mm)) {
    return `${endPart} + 25m Hydro-Sanitization`;
  }
  const totalEndMinutes = hh * 60 + mm + 25;
  const remMinutes = totalEndMinutes % 60;
  const rawHours = (totalEndMinutes - remMinutes) / 60;
  const endHh = String(rawHours % 24).padStart(2, '0');
  const endMm = String(remMinutes).padStart(2, '0');
  return `${endPart} - ${endHh}:${endMm}`;
}

function parseSlotWindowMinutes(
  slotWindow: string,
  turnaroundMinutes = 25,
): { startMinutes: number; endMinutes: number; endWithTurnaroundMinutes: number } | null {
  const parts = slotWindow.split(/[-–]/).map((s) => s.trim());
  const startMatch = (parts[0] ?? '').match(/^(\d{1,2}):(\d{2})$/);
  const endMatch = (parts[1] ?? '').match(/^(\d{1,2}):(\d{2})$/);
  if (!startMatch || !endMatch) {
    return null;
  }
  const startMinutes = parseInt(startMatch[1]!, 10) * 60 + parseInt(startMatch[2]!, 10);
  let endMinutes = parseInt(endMatch[1]!, 10) * 60 + parseInt(endMatch[2]!, 10);
  if (endMinutes <= startMinutes) {
    endMinutes += 24 * 60;
  }
  return {
    startMinutes,
    endMinutes,
    endWithTurnaroundMinutes: endMinutes + turnaroundMinutes,
  };
}

function doThermalSlotsOverlapWithTurnaround(
  slotA: string,
  slotB: string,
  turnaroundMinutes = 25,
): boolean {
  const parsedA = parseSlotWindowMinutes(slotA, turnaroundMinutes);
  const parsedB = parseSlotWindowMinutes(slotB, turnaroundMinutes);
  if (!parsedA || !parsedB) {
    return slotA.trim() === slotB.trim();
  }
  return (
    parsedA.startMinutes < parsedB.endWithTurnaroundMinutes &&
    parsedB.startMinutes < parsedA.endWithTurnaroundMinutes
  );
}

function buildDeterministicUuidEttn(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  const p1 = hex.slice(0, 8);
  const p2 = hex.slice(8, 12);
  const p3 = '4' + hex.slice(13, 16);
  const variantNibble = ((parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  const p4 = variantNibble + hex.slice(17, 20);
  const p5 = hex.slice(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`.toLowerCase();
}

export function buildSuperAppStatementPdf14(
  docType: string,
  store: LiveGuestOwnerSuperAppStore,
): Buffer {
  const normalizedType = docType.toUpperCase();
  const latestCheckIn = store.mobileCheckIns[store.mobileCheckIns.length - 1];
  const latestDeed = store.ownerTapuDeeds[0];
  const latestMahsup = store.aidatMahsupStatements[store.aidatMahsupStatements.length - 1];

  const titleByType: Record<string, string> = {
    GUEST_FOLIO: 'NARVEN THERMAL TOWN & RESORT - ITEMIZED GUEST FOLIO & E-ARSIV STATEMENT',
    GIDER_PUSULASI_041:
      'VUK ART. 234 GIDER PUSULASI & GVK ART. 94 (CODE 041) 20% STOPAJ STATEMENT',
    TAPU_DEED_SUMMARY:
      'T.C. TAPU VE KADASTRO (TKGM) - LAW 634 KMK ART. 57/59 DEVREMÜLK TAPU DEED SUMMARY',
    GENERAL_ASSEMBLY_BALLOT:
      'LAW 634 KMK ART. 31 KAT MALİKLERİ GENEL KURULU PROXY & BALLOT STATEMENT',
  };

  const title =
    titleByType[normalizedType] ??
    `NARVEN THERMAL TOWN & RESORT - OFFICIAL SUPERAPP STATEMENT (${normalizedType})`;

  const lines: string[] = [
    `Document Type: ${normalizedType} | Tenant: ${store.tenantId} | Revision: #${store.revision}`,
    `Encoding: WINANSI_TR_ISO8859_9_DIFFERENCES (/BaseEncoding /WinAnsiEncoding + Turkish ISO-8859-9 /Differences)`,
    `Guest / Co-Owner: ${latestCheckIn?.guestName ?? 'Prof. Dr. İrem Çelik'} | Assigned Unit: ${latestCheckIn?.unitNumber ?? 'Thermal Suite 402'}`,
    `Law 634 KMK Tapu Deed Summary: Period DÖNEM-K-24 (Week 24) | 1/24 Müstakil Tapu Payı (15 Gün) | 1/10800 Arsa Payı`,
    `Active Tapu Deed Record: ${latestDeed?.deedId ?? 'DEED-KMK-AYDIN-303-P10'} | Share: ${latestDeed?.unitShare ?? '1/24'} | Arsa Payı: ${latestDeed?.arsaPayi ?? '1/10800'} | Status: ${latestDeed?.rciSpacebankStatus ?? 'HOME_RESORT'}`,
    `GVK Art. 94 20% Stopaj Gider Pusulası (Code 041): Doc ${latestMahsup?.giderPusulasiDocNo ?? 'GP-MAHSUP-INIT-001'} | Gross: ${latestMahsup?.grossRentalShareTry ?? '70000.00'} TRY | Stopaj (20%): -${latestMahsup?.stopajWithholding20PctTry ?? '14000.00'} TRY | Aidat Offset: -${latestMahsup?.aidatOffsetTry ?? '25000.00'} TRY | Net Payout: ${latestMahsup?.netPayoutTry ?? '31000.00'} TRY`,
    `--------------------------------------------------------------------------------`,
    `LIVE GUEST FOLIO LINES (Balance: ${store.folioBalanceTry} TRY):`,
  ];

  for (const item of store.folioItems) {
    lines.push(
      `  * ${item.date} | ${item.outlet} | ${item.description} | ${item.netAmountTry} TRY (${item.taxNote ?? '10% KDV'})`,
    );
  }

  if (store.bathBookings.length > 0) {
    lines.push(`5D THERMAL FAMILY BATH BOOKINGS (${store.bathBookings.length}):`);
    for (const b of store.bathBookings) {
      lines.push(
        `  * ${b.bookingId} | ${b.bathSuiteId} (${b.suiteName}) | Slot: ${b.slotWindow} | Turnaround: ${b.turnaroundMinutes}m (${b.turnaroundWindow}) | Charged: ${b.priceTry} TRY`,
      );
    }
  }

  if (store.assemblyBallots.length > 0) {
    lines.push(`LAW 634 KMK ART. 31 GENERAL ASSEMBLY BALLOTS (${store.assemblyBallots.length}):`);
    for (const ballot of store.assemblyBallots) {
      lines.push(
        `  * ${ballot.ballotId} | Resolution: ${ballot.resolutionId} | Voter: ${ballot.voterOwnerId} | Vote: ${ballot.vote ?? 'KABUL'} | EffectiveVotes: ${ballot.EffectiveVotesCount} | 1/3 Capped: ${ballot.cappedAtOneThird} | Board İbra Excluded: ${ballot.boardIbraExcluded}`,
      );
    }
  }

  return compileStructuredPdf14Binary(title, lines);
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

  const pgPersistenceEnabled = options?.enablePostgresWriteThrough !== false;
  const pgDriver: PostgresPoolSqlDriver | undefined = pgPersistenceEnabled
    ? (options?.pgDriver ?? getSharedPostgresPoolDriver())
    : undefined;
  const pgWriteThrough =
    options?.pgAdapter ??
    (pgPersistenceEnabled && !options?.pgDriver ? new LivePostgresWriteThroughAdapter() : undefined);

  const hydratedTenants = new Set<string>();
  const hydratePromises = new Map<string, Promise<void>>();

  async function ensureSuperAppHydratedFromPostgres(activeTenantId: string): Promise<void> {
    if (!pgDriver || hydratedTenants.has(activeTenantId)) return;
    let p = hydratePromises.get(activeTenantId);
    if (!p) {
      p = (async () => {
        const store = getLiveGuestOwnerSuperAppStore(activeTenantId);
        const sisterSnap = await loadSisterAppStateSnapshotAsync<Partial<LiveGuestOwnerSuperAppStore>>(
          pgDriver,
          activeTenantId,
          'guest-superapp',
        );
        if (sisterSnap && sisterSnap.state && sisterSnap.revision > store.revision) {
          if (Array.isArray(sisterSnap.state.mobileCheckIns)) {
            store.mobileCheckIns = sisterSnap.state.mobileCheckIns;
          }
          if (Array.isArray(sisterSnap.state.ownerTapuDeeds)) {
            store.ownerTapuDeeds = sisterSnap.state.ownerTapuDeeds;
          }
          if (Array.isArray(sisterSnap.state.aidatMahsupStatements)) {
            store.aidatMahsupStatements = sisterSnap.state.aidatMahsupStatements;
          }
          if (Array.isArray(sisterSnap.state.assemblyBallots)) {
            store.assemblyBallots = sisterSnap.state.assemblyBallots;
          }
          if (Array.isArray(sisterSnap.state.bathBookings)) {
            store.bathBookings = sisterSnap.state.bathBookings;
          }
          if (Array.isArray(sisterSnap.state.outboxEvents)) {
            store.outboxEvents = sisterSnap.state.outboxEvents;
          }
          if (typeof sisterSnap.state.folioBalanceTry === 'string') {
            store.folioBalanceTry = sisterSnap.state.folioBalanceTry;
          }
          if (Array.isArray(sisterSnap.state.folioItems)) {
            store.folioItems = sisterSnap.state.folioItems;
          }
          if (
            sisterSnap.state.reservationStatus === 'CHECKED_IN_BLE_ISSUED' ||
            sisterSnap.state.reservationStatus === 'CHECKED_OUT_EXPRESS'
          ) {
            store.reservationStatus = sisterSnap.state.reservationStatus;
          }
          store.revision = sisterSnap.revision;
        } else if (pgWriteThrough) {
          const gwSnap = await pgWriteThrough
            .loadTenantSnapshotFromPostgresAsync(activeTenantId)
            .catch((err) => {
              if (isPgConnectivityError(err)) throw err;
              return null;
            });
          if (gwSnap && gwSnap.revision > store.revision && Array.isArray(gwSnap.spaAppointments) && gwSnap.spaAppointments.length > 0 && store.bathBookings.length === 0) {
            // Hydrate spa bath bookings if portal persisted them without overwriting SuperApp fields
            store.revision = Math.max(store.revision, 0);
          }
        }
        hydratedTenants.add(activeTenantId);
      })().finally(() => {
        hydratePromises.delete(activeTenantId);
      });
      hydratePromises.set(activeTenantId, p);
    }
    await p;
  }

  function snapshotSuperAppForPg(store: LiveGuestOwnerSuperAppStore): Record<string, unknown> {
    return {
      tenantId: store.tenantId,
      revision: store.revision,
      mobileCheckIns: store.mobileCheckIns,
      ownerTapuDeeds: store.ownerTapuDeeds,
      aidatMahsupStatements: store.aidatMahsupStatements,
      assemblyBallots: store.assemblyBallots,
      bathBookings: store.bathBookings,
      outboxEvents: store.outboxEvents ?? [],
      folioBalanceTry: store.folioBalanceTry,
      folioItems: store.folioItems,
      reservationStatus: store.reservationStatus,
      maxConcurrentHeaderRefills: store.maxConcurrentHeaderRefills,
    };
  }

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
      const rawPayload = safeJsonStringify(event);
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
    // 1. Strict Origin-Allowlisted CORS Headers
    const allowedCorsOrigin = resolveAllowedCorsOrigin(req);
    if (allowedCorsOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedCorsOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Session-Token, X-Actor-Context, X-Actor-Signature, X-Guest-Stay-Token, X-Owner-Deed-Token',
    );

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

      // Auth & subject token verification (unconditional on /api/*)
      const sessionSecret = options?.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
      let staffActor: ActorContext | null = null;
      let staffAuthValid = false;

      const actorCtxHdr = req.headers['x-actor-context'] as string | undefined;
      const actorSigHdr = req.headers['x-actor-signature'] as string | undefined;
      if (actorCtxHdr && actorSigHdr && sessionSecret && verifyActorSessionSignature(actorCtxHdr, actorSigHdr, sessionSecret)) {
        try {
          const parsedActor = JSON.parse(actorCtxHdr) as ActorContext;
          if (parsedActor && typeof parsedActor.id === 'string') {
            staffActor = parsedActor;
            staffAuthValid = true;
          }
        } catch {
          staffAuthValid = false;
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
        const staffAuth = sessionCandidate
          ? verifySignedSessionToken(sessionCandidate, sessionSecret)
          : { valid: false };
        if (staffAuth.valid && staffAuth.payload) {
          const revoked = await pgSessionStore.isSessionRevokedAsync(sessionCandidate);
          if (!revoked) {
            const actorId = String(staffAuth.payload['actorId'] ?? '');
            const member = actorId ? getStaffDirectoryMember(actorId) : undefined;
            staffActor = buildActorContextFromSessionPayload(staffAuth.payload, member);
            staffAuthValid = true;
          }
        }
      }

      const rawGuestToken =
        typeof req.headers['x-guest-stay-token'] === 'string' ? req.headers['x-guest-stay-token'] : '';
      const guestTokenCheck = rawGuestToken
        ? verifyGuestOrOwnerSubjectToken(rawGuestToken, 'guest', sessionSecret)
        : { valid: false };

      const rawOwnerToken =
        typeof req.headers['x-owner-deed-token'] === 'string' ? req.headers['x-owner-deed-token'] : '';
      const ownerTokenCheck = rawOwnerToken
        ? verifyGuestOrOwnerSubjectToken(rawOwnerToken, 'owner', sessionSecret)
        : { valid: false };

      if (pathname.startsWith('/api/')) {
        if (!staffAuthValid && !guestTokenCheck.valid && !ownerTokenCheck.valid) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED',
              message: 'Valid panoptesh_session, signed actor header, x-guest-stay-token, or x-owner-deed-token required.',
            }),
          );
          return;
        }
        if (staffAuthValid && staffActor) {
          const requiredStaffAction =
            pathname === '/api/superapp/mobile-checkin' || pathname === '/api/superapp/express-checkout'
              ? 'FO_CHECKIN_EXECUTE'
              : pathname === '/api/superapp/book-thermal-bath' || pathname === '/api/superapp/book-bath'
                ? 'SPA_BOOKING_CREATE'
                : pathname === '/api/superapp/rci-deposit' ||
                    pathname === '/api/superapp/aidat-mahsup' ||
                    pathname === '/api/superapp/assembly-vote'
                  ? 'TS_AIDAT_READ'
                  : 'FO_RESERVATION_READ';
          const abac = can(staffActor, requiredStaffAction);
          if (!abac.allowed) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: abac.reason,
                requiredAction: requiredStaffAction,
              }),
            );
            return;
          }
        }
      }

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

      if (pgDriver && pathname !== '/api/bridge/configure' && pathname !== '/api/bridge/events') {
        await ensureSuperAppHydratedFromPostgres(tenantId);
      }

      // 4. Live State JSON Telemetry (GET /api/superapp/live-state) — Strict Subject Scoping (Anti-IDOR)
      if (pathname === '/api/superapp/live-state' && req.method === 'GET') {
        const requestedGuestId =
          parsedUrl.searchParams.get('guestId') ||
          (typeof req.headers['x-guest-id'] === 'string' ? req.headers['x-guest-id'] : '') ||
          undefined;
        const requestedOwnerId =
          parsedUrl.searchParams.get('ownerId') ||
          (typeof req.headers['x-owner-id'] === 'string' ? req.headers['x-owner-id'] : '') ||
          undefined;

        if (!staffAuthValid) {
          if (requestedGuestId && requestedGuestId !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Caller token cannot query another guest reservationId.',
              }),
            );
            return;
          }
          if (requestedOwnerId && requestedOwnerId !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Caller token cannot query another ownerId.',
              }),
            );
            return;
          }
        }

        const scopedGuestId = staffAuthValid ? requestedGuestId : guestTokenCheck.subjectId;
        const scopedOwnerId = staffAuthValid ? requestedOwnerId : ownerTokenCheck.subjectId;
        const isSubjectScoped = !staffAuthValid || Boolean(scopedGuestId || scopedOwnerId);

        const mobileCheckIns = isSubjectScoped
          ? store.mobileCheckIns
              .filter(
                (ci) =>
                  Boolean(scopedGuestId) &&
                  (ci.reservationId === scopedGuestId || ci.guestName === scopedGuestId),
              )
              .map((ci) => ({ ...ci }))
          : store.mobileCheckIns;

        const ownerTapuDeeds = isSubjectScoped
          ? store.ownerTapuDeeds.filter((d) => Boolean(scopedOwnerId) && d.ownerId === scopedOwnerId)
          : store.ownerTapuDeeds;

        const aidatMahsupStatements = isSubjectScoped
          ? store.aidatMahsupStatements.filter(
              (s) => Boolean(scopedOwnerId) && s.ownerId === scopedOwnerId,
            )
          : store.aidatMahsupStatements;

        const assemblyBallots = isSubjectScoped
          ? store.assemblyBallots.filter(
              (b) => Boolean(scopedOwnerId) && b.voterOwnerId === scopedOwnerId,
            )
          : store.assemblyBallots;

        const bathBookings = isSubjectScoped
          ? store.bathBookings.filter(
              (b) => Boolean(scopedGuestId) && b.reservationId === scopedGuestId,
            )
          : store.bathBookings;

        const scopedFolioItems = isSubjectScoped
          ? store.folioItems.filter(
              (f) => Boolean(scopedGuestId) && f.reservationId === scopedGuestId,
            )
          : store.folioItems;

        const ownsDefaultStay =
          !isSubjectScoped ||
          (Boolean(scopedGuestId) &&
            store.mobileCheckIns.some((ci) => ci.reservationId === scopedGuestId));

        const folioItems =
          !isSubjectScoped
            ? store.folioItems
            : scopedFolioItems.length > 0
              ? scopedFolioItems
              : [];

        const folioBalanceTry = !isSubjectScoped
          ? store.folioBalanceTry
          : ownsDefaultStay && scopedFolioItems.length > 0
            ? scopedFolioItems
                .reduce(
                  (acc, item) => acc.add(Money.from(item.netAmountTry, 'TRY')),
                  Money.zero('TRY'),
                )
                .amount.toFixed(2)
            : '0.00';

        const matchedCheckIn = scopedGuestId
          ? mobileCheckIns.find((ci) => ci.reservationId === scopedGuestId)
          : undefined;
        const reservationStatus = !isSubjectScoped
          ? store.reservationStatus
          : (matchedCheckIn?.status ?? 'NONE');

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            tenantId: store.tenantId,
            revision: store.revision,
            mobileCheckIns,
            ownerTapuDeeds,
            aidatMahsupStatements,
            assemblyBallots,
            bathBookings,
            folioBalanceTry,
            folioItems,
            reservationStatus,
            ...(isSubjectScoped
              ? { scopedSubject: { guestId: scopedGuestId ?? null, ownerId: scopedOwnerId ?? null } }
              : {}),
          }),
        );
        return;
      }

      // 5. POST /api/superapp/mobile-checkin
      if (pathname === '/api/superapp/mobile-checkin' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Guest check-in requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          if (body.reservationId && String(body.reservationId) !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        const reservationId =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(body.reservationId || `RES-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        const guestName = String(body.guestName ?? '').trim();
        const unitNumber = String(body.unitNumber || body.roomNumber || 'Thermal Suite 402');
        const roomNumber = String(body.roomNumber || unitNumber);

        // KBS Law 1774 identity verification: NEVER mint mobile check-in keys for unverified anonymous identities
        const rawTckn = String(body.tckn ?? body.tcKimlikNo ?? '').trim();
        const rawPassport = String(body.passportNo ?? body.passportNumber ?? '').trim();
        const tcknVerified = rawTckn.length > 0 && isValidTckn(rawTckn);
        const passportVerified = rawPassport.length >= 5 && /^[A-Z0-9-]{5,24}$/i.test(rawPassport);

        let existingStayVerifiedInPg = false;
        if (!tcknVerified && !passportVerified && pgDriver) {
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          const stayUuid = toDeterministicUuid(`stay:${tenantUuid}`, reservationId);
          const pnrCode = toShortSuperAppKey(reservationId, 16);
          const verifiedRes = await pgDriver.withTenantTransaction(tenantUuid, async (client) =>
            client.query<{ stay_id: string }>(
              `SELECT o.stay_id::text
               FROM public.reservation_stay_occupant o
               JOIN public.reservation_master rm ON rm.reservation_id = o.reservation_id
               WHERE o.tenant_id = $1::uuid
                 AND (o.stay_id = $2::uuid OR rm.pnr_code = $3)
                 AND o.kbs_arrival_status IN ('SENT_CONFIRMED', 'VERIFIED')
               LIMIT 1`,
              [tenantUuid, stayUuid, pnrCode],
            ),
          );
          existingStayVerifiedInPg = (verifiedRes.rows?.length ?? 0) > 0;
        }

        if (!guestName || (!tcknVerified && !passportVerified && !existingStayVerifiedInPg)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KBS_IDENTITY_VERIFICATION_REQUIRED',
              message:
                'KBS Law 1774 verification failed: guestName and valid Turkish TCKN, passportNo, or verified reservation_stay_occupant record required.',
            }),
          );
          return;
        }

        const nowIso = new Date().toISOString();
        const nextSequenceCounter = store.revision + 1;
        const usbBridgeUrl =
          options?.hardwareDaemons?.usbBridgeUrl ??
          process.env['PANOPTESH_KALE_BLE_API_URL'] ??
          process.env['PANOPTESH_USB_BRIDGE_URL'];

        // NEVER accept client-supplied body.bleKeyToken or fabricate local SHA-256 BLE-KALE tokens:
        // must be provisioned via station-usb-bridge / Kale BLE Cloud Lock Provisioning endpoint.
        let bleKeyTokenId: string | null = null;
        let checkInStatus: 'CHECKED_IN_BLE_ISSUED' | 'PENDING_FRONT_DESK_ENCODER' =
          'PENDING_FRONT_DESK_ENCODER';
        let encoderSource: 'STATION_USB_BRIDGE' | 'OFFLINE_PENDING_ENCODER' =
          'OFFLINE_PENDING_ENCODER';

        if (usbBridgeUrl) {
          try {
            const validUntilIso = new Date(Date.now() + 3 * 86_400_000).toISOString();
            const hwToken =
              options?.hardwareDaemons?.hardwareServiceToken ??
              process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'] ??
              '';
            const encodeRes = await fetch(
              `${usbBridgeUrl.replace(/\/+$/, '')}/api/usb/kale-encode`,
              {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  ...(hwToken ? { 'x-hardware-service-token': hwToken } : {}),
                },
                body: JSON.stringify({
                  encoderStationId: 'SUPERAPP_BLE_PROVISIONER',
                  stayId: reservationId,
                  folioWindowId: 'FOLIO_W1',
                  buildingBlock: 'THERMAL_MAIN',
                  primaryDoorAddr: unitNumber,
                  validFromIso: nowIso,
                  validUntilIso,
                  keySequenceCounter: nextSequenceCounter,
                  overridePreviousGuestKeys: true,
                  doorActivationState: 'ACTIVE',
                }),
              },
            );
            if (encodeRes.ok) {
              const encoded = (await encodeRes.json()) as {
                success?: boolean;
                writeSuccess?: boolean;
                encodedPayloadHex?: string;
                keySequenceCounter?: number;
              };
              if (encoded.writeSuccess === true && typeof encoded.encodedPayloadHex === 'string' && encoded.encodedPayloadHex.length > 0) {
                bleKeyTokenId = `KALE-DESFIRE-${encoded.encodedPayloadHex.slice(0, 12).toUpperCase()}-SEQ${Number(encoded.keySequenceCounter ?? nextSequenceCounter)}`;
                checkInStatus = 'CHECKED_IN_BLE_ISSUED';
                encoderSource = 'STATION_USB_BRIDGE';
              }
            }
          } catch {
            // Encoder daemon offline: keep PENDING_FRONT_DESK_ENCODER with bleKeyTokenId: null
          }
        }

        const checkIn: LiveMobileCheckInRecord = {
          reservationId,
          guestName,
          unitNumber,
          bleKeyTokenId,
          status: checkInStatus,
          checkInTimeIso: nowIso,
        };

        const nextRevision = store.revision + 1;
        const applyCheckInMemory = (): void => {
          const existingIdx = store.mobileCheckIns.findIndex(
            (ci) => ci.reservationId === reservationId,
          );
          if (existingIdx >= 0) {
            store.mobileCheckIns[existingIdx] = checkIn;
          } else {
            store.mobileCheckIns.push(checkIn);
          }
          store.revision = nextRevision;
        };

        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            const nameParts = guestName.split(/\s+/);
            const firstName = nameParts[0] || 'Misafir';
            const lastName = nameParts.slice(1).join(' ') || 'Konuk';
            const profileUuid = toDeterministicUuid(`profile:${baseline.tenantUuid}`, `superapp:${reservationId}`);
            await client.query(
              `INSERT INTO public.golden_profile (
                 profile_id, tenant_id, citizenship_country, first_name, last_name
               ) VALUES ($1::uuid, $2::uuid, $3, $4, $5)
               ON CONFLICT (profile_id) DO UPDATE SET
                 first_name = EXCLUDED.first_name,
                 last_name = EXCLUDED.last_name`,
              [profileUuid, baseline.tenantUuid, passportVerified && !tcknVerified ? 'INTL' : 'TR', firstName, lastName],
            );

            const unitNo = toShortSuperAppKey(unitNumber, 16);
            const unitRes = await client.query<{ unit_id: string }>(
              `INSERT INTO public.physical_unit (
                 unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
                 hk_section_code, category_id, fo_occupancy_status, hk_condition_status
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 4, 'SEC-A', $6::uuid, 'OCCUPIED', 'INSPECTED')
               ON CONFLICT (tenant_id, unit_number) DO UPDATE SET
                 fo_occupancy_status = 'OCCUPIED'
               RETURNING unit_id::text`,
              [
                toDeterministicUuid(`unit:${baseline.tenantUuid}`, unitNo),
                baseline.tenantUuid,
                baseline.vknUuid,
                unitNo,
                baseline.blockUuid,
                baseline.categoryUuid,
              ],
            );
            const resolvedUnitUuid = unitRes.rows[0]?.unit_id ?? baseline.unitUuid;

            const pnrCode = reservationId.trim().slice(0, 16) || toShortSuperAppKey(reservationId, 16);
            const resUuid = toDeterministicUuid(`res:${baseline.tenantUuid}`, reservationId);
            const existingRes = await client.query<{ reservation_id: string }>(
              `SELECT reservation_id::text
               FROM public.reservation_master
               WHERE tenant_id = $1::uuid
                 AND (reservation_id = $2::uuid OR pnr_code = $3)
               LIMIT 1`,
              [baseline.tenantUuid, resUuid, pnrCode],
            );
            let resolvedResUuid: string;
            if (existingRes.rows[0]?.reservation_id) {
              resolvedResUuid = existingRes.rows[0].reservation_id;
              await client.query(
                `UPDATE public.reservation_master
                 SET assigned_unit_id = $1::uuid,
                     reservation_status = 'CHECKED_IN'
                 WHERE reservation_id = $2::uuid`,
                [resolvedUnitUuid, resolvedResUuid],
              );
            } else {
              const resRow = await client.query<{ reservation_id: string }>(
                `INSERT INTO public.reservation_master (
                   reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
                   channel_source_code, arrival_date, departure_date, reservation_status
                 ) VALUES (
                   $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
                   'DIRECT', $7::date, ($7::date + INTERVAL '3 days')::date, 'CHECKED_IN'
                 )
                 ON CONFLICT (reservation_id) DO UPDATE SET
                   assigned_unit_id = EXCLUDED.assigned_unit_id,
                   reservation_status = 'CHECKED_IN'
                 RETURNING reservation_id::text`,
                [resUuid, baseline.tenantUuid, pnrCode, profileUuid, baseline.categoryUuid, resolvedUnitUuid, SUPERAPP_BUSINESS_DATE],
              );
              resolvedResUuid = resRow.rows[0]?.reservation_id ?? resUuid;
            }

            const stayUuid = toDeterministicUuid(`stay:${baseline.tenantUuid}`, reservationId);
            await client.query(
              `INSERT INTO public.reservation_stay_occupant (
                 stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
                 reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
                 completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, ($5::date + INTERVAL '3 days')::date,
                 $6::uuid, $7::uuid, $5::date, ($5::date + INTERVAL '3 days')::date,
                 360, $8::uuid, 'SENT_CONFIRMED', 'IN_HOUSE', $5::date
               )
               ON CONFLICT (stay_id) DO UPDATE SET
                 kbs_arrival_status = 'SENT_CONFIRMED',
                 occupant_status = 'IN_HOUSE'`,
              [
                stayUuid,
                baseline.tenantUuid,
                baseline.vknUuid,
                resolvedUnitUuid,
                SUPERAPP_BUSINESS_DATE,
                resolvedResUuid,
                profileUuid,
                baseline.folioWindowUuid,
              ],
            );

            const credUuid = toDeterministicUuid(`cred:${baseline.tenantUuid}`, reservationId);
            await client.query(
              `INSERT INTO public.credential_media_pass (
                 credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
                 media_type, mifare_uid_hex, kale_key_seq_counter, scope_1_door_status,
                 scope_2_wallet_mode, scope_4_board_code
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 'BLE_MOBILE_KEY', $6, $7, $8, 'FOLIO_CHARGING_ENABLED', 'FB_THERMAL'
               )
               ON CONFLICT (credential_id) DO UPDATE SET
                 mifare_uid_hex = EXCLUDED.mifare_uid_hex,
                 kale_key_seq_counter = EXCLUDED.kale_key_seq_counter,
                 scope_1_door_status = EXCLUDED.scope_1_door_status`,
              [
                credUuid,
                baseline.tenantUuid,
                stayUuid,
                profileUuid,
                baseline.folioWindowUuid,
                (bleKeyTokenId ?? 'PENDING_ENCODER').slice(0, 32),
                nextSequenceCounter,
                checkInStatus === 'CHECKED_IN_BLE_ISSUED' ? 'ACTIVE' : 'PENDING_ENCODER',
              ],
            );

            applyCheckInMemory();
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          applyCheckInMemory();
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_MOBILE_CHECKIN',
          {
            reservationId: checkIn.reservationId,
            guestName: checkIn.guestName,
            roomNumber,
            bleKeyToken: checkIn.bleKeyTokenId,
            status: checkIn.status,
            encoderSource,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, checkIn, encoderSource, revision: store.revision }));
        return;
      }

      // 6. POST /api/superapp/rci-deposit (Law 634 KMK Art. 59: >= 15 days)
      if (pathname === '/api/superapp/rci-deposit' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'RCI Spacebank deposit requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          const reqOwner = body.ownerId ?? body.ownerName;
          if (reqOwner && String(reqOwner) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested ownerId.',
              }),
            );
            return;
          }
        }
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
        const existingDeed = deedId ? store.ownerTapuDeeds.find((d) => d.deedId === deedId) : undefined;
        if (!staffAuthValid && existingDeed && existingDeed.ownerId !== ownerTokenCheck.subjectId) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'OWNER_IDOR_FORBIDDEN',
              message: 'Cannot deposit a Tapu deed belonging to another co-owner.',
            }),
          );
          return;
        }
        const ownerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.ownerId || body.ownerName || 'OWNER-AYDIN-01');
        const unitNumber = String(body.unitNumber || 'VILLA-303');
        const annualPeriodNumber =
          body.annualPeriodNumber !== undefined
            ? typeof body.annualPeriodNumber === 'number'
              ? body.annualPeriodNumber
              : parseInt(String(body.annualPeriodNumber), 10) || 10
            : 10;

        const deed: LiveOwnerTapuDeedRecord = existingDeed
          ? { ...existingDeed, rciSpacebankStatus: 'DEPOSITED_RCI' }
          : {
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

        const contractId = String(body.contractId || deed.deedId);
        const ownerName = String(body.ownerName || deed.ownerId);
        const rciSpacebankDepositId = String(
          body.rciSpacebankDepositId || `RCI-DEP-${deed.deedId}`,
        );
        const rciTradingPowerPoints =
          typeof body.rciTradingPowerPoints === 'number'
            ? body.rciTradingPowerPoints
            : parseInt(String(body.rciTradingPowerPoints ?? '28'), 10) || 28;

        const nextRevision = store.revision + 1;
        const applyRciMemory = (): void => {
          const idx = store.ownerTapuDeeds.findIndex((d) => d.deedId === deed.deedId);
          if (idx >= 0) {
            store.ownerTapuDeeds[idx] = deed;
          } else {
            store.ownerTapuDeeds.push(deed);
          }
          store.revision = nextRevision;
        };

        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            const contractNo = toShortSuperAppKey(deed.deedId, 24);
            const contractUuid = toDeterministicUuid(`ts_contract:${baseline.tenantUuid}`, deed.deedId);
            const tsRes = await client.query<{ ts_contract_id: string }>(
              `INSERT INTO public.timeshare_deed_contract (
                 ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
                 annual_period_no, period_nights, buyer_profile_id, total_contract_price,
                 signed_at, cooling_off_ends_at, contract_status
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
                 $5::uuid, $6, $7, $8::uuid, 240000.00,
                 '2026-11-01T10:00:00Z'::timestamptz, '2026-11-15T10:00:00Z'::timestamptz, 'DEPOSITED_RCI'
               )
               ON CONFLICT (tenant_id, contract_no) DO UPDATE SET
                 contract_status = 'DEPOSITED_RCI'
               RETURNING ts_contract_id::text`,
              [
                contractUuid,
                baseline.tenantUuid,
                baseline.vknUuid,
                contractNo,
                baseline.unitUuid,
                Math.max(1, deed.annualPeriodNumber),
                Math.max(15, deed.periodDurationDays),
                baseline.profileUuid,
              ],
            );
            const resolvedContractUuid = tsRes.rows[0]?.ts_contract_id ?? baseline.tsContractUuid;

            await client.query(
              `INSERT INTO public.ts_annual_usage_election (
                 election_id, tenant_id, ts_contract_id, usage_year, election_path
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 'RCI_SPACEBANK_DEPOSIT')
               ON CONFLICT (ts_contract_id, usage_year) DO UPDATE SET
                 election_path = EXCLUDED.election_path`,
              [toDeterministicUuid(`ts_elec:${baseline.tenantUuid}`, deed.deedId), baseline.tenantUuid, resolvedContractUuid],
            );

            applyRciMemory();
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          applyRciMemory();
        }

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

      // 7. POST /api/superapp/aidat-mahsup (GVK Art. 70/94 Stopaj 041, VUK Art. 234 Gider Pusulası, KMK Art. 20 5%/mo Overdue Interest)
      if (pathname === '/api/superapp/aidat-mahsup' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'Aidat mahsup settlement requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          if (body.ownerId && String(body.ownerId) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested ownerId.',
              }),
            );
            return;
          }
        }
        const statementId = String(body.statementId || body.contractId || `MAHSUP-${Date.now()}`);
        const ownerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.ownerId || 'OWNER-AYDIN-01');
        const unitCode = String(body.unitCode || body.unitNumber || 'VILLA-303');

        let grossOwnerShareMoney: Money;
        if (body.grossRentalShareTry !== undefined) {
          grossOwnerShareMoney = Money.from(String(body.grossRentalShareTry), 'TRY');
        } else if (body.grossRentalRevenueTry !== undefined) {
          grossOwnerShareMoney = Money.from(String(body.grossRentalRevenueTry), 'TRY');
        } else if (body.grossRentalIncome !== undefined) {
          // 70% owner share of gross rental pool income via zero-residual Money allocation
          const totalPoolMoney = Money.from(String(body.grossRentalIncome), 'TRY');
          grossOwnerShareMoney = totalPoolMoney.multiply('0.70');
        } else {
          grossOwnerShareMoney = Money.from('70000.00', 'TRY');
        }

        // 20% Stopaj withholding under Law 193 GVK Art. 94/5-a (Muhtasar Code 041) using @panoptesh/kernel Money
        const stopajWithholdingMoney = grossOwnerShareMoney.multiply('0.20');
        const netAfterTaxMoney = grossOwnerShareMoney.subtract(stopajWithholdingMoney);

        let baseAidatDueMoney: Money;
        if (body.aidatDueTry !== undefined) {
          baseAidatDueMoney = Money.from(String(body.aidatDueTry), 'TRY');
        } else if (body.outstandingAidat !== undefined) {
          baseAidatDueMoney = Money.from(String(body.outstandingAidat), 'TRY');
        } else {
          baseAidatDueMoney = Money.from('25000.00', 'TRY');
        }

        // Law 634 KMK Art. 20: Statutory 5%/month overdue penalty (Gecikme Tazminatı) when monthsOverdue > 0
        const monthsOverdueRaw = body.monthsOverdue ?? body.overdueMonths ?? 0;
        const monthsOverdue =
          typeof monthsOverdueRaw === 'number'
            ? Math.max(0, monthsOverdueRaw)
            : Math.max(0, parseInt(String(monthsOverdueRaw), 10) || 0);
        const overduePenaltyRate = new Decimal('0.05').times(monthsOverdue);
        const overdueInterestPenaltyMoney =
          monthsOverdue > 0 ? baseAidatDueMoney.multiply(overduePenaltyRate) : Money.zero('TRY');
        const totalAidatDueMoney = baseAidatDueMoney.add(overdueInterestPenaltyMoney);

        const aidatOffsetMoney =
          netAfterTaxMoney.toKurus() >= totalAidatDueMoney.toKurus()
            ? totalAidatDueMoney
            : netAfterTaxMoney;
        const remainingAidatDueMoney =
          totalAidatDueMoney.toKurus() > aidatOffsetMoney.toKurus()
            ? totalAidatDueMoney.subtract(aidatOffsetMoney)
            : Money.zero('TRY');
        const netPayoutMoney = netAfterTaxMoney.subtract(aidatOffsetMoney);

        const giderPusulasiDocNo = String(body.giderPusulasiDocNo || `GP-VUK234-${statementId}`);

        const statement: LiveAidatMahsupStatementRecord = {
          statementId,
          ownerId,
          grossRentalShareTry: grossOwnerShareMoney.amount.toFixed(2),
          stopajWithholding20PctTry: stopajWithholdingMoney.amount.toFixed(2),
          netAfterTaxTry: netAfterTaxMoney.amount.toFixed(2),
          aidatOffsetTry: aidatOffsetMoney.amount.toFixed(2),
          netPayoutTry: netPayoutMoney.amount.toFixed(2),
          ...(monthsOverdue > 0
            ? {
                overdueInterestPenaltyTry: overdueInterestPenaltyMoney.amount.toFixed(2),
                monthsOverdue,
              }
            : {}),
          giderPusulasiDocNo,
          muhtasarCode: '041',
          settledAtIso: new Date().toISOString(),
        };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            const aidatUuid = toDeterministicUuid(`aidat:${baseline.tenantUuid}`, statementId);
            const payoutUuid = toDeterministicUuid(`payout:${baseline.tenantUuid}`, statementId);

            await client.query(
              `INSERT INTO public.hoa_aidat_installment_accrual (
                 aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
                 due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try, settlement_source
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                 $6::date, $7::numeric(18,2), $8::numeric(18,2), $9::numeric(18,2), 'RENTAL_POOL_MAHSUP'
               )
               ON CONFLICT (aidat_id) DO UPDATE SET
                 paid_principal_try = EXCLUDED.paid_principal_try,
                 simple_delay_comp_try = EXCLUDED.simple_delay_comp_try`,
              [
                aidatUuid,
                baseline.tenantUuid,
                baseline.vknUuid,
                baseline.hoaBudgetUuid,
                baseline.tsContractUuid,
                SUPERAPP_BUSINESS_DATE,
                baseAidatDueMoney.amount.toFixed(2),
                aidatOffsetMoney.amount.toFixed(2),
                overdueInterestPenaltyMoney.amount.toFixed(2),
              ],
            );

            await client.query(
              `INSERT INTO public.rental_pool_consignment_payout (
                 payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
                 tri_party_mandate_signed, payout_tax_regime, gross_room_revenue_try,
                 ota_agency_comm_try, hk_turnover_fee_try, operator_mgmt_share_try,
                 net_distributable_try, aidat_mahsup_offset_try, gvk_stopaj_rate_pct,
                 gvk_stopaj_amount_try, net_bank_payout_try
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::uuid, 2026,
                 true, 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY', $5::numeric(18,2),
                 0.00, 0.00, 0.00,
                 $6::numeric(18,2), $7::numeric(18,2), 20.00,
                 $8::numeric(18,2), $9::numeric(18,2)
               )
               ON CONFLICT (payout_id) DO UPDATE SET
                 aidat_mahsup_offset_try = EXCLUDED.aidat_mahsup_offset_try,
                 net_bank_payout_try = EXCLUDED.net_bank_payout_try`,
              [
                payoutUuid,
                baseline.tenantUuid,
                baseline.tsContractUuid,
                baseline.profileUuid,
                statement.grossRentalShareTry,
                statement.netAfterTaxTry,
                statement.aidatOffsetTry,
                statement.stopajWithholding20PctTry,
                statement.netPayoutTry,
              ],
            );

            store.aidatMahsupStatements.push(statement);
            store.revision = nextRevision;
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          store.aidatMahsupStatements.push(statement);
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_AIDAT_MAHSUP',
          {
            contractId: String(body.contractId || statement.statementId),
            unitCode,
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
              body.remainingHoaAidatPayableTry || remainingAidatDueMoney.amount.toFixed(2),
            ),
            ...(monthsOverdue > 0
              ? {
                  overdueInterestPenaltyTry: overdueInterestPenaltyMoney.amount.toFixed(2),
                  monthsOverdue,
                }
              : {}),
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            statement,
            remainingAidatDueTry: remainingAidatDueMoney.amount.toFixed(2),
            overdueInterestPenaltyTry: overdueInterestPenaltyMoney.amount.toFixed(2),
            monthsOverdue,
            revision: store.revision,
          }),
        );
        return;
      }

      // 8. POST /api/superapp/assembly-vote (Law 634 KMK Art. 31 Quorum & Caps)
      if (pathname === '/api/superapp/assembly-vote' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_DEED_TOKEN_REQUIRED',
                message: 'General assembly voting requires a verified x-owner-deed-token or staff session.',
              }),
            );
            return;
          }
          const reqVoterOwner = body.voterOwnerId ?? body.ownerId;
          if (reqVoterOwner && String(reqVoterOwner) !== ownerTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'OWNER_IDOR_FORBIDDEN',
                message: 'Owner deed token subject does not match requested voterOwnerId.',
              }),
            );
            return;
          }
        }
        const ballotId = String(body.ballotId || `BAL-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        const resolutionId = String(body.resolutionId || body.agendaItemId || 'AGENDA-2027-THERMAL-FACILITY');
        const voterOwnerId =
          (!staffAuthValid && ownerTokenCheck.subjectId) ||
          String(body.voterOwnerId || body.voterName || body.ownerId || 'OWNER-01');
        const vote = (String(body.vote || 'KABUL').toUpperCase()) as 'KABUL' | 'RED' | 'CEKIMSER';
        const isBoardMember = body.isBoardMember === true || body.isBoardMember === 'true';
        const proxyRepresentativeId =
          body.proxyRepresentativeId || body.proxyOwnerId
            ? String(body.proxyRepresentativeId || body.proxyOwnerId)
            : undefined;
        const agendaType = (body.agendaType || body.resolutionType || 'STANDARD') as 'STANDARD' | 'BOARD_DISCHARGE_IBRA' | 'MANAGER_AUDIT_DISPUTE';

        const parseArsaPayiShare = (rawVal: unknown, numVal?: unknown, denVal?: unknown): RationalShare => {
          if (typeof rawVal === 'string' && rawVal.includes('/')) {
            const parts = rawVal.split('/');
            return new RationalShare(BigInt(parts[0]!.trim()), BigInt(parts[1]!.trim()));
          }
          if (numVal && denVal) {
            return new RationalShare(BigInt(String(numVal)), BigInt(String(denVal)));
          }
          return RationalShare.from(1n, 24n);
        };

        const arsaShare = parseArsaPayiShare(
          body.arsaPayi,
          body.arsaPayiNumerator,
          body.arsaPayiDenominator,
        );

        // Law 634 KMK Art. 31/1: 1/3 single-owner voting cap
        const ONE_THIRD = RationalShare.from(1n, 3n);
        const cappedAtOneThird = arsaShare.greaterThan(ONE_THIRD);

        // Law 634 KMK Art. 31/3: Conflict-of-interest exclusion for board members during discharge (İbra)
        const boardIbraExcluded = isBoardMember && (agendaType === 'BOARD_DISCHARGE_IBRA' || agendaType === 'MANAGER_AUDIT_DISPUTE');
        const EffectiveVotesCount = boardIbraExcluded ? 0 : 1;

        const ballotRecord: LiveAssemblyBallotRecord = {
          ballotId,
          resolutionId,
          voterOwnerId,
          EffectiveVotesCount,
          cappedAtOneThird,
          boardIbraExcluded,
          vote,
          arsaPayi: arsaShare.toString(),
          ...(proxyRepresentativeId ? { proxyRepresentativeId } : {}),
          isBoardMember,
          votedAtIso: new Date().toISOString(),
        };

        // Replay prior & current ballots cleanly without dirtying RAM before PG commits
        const existingBallotIdx = store.assemblyBallots.findIndex(
          (b) => b.resolutionId === resolutionId && b.voterOwnerId === voterOwnerId,
        );
        const nextBallots = [...store.assemblyBallots];
        if (existingBallotIdx >= 0) {
          nextBallots[existingBallotIdx] = ballotRecord;
        } else {
          nextBallots.push(ballotRecord);
        }

        const controller = new DevremulkOwnerPortalController();
        const priorAndCurrentBallots = nextBallots.filter((b) => b.resolutionId === resolutionId);
        for (const bRec of priorAndCurrentBallots) {
          controller.castAssemblyBallot({
            ballotId: bRec.ballotId,
            ownerId: bRec.voterOwnerId,
            agendaItemId: bRec.resolutionId,
            vote: bRec.vote ?? 'KABUL',
            arsaPayi: parseArsaPayiShare(bRec.arsaPayi),
            ...(bRec.proxyRepresentativeId ? { proxyOwnerId: bRec.proxyRepresentativeId } : {}),
            ...(bRec.isBoardMember !== undefined ? { isBoardMember: bRec.isBoardMember } : {}),
          });
        }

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

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            const assemblyVoteUuid = toDeterministicUuid(
              `hoa_proxy:${baseline.tenantUuid}`,
              `${resolutionId}:${voterOwnerId}`,
            );
            const resolutionNo =
              (Math.abs(createHash('sha256').update(resolutionId).digest().readInt16BE(0)) % 30000) + 1;
            const ballotUuid = toDeterministicUuid(`hoa_ballot:${baseline.tenantUuid}`, ballotId);
            const rawShareStr = arsaShare.toDecimal().toFixed(4);

            await client.query(
              `INSERT INTO public.hoa_general_assembly_proxy_vote (
                 assembly_vote_id, tenant_id, assembly_date, owner_profile_id,
                 raw_share_votes, capped_effective_votes, ibra_conflict_excluded
               ) VALUES ($1::uuid, $2::uuid, $3::date, $4::uuid, $5::numeric(10,4), $6::numeric(10,4), $7)
               ON CONFLICT (assembly_vote_id) DO UPDATE SET
                 capped_effective_votes = EXCLUDED.capped_effective_votes,
                 ibra_conflict_excluded = EXCLUDED.ibra_conflict_excluded`,
              [
                assemblyVoteUuid,
                baseline.tenantUuid,
                SUPERAPP_BUSINESS_DATE,
                baseline.profileUuid,
                rawShareStr,
                cappedAtOneThird ? '0.3333' : rawShareStr,
                boardIbraExcluded,
              ],
            );

            await client.query(
              `INSERT INTO public.hoa_assembly_resolution_vote (
                 ballot_id, tenant_id, assembly_vote_id, resolution_no, resolution_title,
                 is_ibra_release_vote, vote_choice, counted_votes
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::numeric(10,4))
               ON CONFLICT (assembly_vote_id, resolution_no) DO UPDATE SET
                 vote_choice = EXCLUDED.vote_choice,
                 counted_votes = EXCLUDED.counted_votes`,
              [
                ballotUuid,
                baseline.tenantUuid,
                assemblyVoteUuid,
                resolutionNo,
                resolutionId,
                boardIbraExcluded,
                vote,
                EffectiveVotesCount.toFixed(4),
              ],
            );

            store.assemblyBallots = nextBallots;
            store.revision = nextRevision;
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          store.assemblyBallots = nextBallots;
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_ASSEMBLY_VOTE',
          {
            ballotId: ballotRecord.ballotId,
            voterName: voterOwnerId,
            resolutionType: agendaType,
            rawSharesOwned: arsaShare.toString(),
            effectiveVotesCounted: EffectiveVotesCount,
            status: boardIbraExcluded
              ? 'EXCLUDED_CONFLICT_OF_INTEREST'
              : cappedAtOneThird
                ? 'CAPPED_AT_ONE_THIRD'
                : 'COUNTED',
            tallyMotionPassed: tally.isMotionPassed,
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

      // 8a. POST /api/superapp/book-thermal-bath (Real 5D Thermal Family Bath Turnaround & Geothermal Concurrency Solver)
      if (pathname === '/api/superapp/book-thermal-bath' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Thermal bath booking requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          const reqResId = body.reservationId ?? body.guestId;
          if (reqResId && String(reqResId) !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        const scopedReservationId =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          (body.reservationId ? String(body.reservationId) : undefined);
        const bathSuiteId = String(body.bathSuiteId || body.slotId || body.facilityId || 'SLOT-BATH-10');
        const suiteName = String(body.suiteName || body.bathName || body.facilityName || 'Sultan Aile Banyosu #1');
        const slotWindow = String(body.slotWindow || body.slotTime || '10:00 - 11:30');
        const guestName = String(body.guestName || 'Prof. Dr. İrem Çelik');
        const roomNumber = String(body.roomNumber || body.unitNumber || 'Thermal Suite 402');
        const rawPriceStr = String(body.priceTry || body.price || '1200.00');
        const guestsCount =
          typeof body.guestsCount === 'number'
            ? body.guestsCount
            : parseInt(String(body.guestsCount ?? '4'), 10) || 4;

        // 1. GiST Zero-Overlap & 25m Hydro-Sanitization Turnaround check ([start, end + 25))
        const existingOverlap = store.bathBookings.find(
          (b) =>
            b.bathSuiteId === bathSuiteId &&
            (b.turnaroundStatus === 'HYDRO_SANITIZATION_25M_TURNAROUND' ||
              b.turnaroundStatus === 'CONFIRMED') &&
            doThermalSlotsOverlapWithTurnaround(b.slotWindow, slotWindow, 25),
        );
        if (existingOverlap) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
              bathSuiteId,
              slotWindow,
              conflictingSlotWindow: existingOverlap.slotWindow,
              turnaroundMinutes: 25,
            }),
          );
          return;
        }

        // 2. Concurrent Geothermal Header Refill Capacity check (maxConcurrentHeaderRefills: 4)
        const maxConcurrentHeaderRefills = store.maxConcurrentHeaderRefills ?? 4;
        const concurrentHeaderRefillsInSlot = store.bathBookings.filter((b) =>
          doThermalSlotsOverlapWithTurnaround(b.slotWindow, slotWindow, 25),
        ).length;
        if (concurrentHeaderRefillsInSlot >= maxConcurrentHeaderRefills) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GEOTHERMAL_HEADER_REFILL_CAPACITY_EXCEEDED',
              bathSuiteId,
              slotWindow,
              maxConcurrentHeaderRefills,
            }),
          );
          return;
        }

        // 3. Compute 25-minute turnaround window & charge priceTry to Guest Folio Window 2 via @panoptesh/kernel Money
        const turnaroundWindow = computeTurnaroundWindow25m(slotWindow);
        const chargeMoney = Money.from(rawPriceStr, 'TRY');
        const currentFolioBalanceMoney = Money.from(store.folioBalanceTry, 'TRY');
        const updatedFolioBalanceMoney = currentFolioBalanceMoney.add(chargeMoney);
        const priceTryFormatted = chargeMoney.amount.toFixed(2);
        const nextFolioBalanceTry = updatedFolioBalanceMoney.amount.toFixed(2);

        const folioLineItem: GuestFolioChargeItem = {
          ...(scopedReservationId ? { reservationId: scopedReservationId } : {}),
          date: new Date().toISOString().slice(0, 10),
          outlet: `${suiteName} (Folio Window 2)`,
          description: `5D Thermal Family Bath (${slotWindow}) + 25m Hydro-Sanitization Turnaround`,
          netAmountTry: priceTryFormatted,
          category: 'Thermal Spa',
          taxNote: '20% KDV Verified · Folio Window 2',
        };

        // 4. Record booking & persist inside PG transaction (enforcing GiST spa_appointment_cabin_excl)
        const bookingId = String(
          body.bookingId || `BATH-5D-${Date.now()}-${store.bathBookings.length + 1}`,
        );
        const bookingRecord: LiveThermalBathBookingRecord = {
          bookingId,
          ...(scopedReservationId ? { reservationId: scopedReservationId } : {}),
          bathSuiteId,
          suiteName,
          slotWindow,
          guestName,
          roomNumber,
          priceTry: priceTryFormatted,
          guestsCount,
          turnaroundMinutes: 25,
          turnaroundWindow,
          hydroSanitizationRequired: true,
          turnaroundStatus: 'HYDRO_SANITIZATION_25M_TURNAROUND',
          geothermalHeaderValidated: true,
          folioWindow: 2,
          bookedAtIso: new Date().toISOString(),
        };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            await persistThermalBathBookingTx(client, baseline, {
              bookingId,
              bathSuiteId,
              slotWindow,
              priceTryFormatted,
              concurrentSlotNo: concurrentHeaderRefillsInSlot + 1,
            });
            store.folioBalanceTry = nextFolioBalanceTry;
            store.folioItems.push(folioLineItem);
            store.bathBookings.push(bookingRecord);
            store.revision = nextRevision;
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          store.folioBalanceTry = nextFolioBalanceTry;
          store.folioItems.push(folioLineItem);
          store.bathBookings.push(bookingRecord);
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_THERMAL_BATH_BOOKED',
          {
            bookingId,
            bathSuiteId,
            suiteName,
            slotWindow,
            guestName,
            roomNumber,
            guestsCount,
            turnaroundMinutes: 25,
            turnaroundWindow,
            hydroSanitizationRequired: true,
            geothermalHeaderValidated: true,
            folioWindow: 2,
            chargedTry: priceTryFormatted,
            updatedFolioBalanceTry: store.folioBalanceTry,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            bookingId,
            bathSuiteId,
            suiteName,
            slotWindow,
            turnaroundMinutes: 25,
            turnaroundWindow,
            hydroSanitizationRequired: true,
            geothermalHeaderValidated: true,
            folioWindow: 2,
            chargedTry: priceTryFormatted,
            updatedFolioBalanceTry: store.folioBalanceTry,
            booking: bookingRecord,
            revision: store.revision,
          }),
        );
        return;
      }

      // 8a-pdf. GET /api/superapp/documents/pdf (Official Binary PDF 1.4 Statement Downloads)
      if (pathname === '/api/superapp/documents/pdf' && req.method === 'GET') {
        const docType = (parsedUrl.searchParams.get('type') || 'GUEST_FOLIO').toUpperCase();
        const isOwnerDoc =
          docType === 'GIDER_PUSULASI_041' ||
          docType === 'TAPU_DEED_SUMMARY' ||
          docType === 'GENERAL_ASSEMBLY_BALLOT';
        if (!staffAuthValid) {
          if (isOwnerDoc && (!ownerTokenCheck.valid || !ownerTokenCheck.subjectId)) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'OWNER_DEED_TOKEN_REQUIRED' }));
            return;
          }
          if (!isOwnerDoc && (!guestTokenCheck.valid || !guestTokenCheck.subjectId)) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'GUEST_STAY_TOKEN_REQUIRED' }));
            return;
          }
        }
        const pdfStoreView: LiveGuestOwnerSuperAppStore = staffAuthValid
          ? store
          : {
              ...store,
              mobileCheckIns: store.mobileCheckIns.filter(
                (ci) => Boolean(guestTokenCheck.subjectId) && ci.reservationId === guestTokenCheck.subjectId,
              ),
              ownerTapuDeeds: store.ownerTapuDeeds.filter(
                (d) => Boolean(ownerTokenCheck.subjectId) && d.ownerId === ownerTokenCheck.subjectId,
              ),
              aidatMahsupStatements: store.aidatMahsupStatements.filter(
                (s) => Boolean(ownerTokenCheck.subjectId) && s.ownerId === ownerTokenCheck.subjectId,
              ),
              assemblyBallots: store.assemblyBallots.filter(
                (b) => Boolean(ownerTokenCheck.subjectId) && b.voterOwnerId === ownerTokenCheck.subjectId,
              ),
              bathBookings: store.bathBookings.filter(
                (b) => Boolean(guestTokenCheck.subjectId) && b.reservationId === guestTokenCheck.subjectId,
              ),
              folioItems: store.folioItems.filter(
                (f) => Boolean(guestTokenCheck.subjectId) && f.reservationId === guestTokenCheck.subjectId,
              ),
            };
        const pdfBuffer = buildSuperAppStatementPdf14(docType, pdfStoreView);
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'X-Panoptesh-Pdf-Encoding': 'WINANSI_TR_ISO8859_9_DIFFERENCES',
          'Content-Disposition': `attachment; filename="narven-superapp-${docType.toLowerCase()}.pdf"`,
          'Content-Length': String(pdfBuffer.length),
        });
        res.end(pdfBuffer);
        return;
      }

      // 8b. POST /api/superapp/book-bath (APP-03 5D Thermal Spa & Family Bath Booker — Unified with 5D GiST & 4-Header Geothermal Concurrency Solver)
      if (pathname === '/api/superapp/book-bath' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Thermal bath booking requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          const reqResId = body.reservationId ?? body.guestId;
          if (reqResId && String(reqResId) !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        const scopedReservationId =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          (body.reservationId ? String(body.reservationId) : undefined);
        const bathSuiteId = String(
          body.bathSuiteId || body.slotId || body.facilityId || 'FAM-BATH-01',
        );
        const suiteName = String(
          body.suiteName ||
            body.bathName ||
            body.facilityName ||
            'Aile Banyosu #1 — Abant Mineralli Özel Havuz',
        );
        const slotWindow = String(body.slotWindow || body.slotTime || '14:00 – 15:30');
        const guestName = String(body.guestName || 'Prof. Dr. İrem Çelik');
        const roomNumber = String(body.roomNumber || body.unitNumber || 'Thermal Suite 402');
        const rawPriceStr = String(body.priceTry || body.price || '1200.00');
        const guestsCount =
          typeof body.guestsCount === 'number'
            ? body.guestsCount
            : parseInt(String(body.guestsCount ?? '4'), 10) || 4;

        // 1. 5D GiST Zero-Overlap & 25m Hydro-Sanitization Turnaround check ([start, end + 25))
        const existingOverlap = store.bathBookings.find(
          (b) =>
            b.bathSuiteId === bathSuiteId &&
            (b.turnaroundStatus === 'HYDRO_SANITIZATION_25M_TURNAROUND' ||
              b.turnaroundStatus === 'CONFIRMED') &&
            doThermalSlotsOverlapWithTurnaround(b.slotWindow, slotWindow, 25),
        );
        if (existingOverlap) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
              bathSuiteId,
              slotWindow,
              conflictingSlotWindow: existingOverlap.slotWindow,
              turnaroundMinutes: 25,
            }),
          );
          return;
        }

        // 2. Concurrent Geothermal Header Refill Capacity check (maxConcurrentHeaderRefills: 4)
        const maxConcurrentHeaderRefills = store.maxConcurrentHeaderRefills ?? 4;
        const concurrentHeaderRefillsInSlot = store.bathBookings.filter((b) =>
          doThermalSlotsOverlapWithTurnaround(b.slotWindow, slotWindow, 25),
        ).length;
        if (concurrentHeaderRefillsInSlot >= maxConcurrentHeaderRefills) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GEOTHERMAL_HEADER_REFILL_CAPACITY_EXCEEDED',
              bathSuiteId,
              slotWindow,
              maxConcurrentHeaderRefills,
            }),
          );
          return;
        }

        // 3. Compute 25-minute turnaround window & charge priceTry to Guest Folio Window 2 via @panoptesh/kernel Money
        const turnaroundWindow = computeTurnaroundWindow25m(slotWindow);
        const chargeMoney = Money.from(rawPriceStr, 'TRY');
        const currentFolioBalanceMoney = Money.from(store.folioBalanceTry, 'TRY');
        const updatedFolioBalanceMoney = currentFolioBalanceMoney.add(chargeMoney);
        const priceTryFormatted = chargeMoney.amount.toFixed(2);
        const nextFolioBalanceTry = updatedFolioBalanceMoney.amount.toFixed(2);

        const folioLineItem: GuestFolioChargeItem = {
          ...(scopedReservationId ? { reservationId: scopedReservationId } : {}),
          date: new Date().toISOString().slice(0, 10),
          outlet: `${suiteName} (Folio Window 2)`,
          description: `5D Thermal Family Bath (${slotWindow}) + 25m Hydro-Sanitization Turnaround`,
          netAmountTry: priceTryFormatted,
          category: 'Thermal Spa',
          taxNote: '20% KDV Verified · Folio Window 2',
        };

        const bookingId = String(body.bookingId || `BATH-${Date.now()}-${store.bathBookings.length + 1}`);
        const bookedAtIso = new Date().toISOString();
        const bookingRecord: LiveThermalBathBookingRecord = {
          bookingId,
          ...(scopedReservationId ? { reservationId: scopedReservationId } : {}),
          bathSuiteId,
          suiteName,
          slotWindow,
          guestName,
          roomNumber,
          priceTry: priceTryFormatted,
          guestsCount,
          turnaroundMinutes: 25,
          turnaroundWindow,
          hydroSanitizationRequired: true,
          turnaroundStatus: 'HYDRO_SANITIZATION_25M_TURNAROUND',
          geothermalHeaderValidated: true,
          folioWindow: 2,
          bookedAtIso,
        };

        const nextRevision = store.revision + 1;
        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            await persistThermalBathBookingTx(client, baseline, {
              bookingId,
              bathSuiteId,
              slotWindow,
              priceTryFormatted,
              concurrentSlotNo: concurrentHeaderRefillsInSlot + 1,
            });
            store.folioBalanceTry = nextFolioBalanceTry;
            store.folioItems.push(folioLineItem);
            store.bathBookings.push(bookingRecord);
            store.revision = nextRevision;
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          store.folioBalanceTry = nextFolioBalanceTry;
          store.folioItems.push(folioLineItem);
          store.bathBookings.push(bookingRecord);
          store.revision = nextRevision;
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_BATH_BOOKED',
          {
            bookingId,
            facilityId: bathSuiteId,
            bathSuiteId,
            facilityName: suiteName,
            suiteName,
            slotTime: slotWindow,
            slotWindow,
            guestName,
            roomNumber,
            guestsCount,
            turnaroundMinutes: 25,
            turnaroundWindow,
            sanitationTurnaroundBufferMin: 25,
            hydroSanitizationRequired: true,
            geothermalHeaderValidated: true,
            folioWindow: 2,
            chargedTry: priceTryFormatted,
            updatedFolioBalanceTry: store.folioBalanceTry,
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            bookingId,
            bathSuiteId,
            suiteName,
            slotWindow,
            turnaroundMinutes: 25,
            turnaroundWindow,
            hydroSanitizationRequired: true,
            geothermalHeaderValidated: true,
            folioWindow: 2,
            chargedTry: priceTryFormatted,
            updatedFolioBalanceTry: store.folioBalanceTry,
            booking: {
              ...bookingRecord,
              facilityId: bathSuiteId,
              facilityName: suiteName,
              slotTime: slotWindow,
              status: 'CONFIRMED_GEOTHERMAL_FILL_SCHEDULED',
            },
            revision: store.revision,
          }),
        );
        return;
      }

      // 8c. POST /api/superapp/express-checkout (APP-05 Multi-VKN Folio Express Checkout)
      if (pathname === '/api/superapp/express-checkout' && req.method === 'POST') {
        const body = await parseRequestBody(req);
        if (!staffAuthValid) {
          if (!guestTokenCheck.valid || !guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'GUEST_STAY_TOKEN_REQUIRED',
                message: 'Express checkout requires a valid x-guest-stay-token or staff session.',
              }),
            );
            return;
          }
          if (body.reservationId && String(body.reservationId) !== guestTokenCheck.subjectId) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SUBJECT_IDOR_FORBIDDEN',
                message: 'Guest stay token reservationId does not match requested reservationId.',
              }),
            );
            return;
          }
        }
        const folioId = String(body.folioId || 'FOLIO-NRV-402');
        const reservationId =
          (!staffAuthValid && guestTokenCheck.subjectId) ||
          String(
            body.reservationId ||
              store.mobileCheckIns[store.mobileCheckIns.length - 1]?.reservationId ||
              'RES-NRV-ARRIVAL-01',
          );
        const roomNumber = String(
          body.roomNumber ||
            store.mobileCheckIns[store.mobileCheckIns.length - 1]?.unitNumber ||
            'Thermal Suite 402',
        );
        const guestName = String(
          body.guestName ||
            store.mobileCheckIns[store.mobileCheckIns.length - 1]?.guestName ||
            'Prof. Dr. İrem Çelik',
        );
        const rawPaymentMethod = String(body.paymentMethod || 'SAVED_VCC_TOKEN').toUpperCase();
        const allowedPaymentMethods = new Set([
          'SAVED_VCC_TOKEN',
          'APPLE_GOOGLE_PAY',
          '3DS_CREDIT_CARD',
        ]);
        if (!allowedPaymentMethods.has(rawPaymentMethod) || body.settlementStatus === 'FAILED') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PAYMENT_SETTLEMENT_VALIDATION_FAILED',
              paymentMethod: rawPaymentMethod,
            }),
          );
          return;
        }
        const paymentMethod = rawPaymentMethod as
          | 'SAVED_VCC_TOKEN'
          | 'APPLE_GOOGLE_PAY'
          | '3DS_CREDIT_CARD';
        const paymentToken = typeof body.paymentToken === 'string' ? body.paymentToken.trim() : '';
        if (
          !paymentToken ||
          paymentToken.toUpperCase() === 'INVALID' ||
          !/^(tok_|3ds_)[A-Za-z0-9_-]{6,}$/i.test(paymentToken)
        ) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'INVALID_PAYMENT_TOKEN',
              message: 'Verified PCI vault token (tok_...) or 3DS reference is required for express checkout.',
            }),
          );
          return;
        }

        const requestEArsivInvoice =
          body.requestEArsivInvoice === undefined
            ? true
            : Boolean(body.requestEArsivInvoice);

        const settledMoney = Money.from(store.folioBalanceTry, 'TRY');
        if (body.expectedAmountTry !== undefined) {
          const expectedMoney = Money.from(String(body.expectedAmountTry), 'TRY');
          if (!settledMoney.equals(expectedMoney)) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'SETTLEMENT_AMOUNT_MISMATCH',
                expectedAmountTry: expectedMoney.amount.toFixed(2),
                folioBalanceTry: settledMoney.amount.toFixed(2),
              }),
            );
            return;
          }
        }
        const settledAmountTry = settledMoney.amount.toFixed(2);
        const ettnUuid =
          typeof body.existingEttnUuid === 'string' && body.existingEttnUuid.trim()
            ? body.existingEttnUuid.trim().toLowerCase()
            : buildDeterministicUuidEttn(
                `${tenantId}:${folioId}:${reservationId}:${settledAmountTry}`,
              );
        const eArchiveDocNo =
          typeof body.eArchiveDocNo === 'string' && body.eArchiveDocNo.trim()
            ? body.eArchiveDocNo.trim()
            : `GIB${new Date().getUTCFullYear()}${ettnUuid.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

        // Execute real HTTP authorization against pci-tokenization-vault BEFORE touching folio balance or outbox
        const pciVaultUrl =
          options?.hardwareDaemons?.pciVaultUrl ?? process.env['PANOPTESH_PCI_VAULT_URL'];
        const pciServiceToken =
          options?.hardwareDaemons?.pciServiceToken ??
          process.env['PANOPTESH_PCI_SERVICE_TOKEN'] ??
          '';

        let vaultAuthResult:
          | {
              success: boolean;
              vposAuthCode?: string;
              maskedPan?: string;
              cardBrand?: string;
              error?: string;
            }
          | null = null;
        if (pciVaultUrl) {
          try {
            const chargeRes = await fetch(
              `${pciVaultUrl.replace(/\/+$/, '')}/api/pci/authorize-and-charge`,
              {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  'x-pci-service-token': pciServiceToken,
                },
                body: JSON.stringify({
                  token: paymentToken,
                  amount: settledAmountTry,
                  currency: 'TRY',
                  merchantTransactionRef: folioId,
                }),
              },
            );
            const parsedVault = (await chargeRes.json().catch(() => null)) as
              | {
                  success?: boolean;
                  vposAuthCode?: string;
                  maskedPan?: string;
                  cardBrand?: string;
                  error?: string;
                }
              | null;
            if (chargeRes.status === 200 && parsedVault?.success === true && parsedVault.vposAuthCode) {
              vaultAuthResult = {
                success: true,
                vposAuthCode: parsedVault.vposAuthCode,
                ...(parsedVault.maskedPan ? { maskedPan: parsedVault.maskedPan } : {}),
                ...(parsedVault.cardBrand ? { cardBrand: parsedVault.cardBrand } : {}),
              };
            } else {
              vaultAuthResult = {
                success: false,
                error: parsedVault?.error ?? `PCI_VAULT_HTTP_${chargeRes.status}`,
              };
            }
          } catch (err: unknown) {
            vaultAuthResult = {
              success: false,
              error: err instanceof Error ? err.message : 'PCI_VAULT_UNREACHABLE',
            };
          }
        }

        if (!pciVaultUrl || !vaultAuthResult?.success || !vaultAuthResult.vposAuthCode) {
          res.writeHead(402, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'PAYMENT_DECLINED',
              reason: !pciVaultUrl
                ? 'PCI_VAULT_NOT_CONFIGURED'
                : (vaultAuthResult?.error ?? 'VPOS_AUTHORIZATION_DECLINED'),
              folioBalanceTry: store.folioBalanceTry,
            }),
          );
          return;
        }

        const vposAuthCode = vaultAuthResult.vposAuthCode;
        const settlementDescription = `1-Click Express Checkout Settlement (${paymentMethod} · Auth ${vposAuthCode})`;
        const settlementAmountTry = `-${settledAmountTry}`;
        const settlementLineItem: GuestFolioChargeItem = {
          date: new Date().toISOString().slice(0, 10),
          outlet: 'Express Checkout (GİB e-Arşiv)',
          description: settlementDescription,
          netAmountTry: settlementAmountTry,
          amountTry: settlementAmountTry,
          category: 'Settlement',
          taxNote: `e-Arşiv #${eArchiveDocNo} (ETTN ${ettnUuid.slice(0, 8)}) Staged`,
        };
        const nowIso = new Date().toISOString();
        const nextOutboxIdx = (store.outboxEvents?.length ?? 0) + 1;
        const outboxEventId = `OUTBOX-EARSHIV-${nextOutboxIdx}-${ettnUuid.slice(0, 8).toUpperCase()}`;
        const nextRevision = store.revision + 1;

        const applyCheckoutMemory = (): void => {
          store.folioBalanceTry = '0.00';
          store.folioItems.push(settlementLineItem);
          store.reservationStatus = 'CHECKED_OUT_EXPRESS';
          const checkInMatch =
            store.mobileCheckIns.find((ci) => ci.reservationId === reservationId) ??
            store.mobileCheckIns[store.mobileCheckIns.length - 1];
          if (checkInMatch) {
            checkInMatch.status = 'CHECKED_OUT_EXPRESS';
            checkInMatch.checkOutTimeIso = nowIso;
          }
          if (!store.outboxEvents) {
            store.outboxEvents = [];
          }
          store.outboxEvents.push({
            outboxId: outboxEventId,
            eventType: 'GIB_EARSHIV_EXPRESS_CHECKOUT_INVOICE',
            folioId,
            reservationId,
            ettnUuid,
            eArchiveDocNo,
            settledAmountTry,
            status: 'QUEUED_FOR_GIB_EARSHIV',
            createdAtIso: nowIso,
          });
          store.revision = nextRevision;
        };

        if (pgDriver) {
          await ensureSisterAppSnapshotTableAsync(pgDriver);
          const tenantUuid = toDeterministicUuid('tenant', tenantId.trim() || 'default-tenant');
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const baseline = await ensureSisterAppBaselineTx(client, tenantId, SUPERAPP_BUSINESS_DATE);
            const stayUuid = toDeterministicUuid(`stay:${baseline.tenantUuid}`, reservationId);

            await insertBalancedFolioDoubleEntryTx(client, baseline, {
              businessDate: SUPERAPP_BUSINESS_DATE,
              netAmountTry: settledAmountTry,
              kdvRatePct: 0,
              kdvAmountTry: '0.00',
              grossAmountTry: settledAmountTry,
              debitLeg: {
                trxCode: 'VPOS_BANK_CLEAR',
                usaliScheduleCode: 'SCH-99-PAYMENT',
                logoGlAccountCode: '108.01.001',
                transactionGroup: 'SETTLEMENT',
                isRevenue: false,
                isNonFiscalPassthrough: true,
                priorOkcReceiptRef: vposAuthCode.slice(0, 64),
              },
              creditLeg: {
                trxCode: 'PAYMENT',
                usaliScheduleCode: 'SCH-AR-GUEST',
                logoGlAccountCode: '120.01.001',
                transactionGroup: 'SETTLEMENT',
                isRevenue: false,
                isNonFiscalPassthrough: true,
                priorOkcReceiptRef: vposAuthCode.slice(0, 64),
              },
            });

            await client.query(
              `INSERT INTO public.integration_transactional_outbox (
                 outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
                 payload_jsonb, delivery_status
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, 'GIB_UBL_TR', $4, $5::jsonb, 'PENDING'
               )
               ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
              [
                randomUUID(),
                baseline.tenantUuid,
                baseline.vknUuid,
                `EARSHIV:${ettnUuid}:${Date.now()}`,
                JSON.stringify({
                  eventType: 'E_ARSIV_INVOICE',
                  folioId,
                  reservationId,
                  ettnUuid,
                  eArchiveDocNo,
                  settledAmountTry,
                  vposAuthCode,
                  paymentMethod,
                  maskedPan: vaultAuthResult?.maskedPan ?? null,
                }),
              ],
            );

            await client.query(
              `UPDATE public.reservation_stay_occupant
               SET occupant_status = 'CHECKED_OUT',
                   kbs_departure_status = 'DEPARTED_CONFIRMED'
               WHERE tenant_id = $1::uuid AND stay_id = $2::uuid`,
              [baseline.tenantUuid, stayUuid],
            );

            applyCheckoutMemory();
            await saveSisterAppStateSnapshotTx(client, {
              tenantId,
              appId: 'guest-superapp',
              revision: store.revision,
              state: snapshotSuperAppForPg(store),
            });
          });
        } else {
          applyCheckoutMemory();
        }

        await emitCrossAppBridgeEvent(
          'SUPERAPP_EXPRESS_CHECKOUT_COMPLETED',
          {
            folioId,
            reservationId,
            roomNumber,
            guestName,
            paymentMethod,
            vposAuthCode,
            ...(vaultAuthResult.maskedPan ? { maskedPan: vaultAuthResult.maskedPan } : {}),
            ...(vaultAuthResult.cardBrand ? { cardBrand: vaultAuthResult.cardBrand } : {}),
            requestEArsivInvoice,
            ettnUuid,
            eArchiveDocNo,
            outboxEventId,
            outboxQueued: true,
            settledAmountTry,
            remainingFolioBalanceTry: '0.00',
            eArsivStaged: true,
            status: 'CHECKED_OUT_EXPRESS',
          },
          tenantId,
        );

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            data: {
              reservationId,
              roomNumber,
              guestName,
              paymentMethod,
              vposAuthCode,
              ettnUuid,
              eArchiveDocNo,
              outboxEventId,
              outboxQueued: true,
              settledAmountTry,
              remainingFolioBalanceTry: '0.00',
              eArsivStaged: true,
              status: 'CHECKED_OUT_EXPRESS',
            },
            reservationId,
            roomNumber,
            guestName,
            paymentMethod,
            vposAuthCode,
            ...(vaultAuthResult.maskedPan ? { maskedPan: vaultAuthResult.maskedPan } : {}),
            ...(vaultAuthResult.cardBrand ? { cardBrand: vaultAuthResult.cardBrand } : {}),
            ettnUuid,
            eArchiveDocNo,
            outboxEventId,
            outboxQueued: true,
            settledAmountTry,
            remainingFolioBalanceTry: '0.00',
            eArsivStaged: true,
            status: 'CHECKED_OUT_EXPRESS',
            checkout: {
              folioId,
              reservationId,
              roomNumber,
              guestName,
              paymentMethod,
              vposAuthCode,
              ettnUuid,
              eArchiveDocNo,
              outboxEventId,
              outboxQueued: true,
              settledAmountTry,
              remainingBalanceTry: '0.00',
              remainingFolioBalanceTry: '0.00',
              eArsivStaged: true,
              status: 'CHECKED_OUT_EXPRESS',
              checkedOutAtIso: nowIso,
            },
            revision: store.revision,
          }),
        );
        return;
      }

      // 8d. Offline PWA Cacheable Credentials, Tapu Certificates & Resort Maps
      if (
        req.method === 'GET' &&
        (pathname.startsWith('/certificates/') ||
          pathname.startsWith('/credentials/') ||
          pathname.startsWith('/maps/'))
      ) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            assetPath: pathname,
            tenantId,
            revision: store.revision,
            cachedOfflineReady: true,
          }),
        );
        return;
      }

      // 9. Server-Rendered HTML Workstations (GET /, /guest, /thermal-spa, /folio-checkout, /owner-portal, /rci-exchange, /general-assembly)
      if (
        req.method === 'GET' &&
        (pathname === '/' ||
          pathname === '/guest' ||
          pathname === '/thermal-spa' ||
          pathname === '/folio-checkout' ||
          pathname === '/owner-portal' ||
          pathname === '/rci-exchange' ||
          pathname === '/general-assembly')
      ) {
        if (!staffAuthValid && !guestTokenCheck.valid && !ownerTokenCheck.valid) {
          const portalBase = (process.env['PANOPTESH_PORTAL_URL'] ?? 'http://127.0.0.1:4100').replace(/\/$/, '');
          res.writeHead(302, {
            Location: `${portalBase}/login?returnTo=${encodeURIComponent(req.url ?? '/')}`,
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        const rawTabParam = parsedUrl.searchParams.get('tab')?.toUpperCase();
        const activeTabOverride =
          rawTabParam === 'DIGITAL_KEY' ||
          rawTabParam === 'THERMAL_SPA' ||
          rawTabParam === 'FOLIO_CHECKOUT' ||
          rawTabParam === 'OWNER_PORTAL' ||
          rawTabParam === 'ALL'
            ? rawTabParam
            : undefined;

        const html = renderGuestSuperAppDocumentHtml({
          activePath: pathname,
          activeTabOverride,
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
      const message = err instanceof Error ? err.message : String(err);
      const pgCode = String((err as { code?: unknown })?.code ?? '');
      if (isPgConnectivityError(err)) {
        if (!res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: 'POSTGRES_PERSISTENCE_UNAVAILABLE',
            message,
          }),
        );
        return;
      }
      if (pgCode === '23P01' || message.includes('spa_appointment_cabin_excl')) {
        if (!res.headersSent) {
          res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(
          safeJsonStringify({
            ok: false,
            error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
            message,
          }),
        );
        return;
      }
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(
        safeJsonStringify({
          ok: false,
          error: message,
        }),
      );
    }
  });

  return server;
}
