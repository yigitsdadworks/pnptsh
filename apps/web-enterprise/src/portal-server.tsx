/**
 * @panoptesh/web-enterprise — Unified Browser Portal & HTTP Server
 *
 * Provides:
 * 1. resolveDedicatedScreenVNode:
 *    - Maps all canonical screenIds and appSuites to rich dedicated .tsx screens.
 *    - Falls back to UniversalScreenWorkspace for any other screenId in SCREEN_CATALOGUE (192 total screens).
 * 2. PanopteshUnifiedPortalApp:
 *    - Complete enterprise shell with top suite switcher, WAN Partition status bar,
 *      Cmd+K Omnibox jumper, 192-screen department explorer + 32 report families sidebar,
 *      and active screen viewport.
 * 3. renderPortalDocumentHtml:
 *    - Deterministic server-rendered HTML document with high-contrast slate ERP CSS,
 *      semantic dark theme, and client-side keyboard shortcut (Cmd/Ctrl+K) enhancers.
 * 4. createPanopteshPortalServer:
 *    - Zero-dependency node:http portal server handling:
 *      - GET / and GET /portal (HTML)
 *      - GET /api/healthz (JSON edge health telemetry)
 *      - GET /api/screens (JSON 192-screen & 32-report manifest)
 *      - POST /api/workflows/* and GET /api/workflows/* (forwards to EdgeHttpRpcGateway)
 *      - POST /api/trpc/* and GET /api/trpc/* (forwards to EdgeHttpRpcGateway)
 */

import crypto from 'node:crypto';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { performance } from 'node:perf_hooks';
import {
  h,
  Fragment,
  resolveUiActionTarget,
  humanizeRole,
  stripMarkdownSyntax,
  getInitials,
  formatStaffName,
  type VNode,
  type FC,
} from '@panoptesh/ui';
import {
  SCREEN_CATALOGUE,
  REPORT_CATALOGUE,
  type ScreenDefinition,
  KbsIncompleteIdentityError,
  normalizeKbsGender,
} from '@panoptesh/contracts';
import * as KernelNamespace from '@panoptesh/kernel';
import {
  Decimal,
  Money,
  allocateKurusWaterfall,
  RationalShare,
  computeEightStepHospitalityWaterfall,
  can,
  resolveRolePrivilegeTier,
  getRoleByCode,
  UNAUTHENTICATED_TENANT_UUID,
  resolveTenantUuidFromIdentifier,
  isInsecureDevBypassAllowed,
  toClientSafeError,
  grantServerVerifiedCheckerApproval,
  assertSafeOutboundHttpUrlWithDnsAsync,
  SsrfBlockedError,
  type ActorContext,
  type PolicyEvaluationContext,
  type SgkEmploymentStatus,
} from '@panoptesh/kernel';
import { evaluateKmkArt31ProxyLimit } from '@panoptesh/domain';
import {
  StaffIamAuthenticator as DirectStaffIamAuthenticator,
  verifyStaffBadgeSwitchAsync as directVerifyStaffBadgeSwitchAsync,
  verifySignedSessionToken as directVerifySignedSessionToken,
  verifyStaffUserActiveInPostgresAsync as directVerifyStaffUserActiveInPostgresAsync,
  hydrateActorWithLiveRole as directHydrateActorWithLiveRole,
  verifyCryptographicMakerCheckerAsync as directVerifyCryptographicMakerCheckerAsync,
  buildActorContextFromSessionPayload as directBuildActorContextFromSessionPayload,
  listRegisteredStaffDirectoryMembers as directListRegisteredStaffDirectoryMembers,
  getStaffDirectoryMember as directGetStaffDirectoryMember,
  loadStaffDirectoryFromPostgres as directLoadStaffDirectoryFromPostgres,
  signActorSessionContext as directSignActorSessionContext,
  verifyActorSessionSignature as directVerifyActorSessionSignature,
  verifyActorSessionHeader as directVerifyActorSessionHeader,
  mintSignedActorContextHeaders as directMintSignedActorContextHeaders,
  verifyBridgeEventSignature as directVerifyBridgeEventSignature,
} from '../../../packages/kernel/src/policy/staff-auth-verifier.js';
import {
  getSharedPostgresPoolDriver,
  toDeterministicUuid,
  resolveKvkkArt9CrossBorderNotice,
  CanonicalFnbSpaRepository,
  ServiceTicketRepository,
  TimeshareHoaRepository,
  TimeshareConflictError,
  renderOwnerStatementHtml,
  RealtimeOutboxRepository,
  buildTenantScopedSseTopic,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  DomainCrudError,
  resolveTenantWriteContextTx,
  resolveProfitCenterVknTx,
  resolveTenantContextErrorHttpStatus,
  insertBalancedFolioDoubleEntryTx,
  resolveActiveFolioWindowByRoomOrReservation,
  resolveStatutoryTaxRatesTx,
  resolveBusinessDateTx,
  resolvePosBomRecipeIngredientsTx,
  depleteFefoBySkuAtomicTx,
  FolioResolutionError,
  recordAuditTrailEventTx,
  ExternalIntegrationHubRepository,
  setReservationFolioRoutingRules,
  HkAuthorizationError,
  HkInterlockError,
  StaffIamPolicyError,
  ReservationConflictError,
  RateRestrictionViolationError,
  RmsPaceForecastError,
  NightAuditPrecheckError,
  NightAuditAuthorizationError,
  EnvKvkkKmsProvider,
  PostgresSubjectEncryptionKeyRepository,
  encryptSubjectPiiFieldWithDek,
  computeIdentityDocBlindIndex,
  decryptProfileIdentityFieldTx,
  encryptProfileIdentityFieldsTx,
  ActorHeaderJtiRepository,
  kdvPercentForPluTaxTypeCode,
  checkDatabaseSchemaParityAsync,
  type DatabaseSchemaParityResult,
  type TicketActorContext,
  type TicketInboundChannel,
  type TicketCategoryCode,
  type TicketPriorityCode,
  type TicketVisibilityScope,
  type TicketStatus,
  type TicketEventAudience,
} from '@panoptesh/db';

const StaffIamAuthenticator =
  KernelNamespace.StaffIamAuthenticator ?? DirectStaffIamAuthenticator;
const verifyStaffBadgeSwitchAsync =
  KernelNamespace.verifyStaffBadgeSwitchAsync ?? directVerifyStaffBadgeSwitchAsync;
const verifySignedSessionToken =
  KernelNamespace.verifySignedSessionToken ?? directVerifySignedSessionToken;
const buildActorContextFromSessionPayload =
  KernelNamespace.buildActorContextFromSessionPayload ??
  directBuildActorContextFromSessionPayload;
const listRegisteredStaffDirectoryMembers =
  KernelNamespace.listRegisteredStaffDirectoryMembers ??
  directListRegisteredStaffDirectoryMembers;
const getStaffDirectoryMember =
  KernelNamespace.getStaffDirectoryMember ?? directGetStaffDirectoryMember;
const loadStaffDirectoryFromPostgres =
  KernelNamespace.loadStaffDirectoryFromPostgres ?? directLoadStaffDirectoryFromPostgres;
const signActorSessionContext =
  KernelNamespace.signActorSessionContext ?? directSignActorSessionContext;
const verifyActorSessionSignature =
  KernelNamespace.verifyActorSessionSignature ?? directVerifyActorSessionSignature;
const verifyActorSessionHeader =
  KernelNamespace.verifyActorSessionHeader ?? directVerifyActorSessionHeader;
const mintSignedActorContextHeaders =
  KernelNamespace.mintSignedActorContextHeaders ?? directMintSignedActorContextHeaders;
const verifyBridgeEventSignature =
  KernelNamespace.verifyBridgeEventSignature ?? directVerifyBridgeEventSignature;
void signActorSessionContext;
void verifyActorSessionSignature;
const canEvaluateAbac = KernelNamespace.can;
const mintSignedSessionToken = KernelNamespace.mintSignedSessionToken;
import {
  renderToHtml,
  UniversalScreenWorkspace,
  WanPartitionAmberBanner,
  renderHospitalityAssetHeadLinks,
  renderHospitalityExternalScriptTag,
  tryServeStaticUiAsset,
} from '@panoptesh/ui';
import {
  EdgeHttpRpcGateway,
  type EdgeGatewayOptions,
  DOMAIN_ROUTER_REGISTRY,
  getRouterStateSynchronizer,
  OfflineDowntimePackEngine,
  type CanonicalDomainRouterKey,
  type OfflineMutationType,
  type OfflineMutationContract,
  type ConflictRecord,
  type EncryptedDowntimePack,
} from '@panoptesh/edge-api-server';
import {
  // HttpKbsSoapTransmitter retired in Wave-16 Sprint 03 (O-P2-8)
} from '@panoptesh/connector-tr-statutory';
import {
  HttpLogoRestApiClient,
  pushGlMahsupVoucher,
} from '@panoptesh/connector-logo-rest';
import {
  HttpSanTsgTourVisioAndOtaClient,
} from '@panoptesh/connector-ota-santsg';
import {
  encodeGmp3BinaryTlvFrame,
  computeCrc16Ccitt,
  detectStaleOrOfflineHardwareDevicesAsync,
  type HardwareDeviceOfflineAlarm,
} from '@panoptesh/edge-lan-hardware-service';
import {
  buildDesfireEv3ApduSequence,
  computeIso14443Crc32,
} from '@panoptesh/station-usb-bridge';

export interface GodViewHardwareAlarmSnapshot {
  readonly tenantId: string;
  readonly alarms: readonly HardwareDeviceOfflineAlarm[];
  readonly offlineCount: number;
  readonly staleCount: number;
  readonly degradedCount: number;
  readonly checkedAtIso: string;
}

export async function getGodViewHardwareDeviceAlarmsAsync(
  driver: PostgresPoolSqlDriver,
  tenantUuid: string,
  staleThresholdSeconds: number = 90,
): Promise<GodViewHardwareAlarmSnapshot> {
  const alarms = await driver.withTenantTransaction(tenantUuid, async (client) =>
    detectStaleOrOfflineHardwareDevicesAsync(
      (sql, params) => client.query<Record<string, unknown>>(sql, params),
      tenantUuid,
      staleThresholdSeconds,
    ),
  );
  return {
    tenantId: tenantUuid,
    alarms,
    offlineCount: alarms.filter((a) => a.alarmCode === 'HARDWARE_DEVICE_OFFLINE').length,
    staleCount: alarms.filter((a) => a.alarmCode === 'HARDWARE_DEVICE_HEARTBEAT_STALE').length,
    degradedCount: alarms.filter((a) => a.alarmCode === 'HARDWARE_DEVICE_DEGRADED').length,
    checkedAtIso: new Date().toISOString(),
  };
}

let cachedPortalSchemaParity: DatabaseSchemaParityResult | null = null;
let cachedPortalSchemaParityAtMs = 0;
const PORTAL_SCHEMA_PARITY_TTL_MS = 30_000;

export function getCachedPortalSchemaParity(): DatabaseSchemaParityResult | null {
  return cachedPortalSchemaParity;
}

export function setPortalSchemaParityCache(result: DatabaseSchemaParityResult | null): void {
  cachedPortalSchemaParity = result;
  cachedPortalSchemaParityAtMs = result ? Date.now() : 0;
}

export async function refreshPortalSchemaParityAsync(options?: {
  force?: boolean;
  requiredStep?: number;
}): Promise<DatabaseSchemaParityResult> {
  const nowMs = Date.now();
  if (
    !options?.force &&
    options?.requiredStep === undefined &&
    cachedPortalSchemaParity &&
    nowMs - cachedPortalSchemaParityAtMs < PORTAL_SCHEMA_PARITY_TTL_MS
  ) {
    return cachedPortalSchemaParity;
  }
  const pgDriver = getSharedPostgresPoolDriver();
  const result = await checkDatabaseSchemaParityAsync(pgDriver, {
    requiredStep: options?.requiredStep,
  });
  cachedPortalSchemaParity = result;
  cachedPortalSchemaParityAtMs = nowMs;
  return result;
}

export {
  LiveStatefulScreenWorkbench,
  queryLiveScreenStateSnapshot,
  renderLiveDomainRecordsTable,
  resolveDefaultRpcForScreen,
  type LiveScreenStateSnapshot,
  type LiveDepartmentSummary,
  type InteractiveFormField,
} from './live-workbench-hydrator.js';
import {
  LiveStatefulScreenWorkbench,
  queryLiveScreenStateSnapshot,
  resolveDefaultRpcForScreen,
  type LiveScreenStateSnapshot,
} from './live-workbench-hydrator.js';

// Dedicated screens from @panoptesh/web-enterprise
import {
  TapeChartScreen,
  ExpressCheckInScreen,
  NWindowFolioScreen,
  NightAuditScreen,
} from './screens/PMSScreens.js';
import {
  GodViewCommandWallScreen,
} from './screens/ExecutiveAndDeptScreens.js';
import {
  ReportCatalogueStudioScreen,
} from './screens/FinanceAndStatutoryScreens.js';
import {
  MedicalFtrAndHealthTourismScreen,
  KidsClubAndRecreationScreen,
} from './screens/MedicalAndRecreationScreens.js';
import { renderDept01To04Screen } from './screens/Depts01To04CompleteScreens.js';
import { renderDept05To08Screen } from './screens/Depts05To08CompleteScreens.js';
import { renderDept09To12Screen } from './screens/Depts09To12CompleteScreens.js';
import { renderDept13To16Screen } from './screens/Depts13To16CompleteScreens.js';
import { renderDept17To20Screen } from './screens/Depts17To20CompleteScreens.js';
import {
  refreshLivePgSnapshot,
  getFacilityTopologyRepo,
  getDynamicDomainTableRepo,
  getOtaChannelManagerRepo,
  getRmsRateCalendarRepo,
  getRmsPaceForecastRepo,
  getReservationLifecycleRepo,
  getCoreFolioNightAuditRepo,
  getCoreHkCmmsRepo,
  getCoreStaffIamRepo,
  getCorePmsOpsRepo,
  getExternalIntegrationHubRepo,
  getCanonicalFnbSpaRepo,
  getCachedLivePgSnapshot,
  getLivePgCacheTelemetry,
} from './live-pg-cache.js';
import {
  LiveFolioBillingPanel,
  LiveNightAuditPanel,
  LiveExpressCheckInPanel,
} from './screens/LiveCorePmsSpinePanels.js';
import {
  DRAWER_TO_PARENT_WORKSPACE_MAP,
  WorkspaceQuickDrawersStrip,
  ContextualDrawerOverlayContent,
  getDrawersForWorkspace,
  isStrictDomainDrawer,
  validateDrawerDomainPayload,
} from './drawer-overlay-engine.js';

// POS/KDS domain helpers & FNB-04 KDS view
import {
  CoursePacedKdsScreen,
  TouchPosTerminalController,
  allocateDiscountsAcrossPosLines,
  computeNetAndKdvFromGross,
  type PosOrderLine,
  type PosPluItem,
  type DiscountablePosLineInput,
  type PersistedPosDiscountInput,
  type SupportedKdvRate,
  type LivePosCheckItem,
} from '@panoptesh/pos-kds-terminal';

// Ensure JSX Fragment is actively utilized
void Fragment;

// ============================================================================
// 1. Unauthenticated Fail-Closed Guest Context
// ============================================================================

export const PORTAL_GUEST_READ_ONLY_ACTOR: ActorContext = {
  id: 'GUEST-UNAUTHENTICATED',
  tenantUuid: UNAUTHENTICATED_TENANT_UUID,
  roleCode: 'GUEST_READ_ONLY',
  roleIndex: 0,
  isActive: false,
  sgkVerified: false,
  allowedVknIds: [],
  allowedBlockIds: [],
  allowedOutletIds: [],
  singleActorLimitTry: 0,
};

export const PORTAL_POS_SUPERVISOR_ROLES = new Set([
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

async function verifyPortalPosSupervisorPinAsync(
  pgDriver: ReturnType<typeof getSharedPostgresPoolDriver>,
  tenantUuid: string,
  candidatePin: string,
  supervisorActorId: string,
): Promise<{ authorized: boolean; verifiedActorId?: string }> {
  const trimmedPin = candidatePin.trim();
  const trimmedActorId = supervisorActorId.trim();
  if (!trimmedPin || !trimmedActorId) {
    return { authorized: false };
  }
  try {
    await loadStaffDirectoryFromPostgres(pgDriver, tenantUuid);
  } catch {
    // Best-effort PG staff load
  }
  const member = getStaffDirectoryMember(trimmedActorId);
  if (
    member &&
    member.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' &&
    PORTAL_POS_SUPERVISOR_ROLES.has(member.roleCode) &&
    (await StaffIamAuthenticator.verifyPinHashConstantTimeAsync(trimmedPin, member.pinSalt, member.pinHashHex))
  ) {
    return { authorized: true, verifiedActorId: member.actorId };
  }
  return { authorized: false };
}

function parsePortalPosMoney(raw: unknown, fallback = '0.00'): Money {
  const cleaned = String(raw ?? '').replace(/[^0-9.-]/g, '').trim();
  if (!cleaned) return Money.from(fallback, 'TRY');
  try {
    const dec = new Decimal(cleaned);
    return Money.from(dec.isFinite() ? dec.toFixed(2) : fallback, 'TRY');
  } catch {
    return Money.from(fallback, 'TRY');
  }
}

// ============================================================================
// 2. Dedicated Screen Resolver
// ============================================================================

/**
 * Resolves canonical screenIds to dedicated .tsx screens.
 * For any unmapped screen in SCREEN_CATALOGUE (192 total screens),
 * cleanly falls back to UniversalScreenWorkspace.
 */
export function resolveDedicatedScreenVNode(
  screenId?: string,
  actor: ActorContext = PORTAL_GUEST_READ_ONLY_ACTOR,
  tenantId: string = '',
): VNode {
  const normId = (screenId ?? '').trim().toUpperCase();
  const liveSnapshot = queryLiveScreenStateSnapshot(normId || 'PMS-01', actor, tenantId);

  // Canonical Screen ID mappings
  switch (normId) {
    // Core Front Office & Reception (Layer 04 Workstations)
    case 'PMS-01':
      return <TapeChartScreen {...({ liveState: liveSnapshot } as any)} />;

    case 'PMS-03':
      return (
        <div class="space-y-4">
          <header class="neon-page-header">
            <div class="neon-page-main">
              <div class="neon-page-title-row">
                <span class="neon-page-code">PMS-03</span>
                <h1 class="neon-page-title">Express Check-In &amp; KBS Verification</h1>
              </div>
              <p class="neon-page-subtitle">Passport MRZ scanning, Law 1774 KBS police dispatch, and digital room key encoding.</p>
            </div>
            <div class="neon-page-actions">
              <span class="atelier-pill atelier-pill--neutral">Front Office</span>
            </div>
          </header>
          <LiveExpressCheckInPanel liveState={liveSnapshot} />
          <details className="neon-form-disclosure" style="margin-top: 16px;">
            <summary>
              <span>Additional Front Desk Workstation Controls</span>
              <span style="font-size:12px;color:var(--text-muted);">Passport MRZ &amp; Encoder</span>
            </summary>
            <div className="neon-form-disclosure-body">
              <ExpressCheckInScreen {...({ liveState: liveSnapshot } as any)} />
            </div>
          </details>
        </div>
      );

    case 'PMS-05':
      return (
        <div class="space-y-4">
          <header class="neon-page-header">
            <div class="neon-page-main">
              <div class="neon-page-title-row">
                <span class="neon-page-code">PMS-05</span>
                <h1 class="neon-page-title">Guest Folio &amp; Multi-VKN Billing Studio</h1>
              </div>
              <p class="neon-page-subtitle">Multi-window split folios, 8-step hospitality tax waterfall, and GİB e-Fatura / e-Arşiv billing.</p>
            </div>
            <div class="neon-page-actions">
              <span class="atelier-pill atelier-pill--neutral">Front Office</span>
            </div>
          </header>
          <LiveFolioBillingPanel liveState={liveSnapshot} />
          <details className="neon-form-disclosure" style="margin-top: 16px;">
            <summary>
              <span>Additional Folio &amp; Window Controls</span>
              <span style="font-size:12px;color:var(--text-muted);">Multi-Window Split</span>
            </summary>
            <div className="neon-form-disclosure-body">
              <NWindowFolioScreen {...({ liveState: liveSnapshot } as any)} />
            </div>
          </details>
        </div>
      );

    case 'PMS-10':
      return (
        <div class="space-y-4">
          <header class="neon-page-header">
            <div class="neon-page-main">
              <div class="neon-page-title-row">
                <span class="neon-page-code">PMS-10</span>
                <h1 class="neon-page-title">Night Audit &amp; End-of-Day Rollover</h1>
              </div>
              <p class="neon-page-subtitle">Pre-audit variance checks, automated room &amp; tax posting, and business-date rollover.</p>
            </div>
            <div class="neon-page-actions">
              <span class="atelier-pill atelier-pill--neutral">Front Office</span>
            </div>
          </header>
          <LiveNightAuditPanel liveState={liveSnapshot} />
          <details className="neon-form-disclosure" style="margin-top: 16px;">
            <summary>
              <span>Additional Night Audit Stage Controls</span>
              <span style="font-size:12px;color:var(--text-muted);">Pre-Check &amp; Ledger</span>
            </summary>
            <div className="neon-form-disclosure-body">
              <NightAuditScreen {...({ liveState: liveSnapshot } as any)} />
            </div>
          </details>
        </div>
      );

    // Executive Command Wall (EXEC-01B; EXEC-01 aliases cleanly to EXEC-01A Morning Flash)
    case 'EXEC-01B':
      return <GodViewCommandWallScreen {...({ liveState: liveSnapshot } as any)} />;

    case 'RPT-STUDIO':
      return <ReportCatalogueStudioScreen {...({ liveState: liveSnapshot } as any)} />;

    // Non-catalogue legacy screen aliases with liveState forwarded
    case 'MED-02':
    case 'MED-03':
    case 'MED-04':
      return <MedicalFtrAndHealthTourismScreen {...({ liveState: liveSnapshot } as any)} />;

    case 'REC-01':
    case 'REC-03':
    case 'REC-05':
      return <KidsClubAndRecreationScreen {...({ liveState: liveSnapshot } as any)} />;

    case 'FNB-04':
      return <CoursePacedKdsScreen {...({ liveState: liveSnapshot, serverNowIso: new Date().toISOString() } as any)} />;

    default:
      // If it's a report family code like RPT-01..32, show ReportCatalogueStudioScreen
      if (normId.startsWith('RPT-')) {
        return <ReportCatalogueStudioScreen selectedFamilyCode={normId} {...({ liveState: liveSnapshot } as any)} />;
      }
      // If no screenId specified at all, default to PMS-01 TapeChartScreen
      if (!normId) {
        return <TapeChartScreen {...({ liveState: liveSnapshot } as any)} />;
      }
      // Dispatch to our complete 20-Department (192/192) dedicated .tsx screen suites
      const deptDedicatedVNode =
        (renderDept01To04Screen as (id: string, live?: LiveScreenStateSnapshot) => VNode | null)(normId, liveSnapshot) ??
        (renderDept05To08Screen as (id: string, live?: LiveScreenStateSnapshot) => VNode | null)(normId, liveSnapshot) ??
        (renderDept09To12Screen as (id: string, live?: LiveScreenStateSnapshot) => VNode | null)(normId, liveSnapshot) ??
        (renderDept13To16Screen as (id: string, live?: LiveScreenStateSnapshot) => VNode | null)(normId, liveSnapshot) ??
        (renderDept17To20Screen as (id: string, live?: LiveScreenStateSnapshot) => VNode | null)(normId, liveSnapshot);
      if (deptDedicatedVNode) {
        return deptDedicatedVNode;
      }
      // Fallback to UniversalScreenWorkspace only for custom/adhoc screen IDs outside the 192 cataloged screens
      return <UniversalScreenWorkspace screenId={normId} actor={actor} />;
  }
}

// ============================================================================
// 2B. 192-Screen Canonical Domain Router & Procedure Resolver
// ============================================================================

export interface ResolvedScreenRpc {
  readonly router: CanonicalDomainRouterKey;
  readonly procedure: string;
}

/**
 * Resolves any of the 192 canonical screens in SCREEN_CATALOGUE
 * to its target EdgeHttpRpcGateway domain router and procedure.
 */
export function resolveScreenToRpc(
  screenCode: string,
  actionType: 'QUERY' | 'MUTATION' = 'MUTATION',
): ResolvedScreenRpc {
  const normId = (screenCode ?? '').trim().toUpperCase();
  const mapped = resolveDefaultRpcForScreen(normId);
  const router = mapped.router;

  const routerMeta = DOMAIN_ROUTER_REGISTRY[router];
  const procs = Object.values(routerMeta.procedures);
  const targetProc =
    actionType === 'QUERY'
      ? procs.find((p) => p.callType === 'QUERY') ?? procs[0]
      : procs.find((p) => p.callType === 'MUTATION') ?? procs[0];

  return {
    router,
    procedure:
      actionType === 'QUERY' && mapped.queryProc === 'executeCanonicalReportView'
        ? 'executeCanonicalReportView'
        : targetProc?.procedureName ?? (actionType === 'QUERY' ? mapped.queryProc : mapped.mutationProc),
  };
}

// ============================================================================
// 3. PanopteshUnifiedPortalApp (.tsx Component)
// ============================================================================

export interface PanopteshUnifiedPortalAppProps {
  readonly currentScreenId?: string | undefined;
  readonly searchQuery?: string | undefined;
  readonly actor?: ActorContext | undefined;
  readonly isWanPartitioned?: boolean | undefined;
  readonly partitionDurationMinutes?: number | undefined;
  readonly pendingOutboxTxCount?: number | undefined;
  readonly drawerId?: string | undefined;
  readonly entityId?: string | undefined;
  readonly tenantId?: string | undefined;
  readonly lang?: 'tr' | 'en' | undefined;
}

interface DeptSidebarMeta {
  readonly shortLabel: string;
  readonly accent: string;
  readonly paths: readonly string[];
}

const DEPT_SIDEBAR_META: Readonly<Record<number, DeptSidebarMeta>> = {
  1: { shortLabel: 'Executive', accent: '#f59e0b', paths: ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'] },
  2: { shortLabel: 'Revenue & Yield', accent: '#10b981', paths: ['M22 7 13.5 15.5 8.5 10.5 2 17', 'M16 7h6v6'] },
  3: { shortLabel: 'Reservations', accent: '#06b6d4', paths: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'm9 16 2 2 4-4'] },
  4: { shortLabel: 'Sales & MICE', accent: '#8b5cf6', paths: ['M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16', 'M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z'] },
  5: { shortLabel: 'Front Office', accent: '#14b8a6', paths: ['M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z', 'M16.5 7.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z'] },
  6: { shortLabel: 'Guest Relations', accent: '#ec4899', paths: ['M3 20a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1Z', 'M20 16a8 8 0 1 0-16 0', 'M12 4v4', 'M10 4h4'] },
  7: { shortLabel: 'Housekeeping', accent: '#38bdf8', paths: ['M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z'] },
  8: { shortLabel: 'Technical CMMS', accent: '#f97316', paths: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'] },
  9: { shortLabel: 'F&B Outlets', accent: '#f43f5e', paths: ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7'] },
  10: { shortLabel: 'Culinary & KDS', accent: '#fb923c', paths: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'] },
  11: { shortLabel: 'Thermal Spa', accent: '#f97316', paths: ['M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z'] },
  12: { shortLabel: 'Medical FTR', accent: '#a855f7', paths: ['M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z', 'M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27'] },
  13: { shortLabel: 'Recreation', accent: '#22c55e', paths: ['M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z', 'm16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z'] },
  14: { shortLabel: 'Procurement WMS', accent: '#eab308', paths: ['M16.5 9.4 7.55 4.24', 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z', 'M3.29 7 12 12l8.71-5', 'M12 22V12'] },
  15: { shortLabel: 'Devremülk HOA', accent: '#d97706', paths: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4', 'M10 10h4', 'M10 14h4', 'M10 18h4'] },
  16: { shortLabel: 'Finance & Acc.', accent: '#eab308', paths: ['M3 22h18', 'M6 18v-7', 'M10 18v-7', 'M14 18v-7', 'M18 18v-7', 'M12 2 2 7h20Z'] },
  17: { shortLabel: 'HR & Lojman', accent: '#6366f1', paths: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'] },
  18: { shortLabel: 'Guest SuperApp', accent: '#0ea5e9', paths: ['M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M12 18h.01'] },
  19: { shortLabel: 'Security & Inf.', accent: '#ef4444', paths: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z', 'm9 12 2 2 4-4'] },
  20: { shortLabel: 'Digital & Mktg', accent: '#ec4899', paths: ['M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z', 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'] },
};

const REPORT_SIDEBAR_META: DeptSidebarMeta = {
  shortLabel: 'Reports (32)',
  accent: '#eab308',
  paths: ['M3 3v18h18', 'M18 17V9', 'M13 17V5', 'M8 17v-3'],
};

function renderLucideIcon(paths: readonly string[], color?: string): VNode {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="sidebar-lucide-icon"
      style={color ? `color:${color};` : undefined}
    >
      {paths.map((d) => (
        <path d={d} />
      ))}
    </svg>
  );
}

export const PanopteshUnifiedPortalApp: FC<PanopteshUnifiedPortalAppProps> = ({
  currentScreenId,
  searchQuery,
  actor = PORTAL_GUEST_READ_ONLY_ACTOR,
  isWanPartitioned = false,
  partitionDurationMinutes = 0,
  pendingOutboxTxCount = 0,
  drawerId,
  entityId,
  tenantId = '',
  lang = 'en',
}) => {
  const activeScreenId = (currentScreenId || 'PMS-01').trim().toUpperCase();
  const activeLang: 'tr' | 'en' = lang === 'tr' ? 'tr' : 'en';
  const query = (searchQuery || '').trim().toLowerCase();

  const screenDef = SCREEN_CATALOGUE.find((s) => s.code === activeScreenId);
  const isDrawerScreen =
    screenDef?.type === 'DRAWER' ||
    Boolean(drawerId) ||
    Boolean(DRAWER_TO_PARENT_WORKSPACE_MAP[activeScreenId]);
  const effectiveDrawerCode = (drawerId || activeScreenId).toUpperCase();
  const parentWorkspaceId =
    (isDrawerScreen ? DRAWER_TO_PARENT_WORKSPACE_MAP[effectiveDrawerCode] : undefined) ??
    (activeScreenId || 'PMS-01');

  // Group screens by department (Depts 01..20)
  const departmentsMap = new Map<number, { departmentName: string; screens: ScreenDefinition[] }>();
  for (const screen of SCREEN_CATALOGUE) {
    if (query) {
      const matches =
        screen.code.toLowerCase().includes(query) ||
        screen.name.toLowerCase().includes(query) ||
        screen.departmentName.toLowerCase().includes(query);
      if (!matches) {
        continue;
      }
    }
    if (!departmentsMap.has(screen.departmentNo)) {
      departmentsMap.set(screen.departmentNo, {
        departmentName: screen.departmentName,
        screens: [],
      });
    }
    departmentsMap.get(screen.departmentNo)!.screens.push(screen);
  }

  // Filter 32 report families
  const filteredReports = REPORT_CATALOGUE.filter((rpt) => {
    if (!query) {
      return true;
    }
    return (
      rpt.code.toLowerCase().includes(query) ||
      rpt.familyName.toLowerCase().includes(query) ||
      rpt.departmentName.toLowerCase().includes(query)
    );
  });

  const activeVNode = resolveDedicatedScreenVNode(activeScreenId, actor, tenantId);
  const snapshotTelemetry = getLivePgCacheTelemetry(tenantId);
  const cachedPgSnap = getCachedLivePgSnapshot(tenantId);
  const snapshotError = snapshotTelemetry.lastRefreshError ?? cachedPgSnap?.snapshotError ?? null;
  const schemaParity = getCachedPortalSchemaParity();
  const screenRpc = resolveScreenToRpc(activeScreenId || 'PMS-01', 'MUTATION');
  let drawerRpc = screenRpc;
  if (isDrawerScreen && effectiveDrawerCode) {
    try {
      drawerRpc = resolveScreenToRpc(effectiveDrawerCode, 'MUTATION');
    } catch {
      drawerRpc = resolveScreenToRpc(parentWorkspaceId || 'PMS-01', 'MUTATION');
    }
  }
  const linkedDrawers = getDrawersForWorkspace(parentWorkspaceId);

  const actorFullNameRaw = (actor as unknown as Record<string, unknown>)['fullName'];
  const actorDisplayName = formatStaffName(
    (typeof actorFullNameRaw === 'string' && actorFullNameRaw.trim() ? actorFullNameRaw : undefined) || actor.id,
    'Staff',
  );
  const actorRoleLabel = humanizeRole(actor.roleCode);
  const actorChipLabel =
    actorDisplayName.trim().toLowerCase() === actorRoleLabel.trim().toLowerCase()
      ? actorRoleLabel
      : `${actorDisplayName} · ${actorRoleLabel}`;
  const actorInitials = getInitials(actorDisplayName, 'SA');
  const actorStationRaw = (actor as unknown as Record<string, unknown>)['stationId'];
  const shiftBadgeLabel =
    typeof actorStationRaw === 'string' && actorStationRaw.trim()
      ? `Shift · ${actorStationRaw.trim()}`
      : 'Active Shift';
  const propertyBadgeLabel =
    typeof actor.tenantId === 'string' && actor.tenantId.trim()
      ? actor.tenantId.trim()
      : tenantId;

  return (
    <div data-testid="panoptesh-unified-portal" class="panoptesh-portal-shell portal-shell">
      {/* 1. Unified 52px Neon Command Header */}
      <header data-testid="portal-top-header" class="neon-topbar">
        <div class="neon-topbar-left">
          <button
            type="button"
            id="neon-mobile-menu-toggle"
            class="neon-mobile-menu-btn"
            aria-label="Open navigation menu"
            title="Navigation Menu"
          >
            ☰
          </button>

          <a href="/?screen=PMS-01" class="neon-brand-mark" style="text-decoration:none;">
            <span class="neon-brand-dot" />
            <span>Panoptes</span>
          </a>
        </div>

        {/* Center: Full Cmd+K Command Search & Hotkey Launcher */}
        <div data-testid="portal-omnibox-bar" class="neon-topbar-center">
          <form method="GET" action="/" class="omnibox-search-form" style="width:100%;">
            <div
              class="neon-cmd-trigger"
              data-testid="portal-omnibox-trigger"
              style="padding:0 8px 0 10px;"
            >
              <input
                type="text"
                name="q"
                value={searchQuery || ''}
                data-testid="portal-omnibox-input"
                class="omnibox-input"
                placeholder="Search..."
                aria-label="Search rooms, guests, PNRs, screens"
                autocomplete="off"
                style="flex:1;min-width:0;background:transparent;border:none;color:var(--text-primary);font-size:12.5px;padding:0;box-shadow:none;"
              />
              <kbd class="neon-kbd neon-desktop-only">⌘K</kbd>
            </div>
          </form>
        </div>

        {/* Right: Help (?) + Single-dot live sync + Accessible User Menu */}
        <div class="neon-topbar-right">
          <button
            type="button"
            class="neon-row-btn neon-desktop-only"
            data-action="open-shortcuts-help"
            data-testid="hotkey-f1-help"
            title="Keyboard Shortcuts (F1)"
            style="width:30px;padding:0;"
          >
            ?
          </button>

          <span
            data-testid="portal-sse-live-indicator"
            title={
              isWanPartitioned
                ? `Campus Edge Active (${partitionDurationMinutes}m) · Outbox: ${pendingOutboxTxCount}`
                : 'Live · All property services synchronized'
            }
            style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--bg-subtle);border:1px solid var(--border-hairline);font-size:12px;font-weight:500;color:var(--text-secondary);"
          >
            <span class={`neon-sync-dot ${isWanPartitioned ? 'neon-sync-dot--warn' : ''}`} />
            <span class="neon-desktop-only">{isWanPartitioned ? 'Edge Mode' : 'Live'}</span>
            <span data-testid="sse-live-stream-status" style="display:none;">
              {isWanPartitioned ? 'WAN_DEGRADED' : 'SYNCHRONIZED'}
            </span>
          </span>

          <div class="portal-user-menu" data-testid="portal-user-menu">
            <button
              type="button"
              id="portal-user-menu-trigger"
              data-testid="portal-user-menu-trigger"
              data-action="toggle-user-menu"
              class="neon-role-chip portal-user-menu-trigger"
              aria-haspopup="menu"
              aria-expanded="false"
              aria-controls="portal-user-menu-dropdown"
              title={actorChipLabel}
            >
              <span class="neon-avatar">{actorInitials}</span>
              <span class="neon-desktop-only" data-testid="operator-role">{actorChipLabel}</span>
              <span data-testid="operator-id" style="display:none;">{actor.id}</span>
              <span class="portal-user-menu-caret" aria-hidden="true">▾</span>
            </button>

            <div
              id="portal-user-menu-dropdown"
              data-testid="portal-user-menu-dropdown"
              class="portal-user-menu-dropdown"
              role="menu"
              aria-labelledby="portal-user-menu-trigger"
              hidden
            >
              <div class="portal-user-menu-header" data-testid="user-menu-operator-header">
                <span class="neon-avatar">{actorInitials}</span>
                <div class="portal-user-menu-header-meta">
                  <span class="portal-user-menu-name" data-testid="user-menu-operator-name">{actorDisplayName}</span>
                  <span class="portal-user-menu-role" data-testid="user-menu-operator-role">{actorRoleLabel}</span>
                  <div class="portal-user-menu-badges">
                    <span class="portal-user-menu-shift-badge" data-testid="user-menu-shift-badge">{shiftBadgeLabel}</span>
                    {propertyBadgeLabel ? (
                      <span class="portal-user-menu-shift-badge" data-testid="user-menu-property-badge">{propertyBadgeLabel}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <hr aria-hidden="true" class="portal-user-menu-sep" />

              <div class="portal-user-submenu-wrap" data-testid="user-menu-operator-switch-submenu">
                <button
                  type="button"
                  id="user-menu-switch-operator-trigger"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded="false"
                  aria-controls="user-menu-switch-operator-panel"
                  class="portal-user-menu-item"
                  data-testid="user-menu-switch-operator-trigger"
                  data-action="toggle-user-submenu"
                >
                  <span>Switch Operator</span>
                  <span class="hint" aria-hidden="true">›</span>
                </button>
                <div
                  id="user-menu-switch-operator-panel"
                  data-testid="user-menu-switch-operator-panel"
                  class="portal-user-submenu-panel"
                  role="menu"
                  aria-labelledby="user-menu-switch-operator-trigger"
                  hidden
                >
                  <button
                    type="button"
                    role="menuitem"
                    class="portal-user-menu-item"
                    data-testid="portal-fast-badge-switch-btn"
                    data-action="open-badge-switch-modal"
                  >
                    <span>Badge / PIN Switch</span>
                    <span class="hint" aria-hidden="true">F12</span>
                  </button>
                  <a
                    href="/login"
                    role="menuitem"
                    class="portal-user-menu-item"
                    data-testid="user-menu-switch-login-link"
                  >
                    <span>Full Operator Sign-In</span>
                  </a>
                </div>
              </div>

              <hr aria-hidden="true" class="portal-user-menu-sep" />

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked="false"
                class="portal-user-menu-item theme-toggle-btn"
                data-action="toggle-theme"
                data-testid="user-menu-theme-toggle"
                aria-label="Toggle light and dark theme"
                title="Switch Light / Dark Theme"
              >
                <span class="theme-toggle-icon" aria-hidden="true">☾</span>
                <span class="theme-toggle-label">Theme</span>
                <span class="hint portal-user-menu-pill" data-theme-pill="true">Light</span>
              </button>

              <div
                class="portal-user-menu-lang-row"
                role="group"
                aria-label="Language"
                data-testid="user-menu-language-toggle"
              >
                <span class="portal-user-menu-lang-label">Language</span>
                <div class="portal-user-menu-lang-pills">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={activeLang === 'tr' ? 'true' : 'false'}
                    class={`portal-lang-btn ${activeLang === 'tr' ? 'is-active' : ''}`}
                    data-action="set-language"
                    data-lang-choice="tr"
                    data-testid="user-menu-lang-tr"
                  >
                    TR
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={activeLang === 'en' ? 'true' : 'false'}
                    class={`portal-lang-btn ${activeLang === 'en' ? 'is-active' : ''}`}
                    data-action="set-language"
                    data-lang-choice="en"
                    data-testid="user-menu-lang-en"
                  >
                    EN
                  </button>
                </div>
              </div>

              <hr aria-hidden="true" class="portal-user-menu-sep" />

              <button
                type="button"
                role="menuitem"
                class="portal-user-menu-item portal-user-menu-item--danger"
                data-action="portal-logout"
                data-testid="user-menu-logout-btn"
                data-logout-endpoint="/api/auth/logout"
              >
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Schema Migration Required Banner (surfaces lagging DB deployments cleanly instead of raw SQL relation errors) */}
      {schemaParity && schemaParity.status === 'SCHEMA_MIGRATION_REQUIRED' && (
        <div
          id="schema-migration-required-banner"
          data-testid="schema-migration-required-banner"
          role="alert"
          style="padding:8px 16px;background:#78350f;color:#fef3c7;border-bottom:1px solid #f59e0b;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:12px;"
        >
          <span>
            <strong>Database Migration Required:</strong>{' '}
            {schemaParity.diagnosticMessage}
          </span>
          <span className="font-mono" style="font-size:11px;opacity:0.9;">
            {schemaParity.checkedAtIso}
          </span>
        </div>
      )}

      {/* Snapshot Degradation Error Banner (surfaces PostgreSQL refresh failures instead of silent stale state) */}
      {snapshotError && (
        <div
          id="snapshot-error-banner"
          data-testid="snapshot-error-banner"
          role="alert"
          style="padding:8px 16px;background:#7f1d1d;color:#fee2e2;border-bottom:1px solid #ef4444;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:12px;"
        >
          <span>
            <strong>Live PostgreSQL Snapshot Refresh Error:</strong> displaying last cached view — {snapshotError}
          </span>
          {snapshotTelemetry.lastRefreshErrorAtIso ? (
            <span className="font-mono" style="font-size:11px;opacity:0.9;">
              {snapshotTelemetry.lastRefreshErrorAtIso}
            </span>
          ) : null}
        </div>
      )}

      {/* Degraded WAN Banner ONLY when actually partitioned */}
      {isWanPartitioned && (
        <div data-testid="portal-wan-status-bar" class="wan-banner-container" style="padding:6px 16px;background:var(--status-warn-bg);border-bottom:1px solid rgba(245,158,11,0.3);">
          <WanPartitionAmberBanner
            isPartitioned={true}
            partitionDurationMinutes={partitionDurationMinutes}
            edgeAutonomousLeaseRemainingMinutes={Math.max(0, 720 - partitionDurationMinutes)}
            pendingOutboxTxCount={pendingOutboxTxCount}
            bannerTone="AMBER_PARTITION_ACTIVE"
          />
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      <div id="neon-drawer-backdrop" class="neon-drawer-backdrop" />

      {/* 3. Portal Body: Left Sidebar + Active Viewport */}
      <div class="portal-body-layout">
        {/* Left Sidebar: Collapsible 216px Labelled Hospitality Sidebar (Expanded on Desktop, Drawer on Mobile) */}
        <aside data-testid="portal-left-sidebar" id="portal-left-sidebar" class="portal-sidebar">
          <div class="sidebar-heading">
            <div class="sidebar-heading-meta">
              <h3 class="heading-title">Resort Directory</h3>
              <span class="heading-badge">Departments &amp; Reports</span>
            </div>
            <button
              type="button"
              id="sidebar-collapse-toggle"
              data-testid="sidebar-collapse-toggle"
              class="sidebar-toggle-btn"
              aria-label="Toggle compact icon sidebar"
              aria-expanded="true"
              title="Collapse / Expand Sidebar"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.85"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M9 3v18" />
                <path d="m14 9-3 3 3 3" />
              </svg>
            </button>
          </div>

          <div class="sidebar-nav-scroll">
            {/* Departments 01..20 */}
            {Array.from(departmentsMap.entries()).map(([deptNo, dept]) => {
              const isCurrentDept = dept.screens.some((s) => s.code === activeScreenId);
              const meta = DEPT_SIDEBAR_META[deptNo] ?? {
                shortLabel: `Dept ${deptNo}`,
                accent: '#38bdf8',
                paths: ['M3 3h18v18H3z'],
              };
              return (
                <details
                  class={`dept-group ${isCurrentDept ? 'is-active-dept' : ''}`}
                  data-dept-short={meta.shortLabel}
                  data-dept-full={dept.departmentName}
                  data-dept-accent={meta.accent}
                  data-dept-count={String(dept.screens.length)}
                  open={isCurrentDept}
                >
                  <summary class="dept-summary" title={`${meta.shortLabel} — ${dept.departmentName}`}>
                    <span class="dept-icon-wrap">
                      {renderLucideIcon(meta.paths)}
                    </span>
                    <span class="dept-name-text">{meta.shortLabel}</span>
                    <span class="dept-screen-count">{dept.screens.length}</span>
                  </summary>
                  <ul class="dept-screens-list">
                    {dept.screens.map((screen) => {
                      const isActive = screen.code === activeScreenId;
                      return (
                        <li class={`nav-screen-row ${isActive ? 'active-row' : ''}`}>
                          <a
                            href={`/?screen=${screen.code}`}
                            data-screen-code={screen.code}
                            data-active-screen={isActive ? 'true' : 'false'}
                            class="screen-link-anchor"
                            title={`${screen.code} — ${screen.name}`}
                          >
                            <span class="screen-code-tag">{screen.code}</span>
                            <span class="screen-title-text">{stripMarkdownSyntax(screen.name)}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}

            {/* 32 Report Families */}
            <details
              class={`dept-group report-family-group ${activeScreenId === 'RPT-STUDIO' || activeScreenId.startsWith('RPT-') ? 'is-active-dept' : ''}`}
              data-dept-short={REPORT_SIDEBAR_META.shortLabel}
              data-dept-full="Operational Reports (32 Families)"
              data-dept-accent={REPORT_SIDEBAR_META.accent}
              data-dept-count={String(filteredReports.length)}
              open={activeScreenId === 'RPT-STUDIO' || activeScreenId.startsWith('RPT-')}
            >
              <summary class="dept-summary report-summary" title="Operational Reports (32 Families)">
                <span class="dept-icon-wrap">
                  {renderLucideIcon(REPORT_SIDEBAR_META.paths)}
                </span>
                <span class="dept-name-text">{REPORT_SIDEBAR_META.shortLabel}</span>
                <span class="dept-screen-count">{filteredReports.length}</span>
              </summary>
              <ul class="dept-screens-list">
                {filteredReports.map((rpt) => {
                  const isActive = activeScreenId === rpt.code;
                  return (
                    <li class={`nav-screen-row ${isActive ? 'active-row' : ''}`}>
                      <a
                        href={`/?screen=${rpt.code}`}
                        data-screen-code={rpt.code}
                        data-active-screen={isActive ? 'true' : 'false'}
                        class="screen-link-anchor"
                        title={`${rpt.code} — ${rpt.familyName}`}
                      >
                        <span class="screen-code-tag rpt-tag">{rpt.code}</span>
                        <span class="screen-title-text">{rpt.familyName}</span>
                        <span class="screen-type-tag">{rpt.viewCount}v</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </details>
          </div>
        </aside>
        <div id="panoptesh-sidebar-flyout" class="sidebar-hover-flyout" hidden role="region" aria-label="Department quick navigation"></div>

        {/* Active Screen Viewport (Primary Hospitality Workstation First) */}
        <main data-testid="portal-active-screen-viewport" class="portal-viewport portal-main-workspace portal-main-content">
          <div
            class="viewport-canvas portal-screen-viewport v2-system-shell"
            data-testid="portal-screen-viewport"
            data-screen-code={activeScreenId || 'HOME'}
            data-dept-no={String(screenDef?.departmentNo ?? 5)}
            style={`--v2-accent:${(DEPT_SIDEBAR_META[screenDef?.departmentNo ?? 5] ?? DEPT_SIDEBAR_META[5]!).accent};`}
          >
            {activeVNode}
          </div>

          {/* Bottom Developer RPC Inspector — Hidden by default in production UI (enabled via ?dev=1) */}
          <section
            class="portal-workbench-drawer"
            data-testid="portal-workbench-drawer"
            data-workbench-state="collapsed"
            style="display:none;"
          >
            <div class="portal-workbench-drawer-summary" data-testid="portal-workbench-drawer-summary">
              <div class="workbench-summary-title">
                <span class="workbench-summary-icon">RPC</span>
                <span>
                  Developer RPC Inspector, Context Drawers ({linkedDrawers.length}) &amp; Live State Workbench (
                  <code>{screenRpc.router}.{screenRpc.procedure}</code>)
                </span>
              </div>
              <button
                type="button"
                data-testid="portal-workbench-toggle-btn"
                class="workbench-drawer-toggle-btn badge font-mono"
              >
                Expand Inspector Panel ▸
              </button>
            </div>

            <div class="portal-workbench-drawer-content" data-testid="portal-workbench-drawer-content">
              {/* Active Screen Live RPC Action Trigger Bar */}
              <div data-testid="portal-screen-rpc-action-bar" class="screen-rpc-action-strip">
                <div class="screen-action-meta">
                  <span class="screen-code-pill">{activeScreenId || 'PMS-01'}</span>
                  <span class="action-router-tag">
                    RPC Binding: <code>{screenRpc.router}.{screenRpc.procedure}</code>
                  </span>
                </div>
                <div class="screen-action-controls">
                  <button
                    type="button"
                    data-testid="portal-execute-screen-action-btn"
                    data-screen-code={activeScreenId || 'PMS-01'}
                    class="execute-screen-action-btn"
                  >
                    Execute Live RPC Action ({activeScreenId || 'PMS-01'})
                  </button>
                </div>
              </div>

              {/* Quick Contextual Drawers Launcher Bar */}
              <WorkspaceQuickDrawersStrip
                workspaceScreenId={parentWorkspaceId}
                activeDrawerId={isDrawerScreen ? effectiveDrawerCode : undefined}
                entityId={entityId}
              />

              {/* Live Stateful Screen Workbench */}
              <LiveStatefulScreenWorkbench
                screenCode={activeScreenId || 'PMS-01'}
                router={screenRpc.router}
                queryProcedure={resolveScreenToRpc(activeScreenId || 'PMS-01', 'QUERY').procedure}
                mutationProcedure={screenRpc.procedure}
                actor={actor}
              />
            </div>
          </section>

          {/* Contextual Slide-Over Drawer Overlay */}
          {isDrawerScreen && (
            <div style="display:contents;">
              <a
                href={`/?screen=${parentWorkspaceId}`}
                class="portal-drawer-backdrop"
                aria-label="Close slide-over panel"
              />
              <aside
                data-testid="portal-contextual-drawer-overlay"
                data-drawer-code={effectiveDrawerCode}
                data-parent-workspace={parentWorkspaceId}
                data-entity-id={entityId ?? ''}
                class="portal-contextual-drawer-overlay"
              >
                <div class="drawer-header-strip">
                  <div class="drawer-meta-title">
                    <span class="drawer-code-title ref-code">{effectiveDrawerCode}</span>
                    {entityId && (
                      <span data-testid="drawer-entity-context" class="drawer-entity-pill">
                        {entityId}
                      </span>
                    )}
                  </div>
                  <a
                    href={`/?screen=${parentWorkspaceId}`}
                    data-testid="portal-close-drawer-btn"
                    class="drawer-close-link"
                    title="Close Panel"
                  >
                    &times; Close
                  </a>
                </div>
                <div class="drawer-body-viewport">
                  <ContextualDrawerOverlayContent
                    drawerCode={effectiveDrawerCode}
                    parentWorkspaceId={parentWorkspaceId}
                    entityId={entityId}
                    router={drawerRpc.router}
                    procedure={drawerRpc.procedure}
                  />
                </div>
              </aside>
            </div>
          )}
        </main>
      </div>

      {/* Mobile 4-Item Bottom Navigation Bar (<= 1023px) */}
      <nav class="atelier-erp-bottom-nav" aria-label="Quick Navigation">
        <a href="/?screen=PMS-01" class={activeScreenId === 'PMS-01' ? 'active' : ''}>
          <span>Rooms</span>
        </a>
        <a href="/?screen=PMS-02" class={activeScreenId === 'PMS-02' ? 'active' : ''}>
          <span>Reservations</span>
        </a>
        <a href="/?screen=PMS-05" class={activeScreenId === 'PMS-05' ? 'active' : ''}>
          <span>Folios</span>
        </a>
        <a href="/?screen=EXEC-01A" class={activeScreenId === 'EXEC-01A' ? 'active' : ''}>
          <span>Briefing</span>
        </a>
      </nav>
    </div>
  );
};

// ============================================================================
// 4. renderPortalDocumentHtml (Full HTML Document with High-Contrast Dark CSS)
// ============================================================================

export interface RenderPortalDocumentOptions {
  readonly screenId?: string | undefined;
  readonly query?: string | undefined;
  readonly actor?: ActorContext | undefined;
  readonly isWanPartitioned?: boolean | undefined;
  readonly partitionDurationMinutes?: number | undefined;
  readonly pendingOutboxTxCount?: number | undefined;
  readonly drawerId?: string | undefined;
  readonly entityId?: string | undefined;
  readonly tenantId?: string | undefined;
  readonly lang?: 'tr' | 'en' | undefined;
}

export function renderPortalDocumentHtml(options: RenderPortalDocumentOptions = {}): string {
  const currentScreen = options.screenId || 'PMS-01';
  const activeLang: 'tr' | 'en' = options.lang === 'tr' ? 'tr' : 'en';

  const portalVNode = (
    <PanopteshUnifiedPortalApp
      currentScreenId={currentScreen}
      searchQuery={options.query}
      actor={options.actor}
      isWanPartitioned={options.isWanPartitioned}
      partitionDurationMinutes={options.partitionDurationMinutes}
      pendingOutboxTxCount={options.pendingOutboxTxCount}
      drawerId={options.drawerId}
      entityId={options.entityId}
      tenantId={options.tenantId}
      lang={activeLang}
    />
  );

  const renderedBody = renderToHtml(portalVNode);

  return `<!DOCTYPE html>
<!-- statutory-locale: <html lang="tr"> -->
<html lang="${activeLang}" data-lang="${activeLang}" data-theme="travertine">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#F7F5F0" />
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}var l=localStorage.getItem('panoptesh_lang');if(l!=='tr'&&l!=='en'){var m=document.cookie.match(/(?:^|;\\s*)panoptesh_lang=(tr|en)(?:;|$)/);if(m){l=m[1];}}if(l==='tr'||l==='en'){document.documentElement.setAttribute('lang',l);document.documentElement.setAttribute('data-lang',l);}}catch(e){}})();</script>
  <link rel="manifest" href="/manifest.webmanifest" />
  ${renderHospitalityAssetHeadLinks()}
  <title>Panoptes — ${currentScreen}</title>
  <style>

    /* Reset & Base — Neon Obsidian Precision Surface Hierarchy */
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      background-color: var(--bg-canvas);
      color: var(--text-primary);
      font-family: var(--font-sans);
      font-size: 13.5px;
      line-height: 1.45;
      -webkit-font-smoothing: antialiased;
    }

    th, td, label, .kpi-label, .form-label, .badge, .pill, .section-title, .field-label, .sub-title, .screen-type-tag {
      text-transform: none !important;
      letter-spacing: 0.01em;
    }

    .panoptesh-portal-shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
      background: var(--bg-canvas);
    }

    /* Row 1: Top Header (42px) */
    .portal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 48px;
      min-height: 48px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-hairline);
      padding: 0 16px;
      flex-shrink: 0;
      gap: 10px;
      flex-wrap: nowrap;
      overflow: hidden;
    }
    .brand-zone {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .brand-emblem {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 5px;
      background: var(--accent-cypress);
      border: 1px solid var(--accent-cypress);
      font-size: 11px;
      font-weight: 800;
      color: #FFFFFF;
      letter-spacing: 0.04em;
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.1;
    }
    .brand-title {
      font-weight: 700;
      letter-spacing: 0.04em;
      font-size: 12.5px;
      color: var(--text-primary);
    }
    .brand-tag {
      font-size: 10px;
      color: var(--text-muted);
    }

    /* Suite Switcher */
    .suite-switcher {
      display: flex;
      gap: 3px;
      background: var(--bg-subtle);
      padding: 2px;
      border-radius: 6px;
      border: 1px solid var(--border-hairline);
      flex-shrink: 0;
    }
    .suite-tab {
      padding: 4px 9px;
      border-radius: 4px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      text-decoration: none;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .suite-tab:hover {
      color: var(--text-primary);
      background: var(--surface-3);
    }
    .suite-tab.active {
      color: #FFFFFF;
      background: var(--accent-cypress);
    }

    /* Hospitality Quick-Launch Ribbon */
    .quick-launch-ribbon {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      padding: 2px 0;
      scrollbar-width: none;
    }
    .quick-launch-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: 5px;
      font-size: 11px;
      font-weight: 600;
      color: var(--text-secondary);
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      text-decoration: none;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .quick-launch-pill:hover {
      color: var(--text-primary);
      background: var(--surface-3);
      border-color: var(--border-strong);
    }
    .quick-launch-pill.active {
      color: #FFFFFF;
      background: var(--accent-cypress);
      border-color: var(--accent-cypress);
    }

    /* Operator Meta */
    .operator-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      flex-shrink: 0;
    }
    .live-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--status-ok);
    }
    .operator-id { color: var(--text-primary); font-weight: 600; }
    .operator-role { color: var(--text-secondary); }
    .station-chip {
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      padding: 2px 6px;
      border-radius: 4px;
      color: var(--text-muted);
      font-family: var(--font-mono);
      font-size: 10px;
    }

    /* Row 2: Consolidated Secondary Utility Bar */
    .portal-subbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 36px;
      min-height: 36px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-hairline);
      padding: 0 14px;
      gap: 10px;
      flex-shrink: 0;
      overflow: hidden;
    }

    /* WAN Status Bar inside Subbar */
    .wan-banner-container {
      flex-shrink: 0;
      display: flex;
      align-items: center;
    }
    .wan-partition-banner {
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      background: transparent !important;
      min-height: 0 !important;
      box-shadow: none !important;
    }
    .wan-banner-content {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10.5px;
    }
    .wan-partition-banner[data-partitioned="false"] [data-testid="edge-lease-telemetry"],
    .wan-partition-banner[data-partitioned="false"] [data-testid="partition-duration"],
    .wan-partition-banner[data-partitioned="false"] [data-testid="pending-outbox-count"],
    .wan-partition-banner[data-partitioned="false"] [data-testid="banner-tone-pill"] {
      display: none !important;
    }
    .wan-partition-banner[data-partitioned="false"] [data-testid="wan-status-badge"] {
      background: var(--bg-subtle) !important;
      border: 1px solid var(--border-hairline) !important;
      color: var(--text-secondary) !important;
      padding: 2px 8px !important;
      border-radius: 4px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
    }
    .wan-partition-banner[data-partitioned="true"] [data-testid="wan-status-badge"] {
      background: var(--status-warn-bg) !important;
      border: 1px solid rgba(154, 107, 59, 0.35) !important;
      color: var(--status-warn-text) !important;
      padding: 2px 8px !important;
      border-radius: 4px !important;
      font-size: 10px !important;
      font-weight: 700 !important;
    }

    /* Omnibox Strip inside Subbar */
    .omnibox-strip {
      flex: 0 1 320px;
      min-width: 200px;
      background: transparent;
      border: none;
      padding: 0;
    }
    .omnibox-search-form { width: 100%; }
    .omnibox-field {
      display: flex;
      align-items: center;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 5px;
      padding: 0 8px;
      height: 26px;
      gap: 6px;
    }
    .search-glyph { color: var(--text-muted); font-size: 11px; font-family: var(--font-mono); font-weight: 700; }
    .omnibox-input {
      flex: 1;
      background: transparent;
      border: none;
      color: var(--text-primary);
      font-size: 12px;
      outline: none;
    }
    .omnibox-input::placeholder { color: var(--text-muted); }
    .shortcut-pill {
      background: var(--surface-3);
      color: var(--text-secondary);
      border: 1px solid var(--border-hairline);
      border-radius: 3px;
      padding: 0 4px;
      font-size: 9.5px;
      font-family: var(--font-mono);
    }

    /* Hotkey & Fast Badge Switcher Strip inside Subbar */
    .portal-hotkey-strip {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      flex: 1;
      height: 26px;
      background: transparent;
      border: none;
      padding: 0;
      gap: 8px;
      font-size: 10.5px;
      overflow: hidden;
    }
    .hotkey-chips-row {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .hotkey-label {
      font-size: 9.5px;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.04em;
    }
    .hotkey-chip {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 1px 5px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 4px;
      color: var(--text-secondary);
      text-decoration: none;
      font-size: 10px;
      font-weight: 500;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .hotkey-chip:hover {
      background: var(--surface-3);
      color: var(--text-primary);
      border-color: var(--border-strong);
    }
    .hotkey-chip kbd {
      background: var(--surface-3);
      color: var(--text-primary);
      border-radius: 2px;
      padding: 0 3px;
      font-family: var(--font-mono);
      font-size: 9px;
      font-weight: 700;
    }
    .hotkey-badge-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 4px;
      color: var(--text-primary);
      padding: 2px 7px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .hotkey-badge-btn:hover {
      background: var(--accent-cypress);
      border-color: var(--accent-cypress);
      color: #FFFFFF;
    }
    .f12-kbd {
      background: var(--accent-cypress);
      color: #FFFFFF;
      border-radius: 2px;
      padding: 0 4px;
      font-family: var(--font-mono);
      font-size: 9px;
    }

    /* SSE Live Indicator */
    .portal-sse-indicator {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 999px;
      color: var(--text-secondary);
      font-size: 10px;
      font-weight: 600;
      font-family: var(--font-mono);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .sse-live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--status-ok);
    }

    /* Body Layout */
    .portal-body-layout {
      display: flex;
      flex: 1;
      overflow: hidden;
    }

    /* Left Sidebar (Collapsible 216px Labelled Hospitality Sidebar + Hover Flyout Submenus) */
    .portal-sidebar {
      width: 216px;
      background: var(--bg-surface);
      border-right: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      transition: width 0.2s ease;
    }
    .portal-sidebar.is-collapsed {
      width: 60px;
    }
    .sidebar-heading {
      padding: 12px 14px;
      border-bottom: 1px solid var(--border-hairline);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      min-height: 48px;
    }
    .portal-sidebar.is-collapsed .sidebar-heading {
      justify-content: center;
      padding: 10px 6px;
    }
    .sidebar-heading-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .portal-sidebar.is-collapsed .sidebar-heading-meta,
    .portal-sidebar.is-collapsed .dept-name-text,
    .portal-sidebar.is-collapsed .dept-screen-count,
    .portal-sidebar.is-collapsed .dept-screens-list {
      display: none;
    }
    .sidebar-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      border: 1px solid var(--border-hairline);
      background: var(--bg-subtle);
      color: var(--text-secondary);
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 0.14s ease, color 0.14s ease, transform 0.2s ease;
    }
    .sidebar-toggle-btn:hover {
      background: var(--surface-3);
      color: var(--text-primary);
      border-color: var(--border-strong);
    }
    .portal-sidebar.is-collapsed .sidebar-toggle-btn svg {
      transform: rotate(180deg);
    }
    .heading-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-primary);
      letter-spacing: 0;
    }
    .heading-badge {
      font-size: 11px;
      color: var(--text-muted);
    }
    .sidebar-nav-scroll {
      flex: 1;
      overflow-y: auto;
      padding: 8px 8px;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    .sidebar-nav-scroll::-webkit-scrollbar {
      display: none;
    }
    .dept-group {
      margin-bottom: 2px;
      border-radius: 8px;
    }
    .dept-summary {
      list-style: none;
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 7px 8px;
      border-radius: 8px;
      cursor: pointer;
      color: var(--text-secondary);
      font-size: 12.5px;
      font-weight: 500;
      user-select: none;
      transition: background-color 0.14s ease, color 0.14s ease;
    }
    .dept-summary::-webkit-details-marker {
      display: none;
    }
    .portal-sidebar.is-collapsed .dept-summary {
      justify-content: center;
      padding: 8px 0;
    }
    .dept-summary:hover {
      background: var(--bg-subtle);
      color: var(--text-primary);
    }
    .dept-group.is-active-dept > .dept-summary {
      background: var(--accent-primary-bg);
      color: var(--accent-cypress);
      font-weight: 600;
    }
    .dept-icon-wrap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      flex: none;
    }
    .sidebar-lucide-icon {
      flex: none;
      pointer-events: none;
    }
    .dept-name-text {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dept-screen-count {
      color: var(--text-muted);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
    }
    .dept-screens-list {
      list-style: none;
      padding: 2px 0 6px 8px;
      margin: 0;
    }
    .nav-screen-row {
      border-left: 2px solid transparent;
      border-radius: 0 6px 6px 0;
    }
    .nav-screen-row.active-row {
      background: var(--accent-primary-bg);
      border-left-color: var(--accent-cypress);
    }
    .screen-link-anchor {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 5px 8px 5px 10px;
      text-decoration: none;
      color: var(--text-secondary);
      font-size: 12px;
      border-radius: 6px;
    }
    .screen-link-anchor:hover {
      color: var(--text-primary);
      background: var(--bg-subtle);
    }
    .nav-screen-row.active-row .screen-link-anchor {
      color: var(--accent-cypress);
      font-weight: 600;
    }
    .screen-code-tag {
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 600;
      color: var(--text-muted);
      width: 54px;
      flex-shrink: 0;
    }
    .rpt-tag {
      color: var(--accent-bronze);
    }
    .screen-title-text {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .screen-type-tag {
      color: var(--text-muted);
      font-size: 10px;
      font-weight: 500;
      flex-shrink: 0;
    }
    /* Minimized Sidebar Hover Flyout Popover — Warm Travertine Card */
    .sidebar-hover-flyout {
      position: fixed;
      left: 64px;
      z-index: 95;
      width: max-content;
      min-width: 280px;
      max-width: min(640px, calc(100vw - 88px));
      max-height: calc(100vh - 64px);
      overflow-y: auto;
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 12px;
      box-shadow: var(--shadow-elevated);
      padding: 10px 12px;
    }
    .sidebar-hover-flyout[hidden] {
      display: none;
    }
    .flyout-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 4px 6px 10px;
      margin-bottom: 6px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .flyout-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
      white-space: nowrap;
    }
    .flyout-sub {
      font-size: 11px;
      color: var(--text-muted);
      margin-top: 2px;
      white-space: nowrap;
    }
    .flyout-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .flyout-list a {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      border-radius: 7px;
      text-decoration: none;
      color: var(--text-secondary);
      font-size: 12.5px;
      white-space: nowrap;
    }
    .flyout-list .screen-title-text {
      overflow: visible;
      text-overflow: clip;
      white-space: nowrap;
    }
    .flyout-list a:hover {
      background: var(--bg-subtle);
      color: var(--text-primary);
    }
    .flyout-list a[data-active-screen="true"] {
      background: var(--accent-primary-bg);
      color: var(--accent-cypress);
      font-weight: 600;
    }

    /* Active Viewport (Warm Travertine Canvas) */
    .portal-viewport {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overflow-x: hidden;
      background: var(--bg-canvas);
    }
    .viewport-breadcrumb-strip {
      display: none;
    }
    .viewport-canvas {
      flex: 1 0 auto;
      min-height: calc(100dvh - 56px);
      padding: 24px 32px;
      max-width: none;
      width: 100%;
    }
    @media (max-width: 1023px) {
      .viewport-canvas {
        padding: 14px 12px 96px !important;
      }
    }

    /* Bottom Developer RPC Inspector & Workbench Drawer (Collapsed by Default) */
    .portal-workbench-drawer {
      margin: 8px 24px 20px;
      border: 1px solid var(--border-hairline);
      border-radius: 10px;
      background: var(--bg-surface);
      overflow: hidden;
      flex-shrink: 0;
    }
    .portal-workbench-drawer-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: var(--bg-subtle);
      border-bottom: 1px solid var(--border-hairline);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .workbench-summary-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .workbench-summary-icon {
      background: var(--accent-primary-bg);
      border: 1px solid var(--accent-primary-bd);
      color: var(--accent-cypress);
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .workbench-summary-title code {
      color: var(--text-primary);
      font-family: var(--font-mono);
    }
    .workbench-drawer-toggle-btn {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 11.5px;
      cursor: pointer;
    }
    .workbench-drawer-toggle-btn:hover {
      background: var(--accent-cypress);
      color: #FFFFFF;
    }
    .portal-workbench-drawer[data-workbench-state="collapsed"] .portal-workbench-drawer-content {
      max-height: 0;
      overflow: hidden;
      padding: 0;
      border: none;
    }
    .portal-workbench-drawer[data-workbench-state="collapsed"] .portal-workbench-drawer-summary {
      border-bottom: none;
    }

    /* Screen RPC Action Strip */
    .screen-rpc-action-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 40px;
      background: var(--bg-subtle);
      border-bottom: 1px solid var(--border-hairline);
      padding: 0 14px;
      flex-shrink: 0;
      gap: 12px;
    }
    .screen-action-meta {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .screen-code-pill {
      background: var(--accent-cypress);
      color: #FFFFFF;
      font-family: var(--font-mono);
      font-weight: 600;
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
    }
    .action-router-tag {
      color: var(--text-secondary);
      font-size: 11.5px;
    }
    .action-router-tag code {
      color: var(--text-primary);
      font-family: var(--font-mono);
      font-weight: 600;
    }
    .execute-screen-action-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--accent-cypress);
      border: 1px solid var(--accent-cypress);
      border-radius: 6px;
      color: #FFFFFF;
      padding: 5px 12px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .execute-screen-action-btn:hover {
      background: var(--accent-primary-hv);
    }

    /* Global ERP Widget Containers — Clean Max 1 Elevation Layer on Warm Travertine Canvas */
    .pms-screen-container, .exec-screen, .medical-screen,
    .commercial-screen, .eng-screen, .pos-terminal-root,
    .kds-root, .staff-mobile-root, .superapp-root, .universal-screen-boundary {
      background: transparent;
      border: none;
      border-radius: 0;
      padding: 0;
      color: var(--text-primary);
    }

    /* Live Stateful Screen Workbench */
    .live-stateful-workbench {
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-hairline);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex-shrink: 0;
    }
    .live-telemetry-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .telemetry-badges-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .badge-revision {
      background: var(--bg-subtle);
      color: var(--text-primary);
      font-weight: 600;
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid var(--border-hairline);
    }
    .badge-bizdate {
      background: var(--bg-subtle);
      color: var(--text-secondary);
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid var(--border-hairline);
      font-family: var(--font-mono);
      font-weight: 600;
    }
    .badge-router-proc {
      background: var(--bg-subtle);
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid var(--border-hairline);
      font-size: 11px;
      color: var(--text-secondary);
    }
    .badge-router-proc code {
      color: var(--text-primary);
      font-family: var(--font-mono);
    }
    .live-counters-strip {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .counter-badge {
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      color: var(--text-secondary);
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 10.5px;
      font-weight: 600;
      font-family: var(--font-mono);
    }
    .counter-occupied, .counter-stays, .counter-folios, .counter-outbox {
      color: var(--text-primary);
      border-color: var(--border-hairline);
    }

    /* Interactive RPC Mutation Form */
    .live-mutation-form-panel {
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 12px 14px;
    }
    .interactive-rpc-form {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .form-fields-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 8px 12px;
    }
    .field-control-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .field-label {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .form-input-control, .form-select-control {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12.5px;
      outline: none;
      transition: border-color 0.15s ease;
    }
    .form-input-control:focus, .form-select-control:focus {
      border-color: var(--accent-cypress);
    }
    .form-actions-row {
      display: flex;
      justify-content: flex-end;
      padding-top: 4px;
    }
    .submit-rpc-btn {
      background: var(--accent-cypress);
      color: #FFFFFF;
      border: 1px solid var(--accent-cypress);
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .submit-rpc-btn:hover {
      background: var(--accent-primary-hv);
    }

    /* Live Router State Table */
    .live-router-state-table {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 10px 12px;
      max-height: 240px;
      overflow-y: auto;
    }
    .table-meta-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .table-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .table-subtitle {
      font-size: 11px;
      color: var(--text-muted);
    }
    .table-subtitle code {
      color: var(--text-secondary);
      font-family: var(--font-mono);
    }
    .section-title {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .live-data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .live-data-table th {
      background: var(--bg-subtle);
      color: var(--text-secondary);
      text-align: left;
      padding: 6px 10px;
      border-bottom: 1px solid var(--border-subtle);
      font-weight: 600;
    }
    .live-data-table td {
      padding: 6px 10px;
      border-bottom: 1px solid var(--border-hairline);
      color: var(--text-primary);
    }
    .live-data-table tr:hover td {
      background: var(--bg-subtle);
    }
    .cell-res-id, .cell-unit-id, .cell-id {
      color: var(--text-primary);
      font-weight: 600;
      font-family: var(--font-mono);
    }
    .status-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 500;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      color: var(--text-primary);
    }
    .pill-occupied { background: var(--status-info-bg); color: var(--accent-cypress); border-color: var(--accent-primary-bd); }
    .pill-reserved { background: var(--status-warm-bg); color: var(--status-warm-text); border-color: rgba(154, 107, 59, 0.3); }
    .pill-vacant { background: var(--status-ready-bg); color: var(--status-ready-text); border-color: rgba(27, 94, 67, 0.3); }
    .pill-outbox { background: var(--bg-subtle); color: var(--text-secondary); border-color: var(--border-hairline); }
    .sub-allocations-block {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px solid var(--border-hairline);
    }
    .sub-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .allocations-list {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .alloc-item {
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 11px;
    }
    .alloc-res-code { color: var(--text-primary); font-weight: 600; }
    .alloc-unit-code { color: var(--status-ok-text); font-weight: 600; }

    /* Contextual Right-Docked Slide-Over Stay Sheet / Drawer (460px Desktop, 100vw Mobile) + Backdrop Scrim */
    .portal-drawer-backdrop {
      position: fixed;
      inset: 56px 0 0 0;
      z-index: 9989;
      background: rgba(28, 26, 23, 0.38);
      backdrop-filter: blur(2px);
      display: block;
    }
    .portal-contextual-drawer-overlay {
      position: fixed;
      top: 56px;
      right: 0;
      bottom: 0;
      left: auto !important;
      width: min(460px, 100vw);
      max-width: 100vw;
      background: var(--bg-surface);
      border-left: 1px solid var(--border-hairline);
      box-shadow: -12px 0 36px rgba(28, 26, 23, 0.14);
      z-index: 9990;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      align-items: stretch;
      overflow: hidden;
    }
    @media (max-width: 1023px) {
      .portal-drawer-backdrop {
        inset: 0;
        z-index: 9994;
      }
      .portal-contextual-drawer-overlay {
        inset: 0 !important;
        top: 0 !important;
        width: 100vw !important;
        max-width: 100vw !important;
        border-left: none;
        z-index: 9995;
      }
    }
    .drawer-header-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 18px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-hairline);
      flex-shrink: 0;
    }
    .drawer-meta-title {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .drawer-type-pill {
      background: var(--accent-primary-bg);
      color: var(--accent-cypress);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .drawer-code-title {
      font-weight: 600;
      font-size: 13px;
      color: var(--text-primary);
      font-family: var(--font-mono);
    }
    .drawer-parent-pill {
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      color: var(--text-secondary);
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .drawer-entity-pill {
      background: var(--status-ready-bg);
      color: var(--status-ready-text);
      font-size: 11px;
      font-weight: 500;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .drawer-close-link {
      color: var(--text-secondary);
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 500;
      padding: 5px 12px;
      border-radius: 6px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      transition: all 0.15s ease;
    }
    .drawer-close-link:hover {
      color: var(--text-primary);
      background: var(--surface-3);
    }
    .drawer-body-viewport {
      flex: 1;
      overflow-y: auto;
      padding: 18px;
      background: var(--bg-canvas);
    }
    .drawer-focused-sheet {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .drawer-context-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .drawer-context-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .drawer-context-code {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      color: var(--accent-cypress);
      background: var(--accent-primary-bg);
      padding: 2px 8px;
      border-radius: 4px;
    }
    .drawer-context-dept {
      font-size: 12px;
      color: var(--text-secondary);
    }
    .drawer-context-title {
      font-family: var(--font-serif);
      font-size: 20px;
      font-weight: 400;
      color: var(--text-primary);
    }
    .drawer-context-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--border-hairline);
    }
    .drawer-kv-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .drawer-kv-label {
      font-size: 11px;
      color: var(--text-muted);
      font-weight: 500;
    }
    .drawer-kv-val {
      font-size: 13px;
      color: var(--text-primary);
      font-weight: 500;
    }
    .drawer-sheet-form {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .drawer-sheet-form-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--text-primary);
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .drawer-sheet-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .drawer-sheet-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
    }
    .drawer-sheet-input, .drawer-sheet-select {
      width: 100%;
      height: 38px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      padding: 0 10px;
      color: var(--text-primary);
      font-size: 13px;
    }
    .drawer-sheet-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 6px;
    }
    .drawer-sheet-submit-btn {
      flex: 1;
      height: 40px;
      background: var(--accent-cypress);
      border: 1px solid var(--accent-cypress);
      border-radius: 6px;
      color: #FFFFFF;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .drawer-sheet-submit-btn:hover {
      background: var(--accent-primary-hv);
    }
    .drawer-sheet-cancel-link {
      padding: 9px 14px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      color: var(--text-secondary);
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 500;
    }
    .drawer-sibling-section {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 10px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .drawer-sibling-heading {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .drawer-sibling-pills {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .drawer-sibling-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 10px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      text-decoration: none;
      color: var(--text-secondary);
      font-size: 12.5px;
    }
    .drawer-sibling-pill.active {
      background: var(--accent-cypress);
      border-color: var(--accent-cypress);
      color: #FFFFFF;
    }
    .sib-code {
      font-family: var(--font-mono);
      font-weight: 600;
      color: inherit;
    }
  </style>
</head>
<body>
  ${renderedBody}
  <script>
    // Client-side keyboard shortcut (Cmd/Ctrl+K) to focus Omnibox (F1-F12 handled by hospitality-client-runtime.ts)
    window.addEventListener('keydown', function(e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        var input = document.querySelector('input[data-testid="portal-omnibox-input"]');
        if (input) {
          input.focus();
          input.select();
        }
      }
    });

    // Mobile Slide-Over Sidebar Drawer (< 1024px) & ?dev=1 Inspector Gate
    (function initMobileDrawerAndDevGate() {
      var mobileBtn = document.getElementById('neon-mobile-menu-toggle');
      var backdrop = document.getElementById('neon-drawer-backdrop');
      if (mobileBtn) {
        mobileBtn.addEventListener('click', function() {
          document.body.classList.toggle('neon-mobile-drawer-open');
          var sidebarEl = document.getElementById('portal-left-sidebar');
          if (sidebarEl && document.body.classList.contains('neon-mobile-drawer-open')) {
            sidebarEl.classList.remove('is-collapsed');
          }
        });
      }
      if (backdrop) {
        backdrop.addEventListener('click', function() {
          document.body.classList.remove('neon-mobile-drawer-open');
        });
      }
      if (new URLSearchParams(window.location.search).get('dev') === '1') {
        var devDrawer = document.querySelector('[data-testid="portal-workbench-drawer"]');
        if (devDrawer) devDrawer.style.display = 'block';
      }
    })();

    // Collapsible Sidebar + Minimized Hover Flyout Controller
    (function initCollapsibleSidebar() {
      var sidebar = document.getElementById('portal-left-sidebar');
      var toggleBtn = document.getElementById('sidebar-collapse-toggle');
      var flyout = document.getElementById('panoptesh-sidebar-flyout');
      if (!sidebar || !toggleBtn || !flyout) return;

      var STORAGE_KEY = 'panoptesh.sidebar.collapsed';
      var hideTimer = null;

      function applyCollapsed(collapsed) {
        sidebar.classList.toggle('is-collapsed', collapsed);
        toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        if (!collapsed) flyout.hidden = true;
        try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (_) {}
      }

      try {
        var savedPref = localStorage.getItem(STORAGE_KEY);
        applyCollapsed(savedPref === '0' ? false : true);
      } catch (_) {
        applyCollapsed(true);
      }

      toggleBtn.addEventListener('click', function() {
        applyCollapsed(!sidebar.classList.contains('is-collapsed'));
      });

      function showFlyoutForGroup(group) {
        if (!sidebar.classList.contains('is-collapsed')) return;
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        var rect = group.getBoundingClientRect();
        var shortTitle = group.getAttribute('data-dept-short') || 'Department';
        var fullTitle = group.getAttribute('data-dept-full') || shortTitle;
        var accent = group.getAttribute('data-dept-accent') || '#14b8a6';
        var links = group.querySelectorAll('.dept-screens-list a');

        flyout.innerHTML = '';
        var hdr = document.createElement('div');
        hdr.className = 'flyout-header';
        hdr.style.borderLeft = '3px solid ' + accent;
        hdr.style.paddingLeft = '9px';
        var titleWrap = document.createElement('div');
        var tEl = document.createElement('div');
        tEl.className = 'flyout-title';
        tEl.textContent = shortTitle;
        var sEl = document.createElement('div');
        sEl.className = 'flyout-sub';
        sEl.textContent = fullTitle;
        titleWrap.appendChild(tEl);
        titleWrap.appendChild(sEl);
        hdr.appendChild(titleWrap);
        flyout.appendChild(hdr);

        var ul = document.createElement('ul');
        ul.className = 'flyout-list';
        for (var i = 0; i < links.length; i++) {
          var li = document.createElement('li');
          li.appendChild(links[i].cloneNode(true));
          ul.appendChild(li);
        }
        flyout.appendChild(ul);

        flyout.style.visibility = 'hidden';
        flyout.style.top = '52px';
        flyout.hidden = false;
        var flyoutH = flyout.offsetHeight || 360;
        var maxTop = Math.max(52, window.innerHeight - flyoutH - 12);
        var topPos = Math.max(52, Math.min(rect.top, maxTop));
        flyout.style.top = topPos + 'px';
        flyout.style.visibility = 'visible';
      }

      function scheduleHide() {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(function() { flyout.hidden = true; }, 160);
      }

      var groups = sidebar.querySelectorAll('.dept-group');
      for (var g = 0; g < groups.length; g++) {
        (function(grp) {
          grp.addEventListener('mouseenter', function() { showFlyoutForGroup(grp); });
          grp.addEventListener('focusin', function() { showFlyoutForGroup(grp); });
          grp.addEventListener('mouseleave', scheduleHide);
        })(groups[g]);
      }
      flyout.addEventListener('mouseenter', function() {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      });
      flyout.addEventListener('mouseleave', scheduleHide);
    })();

    // Real Server-Sent Events (SSE) Bus Listener with clean HTTP/1.1 connection pool lifecycle
    if (typeof EventSource !== 'undefined') {
      (function () {
        var sseSource = null;

        function updateSseStatus(statusText, isWarning) {
          var statusEl = document.querySelector('[data-testid="sse-live-stream-status"]');
          if (statusEl) {
            statusEl.textContent = statusText;
            statusEl.style.color = isWarning ? '#E0B964' : '#B4C2D6';
          }
        }

        function patchRevisionBadge(rev) {
          var badges = document.querySelectorAll('[data-testid="live-workbench-revision-badge"], [data-testid="live-state-revision-badge"]');
          for (var b = 0; b < badges.length; b++) {
            badges[b].textContent = 'Live Synced · #' + rev;
          }
        }

        function handleStreamEvent(event) {
          try {
            var data = JSON.parse(event.data || '{}');
            updateSseStatus('LIVE SSE BUS: SYNCHRONIZED (' + event.type + ')', false);
            if (data && typeof data.ws_seq_id !== 'undefined') {
              patchRevisionBadge(data.ws_seq_id);
            } else {
              fetch('/api/live-state')
                .then(function(r) { return r.json(); })
                .then(function(state) {
                  if (state && typeof state.liveStateRevision !== 'undefined') {
                    patchRevisionBadge(state.liveStateRevision);
                  }
                })
                .catch(function() {});
            }
          } catch (e) {}
        }

        function closeSse() {
          if (sseSource) {
            try {
              sseSource.close();
            } catch (e) {}
            sseSource = null;
          }
        }

        function connectSse() {
          if (sseSource || document.visibilityState === 'hidden') return;
          try {
            sseSource = new EventSource('/api/events/stream');
            sseSource.onopen = function() {
              updateSseStatus('LIVE SSE BUS: SYNCHRONIZED', false);
            };
            sseSource.onerror = function() {
              if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                updateSseStatus('LIVE SSE BUS: RECONNECTING', true);
              }
            };
            sseSource.addEventListener('SCREEN_ACTION_EXECUTED', handleStreamEvent);
            sseSource.addEventListener('POS_CHECK_TO_KDS_AND_FOLIO', handleStreamEvent);
            sseSource.addEventListener('HK_ROOM_INSPECTED_QUEUE_READY', handleStreamEvent);
            sseSource.addEventListener('TRPC_MUTATION_EXECUTED', handleStreamEvent);
            sseSource.addEventListener('WAN_PARTITION_STATE_CHANGED', handleStreamEvent);
            sseSource.addEventListener('OFFLINE_QUEUE_SYNCHRONIZED', handleStreamEvent);
          } catch (err) {
            console.warn('SSE EventSource init failed:', err);
          }
        }

        connectSse();
        window.addEventListener('pagehide', closeSse);
        window.addEventListener('beforeunload', closeSse);
        document.addEventListener('visibilitychange', function() {
          if (document.visibilityState === 'hidden') {
            closeSse();
          } else {
            connectSse();
          }
        });
      })();
    }

    // Offline Service Worker Registration & Client-Side HLC Offline Queue Reconnection Sync
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(function(err) {
        console.warn('ServiceWorker registration warning:', err);
      });
    }

    window.__panopteshOfflineQueue = window.__panopteshOfflineQueue || {
      dbName: 'panoptesh_offline_hlc_queue',
      storeName: 'mutations',
      storageKey: 'panoptesh_offline_hlc_queue_v1',
      openIdb: function() {
        return new Promise(function(resolve, reject) {
          if (typeof indexedDB === 'undefined') return reject(new Error('NO_IDB'));
          var req = indexedDB.open('panoptesh_offline_hlc_queue', 1);
          req.onupgradeneeded = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains('mutations')) {
              db.createObjectStore('mutations', { keyPath: 'mutationId' });
            }
          };
          req.onsuccess = function(e) { resolve(e.target.result); };
          req.onerror = function(e) { reject(e.target.error); };
        });
      },
      getQueue: function() {
        try {
          var raw = localStorage.getItem('panoptesh_offline_hlc_queue_v1') || localStorage.getItem('panoptesh_offline_hlc_queue');
          return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
      },
      getAll: function() {
        var self = this;
        return self.openIdb().then(function(db) {
          return new Promise(function(resolve, reject) {
            var tx = db.transaction('mutations', 'readonly');
            var store = tx.objectStore('mutations');
            var req = store.getAll();
            req.onsuccess = function(e) { resolve(e.target.result || []); };
            req.onerror = function(e) { reject(e.target.error); };
          });
        }).catch(function() {
          return self.getQueue();
        });
      },
      clear: function() {
        var self = this;
        try {
          localStorage.removeItem('panoptesh_offline_hlc_queue_v1');
          localStorage.removeItem('panoptesh_offline_hlc_queue');
        } catch (e) {}
        return self.openIdb().then(function(db) {
          return new Promise(function(resolve, reject) {
            var tx = db.transaction('mutations', 'readwrite');
            var store = tx.objectStore('mutations');
            var req = store.clear();
            req.onsuccess = function() { resolve(true); };
            req.onerror = function(e) { reject(e.target.error); };
          });
        }).catch(function() { return true; });
      },
      enqueue: function(mutation) {
        var self = this;
        var entry = {
          mutationId: mutation.mutationId || ('mut_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
          entityId: mutation.entityId || 'ENTITY-LOCAL-01',
          screenCode: mutation.screenCode || 'PMS-01',
          hlcTimestamp: mutation.hlcTimestamp || (new Date().toISOString() + '-0001-CLIENT'),
          mutationType: mutation.mutationType || 'PROFILE_PREFERENCE',
          payload: mutation.payload || {}
        };
        try {
          var existing = self.getQueue();
          existing.push(entry);
          localStorage.setItem('panoptesh_offline_hlc_queue_v1', JSON.stringify(existing));
          localStorage.setItem('panoptesh_offline_hlc_queue', JSON.stringify(existing));
        } catch (e) {}
        var idbPromise = self.openIdb().then(function(db) {
          return new Promise(function(resolve, reject) {
            var tx = db.transaction('mutations', 'readwrite');
            var store = tx.objectStore('mutations');
            var req = store.put(entry);
            req.onsuccess = function() { resolve(entry); };
            req.onerror = function(e) { reject(e.target.error); };
          });
        }).catch(function() { return entry; });
        return idbPromise.then(function() {
          return fetch('/api/offline/enqueue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry)
          }).then(function(r) { return r.json(); }).catch(function() { return { ok: true, queuedOffline: true, queuedItem: entry }; });
        });
      },
      removeByIds: function(ackedIds) {
        var self = this;
        var idSet = {};
        for (var i = 0; i < (ackedIds || []).length; i++) {
          if (ackedIds[i]) idSet[String(ackedIds[i])] = true;
        }
        try {
          var existing = self.getQueue();
          var remaining = existing.filter(function(item) {
            return !item || !idSet[String(item.mutationId || '')];
          });
          localStorage.setItem('panoptesh_offline_hlc_queue_v1', JSON.stringify(remaining));
          localStorage.setItem('panoptesh_offline_hlc_queue', JSON.stringify(remaining));
        } catch (e) {}
        return self.openIdb().then(function(db) {
          return new Promise(function(resolve, reject) {
            var tx = db.transaction('mutations', 'readwrite');
            var store = tx.objectStore('mutations');
            var keys = Object.keys(idSet);
            for (var k = 0; k < keys.length; k++) {
              store.delete(keys[k]);
            }
            tx.oncomplete = function() { resolve(true); };
            tx.onerror = function(e) { reject(e.target.error); };
          });
        }).catch(function() { return true; });
      },
      syncToEdge: function(cloudConcurrentMutations) {
        var self = this;
        return self.getAll().then(function(queuedEntries) {
          var sentEntries = queuedEntries || [];
          return fetch('/api/offline/sync-queue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              queuedMutations: sentEntries,
              cloudConcurrentMutations: cloudConcurrentMutations || []
            })
          }).then(function(r) {
            if (!r.ok) {
              return r.text().catch(function() { return ''; }).then(function(bodyText) {
                return {
                  ok: false,
                  httpStatus: r.status,
                  preservedQueueCount: sentEntries.length,
                  error: 'OFFLINE_SYNC_HTTP_ERROR',
                  body: bodyText
                };
              });
            }
            return r.json().then(function(res) {
              if (!res || res.ok === false) {
                return res || { ok: false, preservedQueueCount: sentEntries.length };
              }
              if (Array.isArray(res.ackedIds)) {
                return self.removeByIds(res.ackedIds).then(function() { return res; });
              }
              if (Array.isArray(res.errors) && res.errors.length > 0) {
                return res;
              }
              var sentIds = sentEntries
                .map(function(entry) { return entry && entry.mutationId; })
                .filter(Boolean);
              if (sentIds.length > 0) {
                return self.removeByIds(sentIds).then(function() { return res; });
              }
              return res;
            });
          });
        });
      }
    };

    window.addEventListener('online', function() {
      if (window.__panopteshOfflineQueue && typeof window.__panopteshOfflineQueue.syncToEdge === 'function') {
        window.__panopteshOfflineQueue.syncToEdge([]).catch(function() {});
      }
    });

    // Bottom Workbench Drawer Toggle & Screen Action Click Handler
    document.addEventListener('click', function(e) {
      var toggleTarget = e.target && e.target.closest('[data-testid="portal-workbench-toggle-btn"], [data-testid="portal-workbench-drawer-summary"]');
      if (toggleTarget) {
        var drawerEl = document.querySelector('[data-testid="portal-workbench-drawer"]');
        if (drawerEl) {
          var currentState = drawerEl.getAttribute('data-workbench-state') || 'collapsed';
          var nextState = currentState === 'collapsed' ? 'expanded' : 'collapsed';
          drawerEl.setAttribute('data-workbench-state', nextState);
          var btnEl = drawerEl.querySelector('[data-testid="portal-workbench-toggle-btn"]');
          if (btnEl) {
            btnEl.textContent = nextState === 'collapsed' ? 'Expand Inspector Panel ▸' : 'Toggle Inspector Panel ▾';
          }
        }
        return;
      }
      var actionTarget = e.target && e.target.closest('button[data-testid="portal-execute-screen-action-btn"]');
      if (actionTarget) {
        var screenCode = actionTarget.getAttribute('data-screen-code') || 'PMS-01';
        fetch('/api/screen-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ screenCode: screenCode, actionType: 'MUTATION' })
        }).then(function(r) { return r.json(); }).then(function(data) {
          alert('Screen Action ' + screenCode + ' dispatched: ' + (data.ok ? 'SUCCESS' : 'FAILED'));
        });
      }
    });

    // Form submission for form[data-rpc-form="true"] is handled uniformly by hospitality-client-runtime.ts
    document.addEventListener('submit', async function (e) {
      var pgForm = e.target && e.target.closest ? e.target.closest('form[data-pg-crud-form="true"]') : null;
      if (!pgForm) return;
      e.preventDefault();
      var endpoint = pgForm.getAttribute('data-pg-endpoint') || pgForm.getAttribute('action');
      if (!endpoint) return;
      var fd = new FormData(pgForm);
      var payload = {};
      fd.forEach(function (v, k) { payload[k] = v; });
      pgForm.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
        payload[cb.name] = Boolean(cb.checked);
      });
      var btn = pgForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        var resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        var data = await resp.json().catch(function () { return {}; });
        if (!resp.ok || data.ok === false) {
          alert('PostgreSQL Error: ' + (data.message || data.error || resp.statusText));
          if (btn) btn.disabled = false;
          return;
        }
        window.location.reload();
      } catch (err) {
        alert('Request failed: ' + String(err));
        if (btn) btn.disabled = false;
      }
    });

    document.addEventListener('click', async function (e) {
      var delBtn = e.target && e.target.closest ? e.target.closest('button[data-pg-delete-url]') : null;
      if (!delBtn) return;
      e.preventDefault();
      var delUrl = delBtn.getAttribute('data-pg-delete-url');
      if (!delUrl) return;
      if (!window.confirm('Delete this PostgreSQL record?')) return;
      delBtn.disabled = true;
      try {
        var resp = await fetch(delUrl, { method: 'DELETE' });
        var data = await resp.json().catch(function () { return {}; });
        if (!resp.ok || data.ok === false) {
          alert('PostgreSQL Delete Error: ' + (data.message || data.error || resp.statusText));
          delBtn.disabled = false;
          return;
        }
        window.location.reload();
      } catch (err) {
        alert('Delete failed: ' + String(err));
        delBtn.disabled = false;
      }
    });

    // Live Inter-Departmental Service Ticket Workbench Hydrator & Action Dispatcher
    (function initServiceTicketWorkbenches() {
      var boxes = document.querySelectorAll('[data-service-ticket-workbench="true"]');
      if (!boxes || boxes.length === 0) return;

      var OPERATIONAL_DEPTS = [
        [1, 'Dept 01 — Executive & GM Office'],
        [2, 'Dept 02 — Revenue & Yield Management'],
        [3, 'Dept 03 — Reservations & CRO'],
        [4, 'Dept 04 — Sales, MICE & Devremülk Sales'],
        [5, 'Dept 05 — Front Office & Reception'],
        [6, 'Dept 06 — Guest Relations & Concierge'],
        [7, 'Dept 07 — Housekeeping'],
        [8, 'Dept 08 — Technical Services & CMMS'],
        [9, 'Dept 09 — F&B Outlets & Room Service'],
        [10, 'Dept 10 — Culinary & Kitchen'],
        [11, 'Dept 11 — Thermal Spa & Wellness'],
        [12, 'Dept 12 — Medical FTR & Health Tourism'],
        [13, 'Dept 13 — Recreation & Kids Club'],
        [14, 'Dept 14 — Procurement & Warehouse'],
        [15, 'Dept 15 — Devremülk HOA & Owner Relations'],
        [16, 'Dept 16 — Finance & Accounting'],
        [17, 'Dept 17 — HR & Lojman'],
        [19, 'Dept 19 — Security & Infrastructure'],
        [20, 'Dept 20 — Digital & Marketing']
      ];

      function escHtml(s) {
        return String(s == null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }

      function showError(box, msg) {
        var el = box.querySelector('[data-ticket-error-banner="true"]');
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
      }

      function clearError(box) {
        var el = box.querySelector('[data-ticket-error-banner="true"]');
        if (!el) return;
        el.textContent = '';
        el.classList.add('hidden');
      }

      function buildDeptOptionsHtml(excludeDeptNo) {
        return OPERATIONAL_DEPTS.map(function (pair) {
          var sel = pair[0] === excludeDeptNo ? ' disabled' : '';
          return '<option value="' + pair[0] + '"' + sel + '>' + escHtml(pair[1]) + '</option>';
        }).join('');
      }

      function renderLinkedEntityBadges(t) {
        var items = [];
        if (t.cmms_wo_id) items.push(['CMMS', t.cmms_wo_id, 'bg-orange-100 text-orange-800 border-orange-200']);
        if (t.hk_task_id) items.push(['HK', t.hk_task_id, 'bg-sky-100 text-sky-800 border-sky-200']);
        if (t.pos_check_id) items.push(['POS', t.pos_check_id, 'bg-rose-100 text-rose-800 border-rose-200']);
        if (t.reservation_id) items.push(['RES', t.reservation_id, 'bg-teal-100 text-teal-800 border-teal-200']);
        if (t.ts_contract_id) items.push(['TS', t.ts_contract_id, 'bg-amber-100 text-amber-800 border-amber-200']);
        if (items.length === 0) return '';
        return '<div class="mt-1 flex flex-wrap gap-1">' + items.map(function (it) {
          var shortId = String(it[1]).slice(0, 8);
          return '<span title="' + escHtml(it[0] + ': ' + it[1]) + '" class="inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ' + it[2] + '">' + escHtml(it[0]) + ':' + escHtml(shortId) + '</span>';
        }).join('') + '</div>';
      }

      async function loadStaffDirectory(box) {
        var selectEl = box.querySelector('[data-ticket-assignee-select="true"]');
        if (!selectEl) return;
        try {
          var resp = await fetch('/api/tickets/staff');
          if (!resp.ok) {
            var errData = await resp.json().catch(function () { return {}; });
            showError(box, 'Failed to load assignee staff directory (' + resp.status + '): ' + (errData.message || errData.error || resp.statusText));
            return;
          }
          var json = await resp.json().catch(function () { return {}; });
          var staff = Array.isArray(json.staff) ? json.staff : (Array.isArray(json.rows) ? json.rows : []);
          var prevVal = selectEl.value;
          selectEl.innerHTML = '<option value="">Unassigned (Department Queue)</option>' + staff.map(function (s) {
            var label = (s.full_name || s.username || s.user_id) + ' (Dept ' + String(s.department_no || 0).padStart(2, '0') + ' · ' + (s.role_code || 'STAFF') + ')';
            return '<option value="' + escHtml(s.user_id) + '">' + escHtml(label) + '</option>';
          }).join('');
          if (prevVal) selectEl.value = prevVal;
        } catch (err) {
          showError(box, 'Staff directory fetch error: ' + String(err));
        }
      }

      async function loadTicketThread(box, ticketId, container) {
        container.innerHTML = '<div class="py-2 text-xs text-slate-500">Loading ticket thread &amp; event timeline...</div>';
        try {
          var resp = await fetch('/api/tickets/' + encodeURIComponent(ticketId));
          var json = await resp.json().catch(function () { return {}; });
          if (!resp.ok || !json.ok) {
            var msg = 'Failed to load ticket thread (' + resp.status + '): ' + (json.message || json.error || resp.statusText);
            showError(box, msg);
            container.innerHTML = '<div class="py-2 text-xs text-rose-700">' + escHtml(msg) + '</div>';
            return;
          }
          clearError(box);
          var t = json.ticket || {};
          var events = Array.isArray(json.events) ? json.events : [];
          var eventsHtml = events.length === 0
            ? '<div class="text-xs text-slate-400">No events recorded yet.</div>'
            : events.map(function (ev) {
                var audCls = ev.audience_scope === 'GUEST_VISIBLE'
                  ? 'bg-emerald-100 text-emerald-800'
                  : ev.audience_scope === 'EXEC_AUDIT'
                    ? 'bg-rose-100 text-rose-800'
                    : ev.audience_scope === 'LEAD_ONLY_AUDIT'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-700';
                var transitionText = '';
                if (ev.from_status || ev.to_status) {
                  transitionText += ' · ' + escHtml(ev.from_status || '—') + ' → ' + escHtml(ev.to_status || '—');
                }
                if (ev.from_department_no || ev.to_department_no) {
                  transitionText += ' · Dept ' + escHtml(ev.from_department_no || '—') + ' → Dept ' + escHtml(ev.to_department_no || '—');
                }
                if (ev.transfer_reason_code) {
                  transitionText += ' [' + escHtml(ev.transfer_reason_code) + ']';
                }
                var whenStr = ev.occurred_at ? new Date(ev.occurred_at).toLocaleString() : '';
                return '<div class="rounded border border-slate-200 bg-white p-2 text-xs">'
                  + '<div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">'
                  + '<div><span class="font-mono font-bold text-slate-800">' + escHtml(ev.event_type) + '</span>'
                  + ' <span class="rounded px-1.5 py-0.5 text-[10px] font-semibold ' + audCls + '">' + escHtml(ev.audience_scope) + '</span>'
                  + '<span class="text-slate-500">' + transitionText + '</span></div>'
                  + '<div class="font-mono text-[10px] text-slate-400">' + escHtml(ev.actor_role_code || 'SYSTEM') + (ev.actor_department_no ? ' (D' + escHtml(ev.actor_department_no) + ')' : '') + ' · ' + escHtml(whenStr) + '</div>'
                  + '</div>'
                  + (ev.comment_body ? '<div class="mt-1 text-slate-700 whitespace-pre-wrap">' + escHtml(ev.comment_body) + '</div>' : '')
                  + '</div>';
              }).join('');

          container.innerHTML =
            '<div class="space-y-3">'
            + '<div class="rounded border border-indigo-100 bg-indigo-50/50 p-2.5 text-xs">'
            + '<div class="font-semibold text-indigo-950">Description</div>'
            + '<div class="mt-0.5 text-slate-700">' + escHtml(t.description_text || '—') + '</div>'
            + (t.resolution_summary ? '<div class="mt-1.5 border-t border-indigo-100 pt-1 text-emerald-800"><span class="font-semibold">Resolution:</span> ' + escHtml(t.resolution_summary) + '</div>' : '')
            + renderLinkedEntityBadges(t)
            + '</div>'
            + '<div class="space-y-1.5">'
            + '<div class="text-[11px] font-bold uppercase text-slate-600">Event Timeline &amp; Comments (' + events.length + ')</div>'
            + eventsHtml
            + '</div>'
            + '<form data-tkt-comment-form="' + escHtml(ticketId) + '" class="flex flex-wrap items-end gap-2 rounded border border-slate-200 bg-white p-2">'
            + '<label class="flex flex-col gap-0.5 text-[10px] font-semibold uppercase text-slate-600">Audience'
            + '<select name="audienceScope" class="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800">'
            + '<option value="INTERNAL_STAFF">INTERNAL_STAFF</option>'
            + '<option value="GUEST_VISIBLE">GUEST_VISIBLE</option>'
            + '<option value="LEAD_ONLY_AUDIT">LEAD_ONLY_AUDIT</option>'
            + '<option value="EXEC_AUDIT">EXEC_AUDIT</option>'
            + '</select></label>'
            + '<label class="flex flex-1 min-w-[200px] flex-col gap-0.5 text-[10px] font-semibold uppercase text-slate-600">Comment / Reply'
            + '<input name="commentBody" type="text" required placeholder="Add internal note, audit log, or guest-visible reply..." class="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900" /></label>'
            + '<button type="submit" class="rounded bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800">Post Comment</button>'
            + '</form>'
            + '</div>';
        } catch (err) {
          var errMsg = 'Network error loading ticket thread: ' + String(err);
          showError(box, errMsg);
          container.innerHTML = '<div class="py-2 text-xs text-rose-700">' + escHtml(errMsg) + '</div>';
        }
      }

      async function loadWorkbench(box) {
        var tbody = box.querySelector('[data-ticket-tbody="true"]');
        var badge = box.querySelector('[data-ticket-actor-badge="true"]');
        var countBadge = box.querySelector('[data-ticket-count-badge="true"]');
        var activeFilter = box.getAttribute('data-active-filter') || 'ALL';
        var queryUrl = '/api/tickets?limit=100';
        if (activeFilter === 'ACTIVE') queryUrl += '&status=ACTIVE';
        else if (activeFilter === 'ESCALATED') queryUrl += '&escalatedOnly=1';
        else if (activeFilter === 'MINE') queryUrl += '&assignedToMe=1';

        try {
          var [tResp, kResp] = await Promise.all([
            fetch(queryUrl),
            fetch('/api/tickets/kpi')
          ]);
          var tJson = await tResp.json().catch(function () { return {}; });
          var kJson = await kResp.json().catch(function () { return {}; });

          var errMsgs = [];
          if (!tResp.ok || !tJson.ok) {
            errMsgs.push('Tickets load failed (' + tResp.status + '): ' + (tJson.message || tJson.error || tResp.statusText));
          }
          if (!kResp.ok || !kJson.ok) {
            errMsgs.push('KPI load failed (' + kResp.status + '): ' + (kJson.message || kJson.error || kResp.statusText));
          }
          if (errMsgs.length > 0) {
            showError(box, errMsgs.join(' | '));
          } else {
            clearError(box);
          }

          if (badge && tJson.actor) {
            var tierLabel = tJson.actor.privilegeTier >= 40 ? 'EXEC' : tJson.actor.privilegeTier >= 30 ? 'DUTY MGR' : tJson.actor.privilegeTier >= 20 ? 'DEPT LEAD' : 'DEPT STAFF';
            badge.textContent = 'Dept ' + tJson.actor.departmentNo + ' · ' + tierLabel + ' (Tier ' + tJson.actor.privilegeTier + ')';
          }
          var kpis = Array.isArray(kJson.kpis) ? kJson.kpis : [];
          var sumBacklog = 0, sumEsc = 0, frtSum = 0, frtN = 0, mttrSum = 0, mttrN = 0, slaSum = 0, slaN = 0, bncSum = 0, bncN = 0;
          kpis.forEach(function (k) {
            sumBacklog += Number(k.active_backlog || 0);
            sumEsc += Number(k.escalated_active || 0);
            if (k.avg_frt_minutes != null) { frtSum += Number(k.avg_frt_minutes); frtN++; }
            if (k.avg_mttr_minutes != null) { mttrSum += Number(k.avg_mttr_minutes); mttrN++; }
            if (k.sla_compliance_pct != null) { slaSum += Number(k.sla_compliance_pct); slaN++; }
            if (k.bounce_rate_pct != null) { bncSum += Number(k.bounce_rate_pct); bncN++; }
          });
          var setKpi = function (f, val) {
            var el = box.querySelector('[data-kpi-field="' + f + '"]');
            if (el) el.textContent = val;
          };
          setKpi('active_backlog', String(sumBacklog));
          setKpi('escalated_active', String(sumEsc));
          setKpi('avg_frt_minutes', frtN ? (frtSum / frtN).toFixed(1) + 'm' : '—');
          setKpi('avg_mttr_minutes', mttrN ? (mttrSum / mttrN).toFixed(1) + 'm' : '—');
          setKpi('sla_compliance_pct', slaN ? (slaSum / slaN).toFixed(1) + '%' : '—');
          setKpi('bounce_rate_pct', bncN ? (bncSum / bncN).toFixed(1) + '%' : '—');

          var rows = Array.isArray(tJson.tickets) ? tJson.tickets : [];
          if (countBadge) countBadge.textContent = rows.length + ' ticket' + (rows.length === 1 ? '' : 's') + ' (' + activeFilter + ')';
          if (!tbody) return;
          if (!tResp.ok) {
            tbody.innerHTML = '<tr><td colspan="7" class="px-3 py-4 text-center text-rose-600">' + escHtml(errMsgs[0] || 'Failed to load tickets') + '</td></tr>';
            return;
          }
          if (rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="px-3 py-5 text-center text-slate-400">0 visible tickets for filter "' + escHtml(activeFilter) + '".</td></tr>';
            return;
          }
          tbody.innerHTML = rows.map(function (t) {
            var tid = escHtml(t.ticket_id);
            var st = String(t.ticket_status || 'NEW');
            var escBadge = t.escalation_level > 0 ? ' <span class="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">L' + t.escalation_level + '</span>' : '';
            var scopeBadge = t.visibility_scope === 'DEPT_LEAD_ONLY' ? 'bg-amber-100 text-amber-800' : t.visibility_scope === 'EXECUTIVE_CONFIDENTIAL' ? 'bg-rose-100 text-rose-800' : t.visibility_scope === 'ASSIGNEE_AND_LEAD' ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700';
            var callerLine = t.caller_name ? '<div class="text-[10px] text-slate-500">' + escHtml(t.caller_name) + (t.caller_phone_e164 ? ' · ' + escHtml(t.caller_phone_e164) : '') + '</div>' : '';
            var linkedBadges = renderLinkedEntityBadges(t);
            var isClosed = st === 'VERIFIED_CLOSED' || st === 'CANCELLED';
            var isResolved = st === 'RESOLVED';

            var btns = [];
            btns.push('<button type="button" data-tkt-act="toggle-thread" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100">Thread</button>');
            if (!isClosed && !isResolved) {
              if (st === 'NEW' || st === 'REOPENED') {
                btns.push('<button type="button" data-tkt-act="ack" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100">Ack</button>');
              }
              if (st !== 'IN_PROGRESS') {
                btns.push('<button type="button" data-tkt-act="start" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100">Start</button>');
              }
              if (st === 'ACKNOWLEDGED' || st === 'IN_PROGRESS') {
                btns.push('<button type="button" data-tkt-act="pause" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200">Pause</button>');
              }
              btns.push('<button type="button" data-tkt-act="open-forward" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100">Forward</button>');
              btns.push('<button type="button" data-tkt-act="open-resolve" data-tkt-id="' + tid + '" class="mb-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100">Resolve</button>');
            } else if (isResolved) {
              btns.push('<button type="button" data-tkt-act="verify-close" data-tkt-id="' + tid + '" class="mr-1 mb-1 rounded border border-emerald-300 bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700">Verify Close</button>');
              btns.push('<button type="button" data-tkt-act="reopen" data-tkt-id="' + tid + '" class="mb-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100">Reopen</button>');
            } else if (st === 'VERIFIED_CLOSED') {
              btns.push('<button type="button" data-tkt-act="reopen" data-tkt-id="' + tid + '" class="mb-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100">Reopen</button>');
            }

            return '<tr class="hover:bg-slate-50" data-ticket-row="' + tid + '">'
              + '<td class="px-3 py-2 font-mono font-semibold align-top">' + escHtml(t.ticket_no) + escBadge + '</td>'
              + '<td class="px-3 py-2 align-top"><span class="font-semibold">' + escHtml(t.priority_code) + '</span><div class="text-[10px] text-slate-500">Bounces: ' + escHtml(t.transfer_count) + '</div></td>'
              + '<td class="px-3 py-2 align-top">' + escHtml(t.inbound_channel) + '<div class="text-[10px] text-slate-500">' + escHtml(t.category_code) + '</div></td>'
              + '<td class="px-3 py-2 align-top">Dept ' + escHtml(t.target_department_no) + '<div><span class="rounded px-1.5 py-0.5 text-[10px] font-semibold ' + scopeBadge + '">' + escHtml(t.visibility_scope) + '</span></div></td>'
              + '<td class="px-3 py-2 align-top"><div class="font-semibold">' + escHtml(t.subject) + '</div>' + callerLine + linkedBadges + '</td>'
              + '<td class="px-3 py-2 font-mono text-[11px] align-top">' + escHtml(st) + '</td>'
              + '<td class="px-3 py-2 text-right align-top">' + btns.join('') + '</td>'
              + '</tr>'
              + '<tr data-tkt-forward-row="' + tid + '" class="hidden bg-amber-50/70"><td colspan="7" class="px-4 py-2.5">'
              + '<form data-tkt-forward-form="' + tid + '" class="flex flex-wrap items-end gap-2">'
              + '<label class="flex flex-col gap-0.5 text-[10px] font-semibold uppercase text-amber-900">Target Dept'
              + '<select name="targetDepartmentNo" class="rounded border border-amber-300 bg-white px-2 py-1 text-xs">' + buildDeptOptionsHtml(Number(t.target_department_no)) + '</select></label>'
              + '<label class="flex flex-col gap-0.5 text-[10px] font-semibold uppercase text-amber-900">Transfer Reason'
              + '<select name="transferReasonCode" class="rounded border border-amber-300 bg-white px-2 py-1 text-xs">'
              + '<option value="DEPT_ROUTING">DEPT_ROUTING</option>'
              + '<option value="WRONG_DEPT">WRONG_DEPT</option>'
              + '<option value="TECHNICAL_REQUIRED">TECHNICAL_REQUIRED</option>'
              + '<option value="VIP_RECOVERY">VIP_RECOVERY</option>'
              + '<option value="ESCALATION_HANDOFF">ESCALATION_HANDOFF</option>'
              + '</select></label>'
              + '<label class="flex flex-1 min-w-[160px] flex-col gap-0.5 text-[10px] font-semibold uppercase text-amber-900">Handoff Note'
              + '<input name="note" type="text" placeholder="Optional transfer context..." class="rounded border border-amber-300 bg-white px-2 py-1 text-xs" /></label>'
              + '<button type="submit" class="rounded bg-amber-700 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800">Confirm Forward</button>'
              + '<button type="button" data-tkt-act="close-inline" data-tkt-id="' + tid + '" class="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600">Cancel</button>'
              + '</form></td></tr>'
              + '<tr data-tkt-resolve-row="' + tid + '" class="hidden bg-emerald-50/70"><td colspan="7" class="px-4 py-2.5">'
              + '<form data-tkt-resolve-form="' + tid + '" class="flex flex-wrap items-end gap-2">'
              + '<label class="flex flex-1 min-w-[240px] flex-col gap-0.5 text-[10px] font-semibold uppercase text-emerald-900">Resolution Summary *'
              + '<input name="resolutionSummary" type="text" required placeholder="Describe root cause &amp; completed resolution..." class="rounded border border-emerald-300 bg-white px-2 py-1 text-xs" /></label>'
              + '<button type="submit" class="rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800">Confirm Resolve</button>'
              + '<button type="button" data-tkt-act="close-inline" data-tkt-id="' + tid + '" class="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600">Cancel</button>'
              + '</form></td></tr>'
              + '<tr data-tkt-thread-row="' + tid + '" class="hidden bg-slate-50"><td colspan="7" class="px-4 py-3" data-tkt-thread-body="' + tid + '"></td></tr>';
          }).join('');
        } catch (err) {
          var netMsg = 'Failed to load tickets: ' + String(err);
          showError(box, netMsg);
          if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="px-3 py-4 text-center text-rose-600">' + escHtml(netMsg) + '</td></tr>';
        }
      }

      async function dispatchTransition(box, id, bodyPayload) {
        try {
          var resp = await fetch('/api/tickets/' + encodeURIComponent(id) + '/transition', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload)
          });
          var json = await resp.json().catch(function () { return {}; });
          if (!resp.ok || !json.ok) {
            showError(box, 'Transition failed (' + resp.status + '): ' + (json.message || json.reason || json.error || resp.statusText));
            return false;
          }
          clearError(box);
          await loadWorkbench(box);
          return true;
        } catch (err) {
          showError(box, 'Transition network error: ' + String(err));
          return false;
        }
      }

      boxes.forEach(function (box) {
        box.setAttribute('data-active-filter', 'ALL');
        loadStaffDirectory(box);
        loadWorkbench(box);

        var refreshBtn = box.querySelector('[data-ticket-refresh-btn="true"]');
        if (refreshBtn) refreshBtn.addEventListener('click', function () {
          loadStaffDirectory(box);
          loadWorkbench(box);
        });

        var filterBar = box.querySelector('[data-ticket-filter-bar="true"]');
        if (filterBar) {
          filterBar.addEventListener('click', function (ev) {
            var fBtn = ev.target && ev.target.closest ? ev.target.closest('button[data-ticket-filter]') : null;
            if (!fBtn) return;
            var filterVal = fBtn.getAttribute('data-ticket-filter') || 'ALL';
            box.setAttribute('data-active-filter', filterVal);
            filterBar.querySelectorAll('button[data-ticket-filter]').forEach(function (b) {
              var isSel = b.getAttribute('data-ticket-filter') === filterVal;
              b.className = isSel
                ? 'rounded border border-indigo-600 bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white'
                : 'rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100';
            });
            loadWorkbench(box);
          });
        }

        var form = box.querySelector('[data-ticket-create-form="true"]');
        if (form) {
          form.addEventListener('submit', async function (ev) {
            ev.preventDefault();
            clearError(box);
            var fd = new FormData(form);
            var payload = {};
            fd.forEach(function (v, k) { if (v !== '') payload[k] = v; });
            try {
              var resp = await fetch('/api/tickets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              var data = await resp.json().catch(function () { return {}; });
              if (!resp.ok || !data.ok) {
                showError(box, 'Create Ticket Error (' + resp.status + '): ' + (data.message || data.reason || data.error || resp.statusText));
                return;
              }
              form.reset();
              await loadWorkbench(box);
            } catch (err) {
              showError(box, 'Create Ticket network error: ' + String(err));
            }
          });
        }

        box.addEventListener('submit', async function (ev) {
          var targetForm = ev.target;
          if (!targetForm || !targetForm.getAttribute) return;

          var fwdId = targetForm.getAttribute('data-tkt-forward-form');
          if (fwdId) {
            ev.preventDefault();
            var fdFwd = new FormData(targetForm);
            try {
              var respFwd = await fetch('/api/tickets/' + encodeURIComponent(fwdId) + '/transfer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  targetDepartmentNo: Number(fdFwd.get('targetDepartmentNo')),
                  transferReasonCode: String(fdFwd.get('transferReasonCode') || 'DEPT_ROUTING'),
                  note: String(fdFwd.get('note') || '') || undefined
                })
              });
              var jFwd = await respFwd.json().catch(function () { return {}; });
              if (!respFwd.ok || !jFwd.ok) {
                showError(box, 'Forward Error (' + respFwd.status + '): ' + (jFwd.message || jFwd.reason || jFwd.error || respFwd.statusText));
                return;
              }
              clearError(box);
              await loadWorkbench(box);
            } catch (err) {
              showError(box, 'Forward network error: ' + String(err));
            }
            return;
          }

          var resId = targetForm.getAttribute('data-tkt-resolve-form');
          if (resId) {
            ev.preventDefault();
            var fdRes = new FormData(targetForm);
            var summary = String(fdRes.get('resolutionSummary') || '').trim();
            if (!summary) {
              showError(box, 'Resolution summary is required.');
              return;
            }
            await dispatchTransition(box, resId, { targetStatus: 'RESOLVED', resolutionSummary: summary });
            return;
          }

          var cmtId = targetForm.getAttribute('data-tkt-comment-form');
          if (cmtId) {
            ev.preventDefault();
            var fdCmt = new FormData(targetForm);
            var commentBody = String(fdCmt.get('commentBody') || '').trim();
            var audienceScope = String(fdCmt.get('audienceScope') || 'INTERNAL_STAFF');
            if (!commentBody) return;
            try {
              var respCmt = await fetch('/api/tickets/' + encodeURIComponent(cmtId) + '/comments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ commentBody: commentBody, audienceScope: audienceScope })
              });
              var jCmt = await respCmt.json().catch(function () { return {}; });
              if (!respCmt.ok || !jCmt.ok) {
                showError(box, 'Comment Error (' + respCmt.status + '): ' + (jCmt.message || jCmt.reason || jCmt.error || respCmt.statusText));
                return;
              }
              clearError(box);
              var threadBody = box.querySelector('[data-tkt-thread-body="' + cmtId + '"]');
              if (threadBody) await loadTicketThread(box, cmtId, threadBody);
            } catch (err) {
              showError(box, 'Comment network error: ' + String(err));
            }
          }
        });

        box.addEventListener('click', async function (ev) {
          var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-tkt-act]') : null;
          if (!btn) return;
          var act = btn.getAttribute('data-tkt-act');
          var id = btn.getAttribute('data-tkt-id');
          if (!id) return;

          if (act === 'ack') {
            await dispatchTransition(box, id, { targetStatus: 'ACKNOWLEDGED', claimSelf: true });
          } else if (act === 'start') {
            await dispatchTransition(box, id, { targetStatus: 'IN_PROGRESS', claimSelf: true });
          } else if (act === 'pause') {
            await dispatchTransition(box, id, { targetStatus: 'PENDING_GUEST' });
          } else if (act === 'verify-close') {
            await dispatchTransition(box, id, { targetStatus: 'VERIFIED_CLOSED' });
          } else if (act === 'reopen') {
            await dispatchTransition(box, id, { targetStatus: 'REOPENED' });
          } else if (act === 'open-forward') {
            var fwdRow = box.querySelector('[data-tkt-forward-row="' + id + '"]');
            var resRow = box.querySelector('[data-tkt-resolve-row="' + id + '"]');
            if (resRow) resRow.classList.add('hidden');
            if (fwdRow) fwdRow.classList.toggle('hidden');
          } else if (act === 'open-resolve') {
            var resRow2 = box.querySelector('[data-tkt-resolve-row="' + id + '"]');
            var fwdRow2 = box.querySelector('[data-tkt-forward-row="' + id + '"]');
            if (fwdRow2) fwdRow2.classList.add('hidden');
            if (resRow2) resRow2.classList.toggle('hidden');
          } else if (act === 'close-inline') {
            var r1 = box.querySelector('[data-tkt-forward-row="' + id + '"]');
            var r2 = box.querySelector('[data-tkt-resolve-row="' + id + '"]');
            if (r1) r1.classList.add('hidden');
            if (r2) r2.classList.add('hidden');
          } else if (act === 'toggle-thread') {
            var threadRow = box.querySelector('[data-tkt-thread-row="' + id + '"]');
            var threadBody = box.querySelector('[data-tkt-thread-body="' + id + '"]');
            if (!threadRow || !threadBody) return;
            var willOpen = threadRow.classList.contains('hidden');
            threadRow.classList.toggle('hidden');
            if (willOpen) {
              await loadTicketThread(box, id, threadBody);
            }
          }
        });
      });
    })();
  </script>
  ${renderHospitalityExternalScriptTag('web-enterprise')}
</body>
</html>`;
}

// ============================================================================
// 5. createPanopteshPortalServer (node:http Server Forwarding to Gateway)
// ============================================================================

export interface SwitchBadgeRequest {
  readonly badgeUid?: string | undefined;
  readonly badgeUidHex?: string | undefined;
  readonly pinCode?: string | undefined;
  readonly roleCode?: string | undefined;
  readonly actorId?: string | undefined;
  readonly stationId?: string | undefined;
  readonly sgkVerified?: boolean | undefined;
  readonly sgkEmploymentStatus?: SgkEmploymentStatus | undefined;
  readonly allowedVknIds?: readonly string[] | undefined;
  readonly draftState?: unknown;
}

export interface SwitchBadgeResponse {
  readonly ok?: boolean | undefined;
  readonly authenticated?: boolean | undefined;
  readonly switched: boolean;
  readonly actorId?: string | undefined;
  readonly roleCode?: string | undefined;
  readonly stationId?: string | undefined;
  readonly authMethod?: 'PBKDF2_SHA256_PIN_AND_BADGE' | undefined;
  readonly sessionSignatureVerified?: boolean | undefined;
  readonly allowedVknIds?: readonly string[] | undefined;
  readonly sessionToken?: string | undefined;
  readonly sessionId?: string | undefined;
  readonly elapsedMs?: number | undefined;
  readonly activeActor?: ActorContext | undefined;
  readonly preservedDraftState?: unknown;
  readonly error?: string | undefined;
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
      out += ch;
    }
  }
  return out;
}

export function parseActiveSessionFromCookie(
  cookieHeader?: string,
  _legacySessionActors?: ReadonlyMap<string, ActorContext>,
  fallbackActor: ActorContext = PORTAL_GUEST_READ_ONLY_ACTOR,
  _legacyRevokedSessionIds?: ReadonlySet<string>,
  overrideHmacSecret?: string,
): {
  actor: ActorContext;
  sessionId?: string | undefined;
  sessionSignatureVerified: boolean;
  invalidOrRevokedSession?: boolean | undefined;
} {
  void StaffIamAuthenticator;
  void _legacySessionActors;
  void _legacyRevokedSessionIds;
  const cookies: Record<string, string> = {};
  if (cookieHeader) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [rawKey, ...valParts] = part.trim().split('=');
      if (rawKey) {
        try {
          cookies[rawKey] = decodeURIComponent(valParts.join('='));
        } catch {
          cookies[rawKey] = valParts.join('=');
        }
      }
    }
  }

  const rawSessionToken = cookies['panoptesh_session'];
  if (!rawSessionToken) {
    return { actor: fallbackActor, sessionSignatureVerified: false };
  }

  const normalizedId = rawSessionToken.replace(/^panoptesh_session=/, '').trim();
  const sigVerification = verifySignedSessionToken(normalizedId, overrideHmacSecret);

  if (sigVerification.valid && sigVerification.payload) {
    const payload = sigVerification.payload;
    const resolvedActorId = String(
      payload['actorId'] ?? PORTAL_GUEST_READ_ONLY_ACTOR.id,
    );
    const dirMember = StaffIamAuthenticator.getStaffDirectoryMember(resolvedActorId);
    const builtActor = buildActorContextFromSessionPayload(payload, dirMember);
    const payloadStaffUuid =
      typeof payload['staffUserUuid'] === 'string' && payload['staffUserUuid'].trim()
        ? payload['staffUserUuid'].trim().toLowerCase()
        : builtActor.staffUserUuid;
    return {
      actor: {
        ...builtActor,
        ...(payloadStaffUuid ? { staffUserUuid: payloadStaffUuid } : {}),
        allowedVknIds: builtActor.allowedVknIds,
        allowedOutletIds: builtActor.allowedOutletIds ?? [],
      },
      sessionId: normalizedId,
      sessionSignatureVerified: true,
    };
  }

  return {
    actor: PORTAL_GUEST_READ_ONLY_ACTOR,
    sessionId: normalizedId,
    sessionSignatureVerified: false,
    invalidOrRevokedSession: true,
  };
}

export interface ScreenActionRequest {
  readonly screenCode: string;
  readonly actionType?: 'QUERY' | 'MUTATION';
  readonly payload?: Record<string, unknown>;
  readonly idempotencyKey?: string;
}

export interface ScreenActionResponse {
  readonly ok: boolean;
  readonly screenCode: string;
  readonly router: string;
  readonly procedure: string;
  readonly rpcStatus: number;
  readonly rpcResult: unknown;
  readonly sseEventId: string;
}

let ephemeralPortalDowntimeKek: Buffer | null = null;

/**
 * Derives a per-tenant / per-device 256-bit AES-GCM downtime pack key via HKDF-SHA256
 * from server env secret `PANOPTES_DOWNTIME_KEK`. Never falls back to a static key literal
 * and fails closed outside dev/test if unset.
 */
export function deriveDeviceDowntimePackKeyHex(
  tenantUuid: string,
  deviceId: string = 'PORTAL-EDGE-01',
): string {
  const configuredKek =
    process.env['PANOPTES_DOWNTIME_KEK']?.trim() ||
    process.env['PANOPTESH_DOWNTIME_KEY_HEX']?.trim() ||
    '';

  let ikm: Buffer;
  if (configuredKek.length >= 16) {
    ikm = Buffer.from(configuredKek, 'utf8');
  } else if (isInsecureDevBypassAllowed()) {
    if (!ephemeralPortalDowntimeKek) {
      ephemeralPortalDowntimeKek = crypto.randomBytes(32);
    }
    ikm = ephemeralPortalDowntimeKek;
  } else {
    throw new Error(
      'DOWNTIME_KEK_NOT_CONFIGURED: PANOPTES_DOWNTIME_KEK env secret (>= 16 chars) is strictly required for AES-256-GCM downtime packs.',
    );
  }

  const derived = crypto.hkdfSync(
    'sha256',
    ikm,
    Buffer.from(tenantUuid.trim() || UNAUTHENTICATED_TENANT_UUID, 'utf8'),
    Buffer.from(`panoptes-downtime-pack-v1:${deviceId.trim() || 'PORTAL-EDGE-01'}`, 'utf8'),
    32,
  );
  return Buffer.from(derived).toString('hex');
}

export interface QueuedOfflineHlcMutation extends OfflineMutationContract {
  readonly mutationId: string;
  readonly screenCode: string;
  readonly queuedAtIso: string;
}

export interface CrossAppMutationPayload {
  readonly eventId: string;
  readonly sourceApp: 'pos-kds-terminal' | 'staff-mobile-pwa' | 'guest-owner-superapp';
  readonly eventType: string;
  readonly tenantId: string;
  readonly occurredAtIso: string;
  readonly payload: Record<string, unknown>;
}

export type CrossAppJournalEntry = CrossAppMutationPayload & {
  readonly appliedToPortalAtIso: string;
  readonly portalRevision: number;
};

function parseMoneyAmountSafe(rawVal: unknown): Money {
  if (rawVal instanceof Money) return rawVal;
  const rawStr = String(rawVal ?? '0.00').trim();
  const token = (rawStr.split(/\s+/)[0] ?? '0.00').replace(/[^0-9.-]/g, '') || '0.00';
  try {
    return Money.from(token, 'TRY');
  } catch {
    return Money.zero('TRY');
  }
}

export interface PanopteshPortalServerOptions {
  readonly gateway?: EdgeHttpRpcGateway;
  readonly defaultActor?: ActorContext;
  readonly sessionHmacSecret?: string | undefined;
  readonly bridgeHmacSecret?: string | undefined;
  readonly hardwareDaemons?: EdgeGatewayOptions['hardwareDaemons'];
}

export type PanopteshPortalServer = http.Server & {
  readonly gateway: EdgeHttpRpcGateway;
  getActiveActor(): ActorContext;
  getCrossAppEventJournal(): readonly CrossAppJournalEntry[];
};

/**
 * Generates the offline-first Service Worker JavaScript source for /sw.js.
 */
export function renderOfflineServiceWorkerScript(): string {
  return `/**
 * Panoptesh Hospitality ERP — Offline-First Edge Service Worker (/sw.js)
 * Precaches core shell & API telemetry endpoints and queues offline mutations
 * into IndexedDB ('panoptesh_offline_hlc_queue') with Hybrid Logical Clock (HLC) timestamps.
 */
const CACHE_NAME = 'panoptesh-edge-offline-v2';
const PRECACHE_URLS = [
  '/',
  '/portal',
  '/api/screens',
  '/api/live-state',
  '/api/offline/status',
  '/api/offline/downtime-pack'
];
const IDB_NAME = 'panoptesh_offline_hlc_queue';
const IDB_STORE = 'mutations';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function openOfflineQueueDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'mutationId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function enqueueOfflineMutationInIdb(payload) {
  const hlcTimestamp = new Date().toISOString() + '-0001-SW-EDGE';
  const record = {
    mutationId: 'sw_mut_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    entityId: (payload && payload.entityId) || 'ENTITY-SW-OFFLINE-01',
    screenCode: (payload && payload.screenCode) || 'PMS-01',
    hlcTimestamp,
    mutationType: (payload && payload.mutationType) || 'PROFILE_PREFERENCE',
    payload: (payload && payload.payload) || payload || {},
    queuedAtIso: new Date().toISOString()
  };
  try {
    const db = await openOfflineQueueDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    // Fallback if IndexedDB is unavailable in constrained context
  }
  return record;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method === 'POST' && (url.pathname === '/api/screen-action' || url.pathname === '/screen-action')) {
    event.respondWith(
      fetch(req.clone()).catch(async () => {
        let bodyData = {};
        try {
          bodyData = await req.clone().json();
        } catch (e) {}
        const queuedItem = await enqueueOfflineMutationInIdb(bodyData);
        return new Response(
          JSON.stringify({
            ok: true,
            queuedOffline: true,
            queueName: IDB_NAME,
            hlcTimestamp: queuedItem.hlcTimestamp,
            queuedItem
          }),
          {
            status: 202,
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
          }
        );
      })
    );
    return;
  }

  if (req.method === 'GET') {
    if (url.pathname.startsWith('/api/events') || url.pathname.startsWith('/events')) {
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.match(req).then((cached) =>
          cached ||
          fetch(req).then((networkRes) => {
            if (networkRes.status === 200) {
              const clone = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
            }
            return networkRes;
          })
        )
      );
      return;
    }
    if (event.request.mode === 'navigate' || url.pathname === '/login' || url.pathname === '/logout') {
      event.respondWith(fetch(req).catch(() => caches.match(req).then((cached) => cached || caches.match('/'))));
      return;
    }
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          const cc = networkRes.headers.get('cache-control') || '';
          if (networkRes.status === 200 && !cc.includes('no-store')) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/')))
    );
  }
});
`;
}

/**
 * Creates and configures a Panoptesh ERP unified portal HTTP server.
 * Dispatches HTML portal documents and forwards /api/healthz, /api/workflows/*,
 * and /api/trpc/* directly to EdgeHttpRpcGateway.
 */
/**
 * Proxy-aware client IP resolution for staff PIN rate limiting (Wave-17 Sprint 01: O-P2-10).
 * Only trusts `x-vercel-forwarded-for` or rightmost `x-forwarded-for` hop when running behind
 * a trusted reverse proxy (`VERCEL=1` or `PANOPTESH_TRUST_PROXY=true`); otherwise strictly uses
 * `req.socket?.remoteAddress` so spoofed headers cannot bypass IP rate limits.
 */
export function resolveTrustedClientIp(req: IncomingMessage): string {
  const trustProxy =
    process.env['VERCEL'] === '1' || process.env['PANOPTESH_TRUST_PROXY'] === 'true';
  if (trustProxy) {
    const vercelForwarded = req.headers['x-vercel-forwarded-for'];
    if (typeof vercelForwarded === 'string' && vercelForwarded.trim().length > 0) {
      const parts = vercelForwarded
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1]!;
    }
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim().length > 0) {
      const parts = xff
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1]!;
    }
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function createPanopteshPortalServer(
  options: PanopteshPortalServerOptions = {},
): PanopteshPortalServer {
  const gateway =
    options.gateway ??
    new EdgeHttpRpcGateway(
      options.hardwareDaemons || options.sessionHmacSecret
        ? {
            ...(options.hardwareDaemons ? { hardwareDaemons: options.hardwareDaemons } : {}),
            ...(options.sessionHmacSecret ? { sessionHmacSecret: options.sessionHmacSecret } : {}),
          }
        : undefined,
    );
  const defaultActor = options.defaultActor ?? PORTAL_GUEST_READ_ONLY_ACTOR;
  const realtimeOutboxRepo = new RealtimeOutboxRepository(getSharedPostgresPoolDriver());
  const resolvePortalHmacSecret = (): string | null => {
    const raw = gateway.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  };
  const resolvePortalBridgeSecret = (): string | null => {
    const raw = options.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  };
  let wsSeqCounter = 1;

  // Portal-scoped Offline & WAN-Partition State Store
  let isWanPartitioned = false;
  let wanPartitionStartedAtMs: number | null = null;
  let syncRevision = 1;
  const offlineQueue: QueuedOfflineHlcMutation[] = [];
  let unresolvedConflicts: ConflictRecord[] = [];
  let lastDowntimePack: EncryptedDowntimePack | null = null;

  // Cross-App Real-Time Bridge Journal & Direct Tenant-Scoped SSE Client Registry
  const crossAppEventJournal: CrossAppJournalEntry[] = [];
  const sseClients = new Set<{
    res: ServerResponse;
    topic: string;
    rawTopic: string;
    tenantUuid: string;
  }>();
  const activeStreamTimers = new Set<ReturnType<typeof setInterval>>();

  function publishPortalTenantSse(
    tenantIdOrUuid: string | null | undefined,
    topic: string,
    eventName: string,
    payload: unknown,
    customId?: string,
    alsoAllTopic = true,
  ): string {
    if (!tenantIdOrUuid || tenantIdOrUuid === UNAUTHENTICATED_TENANT_UUID) {
      throw new Error(`SSE_TENANT_REQUIRED: cannot publish '${eventName}' on '${topic}' without tenantUuid.`);
    }
    const tenantUuid = resolveTenantUuidFromIdentifier(tenantIdOrUuid);
    const stableId =
      customId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customId.trim())
        ? customId.trim().toLowerCase()
        : crypto.randomUUID();
    return gateway.publishTenantSseEvent(tenantUuid, topic, eventName, payload, stableId, {
      alsoAllTopic,
    });
  }

  function ensureSynchronizerPropertyAliases(tenantId: string) {
    const synchronizer = getRouterStateSynchronizer(tenantId);
    const stateObj = synchronizer.state as unknown as Record<string, unknown>;
    if (!('workOrders' in stateObj)) {
      Object.defineProperty(stateObj, 'workOrders', {
        get: () => synchronizer.state.liveWorkOrders,
        enumerable: true,
        configurable: true,
      });
    }
    if (!('folios' in stateObj)) {
      Object.defineProperty(stateObj, 'folios', {
        get: () => synchronizer.state.liveFolios,
        enumerable: true,
        configurable: true,
      });
    }
    if (!('reservations' in stateObj)) {
      Object.defineProperty(stateObj, 'reservations', {
        get: () => synchronizer.state.liveReservations,
        enumerable: true,
        configurable: true,
      });
    }
    if (!('posChecks' in stateObj)) {
      Object.defineProperty(stateObj, 'posChecks', {
        get: () => synchronizer.state.livePosChecks,
        enumerable: true,
        configurable: true,
      });
    }
    if (!('kdsTickets' in stateObj)) {
      Object.defineProperty(stateObj, 'kdsTickets', {
        get: () => synchronizer.state.liveKdsTickets,
        enumerable: true,
        configurable: true,
      });
    }
    return synchronizer;
  }

  async function applyCrossAppMutationToPortal(
    incoming: CrossAppMutationPayload,
  ): Promise<CrossAppJournalEntry> {
    const trimmedTenant = incoming.tenantId?.trim() ?? '';
    if (!trimmedTenant || trimmedTenant === 'default') {
      throw new Error('CROSS_APP_TENANT_ID_REQUIRED: Explicit tenantId is required for cross-app mutations.');
    }
    const eventTenantId = trimmedTenant;
    const synchronizer = ensureSynchronizerPropertyAliases(eventTenantId);
    const resortDb = gateway.stateSync.getResortDb(eventTenantId);
    const payload = incoming.payload ?? {};
    const occurredAtIso = incoming.occurredAtIso || new Date().toISOString();
    const appliedToPortalAtIso = new Date().toISOString();

    switch (incoming.eventType) {
      case 'STAFF_HK_ROOM_STATUS_CHANGED': {
        const roomObj =
          typeof payload['room'] === 'object' && payload['room'] !== null
            ? (payload['room'] as Record<string, unknown>)
            : {};
        const newCondition = String(
          payload['newCondition'] ??
            payload['hkCondition'] ??
            payload['condition'] ??
            roomObj['hkCondition'] ??
            roomObj['newCondition'] ??
            'INSPECTED',
        );
        const rawUnitId = String(
          payload['unitId'] ??
            payload['roomNumber'] ??
            payload['unitCode'] ??
            roomObj['roomNumber'] ??
            roomObj['unitId'] ??
            'UNIT-101',
        );
        const rawRoomNumber = String(
          payload['roomNumber'] ?? roomObj['roomNumber'] ?? payload['unitNumber'] ?? rawUnitId,
        );
        const digitMatch = rawRoomNumber.match(/\d+[A-Z]?/i) ?? rawUnitId.match(/\d+[A-Z]?/i);
        const roomDigits = digitMatch ? digitMatch[0] : rawRoomNumber;
        const canonicalUnitId = rawUnitId.startsWith('UNIT-')
          ? rawUnitId
          : `UNIT-${roomDigits}`;

        const hkNorm = newCondition.toUpperCase().includes('OOO')
          ? 'OUT_OF_ORDER'
          : newCondition.toUpperCase().includes('DIRTY')
            ? 'DIRTY'
            : newCondition.toUpperCase().includes('CLEAN') && !newCondition.toUpperCase().includes('INSPECT')
              ? 'CLEAN'
              : 'INSPECTED';
        const pgSnapHk = getCachedLivePgSnapshot(eventTenantId);
        const matchedPgUnit = pgSnapHk?.facilityTopology.units.find(
          (u) =>
            u.unit_id === rawUnitId ||
            u.unit_number.toUpperCase() === rawRoomNumber.toUpperCase() ||
            u.unit_number.toUpperCase() === roomDigits.toUpperCase(),
        );
        if (matchedPgUnit) {
          await getReservationLifecycleRepo().updateUnitHousekeepingStatus(
            eventTenantId,
            matchedPgUnit.unit_id,
            hkNorm,
          );
          await refreshLivePgSnapshot(eventTenantId, true, 'hk-cmms');
        }

        // Update any matching existing unit in synchronizer.state.units
        let matchedSyncUnit = false;
        for (const [key, unit] of synchronizer.state.units.entries()) {
          if (
            key === rawUnitId ||
            key === rawRoomNumber ||
            key === canonicalUnitId ||
            key === roomDigits ||
            unit.unitId === rawUnitId ||
            unit.unitId === canonicalUnitId ||
            unit.unitNumber === rawRoomNumber ||
            unit.unitNumber === roomDigits
          ) {
            unit.hkConditionStatus = newCondition;
            matchedSyncUnit = true;
          }
        }
        const syncUnitRecord = synchronizer.state.units.get(canonicalUnitId) ??
          synchronizer.state.units.get(`UNIT-STD-${roomDigits}`) ?? {
            unitId: canonicalUnitId,
            unitNumber: roomDigits,
            categoryCode: 'STD_ROOM_A',
            role: 'STANDALONE_UNIT' as const,
            foOccupancyStatus: 'VACANT',
            hkConditionStatus: newCondition,
            lockOffCoupled: false,
            isOutOfOrder: false,
          };
        syncUnitRecord.hkConditionStatus = newCondition;
        synchronizer.state.units.set(canonicalUnitId, syncUnitRecord);
        synchronizer.state.units.set(rawUnitId, syncUnitRecord);
        if (!matchedSyncUnit) {
          synchronizer.state.units.set(roomDigits, syncUnitRecord);
        }

        // Update any matching existing unit in resortDb.physicalUnits
        for (const [key, dbUnit] of resortDb.physicalUnits.entries()) {
          if (
            key === rawUnitId ||
            key === rawRoomNumber ||
            key === canonicalUnitId ||
            key === roomDigits ||
            dbUnit.unitId === rawUnitId ||
            dbUnit.unitId === canonicalUnitId ||
            dbUnit.unitNumber === rawRoomNumber ||
            dbUnit.unitNumber === roomDigits
          ) {
            dbUnit.hkConditionStatus = newCondition as typeof dbUnit.hkConditionStatus;
          }
        }
        const existingDbUnit =
          resortDb.physicalUnits.get(canonicalUnitId) ??
          resortDb.physicalUnits.get(`UNIT-STD-${roomDigits}`);
        const dbUnitRecord = existingDbUnit
          ? {
              ...existingDbUnit,
              hkConditionStatus: newCondition as typeof existingDbUnit.hkConditionStatus,
            }
          : {
              unitId: canonicalUnitId,
              unitNumber: roomDigits,
              categoryCode: 'STD_ROOM',
              role: 'STANDALONE' as const,
              foOccupancyStatus: 'VACANT' as const,
              hkConditionStatus: newCondition as 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'TOUCH_UP' | 'OUT_OF_ORDER',
            };
        resortDb.physicalUnits.set(canonicalUnitId, dbUnitRecord);
        resortDb.physicalUnits.set(rawUnitId, dbUnitRecord);

        // Also update HK task board
        const taskId = `HK-TASK-${roomDigits}`;
        const attendantId = String(
          payload['assignedMaidId'] ?? roomObj['assignedMaidId'] ?? 'UNASSIGNED_ATTENDANT',
        );
        resortDb.hkTaskBoard.set(taskId, {
          taskId,
          unitId: canonicalUnitId,
          attendantId,
          checkoutDirtyCredits: 3,
          cleaningStage: newCondition as 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'TOUCH_UP' | 'OUT_OF_ORDER',
          priorityEscalated: false,
        });
        synchronizer.state.liveWorkBoard.push({
          taskId,
          unitId: canonicalUnitId,
          roomNumber: rawRoomNumber,
          attendantId,
          cleaningStage: newCondition,
          hkConditionStatus: newCondition,
          updatedAtIso: occurredAtIso,
        });
        break;
      }

      case 'STAFF_MINIBAR_POSTED': {
        const postingObj =
          typeof payload['posting'] === 'object' && payload['posting'] !== null
            ? (payload['posting'] as Record<string, unknown>)
            : payload;
        const postingId = String(postingObj['postingId'] ?? payload['postingId'] ?? `MB-${incoming.eventId}`);
        const roomNumber = String(postingObj['roomNumber'] ?? payload['roomNumber'] ?? '');
        const itemCode = String(
          postingObj['itemCode'] ?? payload['itemCode'] ?? postingObj['itemName'] ?? payload['itemName'] ?? '',
        ).trim();
        if (!itemCode) {
          break;
        }
        const itemLabel = String(
          postingObj['itemName'] ?? payload['itemName'] ?? itemCode,
        ).trim();
        const amountMoney = parseMoneyAmountSafe(
          postingObj['amountTryFormatted'] ??
            payload['amountTryFormatted'] ??
            payload['totalTryFormatted'] ??
            payload['amountTry'] ??
            '0.00',
        );
        const amountFormatted = amountMoney.amount.toFixed(2);
        const minibarAmtNum = Number(amountFormatted);
        if (minibarAmtNum > 0) {
          const cleanRoom = roomNumber.replace(/^UNIT-[A-Z0-9]+-/i, '').replace(/^ROOM\s*/i, '').split(/\s+/)[0] || roomNumber;
          await getCoreFolioNightAuditRepo().postPosRoomChargeByUnit(eventTenantId, {
            unitNumber: cleanRoom,
            trxCode: 'MINIBAR',
            grossAmountTry: minibarAmtNum,
            description: itemLabel,
            referenceNo: postingId,
          });
          await refreshLivePgSnapshot(eventTenantId, true, 'core-pms');
        }
        const targetFolioId = String(payload['folioId'] ?? '').trim();

        const lineRecord: Record<string, unknown> = {
          lineId: postingId,
          entryId: postingId,
          code: itemCode,
          postingId,
          folioId: targetFolioId,
          windowNumber: 2,
          postingDate: synchronizer.state.businessDate,
          departmentCode: 'MINIBAR',
          description: `Minibar ${itemLabel} (${roomNumber})`,
          roomNumber,
          itemCode,
          grossTryString: amountFormatted,
          amountTry: amountFormatted,
          amountMoney,
        };
        synchronizer.state.livePostedLineItems.push(lineRecord);

        const existingFolio =
          synchronizer.state.liveFolios.get(targetFolioId) ??
          synchronizer.state.liveFolios.get('');
        if (existingFolio) {
          existingFolio.lineItems.push(lineRecord);
          existingFolio.totalBalanceMoney = existingFolio.totalBalanceMoney.add(amountMoney);
          const win2 = existingFolio.windows.find((w) => w.windowNumber === 2) ?? existingFolio.windows[0];
          if (win2) {
            win2.balanceTry = parseMoneyAmountSafe(win2.balanceTry).add(amountMoney).amount.toFixed(2);
            if (!Array.isArray(win2.lineItems)) win2.lineItems = [];
            win2.lineItems.push({
              entryId: postingId,
              code: itemCode,
              description: `Minibar ${itemLabel} (${roomNumber})`,
              amountTry: amountFormatted,
              taxRate: '20% KDV',
            });
          }
        } else {
          synchronizer.state.liveFolios.set(targetFolioId, {
            folioId: targetFolioId,
            windows: [
              {
                windowNumber: 2,
                purpose: 'W2_PERSONAL_EXTRAS',
                sellerVkn: '',
                balanceTry: amountFormatted,
                lineItems: [
                  {
                    entryId: postingId,
                    code: itemCode,
                    description: `Minibar ${itemLabel} (${roomNumber})`,
                    amountTry: amountFormatted,
                    taxRate: '20% KDV',
                  },
                ],
              },
            ],
            totalBalanceMoney: amountMoney,
            lineItems: [lineRecord],
          });
        }

        const existingDbFolio = resortDb.folioWindows.get(targetFolioId);
        if (existingDbFolio) {
          existingDbFolio.lineItems.push({
            lineId: postingId,
            postingDate: synchronizer.state.businessDate,
            departmentCode: 'MINIBAR',
            description: `Minibar ${itemCode} (${roomNumber})`,
            grossTryString: amountFormatted,
          });
        }

        resortDb.outboxEvents.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: postingId,
          status: 'QUEUED',
          payloadSummary: `MINIBAR_POST:${roomNumber}:${itemCode}:${amountFormatted}`,
          createdAt: occurredAtIso,
        });
        synchronizer.state.liveOutboxItems.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: postingId,
          status: 'QUEUED',
          payloadSummary: `MINIBAR_POST:${roomNumber}:${itemCode}:${amountFormatted}`,
          createdAt: occurredAtIso,
        });
        break;
      }

      case 'STAFF_POOL_TELEMETRY_RECORDED': {
        const readingObj =
          typeof payload['reading'] === 'object' && payload['reading'] !== null
            ? (payload['reading'] as Record<string, unknown>)
            : payload;
        const poolId = String(readingObj['poolId'] ?? payload['poolId'] ?? 'POOL-THERMAL-MAIN');
        const freeChlorineStr = String(
          payload['freeChlorineMgL'] ??
            payload['freeChlorinePpm'] ??
            readingObj['freeChlorineMgL'] ??
            readingObj['freeChlorinePpm'] ??
            '1.50',
        ).trim();
        const isLowChlorine =
          freeChlorineStr.startsWith('0.') ||
          freeChlorineStr === '0' ||
          freeChlorineStr.startsWith('-');
        const backwashInterlockTriggered =
          payload['backwashInterlockTriggered'] === true ||
          readingObj['backwashInterlockTriggered'] === true ||
          payload['compliant'] === false ||
          readingObj['compliant'] === false ||
          isLowChlorine;

        if (backwashInterlockTriggered) {
          const workOrderId = String(
            payload['workOrderId'] ??
              readingObj['readingId'] ??
              `WO-POOL-${incoming.eventId}`,
          );
          const woRecord = {
            workOrderId,
            unitId: poolId,
            loopId: poolId,
            returnTempCelsius: 38,
            issueType: 'POOL_BACKWASH_INTERLOCK_LOW_CHLORINE',
            status: 'THERMAL_FLUSH_ACTIVE' as const,
            oooHoldApplied: true,
            freeChlorineMgL: freeChlorineStr,
            backwashInterlockTriggered: true,
          };
          resortDb.cmmsWorkOrders.set(workOrderId, woRecord);
          synchronizer.state.liveWorkOrders.push(woRecord);
        } else {
          // S1-11: Compliant pool telemetry clears active backwash interlocks in OPS-05 & GX-04
          for (const wo of synchronizer.state.liveWorkOrders) {
            const wPool = String(wo['unitId'] ?? wo['loopId'] ?? '');
            const wIssue = String(wo['issueType'] ?? '');
            if (wPool === poolId || wIssue.includes('POOL_BACKWASH') || wo['backwashInterlockTriggered'] === true) {
              wo['status'] = 'CLEARED_COMPLIANT';
              wo['oooHoldApplied'] = false;
              wo['backwashInterlockTriggered'] = false;
            }
          }
          for (const [woKey, dbWo] of resortDb.cmmsWorkOrders.entries()) {
            if (dbWo.unitId === poolId || dbWo.issueType.includes('POOL_BACKWASH')) {
              resortDb.cmmsWorkOrders.set(woKey, {
                ...dbWo,
                status: 'COMPLETED',
                oooHoldApplied: false,
              });
            }
          }
        }
        break;
      }

      case 'STAFF_VALET_DISPATCHED': {
        const ticketObj =
          typeof payload['ticket'] === 'object' && payload['ticket'] !== null
            ? (payload['ticket'] as Record<string, unknown>)
            : payload;
        const ticketId = String(ticketObj['ticketId'] ?? payload['ticketId'] ?? `VALET-${incoming.eventId}`);
        const plateNumber = String(ticketObj['plateNumber'] ?? payload['plateNumber'] ?? '');
        const valetStatus = String(ticketObj['status'] ?? payload['status'] ?? 'DELIVERED');
        resortDb.securityGateLogs.push({
          logId: ticketId,
          plateNumber,
          direction: 'OUTBOUND',
          watchlistMatch: false,
          musterZoneStatus: 'NORMAL',
        });
        synchronizer.state.liveGatePassages.push({
          logId: ticketId,
          ticketId,
          plateNumber,
          status: valetStatus,
          occurredAtIso,
        });
        break;
      }

      case 'POS_CHECK_OPENED': {
        const checkObj =
          typeof payload['check'] === 'object' && payload['check'] !== null
            ? (payload['check'] as Record<string, unknown>)
            : payload;
        const checkId = String(checkObj['checkId'] ?? payload['checkId'] ?? '');
        const outletId = String(
          checkObj['outletCode'] ??
            checkObj['outletId'] ??
            payload['outletCode'] ??
            payload['outletId'] ??
            'OUTLET-NRV-REST-01',
        );
        const tableNo = String(
          checkObj['tableCode'] ??
            checkObj['tableNo'] ??
            payload['tableCode'] ??
            payload['tableNo'] ??
            '',
        );
        const grossMoney = parseMoneyAmountSafe(
          checkObj['totalTryFormatted'] ??
            payload['totalTryFormatted'] ??
            payload['unitPriceTry'] ??
            '0.00',
        );
        const grossStr = grossMoney.amount.toFixed(2);
        resortDb.posChecks.set(checkId, {
          checkId,
          outletId,
          tableNo,
          status: 'OPEN',
          grossTotalTryString: grossStr,
          items: [],
        });
        synchronizer.state.livePosChecks.set(checkId, {
          ...checkObj,
          checkId,
          outletId,
          tableNo,
          status: 'OPEN',
          grossTotalTryString: grossStr,
        });
        break;
      }

      case 'POS_COURSE_FIRED': {
        const ticketObj =
          typeof payload['ticket'] === 'object' && payload['ticket'] !== null
            ? (payload['ticket'] as Record<string, unknown>)
            : payload;
        const ticketId = String(ticketObj['ticketId'] ?? payload['ticketId'] ?? 'TKT-POS-01');
        const checkId = String(ticketObj['checkId'] ?? payload['checkId'] ?? '');
        const tableNo = String(
          ticketObj['tableCode'] ?? ticketObj['tableNo'] ?? payload['tableCode'] ?? '',
        );
        const stationCode = String(
          ticketObj['station'] ?? ticketObj['stationCode'] ?? payload['station'] ?? 'KDS-HOT-LINE',
        );
        const courseNo =
          parseInt(String(ticketObj['courseNumber'] ?? payload['courseNumber'] ?? '1'), 10) || 1;

        resortDb.kdsTickets.set(ticketId, {
          ticketId,
          checkId,
          tableNo,
          stationCode,
          activeCourseNo: courseNo,
          courseState: 'FIRED_TO_STATION',
          updatedAt: occurredAtIso,
        });
        synchronizer.state.liveKdsTickets.set(ticketId, {
          ...ticketObj,
          ticketId,
          checkId,
          tableNo,
          stationCode,
          activeCourseNo: courseNo,
          status: 'FIRED',
          courseState: 'FIRED_TO_STATION',
          updatedAt: occurredAtIso,
        });
        const existingSyncCheck = synchronizer.state.livePosChecks.get(checkId);
        if (existingSyncCheck) {
          existingSyncCheck['status'] = 'FIRED';
        }
        break;
      }

      case 'KDS_TICKET_BUMPED': {
        const ticketObj =
          typeof payload['ticket'] === 'object' && payload['ticket'] !== null
            ? (payload['ticket'] as Record<string, unknown>)
            : payload;
        const ticketId = String(ticketObj['ticketId'] ?? payload['ticketId'] ?? 'TKT-POS-01');
        const existingDbTicket = resortDb.kdsTickets.get(ticketId);
        resortDb.kdsTickets.set(ticketId, {
          ticketId,
          checkId: String(ticketObj['checkId'] ?? existingDbTicket?.checkId ?? ''),
          tableNo: String(ticketObj['tableCode'] ?? existingDbTicket?.tableNo ?? ''),
          stationCode: String(ticketObj['station'] ?? existingDbTicket?.stationCode ?? 'KDS-HOT-LINE'),
          activeCourseNo: existingDbTicket?.activeCourseNo ?? 1,
          courseState: 'SERVED',
          updatedAt: occurredAtIso,
        });
        const existingSyncTicket = synchronizer.state.liveKdsTickets.get(ticketId) ?? {};
        synchronizer.state.liveKdsTickets.set(ticketId, {
          ...existingSyncTicket,
          ...ticketObj,
          ticketId,
          status: 'BUMPED',
          courseState: 'SERVED',
          updatedAt: occurredAtIso,
        });
        break;
      }

      case 'STAFF_CMMS_WORK_ORDER_CREATED': {
        const workOrderId = String(payload['workOrderId'] ?? `WO-CMMS-${incoming.eventId}`);
        const rawUnit = String(payload['roomNumber'] ?? payload['unitId'] ?? '');
        const unitShort = rawUnit.replace(/^UNIT-[A-Z0-9]+-/i, '').replace(/^ROOM\s*/i, '').trim();
        const severity = String(payload['severity'] ?? 'URGENT').toUpperCase();
        const description = String(payload['description'] ?? 'Mobile CMMS work order');
        const pgSnapCmms = getCachedLivePgSnapshot(eventTenantId);
        const matchedCmmsUnit = pgSnapCmms?.facilityTopology.units.find(
          (u) =>
            u.unit_id === rawUnit ||
            u.unit_number.toUpperCase() === unitShort.toUpperCase() ||
            u.unit_number.toUpperCase() === rawUnit.toUpperCase(),
        );
        // Persist to PostgreSQL FIRST before updating RAM caches (P1-06: zero silent split-brain)
        await getCoreHkCmmsRepo().createWorkOrder(eventTenantId, {
          unitId: matchedCmmsUnit?.unit_id ?? null,
          assetQrCode: String(payload['defectCategory'] ?? 'MOBILE_CMMS'),
          woPriority: severity === 'OOO_BLOCKING' || severity === 'EMERGENCY' ? 'EMERGENCY' : 'HIGH',
          holdClassification: severity === 'OOO_BLOCKING' ? 'OOO' : 'OOS',
          issueDescription: description,
        });
        await refreshLivePgSnapshot(eventTenantId, true, 'hk-cmms');

        const woRecord = {
          workOrderId,
          unitId: unitShort || rawUnit,
          loopId: unitShort || rawUnit,
          roomNumber: unitShort || rawUnit,
          returnTempCelsius: 55,
          issueType: String(payload['defectCategory'] ?? 'HVAC_GEOTHERMAL'),
          severity,
          description,
          status: (severity === 'OOO_BLOCKING' ? 'OOO_INTERLOCK_ACTIVE' : 'OPEN') as 'OPEN',
          oooHoldApplied: severity === 'OOO_BLOCKING',
          reportedByStaffId: String(payload['reportedByStaffId'] ?? 'STAFF-MOBILE'),
          createdAtIso: occurredAtIso,
        };
        resortDb.cmmsWorkOrders.set(workOrderId, woRecord);
        synchronizer.state.liveWorkOrders.unshift(woRecord);
        if (severity === 'OOO_BLOCKING') {
          for (const u of synchronizer.state.units.values()) {
            const uNum = String(u.unitNumber || u.unitId).replace(/^UNIT-[A-Z0-9]+-/i, '').trim();
            if (uNum === unitShort || u.unitId === rawUnit) {
              u.foOccupancyStatus = 'OUT_OF_ORDER';
              u.hkConditionStatus = 'OUT_OF_ORDER';
            }
          }
        }
        break;
      }

      case 'SUPERAPP_THERMAL_BATH_BOOKED': {
        const bookingId = String(payload['bookingId'] ?? `SPA-${incoming.eventId}`);
        const suiteName = String(payload['suiteName'] ?? payload['bathSuiteId'] ?? 'Thermal Bath');
        const slotWindow = String(payload['slotWindow'] ?? '14:00-15:00');
        const chargedMoney = parseMoneyAmountSafe(payload['chargedTry'] ?? '0.00');
        const chargedFormatted = chargedMoney.amount.toFixed(2);
        synchronizer.state.liveSpaBookings.unshift({
          bookingId,
          cabinId: String(payload['bathSuiteId'] ?? suiteName),
          suiteName,
          slotTime: slotWindow,
          guestName: String(payload['guestName'] ?? 'SuperApp Guest'),
          roomNumber: String(payload['roomNumber'] ?? ''),
          amountTry: chargedFormatted,
          status: 'BOOKED',
          createdAtIso: occurredAtIso,
        });
        const spaLine: Record<string, unknown> = {
          lineId: bookingId,
          entryId: bookingId,
          code: 'SPA-BATH',
          folioId: '',
          windowNumber: 2,
          postingDate: synchronizer.state.businessDate,
          departmentCode: 'THERMAL_SPA',
          description: `Thermal Spa: ${suiteName} (${slotWindow}) [20% KDV]`,
          grossTryString: chargedFormatted,
          amountTry: chargedFormatted,
          amountMoney: chargedMoney,
        };
        synchronizer.state.livePostedLineItems.push(spaLine);
        const primaryFolio =
          synchronizer.state.liveFolios.get('') ??
          synchronizer.state.liveFolios.get('FOLIO-1001');
        if (primaryFolio) {
          primaryFolio.lineItems.push(spaLine);
          primaryFolio.totalBalanceMoney = primaryFolio.totalBalanceMoney.add(chargedMoney);
          const win2 = primaryFolio.windows.find((w) => w.windowNumber === 2) ?? primaryFolio.windows[0];
          if (win2) {
            win2.balanceTry = parseMoneyAmountSafe(win2.balanceTry).add(chargedMoney).amount.toFixed(2);
            if (!Array.isArray(win2.lineItems)) win2.lineItems = [];
            win2.lineItems.push({
              entryId: bookingId,
              code: 'SPA-BATH',
              description: `Thermal Spa: ${suiteName} (${slotWindow})`,
              amountTry: chargedFormatted,
              taxRate: '20% KDV',
            });
          }
        }
        break;
      }

      case 'POS_CHECK_SETTLED': {
        const checkObj =
          typeof payload['check'] === 'object' && payload['check'] !== null
            ? (payload['check'] as Record<string, unknown>)
            : payload;
        const checkId = String(checkObj['checkId'] ?? payload['checkId'] ?? '');
        const settlementType = String(
          payload['settlementType'] ?? checkObj['status'] ?? payload['status'] ?? 'SETTLED_ROOM_CHARGE',
        );
        const existingDbCheck = resortDb.posChecks.get(checkId);
        const grossMoney = parseMoneyAmountSafe(
          payload['settledTryFormatted'] ??
            checkObj['totalTryFormatted'] ??
            existingDbCheck?.grossTotalTryString ??
            '0.00',
        );
        const grossFormatted = grossMoney.amount.toFixed(2);
        const dbStatus = settlementType.toUpperCase().includes('ROOM')
          ? 'POSTED_TO_FOLIO'
          : 'SETTLED';
        if (dbStatus === 'POSTED_TO_FOLIO') {
          const posRoomRaw = String(payload['roomNumber'] ?? checkObj['roomNumber'] ?? '').trim();
          if (posRoomRaw && grossMoney.toKurus() > 0n) {
            const cleanPosUnit = posRoomRaw.replace(/^UNIT-[A-Z0-9]+-/i, '').replace(/^ROOM\s*/i, '').split(/\s+/)[0] || posRoomRaw;
            // Persist to PostgreSQL FIRST before updating RAM caches (P1-06 + O-P1-4 multi-KDV buckets)
            await getCoreFolioNightAuditRepo().postPosRoomChargeByUnit(eventTenantId, {
              unitNumber: cleanPosUnit,
              trxCode: 'FNB_POS',
              grossAmountTry: grossFormatted,
              description: `POS Room Charge (${checkId})`,
              referenceNo: checkId,
              posCheckId: checkId,
            });
            await refreshLivePgSnapshot(eventTenantId, true, 'core-pms');
          }
        }
        resortDb.posChecks.set(checkId, {
          checkId,
          outletId: existingDbCheck?.outletId ?? '',
          tableNo: existingDbCheck?.tableNo ?? '',
          status: dbStatus,
          grossTotalTryString: grossFormatted,
          items: existingDbCheck?.items ?? [],
        });
        const existingSyncCheck = synchronizer.state.livePosChecks.get(checkId) ?? {};
        synchronizer.state.livePosChecks.set(checkId, {
          ...existingSyncCheck,
          ...checkObj,
          checkId,
          status: settlementType,
          dbStatus,
          settledAtIso: occurredAtIso,
        });
        if (dbStatus === 'POSTED_TO_FOLIO') {
          const targetFolioId = String(payload['folioId'] ?? '');
          const targetFolio =
            synchronizer.state.liveFolios.get(targetFolioId) ??
            synchronizer.state.liveFolios.get('') ??
            synchronizer.state.liveFolios.get('FOLIO-1001');
          const posLineId = `POS-${checkId}-${incoming.eventId.slice(-6)}`;
          const posLine: Record<string, unknown> = {
            lineId: posLineId,
            entryId: posLineId,
            code: 'FNB-POS',
            folioId: targetFolio?.folioId ?? targetFolioId,
            windowNumber: 2,
            postingDate: synchronizer.state.businessDate,
            departmentCode: 'FNB_RESTAURANT',
            description: `F&B Check ${checkId} (${String(payload['outletCode'] ?? 'Panorama Restaurant')})`,
            grossTryString: grossFormatted,
            amountTry: grossFormatted,
            amountMoney: grossMoney,
          };
          synchronizer.state.livePostedLineItems.push(posLine);
          if (targetFolio) {
            targetFolio.lineItems.push(posLine);
            targetFolio.totalBalanceMoney = targetFolio.totalBalanceMoney.add(grossMoney);
            const win2 = targetFolio.windows.find((w) => w.windowNumber === 2) ?? targetFolio.windows[0];
            if (win2) {
              win2.balanceTry = parseMoneyAmountSafe(win2.balanceTry).add(grossMoney).amount.toFixed(2);
              if (!Array.isArray(win2.lineItems)) win2.lineItems = [];
              win2.lineItems.push({
                entryId: posLineId,
                code: 'FNB-POS',
                description: `F&B Check ${checkId} Room Transfer`,
                amountTry: grossFormatted,
                taxRate: '10%/20% KDV',
              });
            }
          }
        }
        break;
      }

      case 'SUPERAPP_MOBILE_CHECKIN': {
        const checkInObj =
          typeof payload['checkIn'] === 'object' && payload['checkIn'] !== null
            ? (payload['checkIn'] as Record<string, unknown>)
            : payload;
        const reservationId = String(
          checkInObj['reservationId'] ?? payload['reservationId'] ?? `RES-${incoming.eventId}`,
        );
        const guestName = String(
          checkInObj['guestName'] ?? payload['guestName'] ?? 'Registered Guest',
        );
        const unitNumber = String(
          checkInObj['unitNumber'] ??
            payload['unitNumber'] ??
            checkInObj['roomNumber'] ??
            payload['roomNumber'] ??
            '',
        );
        const bleKeyTokenId = String(
          checkInObj['bleKeyTokenId'] ??
            payload['bleKeyTokenId'] ??
            payload['bleKeyToken'] ??
            `BLE-KALE-${reservationId}`,
        );

        const existingRes = resortDb.reservations.get(reservationId);
        if (existingRes) {
          existingRes.status = 'CHECKED_IN';
          existingRes.assignedUnitId = existingRes.assignedUnitId ?? unitNumber;
        } else {
          resortDb.reservations.set(reservationId, {
            reservationId,
            guestName,
            checkInDate: synchronizer.state.businessDate || new Date().toISOString().slice(0, 10),
            checkOutDate: String(
              checkInObj['checkOutDate'] ??
                payload['checkOutDate'] ??
                new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
            ),
            categoryCode: String(checkInObj['categoryCode'] ?? payload['categoryCode'] ?? 'SUITE_THERMAL'),
            assignedUnitId: unitNumber,
            status: 'CHECKED_IN',
            ratePlanCode: String(checkInObj['ratePlanCode'] ?? payload['ratePlanCode'] ?? 'BAR_FLEX'),
            agreedNightlyRateTryString: String(
              checkInObj['agreedNightlyRateTryString'] ?? payload['agreedNightlyRateTryString'] ?? '0.00',
            ),
            childAges: [],
            vipTier: String(checkInObj['vipTier'] ?? payload['vipTier'] ?? 'STANDARD') as 'STANDARD' | 'VIP_GOLD' | 'VIP_PLATINUM',
          });
        }

        const existingLiveRes = synchronizer.state.liveReservations.get(reservationId) ?? {};
        synchronizer.state.liveReservations.set(reservationId, {
          ...existingLiveRes,
          reservationId,
          guestName,
          unitNumber,
          assignedUnitId: (existingLiveRes['assignedUnitId'] as string | undefined) ?? unitNumber,
          bleKeyTokenId,
          status: 'CHECKED_IN',
          reservationStatus: 'CHECKED_IN',
          checkedInAtIso: occurredAtIso,
        });

        for (const arr of synchronizer.state.arrivals) {
          if (arr['reservationId'] === reservationId) {
            arr['status'] = 'CHECKED_IN';
          }
        }

        const stayId = `STAY-${reservationId}`;
        resortDb.stays.set(stayId, {
          stayId,
          reservationId,
          unitId: unitNumber,
          guestName,
          checkInAt: occurredAtIso,
          kbsStatus: 'PENDING_KBS_DISPATCH',
          folioId: `FOLIO-${reservationId}`,
          wristbandUid: bleKeyTokenId,
          keycardState: 'ACTIVE',
        });
        synchronizer.state.checkedInStays.push({
          stayId,
          reservationId,
          unitId: unitNumber,
          guestName,
          bleKeyTokenId,
          checkInAt: occurredAtIso,
          status: 'CHECKED_IN',
        });
        break;
      }

      case 'SUPERAPP_RCI_DEPOSIT':
      case 'SUPERAPP_AIDAT_MAHSUP':
      case 'SUPERAPP_ASSEMBLY_VOTE': {
        if (incoming.eventType === 'SUPERAPP_RCI_DEPOSIT') {
          const deedObj =
            typeof payload['deed'] === 'object' && payload['deed'] !== null
              ? (payload['deed'] as Record<string, unknown>)
              : payload;
          const deedId = String(
            deedObj['deedId'] ?? payload['deedId'] ?? payload['contractId'] ?? '',
          );
          const ownerId = String(deedObj['ownerId'] ?? payload['ownerId'] ?? '');
          const unitNumber = String(deedObj['unitNumber'] ?? payload['unitNumber'] ?? '');
          const weekNo =
            parseInt(
              String(deedObj['annualPeriodNumber'] ?? payload['annualPeriodNumber'] ?? '10'),
              10,
            ) || 10;

          resortDb.devremulkContracts.set(deedId, {
            contractId: deedId,
            buyerName: ownerId,
            unitId: unitNumber,
            weekNo,
            tapuStatus: 'WEBTAPU_REGISTERED',
            contractStatus: 'ACTIVE',
          });
          synchronizer.state.liveDevremulkContracts.set(deedId, {
            ...deedObj,
            contractId: deedId,
            deedId,
            buyerName: ownerId,
            ownerId,
            unitId: unitNumber,
            weekNo,
            rciSpacebankStatus: 'DEPOSITED_RCI',
            tapuStatus: 'WEBTAPU_REGISTERED',
            contractStatus: 'ACTIVE',
          });
        } else if (incoming.eventType === 'SUPERAPP_AIDAT_MAHSUP') {
          const stmtObj =
            typeof payload['statement'] === 'object' && payload['statement'] !== null
              ? (payload['statement'] as Record<string, unknown>)
              : payload;
          const statementId = String(
            stmtObj['statementId'] ?? payload['statementId'] ?? `MAHSUP-${incoming.eventId}`,
          );
          const ownerId = String(stmtObj['ownerId'] ?? payload['ownerId'] ?? '');
          synchronizer.state.liveRentalPoolOffsets.push({
            ...stmtObj,
            statementId,
            ownerId,
            occurredAtIso,
          });
          resortDb.hoaAidatLedgers.set(statementId, {
            ledgerId: statementId,
            unitId: String(stmtObj['unitId'] ?? payload['unitId'] ?? ''),
            ownerName: ownerId,
            arsaPayiWeight: 1,
            aidatDueTryString: String(stmtObj['aidatOffsetTry'] ?? '0.00'),
            rentalPoolCreditTryString: String(stmtObj['netAfterTaxTry'] ?? '0.00'),
            netPayableTryString: String(stmtObj['netPayoutTry'] ?? '0.00'),
          });
        } else {
          const ballotObj =
            typeof payload['ballot'] === 'object' && payload['ballot'] !== null
              ? (payload['ballot'] as Record<string, unknown>)
              : payload;
          const ballotId = String(
            ballotObj['ballotId'] ?? payload['ballotId'] ?? `BAL-${incoming.eventId}`,
          );
          const voterOwnerId = String(
            ballotObj['voterOwnerId'] ?? payload['voterOwnerId'] ?? payload['ownerId'] ?? 'OWNER-01',
          );
          const vote = String(ballotObj['vote'] ?? payload['vote'] ?? 'KABUL');
          synchronizer.state.liveHoaLedgers.push({
            ...ballotObj,
            ballotId,
            voterOwnerId,
            vote,
            occurredAtIso,
          });
          resortDb.hoaAidatLedgers.set(ballotId, {
            ledgerId: ballotId,
            unitId: String(ballotObj['unitId'] ?? payload['unitId'] ?? ''),
            ownerName: voterOwnerId,
            arsaPayiWeight: 1,
            aidatDueTryString: '0.00',
            rentalPoolCreditTryString: '0.00',
            netPayableTryString: '0.00',
            assemblyVoteCast: vote,
          });
        }

        resortDb.outboxEvents.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: incoming.eventId,
          status: 'QUEUED',
          payloadSummary: `${incoming.eventType}:${incoming.sourceApp}`,
          createdAt: occurredAtIso,
        });
        synchronizer.state.liveOutboxItems.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: incoming.eventId,
          status: 'QUEUED',
          payloadSummary: `${incoming.eventType}:${incoming.sourceApp}`,
          createdAt: occurredAtIso,
        });
        break;
      }

      default: {
        resortDb.outboxEvents.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: incoming.eventId,
          status: 'QUEUED',
          payloadSummary: `${incoming.eventType}:${incoming.sourceApp}`,
          createdAt: occurredAtIso,
        });
        synchronizer.state.liveOutboxItems.push({
          eventId: incoming.eventId,
          channel: 'LOGO_REST_GL',
          referenceId: incoming.eventId,
          status: 'QUEUED',
          payloadSummary: `${incoming.eventType}:${incoming.sourceApp}`,
          createdAt: occurredAtIso,
        });
        break;
      }
    }

    const nextRevision =
      Math.max(synchronizer.state.liveStateRevision, resortDb.revisionCounter) + 1;
    synchronizer.state.liveStateRevision = nextRevision;
    resortDb.revisionCounter = nextRevision;

    const journalEntry: CrossAppJournalEntry = {
      eventId: incoming.eventId,
      sourceApp: incoming.sourceApp,
      eventType: incoming.eventType,
      tenantId: eventTenantId,
      occurredAtIso,
      payload,
      appliedToPortalAtIso,
      portalRevision: nextRevision,
    };
    crossAppEventJournal.push(journalEntry);

    const seqId = wsSeqCounter++;
    const crossAppSsePayload = {
      type: 'CROSS_APP_MUTATION',
      ws_seq_id: seqId,
      eventId: incoming.eventId,
      sourceApp: incoming.sourceApp,
      eventType: incoming.eventType,
      tenantId: eventTenantId,
      payload,
      occurredAtIso,
      appliedToPortalAtIso,
      revision: nextRevision,
      portalRevision: nextRevision,
    };
    const stateMutatedSsePayload = {
      type: 'STATE_MUTATED',
      ws_seq_id: seqId,
      eventId: incoming.eventId,
      sourceApp: incoming.sourceApp,
      eventType: incoming.eventType,
      tenantId: eventTenantId,
      payload,
      revision: nextRevision,
      portalRevision: nextRevision,
    };

    const standardTopics = [
      'god-view-telemetry',
      'all',
      'cross-app-bridge',
      'pms-tape-chart',
      'kds-station-events',
      'folio-ledger',
    ];
    for (const t of standardTopics) {
      publishPortalTenantSse(
        eventTenantId,
        t,
        'CROSS_APP_MUTATION',
        crossAppSsePayload,
        t === 'god-view-telemetry' ? incoming.eventId : undefined,
        false,
      );
      publishPortalTenantSse(eventTenantId, t, 'STATE_MUTATED', stateMutatedSsePayload, undefined, false);
    }

    // Deliver directly ONLY to custom-topic SSE clients matching BOTH eventTenantId and topic
    const eventTenantUuid = resolveTenantUuidFromIdentifier(eventTenantId);
    for (const client of sseClients) {
      if (client.tenantUuid === eventTenantUuid && !standardTopics.includes(client.rawTopic)) {
        try {
          client.res.write(
            gateway.sseHub.formatSseFrame({
              id: incoming.eventId,
              event: 'CROSS_APP_MUTATION',
              data: crossAppSsePayload,
            }),
          );
          client.res.write(
            gateway.sseHub.formatSseFrame({
              id: `${incoming.eventId}_state`,
              event: 'STATE_MUTATED',
              data: stateMutatedSsePayload,
            }),
          );
        } catch {
          sseClients.delete(client);
        }
      }
    }

    return journalEntry;
  }

  function buildDowntimePackForTenant(
    tenantUuid: string,
    deviceId: string = 'PORTAL-EDGE-01',
  ): EncryptedDowntimePack {
    const derivedKeyHex = deriveDeviceDowntimePackKeyHex(tenantUuid, deviceId);
    const synchronizer = getRouterStateSynchronizer(tenantUuid);
    const arrivals = synchronizer.state.arrivals.map((a) => ({ ...a }));
    const inHouseRooms = Array.from(synchronizer.state.units.values()).map((u) => ({
      unitId: u.unitId,
      unitNumber: u.unitNumber,
      categoryCode: u.categoryCode,
      foOccupancyStatus: u.foOccupancyStatus,
      hkConditionStatus: u.hkConditionStatus,
      assignedReservationId: u.assignedReservationId ?? null,
    }));
    const openFolios = Array.from(synchronizer.state.liveFolios.values()).map((f) => ({
      folioId: f.folioId,
      totalBalance: f.totalBalanceMoney.toString(),
      windows: f.windows.map((w) => ({ ...w })),
      lineItemCount: f.lineItems.length,
    }));
    const emergencyMusterRoll = [
      ...synchronizer.state.checkedInStays.map((s) => ({ ...s, musterCategory: 'CHECKED_IN_GUEST' })),
      ...synchronizer.state.liveGatePassages.map((g) => ({ ...g, musterCategory: 'CAMPUS_GATE_PASSAGE' })),
    ];

    const pack = OfflineDowntimePackEngine.generateEncryptedDowntimePack({
      tenantId: tenantUuid,
      businessDate: synchronizer.state.businessDate,
      passphraseKeyHex: derivedKeyHex,
      arrivals,
      inHouseRooms,
      openFolios,
      emergencyMusterRoll,
    });
    lastDowntimePack = pack;
    return pack;
  }

  function parseCookies(cookieHeader?: string): Record<string, string> {
    const cookies: Record<string, string> = {};
    if (!cookieHeader) return cookies;
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [rawKey, ...valParts] = part.trim().split('=');
      if (rawKey) {
        cookies[rawKey] = decodeURIComponent(valParts.join('='));
      }
    }
    return cookies;
  }

  function resolveAllowedCorsOrigin(req: IncomingMessage): string | null {
    const origin = req.headers.origin;
    if (!origin || typeof origin !== 'string') return null;
    const envOrigins = process.env['PANOPTESH_ALLOWED_ORIGINS']
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = new Set<string>(
      envOrigins && envOrigins.length > 0
        ? envOrigins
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
  }

  async function resolveRequestActorAsync(req: IncomingMessage): Promise<{
    actor: ActorContext;
    sessionId?: string | undefined;
    sessionSignatureVerified?: boolean | undefined;
    isAuthenticatedSession?: boolean | undefined;
    invalidOrRevokedSession?: boolean | undefined;
    authErrorCode?: string | undefined;
    authErrorStatus?: number | undefined;
  }> {
    const hmacSecret = resolvePortalHmacSecret();
    const cookieResult = parseActiveSessionFromCookie(
      req.headers.cookie,
      undefined,
      PORTAL_GUEST_READ_ONLY_ACTOR,
      undefined,
      hmacSecret ?? undefined,
    );
    if (cookieResult.invalidOrRevokedSession) {
      return {
        ...cookieResult,
        isAuthenticatedSession: false,
        authErrorCode: 'INVALID_OR_REVOKED_SESSION',
      };
    }
    if (cookieResult.sessionSignatureVerified && cookieResult.sessionId) {
      const revokedInPg = await gateway.isSessionRevokedAsync(cookieResult.sessionId);
      if (revokedInPg) {
        return {
          actor: PORTAL_GUEST_READ_ONLY_ACTOR,
          sessionId: cookieResult.sessionId,
          sessionSignatureVerified: false,
          isAuthenticatedSession: false,
          invalidOrRevokedSession: true,
          authErrorCode: 'INVALID_OR_REVOKED_SESSION',
        };
      }
      let effectiveActor = cookieResult.actor;
      if (process.env['DATABASE_URL']?.trim()) {
        const activeRes = await directVerifyStaffUserActiveInPostgresAsync(
          getSharedPostgresPoolDriver(),
          cookieResult.actor.tenantUuid,
          cookieResult.actor.id,
          cookieResult.actor.staffUserUuid,
        );
        if (!activeRes.active) {
          return {
            actor: PORTAL_GUEST_READ_ONLY_ACTOR,
            sessionId: cookieResult.sessionId,
            sessionSignatureVerified: false,
            isAuthenticatedSession: false,
            invalidOrRevokedSession: true,
            authErrorCode: 'STAFF_USER_DEACTIVATED',
            authErrorStatus: 401,
          };
        }
        effectiveActor = directHydrateActorWithLiveRole(cookieResult.actor, activeRes);
      }
      return {
        ...cookieResult,
        actor: effectiveActor,
        isAuthenticatedSession: true,
      };
    }

    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice('Bearer '.length).trim();
      const bearerResult = parseActiveSessionFromCookie(
        `panoptesh_session=${bearerToken}`,
        undefined,
        PORTAL_GUEST_READ_ONLY_ACTOR,
        undefined,
        hmacSecret ?? undefined,
      );
      if (bearerResult.invalidOrRevokedSession) {
        return {
          ...bearerResult,
          isAuthenticatedSession: false,
          authErrorCode: 'INVALID_OR_REVOKED_SESSION',
        };
      }
      if (bearerResult.sessionSignatureVerified && bearerResult.sessionId) {
        const revokedInPg = await gateway.isSessionRevokedAsync(bearerResult.sessionId);
        if (revokedInPg) {
          return {
            actor: PORTAL_GUEST_READ_ONLY_ACTOR,
            sessionId: bearerResult.sessionId,
            sessionSignatureVerified: false,
            isAuthenticatedSession: false,
            invalidOrRevokedSession: true,
            authErrorCode: 'INVALID_OR_REVOKED_SESSION',
          };
        }
        let effectiveBearerActor = bearerResult.actor;
        if (process.env['DATABASE_URL']?.trim()) {
          const activeRes = await directVerifyStaffUserActiveInPostgresAsync(
            getSharedPostgresPoolDriver(),
            bearerResult.actor.tenantUuid,
            bearerResult.actor.id,
            bearerResult.actor.staffUserUuid,
          );
          if (!activeRes.active) {
            return {
              actor: PORTAL_GUEST_READ_ONLY_ACTOR,
              sessionId: bearerResult.sessionId,
              sessionSignatureVerified: false,
              isAuthenticatedSession: false,
              invalidOrRevokedSession: true,
              authErrorCode: 'STAFF_USER_DEACTIVATED',
              authErrorStatus: 401,
            };
          }
          effectiveBearerActor = directHydrateActorWithLiveRole(bearerResult.actor, activeRes);
        }
        return {
          ...bearerResult,
          actor: effectiveBearerActor,
          isAuthenticatedSession: true,
        };
      }
    }

    // Verified service-to-service x-actor-context + mandatory HMAC x-actor-signature
    const rawActorCtx = req.headers['x-actor-context'] as string | undefined;
    const rawActorSig = req.headers['x-actor-signature'] as string | undefined;
    if (rawActorCtx) {
      if (!rawActorSig || !hmacSecret) {
        return {
          actor: PORTAL_GUEST_READ_ONLY_ACTOR,
          sessionSignatureVerified: false,
          isAuthenticatedSession: false,
          invalidOrRevokedSession: true,
          authErrorCode: !rawActorSig ? 'MISSING_ACTOR_SIGNATURE' : 'SESSION_HMAC_SECRET_NOT_CONFIGURED',
        };
      }
      const hdrVerify = verifyActorSessionHeader(rawActorCtx, rawActorSig, hmacSecret);
      if (!hdrVerify.valid) {
        return {
          actor: PORTAL_GUEST_READ_ONLY_ACTOR,
          sessionSignatureVerified: false,
          isAuthenticatedSession: false,
          invalidOrRevokedSession: true,
          authErrorCode: hdrVerify.reason ?? 'INVALID_ACTOR_SIGNATURE',
        };
      }
      try {
        const parsedActor = JSON.parse(rawActorCtx) as ActorContext & { jti?: unknown; exp?: unknown };
        if (
          parsedActor &&
          typeof parsedActor.id === 'string' &&
          typeof parsedActor.tenantUuid === 'string' &&
          parsedActor.tenantUuid.trim().length > 0 &&
          typeof parsedActor.jti === 'string' &&
          typeof parsedActor.exp === 'number' &&
          Number.isFinite(parsedActor.exp)
        ) {
          if (!process.env['DATABASE_URL']?.trim()) {
            return {
              actor: PORTAL_GUEST_READ_ONLY_ACTOR,
              sessionSignatureVerified: false,
              isAuthenticatedSession: false,
              authErrorCode: 'ACTOR_HEADER_REPLAY_STORE_UNAVAILABLE',
              authErrorStatus: 503,
            };
          }
          const claimed = await new ActorHeaderJtiRepository(getSharedPostgresPoolDriver()).claimOnce(
            parsedActor.jti,
            parsedActor.exp,
          );
          if (!claimed) {
            return {
              actor: PORTAL_GUEST_READ_ONLY_ACTOR,
              sessionSignatureVerified: false,
              isAuthenticatedSession: false,
              invalidOrRevokedSession: true,
              authErrorCode: 'ACTOR_HEADER_REPLAYED',
              authErrorStatus: 401,
            };
          }
          return {
            actor: {
              ...parsedActor,
              tenantUuid: resolveTenantUuidFromIdentifier(parsedActor.tenantUuid),
            },
            sessionSignatureVerified: true,
            isAuthenticatedSession: true,
          };
        }
      } catch {
        return {
          actor: PORTAL_GUEST_READ_ONLY_ACTOR,
          sessionSignatureVerified: false,
          isAuthenticatedSession: false,
          authErrorCode: 'INVALID_ACTOR_HEADER',
        };
      }
    }

    return {
      actor: PORTAL_GUEST_READ_ONLY_ACTOR,
      sessionSignatureVerified: false,
      isAuthenticatedSession: false,
      authErrorCode: 'UNAUTHORIZED',
    };
  }

  function escapePortalHtml(raw: unknown): string {
    return String(raw ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSupervisorOrHasDualApproval(
    actor: ActorContext,
    body: Record<string, unknown>,
    req: IncomingMessage,
  ): boolean {
    if (
      can(actor, 'FIN_AUDIT_VERIFY').allowed ||
      can(actor, 'FIN_REBATE_POST').allowed ||
      actor.isDepartmentLead === true ||
      (actor.privilegeTier ?? 0) >= 20
    ) {
      return true;
    }
    const rawApproverToken =
      typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
        ? body['approverSessionToken'].trim()
        : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
          ? req.headers['x-approver-session'].trim()
          : '';
    if (rawApproverToken) {
      const hmacSecret = resolvePortalHmacSecret();
      const verified = verifySignedSessionToken(rawApproverToken, hmacSecret ?? undefined);
      if (verified.valid && verified.payload) {
        const approverActor = buildActorContextFromSessionPayload(
          verified.payload,
          StaffIamAuthenticator.getStaffDirectoryMember(String(verified.payload['actorId'] ?? '')),
        );
        if (
          approverActor.id.trim().toLowerCase() !== actor.id.trim().toLowerCase() &&
          (can(approverActor, 'FIN_AUDIT_VERIFY').allowed ||
            can(approverActor, 'FIN_REBATE_POST').allowed ||
            approverActor.isDepartmentLead === true ||
            (approverActor.privilegeTier ?? 0) >= 20)
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function enforcePortalAbacAny(
    res: ServerResponse,
    actor: ActorContext,
    actionKeys: readonly string[],
    options?: { readonly deferMakerCheckerToHandler?: boolean },
  ): boolean {
    let lastReason = 'FORBIDDEN';
    for (const key of actionKeys) {
      const decision = can(actor, key);
      if (
        decision.allowed ||
        (options?.deferMakerCheckerToHandler === true &&
          decision.requiresMakerChecker === true &&
          decision.reason === 'REQUIRES_MAKER_CHECKER')
      ) {
        return true;
      }
      lastReason = decision.reason;
    }
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        ok: false,
        error: lastReason,
        requiredActions: actionKeys,
      }),
    );
    return false;
  }

  async function buildPortalGatewayProxyContextAsync(req: IncomingMessage): Promise<{
    reqActor: ActorContext;
    headers: Record<string, string | undefined>;
    errorStatus?: number;
    errorBody?: Record<string, unknown>;
  }> {
    const resolved = await resolveRequestActorAsync(req);
    const reqActor = resolved.actor;

    if (!resolved.isAuthenticatedSession) {
      const code = resolved.authErrorCode ?? 'UNAUTHORIZED';
      const status = resolved.authErrorStatus ?? 401;
      return {
        reqActor,
        headers: {},
        errorStatus: status,
        errorBody: {
          error: code,
          status,
          message:
            code === 'ACTOR_HEADER_REPLAY_STORE_UNAVAILABLE'
              ? 'Actor header replay store unavailable: DATABASE_URL is not configured.'
              : code === 'ACTOR_HEADER_REPLAYED'
                ? 'Signed x-actor-context header has already been consumed.'
                : code === 'INVALID_OR_REVOKED_SESSION'
                  ? 'Session cookie is invalid, tampered, or revoked after badge rotation.'
                  : 'Authentication required: valid signed panoptesh_session cookie or signed x-actor-context header required.',
        },
      };
    }

    const allowedForwardHeaders = [
      'accept',
      'accept-language',
      'authorization',
      'content-type',
      'cookie',
      'origin',
      'referer',
      'user-agent',
      'x-idempotency-key',
      'x-request-id',
      'x-session-token',
      'x-tenant-id',
    ];
    const incomingHeaders: Record<string, string | undefined> = {};
    for (const hName of allowedForwardHeaders) {
      const val = req.headers[hName];
      if (typeof val === 'string' && val.length > 0) {
        incomingHeaders[hName] = val;
      }
    }

    const hmacSecret = resolvePortalHmacSecret();
    if (!hmacSecret) {
      return {
        reqActor,
        headers: {},
        errorStatus: 401,
        errorBody: {
          error: 'SESSION_HMAC_SECRET_NOT_CONFIGURED',
          status: 401,
          message: 'Portal authentication secret PANOPTESH_SESSION_HMAC_SECRET is required.',
        },
      };
    }
    // Always mint a fresh single-use (exp, jti) actor header for internal gateway dispatch
    // so caller x-actor-context replay tokens cannot trigger double-verification or smuggling.
    const freshActorHeaders = mintSignedActorContextHeaders(reqActor, hmacSecret);
    incomingHeaders['x-actor-context'] = freshActorHeaders['x-actor-context'];
    incomingHeaders['x-actor-signature'] = freshActorHeaders['x-actor-signature'];

    return {
      reqActor,
      headers: incomingHeaders,
    };
  }

  function resolvePortalSessionTenant(
    res: ServerResponse,
    actor: ActorContext,
    ...explicitCandidates: ReadonlyArray<unknown>
  ): string | null {
    const rawSessionTenant = typeof actor.tenantUuid === 'string' ? actor.tenantUuid.trim() : '';
    if (!rawSessionTenant || rawSessionTenant === UNAUTHENTICATED_TENANT_UUID) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: false,
          error: 'SESSION_TENANT_UNBOUND',
          status: 401,
          message: 'Authenticated session is not bound to a valid tenant UUID.',
        }),
      );
      return null;
    }
    const sessionTenantUuid = resolveTenantUuidFromIdentifier(rawSessionTenant);
    for (const candidate of explicitCandidates) {
      if (typeof candidate !== 'string') continue;
      const trimmed = candidate.trim();
      if (!trimmed) continue;
      const candidateUuid = resolveTenantUuidFromIdentifier(trimmed);
      if (candidateUuid !== sessionTenantUuid) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: false,
            error: 'TENANT_CONTEXT_MISMATCH',
            status: 403,
            message: `Requested tenant context '${trimmed}' does not match authenticated session tenant.`,
          }),
        );
        return null;
      }
    }
    return sessionTenantUuid;
  }

  const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    // 1. Strict Origin-Allowlisted CORS Headers
    const allowedCorsOrigin = resolveAllowedCorsOrigin(req);
    if (allowedCorsOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedCorsOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Actor-Context, X-Actor-Signature, X-Idempotency-Key, X-Tenant-Id, X-Panoptesh-Bridge-Signature',
    );

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (req.url && req.url.startsWith('/workbench/')) {
        const rest = req.url.slice('/workbench/'.length);
        const [rawScreen, rawQuery] = rest.split('?');
        const screenCode = (rawScreen || 'PMS-01').trim();
        req.url = rawQuery
          ? `/?screen=${encodeURIComponent(screenCode)}&${rawQuery}`
          : `/?screen=${encodeURIComponent(screenCode)}`;
      }

      const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const pathname = parsedUrl.pathname;
      const searchParams = parsedUrl.searchParams;

      if (tryServeStaticUiAsset(req, res, pathname, 'web-enterprise')) {
        return;
      }

      // 1B. PWA Web App Manifest (/manifest.webmanifest)
      if (pathname === '/manifest.webmanifest' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
        res.end(
          JSON.stringify({
            name: 'Panoptesh Enterprise Hospitality ERP & Command Wall',
            short_name: 'Panoptesh ERP',
            description: 'Zero-Cloud-Dependency Campus Hospitality ERP & 192-Screen Command Wall',
            display: 'standalone',
            start_url: '/?screen=PMS-01',
            scope: '/',
            background_color: '#090d16',
            theme_color: '#090d16',
            icons: [
              {
                src: '/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
              },
              {
                src: '/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
              },
            ],
          }),
        );
        return;
      }

      // 1C. Offline-First Service Worker (/sw.js)
      if (pathname === '/sw.js' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Service-Worker-Allowed': '/',
          'Cache-Control': 'no-cache',
        });
        res.end(renderOfflineServiceWorkerScript());
        return;
      }

      // 2. Health Check (/healthz, /api/healthz, or /api/health)
      if (pathname === '/healthz' || pathname === '/api/healthz' || pathname === '/api/health') {
        const gwRes = await gateway.handleRpcRequest({
          method: 'GET',
          path: pathname === '/api/health' ? '/api/health' : '/healthz',
          headers: req.headers as Record<string, string | undefined>,
        });
        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 2A. Authenticated High-Frequency & Vercel Cron Endpoints
      //     (/api/cron/sla-escalations, /api/cron/outbox-dispatch, /api/cron/tick)
      if (
        (req.method === 'GET' || req.method === 'POST') &&
        (pathname === '/api/cron/sla-escalations' ||
          pathname === '/api/cron/outbox-dispatch' ||
          pathname === '/api/cron/tick')
      ) {
        const cronStartedAtMs = Date.now();
        const deadlineAtMs = cronStartedAtMs + 20_000;
        const cronSecret = (process.env['CRON_SECRET'] || '').trim();
        const timingSafeMatch = (provided: string, expected: string): boolean => {
          if (!provided || !expected) return false;
          const a = Buffer.from(provided, 'utf8');
          const b = Buffer.from(expected, 'utf8');
          return a.length === b.length && crypto.timingSafeEqual(a, b);
        };
        const authHeader = String(req.headers['authorization'] ?? '').trim();
        const xCronSecretHeader = String(req.headers['x-cron-secret'] ?? '').trim();
        const authorized =
          Boolean(cronSecret) &&
          (timingSafeMatch(authHeader, `Bearer ${cronSecret}`) ||
            timingSafeMatch(xCronSecretHeader, cronSecret));

        if (!authorized) {
          res.writeHead(401, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: false,
              error: cronSecret ? 'UNAUTHORIZED_CRON_REQUEST' : 'CRON_SECRET_NOT_CONFIGURED',
            }),
          );
          return;
        }

        const pgDriver = getSharedPostgresPoolDriver();
        const requestedTenant = (searchParams.get('tenantId') || '').trim();
        let tenantIds: string[];
        if (requestedTenant) {
          const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          tenantIds = [
            uuidRe.test(requestedTenant)
              ? requestedTenant.toLowerCase()
              : toDeterministicUuid('tenant', requestedTenant),
          ];
        } else {
          const tenantRes = await pgDriver.query<{ tenant_id: string }>(
            'SELECT tenant_id::text FROM public.resort_tenant_campus ORDER BY tenant_id ASC',
          );
          tenantIds = tenantRes.rows.map((r) => r.tenant_id).filter(Boolean);
        }

        const runSlaSweep = async () => {
          const ticketRepo = new ServiceTicketRepository(pgDriver);
          const slaResults: Array<{ tenantId: string; evaluated: { escalatedCount: number } }> = [];
          let totalEscalated = 0;
          for (const tId of tenantIds) {
            const evaluated = await ticketRepo.evaluateSlaEscalations(tId);
            totalEscalated += Number(evaluated.escalatedCount || 0);
            slaResults.push({ tenantId: tId, evaluated });
          }
          return { totalEscalated, slaResults };
        };

        const runOutboxSweep = async () => {
          const hub = getExternalIntegrationHubRepo();
          const sandboxMode =
            process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true';
          if (sandboxMode && process.env['NODE_ENV']?.trim().toLowerCase() === 'production') {
            throw new Error(
              'INTEGRATION_SANDBOX_FORBIDDEN_IN_PRODUCTION: PANOPTES_INTEGRATION_SANDBOX_MODE cannot be enabled when NODE_ENV=production.',
            );
          }
          const outboxResults: Array<{ tenantId: string; dispatch: unknown }> = [];
          let totalProcessed = 0;
          let totalAckConfirmed = 0;
          let totalSandboxDispatched = 0;
          let totalPendingExternalTransport = 0;
          let totalFailedRetry = 0;
          let totalDeadLetter = 0;
          let tenantsSkippedByDeadline = 0;
          for (const tId of tenantIds) {
            if (Date.now() >= deadlineAtMs) {
              tenantsSkippedByDeadline += 1;
              continue;
            }
            const dispatch = await hub.dispatchStatutoryOutboxBatch(tId, {
              sandboxMode,
              limit: 50,
              deadlineAtMs,
            });
            totalProcessed += dispatch.processed;
            totalAckConfirmed += dispatch.ackConfirmed;
            totalSandboxDispatched += dispatch.sandboxDispatched;
            totalPendingExternalTransport += dispatch.pendingExternalTransport;
            totalFailedRetry += dispatch.failedRetry;
            totalDeadLetter += dispatch.deadLetter;
            outboxResults.push({ tenantId: tId, dispatch });
          }
          return {
            totalProcessed,
            totalAckConfirmed,
            totalSandboxDispatched,
            totalPendingExternalTransport,
            totalFailedRetry,
            totalDeadLetter,
            tenantsSkippedByDeadline,
            outboxResults,
          };
        };

        if (pathname === '/api/cron/sla-escalations') {
          const { totalEscalated, slaResults } = await runSlaSweep();
          const rmsPaceRepo = getRmsPaceForecastRepo();
          let rmsPaceOk = 0;
          let rmsPaceFailed = 0;
          let rmsPaceDeferred = 0;
          for (let i = 0; i < tenantIds.length; i += 1) {
            if (Date.now() > cronStartedAtMs + 20_000) {
              rmsPaceDeferred = tenantIds.length - i;
              break;
            }
            const tId = tenantIds[i]!;
            try {
              await rmsPaceRepo.captureLivePaceSnapshot(tId);
              rmsPaceOk += 1;
            } catch {
              rmsPaceFailed += 1;
            }
          }
          const durationMs = Date.now() - cronStartedAtMs;
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: true,
              job: 'sla-escalations',
              tenantsProcessed: tenantIds.length,
              processed: 0,
              acked: 0,
              failedRetry: 0,
              escalated: totalEscalated,
              rmsPaceSnapshots: { ok: rmsPaceOk, failed: rmsPaceFailed },
              rmsPaceDeferred,
              durationMs,
              results: slaResults,
              executedAtIso: new Date().toISOString(),
            }),
          );
          return;
        }

        if (pathname === '/api/cron/outbox-dispatch') {
          const ob = await runOutboxSweep();
          const durationMs = Date.now() - cronStartedAtMs;
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: true,
              job: 'outbox-dispatch',
              tenantsProcessed: tenantIds.length - ob.tenantsSkippedByDeadline,
              tenantsSkippedByDeadline: ob.tenantsSkippedByDeadline,
              processed: ob.totalProcessed,
              acked: ob.totalAckConfirmed,
              failedRetry: ob.totalFailedRetry,
              escalated: 0,
              durationMs,
              totals: {
                processed: ob.totalProcessed,
                ackConfirmed: ob.totalAckConfirmed,
                sandboxDispatched: ob.totalSandboxDispatched,
                pendingExternalTransport: ob.totalPendingExternalTransport,
                failedRetry: ob.totalFailedRetry,
                deadLetter: ob.totalDeadLetter,
              },
              results: ob.outboxResults,
              executedAtIso: new Date().toISOString(),
            }),
          );
          return;
        }

        // GET/POST /api/cron/tick — Combined high-frequency sweep (SLA escalations + Statutory Outbox)
        const sla = await runSlaSweep();
        const ob = await runOutboxSweep();
        const prunedActorHeaderJtis = await new ActorHeaderJtiRepository(pgDriver).pruneExpired();
        let prunedTenantRevisionEvents = 0;
        for (const tId of tenantIds) {
          const deleted = await pgDriver.withTenantTransaction(tId, async (client) => {
            const delRes = await client.query(
              `DELETE FROM public.tenant_revision_event e
                WHERE e.created_at < NOW() - INTERVAL '1 day'
                  AND e.rev_id < (
                    SELECT MAX(m.rev_id)
                      FROM public.tenant_revision_event m
                     WHERE m.tenant_id = e.tenant_id
                  )`,
            );
            return delRes.rowCount ?? 0;
          });
          prunedTenantRevisionEvents += deleted;
        }
        const durationMs = Date.now() - cronStartedAtMs;
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            job: 'tick',
            tenantsProcessed: tenantIds.length - ob.tenantsSkippedByDeadline,
            tenantsSkippedByDeadline: ob.tenantsSkippedByDeadline,
            processed: ob.totalProcessed,
            acked: ob.totalAckConfirmed,
            failedRetry: ob.totalFailedRetry,
            escalated: sla.totalEscalated,
            prunedActorHeaderJtis,
            prunedTenantRevisionEvents,
            durationMs,
            sla: {
              escalated: sla.totalEscalated,
              results: sla.slaResults,
            },
            outbox: {
              totals: {
                processed: ob.totalProcessed,
                ackConfirmed: ob.totalAckConfirmed,
                sandboxDispatched: ob.totalSandboxDispatched,
                pendingExternalTransport: ob.totalPendingExternalTransport,
                failedRetry: ob.totalFailedRetry,
                deadLetter: ob.totalDeadLetter,
              },
              results: ob.outboxResults,
            },
            executedAtIso: new Date().toISOString(),
          }),
        );
        return;
      }

        // 2A-LEGAL: Public KVKK Law 6698 Art. 9 cross-border data-transfer disclosure (Wave-15 Sprint 04, O-P2-16)
        if (pathname === '/api/legal/kvkk-disclosure' && req.method === 'GET') {
          try {
            const rawTenantParam =
              searchParams.get('tenantId')?.trim() ||
              (typeof req.headers['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'].trim() : '') ||
              '';
            if (!rawTenantParam) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TENANT_ID_REQUIRED' }));
              return;
            }
            const tenantUuid = toDeterministicUuid('tenant', rawTenantParam);
            const disclosure = await resolveKvkkArt9CrossBorderNotice(
              getSharedPostgresPoolDriver(),
              tenantUuid,
            );
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(JSON.stringify({ ok: true, disclosure }));
          } catch (err) {
            const safe = toClientSafeError(err, 500, 'KVKK_DISCLOSURE_FAILED');
            res.writeHead(safe.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        // 2B. Interactive Operator Login Screen (/login)
      if (pathname === '/login' && req.method === 'GET') {
        const nextUrl = searchParams.get('next') || '/?screen=PMS-01';
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html lang="en" data-theme="travertine">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Panoptes ERP — Operator Sign-In</title>
  <script>(function(){try{var t=localStorage.getItem('panoptes_theme');if(t==='travertine'||t==='dusk'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  <link rel="stylesheet" href="/assets/fonts/fonts.css" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root, [data-theme="travertine"] {
      --l-bg: #F7F5F0; --l-card: #FFFFFF; --l-border: #E6E0D5; --l-text: #1C1A17;
      --l-sub: #5C554C; --l-label: #4A453E; --l-in-bg: #FBF9F5; --l-in-bd: #D6CFC2;
      --l-btn-bg: #1E4D45; --l-btn-hv: #163C35; --l-btn-tx: #FFFFFF; --l-err: #9E332B;
      --l-toggle-bg: #EFECE5; --l-toggle-bd: #DDD6C8;
    }
    [data-theme="dusk"] {
      --l-bg: #161513; --l-card: #1F1D1A; --l-border: #2F2B25; --l-text: #F3EFE7;
      --l-sub: #B4ACA0; --l-label: #B4ACA0; --l-in-bg: #272420; --l-in-bd: #3A352E;
      --l-btn-bg: #5DA38E; --l-btn-hv: #4D8F7B; --l-btn-tx: #161513; --l-err: #E58C85;
      --l-toggle-bg: #272420; --l-toggle-bd: #3A352E;
    }
    body { margin: 0; font-family: 'Inter', system-ui, -apple-system, sans-serif; background: var(--l-bg); color: var(--l-text); display: grid; place-items: center; min-height: 100vh; padding: 20px; position: relative; }
    .login-theme-corner { position: fixed; top: 14px; right: 16px; z-index: 20; }
    .theme-toggle-btn { display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 10px; background: var(--l-toggle-bg); border: 1px solid var(--l-toggle-bd); border-radius: 9999px; color: var(--l-text); font-size: 12px; font-weight: 500; cursor: pointer; }
    .card { width: 100%; max-width: 400px; padding: 30px; background: var(--l-card); border: 1px solid var(--l-border); border-radius: 14px; box-shadow: 0 10px 28px rgba(28, 26, 23, 0.12); }
    h1 { margin: 0 0 8px; font-family: 'Newsreader', Georgia, serif; font-size: 22px; font-weight: 500; color: var(--l-text); }
    p { margin: 0 0 18px; font-size: 13px; color: var(--l-sub); }
    label { display: block; font-size: 12px; font-weight: 600; color: var(--l-label); margin-bottom: 4px; }
    input { width: 100%; padding: 10px 12px; margin-bottom: 14px; background: var(--l-in-bg); border: 1px solid var(--l-in-bd); color: var(--l-text); border-radius: 6px; font-size: 14px; }
    input:focus { outline: 2px solid rgba(93, 163, 142, 0.3); border-color: var(--l-btn-bg); background: var(--l-card); }
    button[type="submit"] { width: 100%; min-height: 42px; padding: 10px 14px; background: var(--l-btn-bg); color: var(--l-btn-tx); border: 1px solid var(--l-btn-bg); border-radius: 6px; font-weight: 600; font-size: 14px; cursor: pointer; }
    button[type="submit"]:hover { background: var(--l-btn-hv); }
    .err { color: var(--l-err); font-size: 12.5px; margin-top: 10px; min-height: 18px; }
  </style>
</head>
<body>
  <div class="login-theme-corner">
    <button type="button" class="theme-toggle-btn" data-action="toggle-theme" data-testid="theme-toggle-btn" aria-label="Toggle light and dark theme" title="Switch Light / Dark Theme"><span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span></button>
  </div>
  <main class="card">
    <h1>Panoptes Enterprise ERP</h1>
    <p>Authenticate with registered staff badge UID and operator PIN.</p>
    <form id="panoptesh-login-form" data-testid="portal-login-form">
      <label for="login-actor">Staff Actor ID</label>
      <input id="login-actor" data-testid="login-actor-input" name="actorId" type="text" placeholder="e.g. ACTOR-GM-PORTAL-01" required />
      <label for="login-badge">MIFARE Badge UID (Optional if preset matched)</label>
      <input id="login-badge" data-testid="login-badge-input" name="badgeUidHex" type="text" placeholder="e.g. BADGE-GM-01" />
      <label for="login-pin">Operator PIN</label>
      <input id="login-pin" data-testid="login-pin-input" name="pinCode" type="password" value="" placeholder="Enter operator PIN" required />
      <button type="submit" data-testid="login-submit-btn">Sign In</button>
      <div id="login-error" class="err" data-testid="login-error-msg"></div>
    </form>
  </main>
  <script>
    (function(){
      function syncBtn(){var d=document.documentElement.getAttribute('data-theme')==='dusk';document.querySelectorAll('.theme-toggle-btn').forEach(function(b){b.innerHTML=d?'<span class="theme-toggle-icon" aria-hidden="true">☀</span><span class="theme-toggle-label">Light</span>':'<span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span>';});}
      syncBtn();
      document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('[data-action="toggle-theme"]');if(!b)return;e.preventDefault();var next=document.documentElement.getAttribute('data-theme')==='dusk'?'travertine':'dusk';document.documentElement.setAttribute('data-theme',next);try{localStorage.setItem('panoptes_theme',next);}catch(_){}syncBtn();});
    })();
    document.getElementById('panoptesh-login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errEl = document.getElementById('login-error');
      errEl.textContent = '';
      var actorId = document.getElementById('login-actor').value.trim();
      var badgeUidHex = document.getElementById('login-badge').value.trim();
      var pinCode = document.getElementById('login-pin').value.trim();
      var body = { actorId: actorId, pinCode: pinCode };
      if (badgeUidHex) body.badgeUidHex = badgeUidHex;
      var resp = await fetch('/api/session/switch-badge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      var data = await resp.json().catch(function () { return {}; });
      if (!resp.ok) {
        errEl.textContent = data.message || data.error || 'Authentication failed';
        return;
      }
      window.location.assign(${JSON.stringify(nextUrl)});
    });
  </script>
</body>
</html>`);
        return;
      }

      // 3. Screens & Reports Full Manifest (/api/screens)
      if (pathname === '/api/screens') {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            totalScreens: SCREEN_CATALOGUE.length,
            totalReportFamilies: REPORT_CATALOGUE.length,
            screens: SCREEN_CATALOGUE,
            reports: REPORT_CATALOGUE,
          }),
        );
        return;
      }

      // 3B. Live State Snapshot Telemetry (/api/live-state)
      if (pathname === '/api/live-state' && req.method === 'GET') {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY'])) {
          return;
        }
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const synchronizer = ensureSynchronizerPropertyAliases(tenantId);
        const resortDb = gateway.stateSync.getResortDb(tenantId);
        const routerState =
          typeof (synchronizer as unknown as { getStateSnapshot?: () => unknown }).getStateSnapshot === 'function'
            ? (synchronizer as unknown as { getStateSnapshot: () => unknown }).getStateSnapshot()
            : {
                businessDate: synchronizer.state.businessDate,
                liveStateRevision: synchronizer.liveStateRevision,
              };
        const resortDbSummary = resortDb?.getDepartmentSnapshotSummary();

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            liveStateRevision: synchronizer.liveStateRevision,
            portalRevision: synchronizer.liveStateRevision,
            businessDate: synchronizer.state.businessDate,
            routerState,
            resortDbSummary,
            units: Object.fromEntries(synchronizer.state.units.entries()),
            reservations: Object.fromEntries(synchronizer.state.liveReservations.entries()),
            posChecks: Object.fromEntries(synchronizer.state.livePosChecks.entries()),
            kdsTickets: Object.fromEntries(synchronizer.state.liveKdsTickets.entries()),
            cmmsWorkOrders: Object.fromEntries(resortDb.cmmsWorkOrders.entries()),
            workOrders: synchronizer.state.liveWorkOrders,
            crossAppBridge: {
              totalEvents: crossAppEventJournal.length,
              events: crossAppEventJournal,
            },
          }),
        );
        return;
      }

      // 3C. Cross-App Real-Time Bridge Receiver (POST /api/bridge/cross-app-event) & Journal (GET /api/bridge/events)
      if (
        (pathname === '/api/bridge/cross-app-event' || pathname === '/bridge/cross-app-event') &&
        req.method === 'POST'
      ) {
        const rawBodyText = await readRequestRawText(req);
        const bridgeSecret = resolvePortalBridgeSecret();
        const sigHeader = String(req.headers['x-panoptesh-bridge-signature'] ?? '').trim();
        const tsHeader = String(req.headers['x-bridge-timestamp'] ?? '').trim();
        const nonceHeader = String(req.headers['x-bridge-nonce'] ?? '').trim();
        if (
          !bridgeSecret ||
          !sigHeader ||
          !tsHeader ||
          !nonceHeader ||
          !verifyBridgeEventSignature(rawBodyText, sigHeader, bridgeSecret, tsHeader, nonceHeader)
        ) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              accepted: false,
              error: 'INVALID_BRIDGE_SIGNATURE',
              status: 401,
              message:
                'Cross-app bridge webhooks require valid x-bridge-timestamp (±300s), x-bridge-nonce, and HMAC-SHA256 X-Panoptesh-Bridge-Signature signed with PANOPTESH_BRIDGE_HMAC_SECRET.',
            }),
          );
          return;
        }
        let body: Record<string, unknown> = {};
        try {
          body = rawBodyText ? (JSON.parse(rawBodyText) as Record<string, unknown>) : {};
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_BRIDGE_JSON' }));
          return;
        }
        const rawSource = String(body?.['sourceApp'] || 'pos-kds-terminal');
        const sourceApp: CrossAppMutationPayload['sourceApp'] =
          rawSource === 'staff-mobile-pwa' ||
          rawSource === 'guest-owner-superapp' ||
          rawSource === 'pos-kds-terminal'
            ? rawSource
            : 'pos-kds-terminal';
        const eventType = String(body?.['eventType'] || 'CROSS_APP_EVENT');
        const eventId = String(
          body?.['eventId'] || `evt_bridge_${Date.now()}_${crossAppEventJournal.length + 1}`,
        ).trim();
        const tenantId = String(body?.['tenantId'] || searchParams.get('tenantId') || '').trim();
        if (!tenantId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              accepted: false,
              ok: false,
              error: 'CROSS_APP_TENANT_ID_REQUIRED',
              message: 'Explicit tenantId is required on /api/bridge/events.',
            }),
          );
          return;
        }
        const occurredAtIso = String(body?.['occurredAtIso'] || new Date().toISOString());
        const payload =
          typeof body?.['payload'] === 'object' && body['payload'] !== null
            ? (body['payload'] as Record<string, unknown>)
            : body ?? {};

        // Wave-16 Sprint 02 (O-P1-5): Durable PostgreSQL bridge anti-replay deduplication
        if (process.env['DATABASE_URL']?.trim()) {
          const dedupTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
            ? tenantId.toLowerCase()
            : toDeterministicUuid('tenant', tenantId);
          const inserted = await getSharedPostgresPoolDriver().withTenantTransaction(
            dedupTenantUuid,
            async (client) => {
              const ins = await client.query<{ event_id: string }>(
                `INSERT INTO public.bridge_event_dedup (tenant_id, event_id, source_app)
                 VALUES ($1::uuid, $2, $3)
                 ON CONFLICT (tenant_id, event_id) DO NOTHING
                 RETURNING event_id`,
                [dedupTenantUuid, eventId, sourceApp],
              );
              return ins.rows.length > 0;
            },
          );
          if (!inserted) {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                accepted: true,
                ok: true,
                deduplicated: true,
                eventId,
                tenantId,
              }),
            );
            return;
          }
        }

        let journalEntry: CrossAppJournalEntry;
        try {
          journalEntry = await applyCrossAppMutationToPortal({
            eventId,
            sourceApp,
            eventType,
            tenantId,
            occurredAtIso,
            payload,
          });
        } catch (bridgeErr) {
          const safe = toClientSafeError(bridgeErr, 'CROSS_APP_PG_PERSISTENCE_FAILED');
          console.error('[/api/bridge/events]', bridgeErr);
          res.writeHead(safe.internal ? 502 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              accepted: false,
              ok: false,
              error: safe.code,
              message: safe.message,
            }),
          );
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            accepted: true,
            ok: true,
            eventId: journalEntry.eventId,
            sourceApp: journalEntry.sourceApp,
            eventType: journalEntry.eventType,
            tenantId: journalEntry.tenantId,
            portalRevision: journalEntry.portalRevision,
            appliedToPortalAtIso: journalEntry.appliedToPortalAtIso,
          }),
        );
        return;
      }

      if (
        (pathname === '/api/bridge/events' || pathname === '/bridge/events') &&
        req.method === 'GET'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const tenantFilter = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          searchParams.get('tenantId'),
        );
        if (!tenantFilter) return;
        const sourceAppFilter = searchParams.get('sourceApp');
        const eventTypeFilter = searchParams.get('eventType');

        const filteredEvents = crossAppEventJournal.filter((entry) => {
          if (resolveTenantUuidFromIdentifier(entry.tenantId) !== tenantFilter) {
            return false;
          }
          if (sourceAppFilter && entry.sourceApp !== sourceAppFilter) {
            return false;
          }
          if (eventTypeFilter && entry.eventType !== eventTypeFilter) {
            return false;
          }
          return true;
        });

        const activeSynchronizer = getRouterStateSynchronizer(tenantFilter);

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            totalEvents: filteredEvents.length,
            portalRevision: activeSynchronizer.state.liveStateRevision,
            events: filteredEvents,
          }),
        );
        return;
      }

      // 4. Live Server-Sent Events Stream (/api/events or /events or /api/events/stream or /events/stream)
      if (
        pathname === '/api/events' ||
        pathname === '/events' ||
        pathname === '/api/events/stream' ||
        pathname === '/events/stream'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const tenantUuid = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          searchParams.get('tenantId'),
        );
        if (!tenantUuid) return;

        const topic = searchParams.get('topic') || 'god-view-telemetry';
        const scopedTopic = buildTenantScopedSseTopic(tenantUuid, topic);
        const lastEventId =
          (req.headers['last-event-id'] as string | undefined) ??
          searchParams.get('lastEventId') ??
          undefined;
        const isSnapshot =
          searchParams.get('snapshot') === 'true' ||
          Boolean(req.headers.accept?.includes('application/json'));

        if (isSnapshot) {
          let bufferedEvents = [...gateway.sseHub.getReplayBufferForTenant(tenantUuid, topic)];
          if (lastEventId) {
            const foundIndex = bufferedEvents.findIndex((ev) => ev.id === lastEventId);
            if (foundIndex >= 0) {
              bufferedEvents = bufferedEvents.slice(foundIndex + 1);
            }
          }
          if (process.env['DATABASE_URL']) {
            const pgOutbox = await realtimeOutboxRepo
              .pollEventsSince(tenantUuid, {
                topic,
                ...(lastEventId ? { lastEventId } : {}),
                limit: 100,
              })
              .catch(() => ({ rows: [], latestSeqId: 0 }));
            const seenIds = new Set(bufferedEvents.map((ev) => ev.id));
            for (const row of pgOutbox.rows) {
              if (!seenIds.has(row.event_id)) {
                seenIds.add(row.event_id);
                bufferedEvents.push({
                  id: row.event_id,
                  topic: row.topic,
                  event: row.event_name,
                  data: row.payload_jsonb,
                  timestamp: row.created_at,
                });
              }
            }
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ topic, scopedTopic, tenantUuid, bufferedEvents }));
          return;
        }

        // Live Tenant-Scoped SSE Streaming (Accept: text/event-stream)
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no',
        });

        res.write(': connected\n\n');
        res.write(
          `event: welcome\ndata: ${JSON.stringify({
            topic,
            scopedTopic,
            tenantUuid,
            status: 'CONNECTED',
            timestamp: new Date().toISOString(),
          })}\n\n`,
        );

        const deliveredEventIds = new Set<string>();
        const writeUniqueFrame = (id: string, event: string, data: unknown) => {
          if (deliveredEventIds.has(id)) return;
          deliveredEventIds.add(id);
          if (deliveredEventIds.size > 1000) {
            const oldest = deliveredEventIds.values().next().value;
            if (oldest !== undefined) deliveredEventIds.delete(oldest);
          }
          res.write(gateway.sseHub.formatSseFrame({ id, event, data }));
        };

        if (!lastEventId && (pathname.endsWith('/stream') || searchParams.get('replay') === 'true')) {
          const buffered = gateway.sseHub.getReplayBufferForTenant(tenantUuid, topic);
          for (const ev of buffered) {
            writeUniqueFrame(ev.id, ev.event, ev.data);
          }
        }

        const clientEntry = { res, topic: scopedTopic, rawTopic: topic, tenantUuid };
        sseClients.add(clientEntry);

        const unsubscribe = gateway.sseHub.subscribeForTenant(
          tenantUuid,
          topic,
          (frame: string) => {
            try {
              const idMatch = /^id:\s*([^\r\n]+)/m.exec(frame);
              if (idMatch?.[1]) {
                if (deliveredEventIds.has(idMatch[1])) return;
                deliveredEventIds.add(idMatch[1]);
              }
              res.write(frame);
            } catch {
              sseClients.delete(clientEntry);
              unsubscribe();
            }
          },
          lastEventId,
        );

        let outboxSeqWatermark = 0;
        let outboxPollInFlight = false;
        let streamClosed = false;
        if (process.env['DATABASE_URL']) {
          const initOutbox = await realtimeOutboxRepo
            .pollEventsSince(tenantUuid, {
              topic,
              ...(lastEventId ? { lastEventId } : {}),
              limit: 100,
            })
            .catch(() => ({ rows: [], latestSeqId: 0 }));
          outboxSeqWatermark = initOutbox.latestSeqId;
          if (lastEventId || pathname.endsWith('/stream') || searchParams.get('replay') === 'true') {
            for (const row of initOutbox.rows) {
              writeUniqueFrame(row.event_id, row.event_name, row.payload_jsonb);
            }
          }
        }

        const outboxPoller = process.env['DATABASE_URL']
          ? setInterval(() => {
              if (streamClosed || outboxPollInFlight) return;
              outboxPollInFlight = true;
              void realtimeOutboxRepo
                .pollEventsSince(tenantUuid, {
                  topic,
                  afterSeqId: outboxSeqWatermark,
                  limit: 50,
                })
                .then(({ rows, latestSeqId }) => {
                  if (streamClosed) return;
                  if (latestSeqId > outboxSeqWatermark) {
                    outboxSeqWatermark = latestSeqId;
                  }
                  for (const row of rows) {
                    writeUniqueFrame(row.event_id, row.event_name, row.payload_jsonb);
                  }
                })
                .catch(() => {})
                .finally(() => {
                  outboxPollInFlight = false;
                });
            }, 200)
          : null;
        if (outboxPoller) {
          outboxPoller.unref?.();
          activeStreamTimers.add(outboxPoller);
        }

        req.on('close', () => {
          streamClosed = true;
          sseClients.delete(clientEntry);
          unsubscribe();
          if (outboxPoller) {
            clearInterval(outboxPoller);
            activeStreamTimers.delete(outboxPoller);
          }
        });
        return;
      }

      // 5. Workstation Badge & PIN Switcher (/api/session/switch-badge or /session/switch-badge)
      if (
        (pathname === '/api/session/switch-badge' || pathname === '/session/switch-badge') &&
        req.method === 'POST'
      ) {
        const startMs = performance.now();
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const {
          badgeUid,
          badgeUidHex,
          pinCode,
          roleCode,
          actorId,
          username,
          tenantId: bodyTenantId,
          stationId,
          sgkVerified,
          sgkEmploymentStatus,
          allowedVknIds,
          draftState,
        } = body ?? {};

        const hmacSecret = resolvePortalHmacSecret();
        if (!hmacSecret) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: 'SESSION_HMAC_SECRET_NOT_CONFIGURED',
              message: 'PANOPTESH_SESSION_HMAC_SECRET must be configured before authenticating.',
            }),
          );
          return;
        }

        const requestedBadge =
          typeof badgeUidHex === 'string' && badgeUidHex.trim()
            ? badgeUidHex.trim()
            : typeof badgeUid === 'string' && badgeUid.trim()
              ? badgeUid.trim()
              : undefined;
        const explicitTenantRaw =
          (typeof bodyTenantId === 'string' && bodyTenantId.trim()) ||
          (typeof req.headers['x-tenant-id'] === 'string' && req.headers['x-tenant-id'].trim()) ||
          searchParams.get('tenantId') ||
          '';
        const explicitTenantUuid = explicitTenantRaw
          ? resolveTenantUuidFromIdentifier(explicitTenantRaw)
          : undefined;
        const badgeMatchedMember = requestedBadge
          ? listRegisteredStaffDirectoryMembers().find(
              (m) => m.mifareBadgeUidHex.trim().toUpperCase() === requestedBadge.toUpperCase(),
            )
          : undefined;
        const resolvedActorId =
          (typeof actorId === 'string' && actorId.trim()) ||
          (typeof username === 'string' && username.trim()) ||
          badgeMatchedMember?.actorId ||
          '';
        const resolvedRoleCode =
          (typeof roleCode === 'string' && roleCode.trim()) ||
          badgeMatchedMember?.roleCode ||
          '';
        const resolvedStationId =
          (typeof stationId === 'string' && stationId.trim()) || 'STATION-FO-TERMINAL-01';
        const resolvedPinCode = typeof pinCode === 'string' ? pinCode.trim() : '';
        if (!resolvedPinCode) {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: 'MISSING_BADGE_PIN',
              message: 'Operator PIN is required to switch workstation badge session.',
            }),
          );
          return;
        }

        const staffRepo = getCoreStaffIamRepo();
        let rateLimitTenantUuid = explicitTenantUuid;
        if (!rateLimitTenantUuid) {
          try {
            rateLimitTenantUuid =
              (await staffRepo.lookupStaffCandidateTenant({
                username: resolvedActorId || undefined,
                badgeUidHex: requestedBadge,
              })) ?? undefined;
          } catch {
            rateLimitTenantUuid = undefined;
          }
        }
        const effectiveRateLimitTenantUuid = rateLimitTenantUuid ?? UNAUTHENTICATED_TENANT_UUID;
        const clientIp = resolveTrustedClientIp(req);
        const pinActorKey = (requestedBadge || resolvedActorId || 'ANON').trim().toUpperCase();
        const pinRateKeys = [
          `STAFF_PIN:${effectiveRateLimitTenantUuid}:${pinActorKey}`,
          `STAFF_PIN_IP:${effectiveRateLimitTenantUuid}:${clientIp}`,
        ];
        try {
          const preRl = await staffRepo.checkStaffPinRateLimit(effectiveRateLimitTenantUuid, pinRateKeys);
          if (!preRl.allowed) {
            res.writeHead(429, {
              'Content-Type': 'application/json; charset=utf-8',
              'Retry-After': String(preRl.retryAfterSec),
            });
            res.end(
              JSON.stringify({
                ok: false,
                authenticated: false,
                switched: false,
                error: 'TOO_MANY_ATTEMPTS',
                retryAfterSec: preRl.retryAfterSec,
                message: `Too many failed PIN attempts. Retry after ${preRl.retryAfterSec} seconds.`,
              }),
            );
            return;
          }
        } catch {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: 'RATE_LIMIT_STORE_UNAVAILABLE',
              message: 'PIN rate-limit store is unavailable; authentication failed closed.',
            }),
          );
          return;
        }

        // 1. SGK Pre-Shift Employment Gate
        if (sgkVerified === false) {
          await verifyStaffBadgeSwitchAsync(
            {
              actorId: resolvedActorId,
              tenantUuid: effectiveRateLimitTenantUuid,
              roleCode: resolvedRoleCode,
              pinCode: resolvedPinCode,
              stationId: resolvedStationId,
              sgkVerified: false,
            },
            hmacSecret,
          );
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: 'SGK_PRE_SHIFT_GATE_BLOCKED',
            }),
          );
          return;
        }

        // 1b. Authenticate directly against PostgreSQL public.iam_staff_user (scrypt PIN + DB tenant resolution)
        let pgAuthResult: Awaited<ReturnType<typeof staffRepo.authenticateStaffAndResolveTenant>> = {
          status: 'INVALID_CREDENTIALS',
        };
        try {
          pgAuthResult = await staffRepo.authenticateStaffAndResolveTenant({
            explicitTenantId: explicitTenantRaw || undefined,
            username: resolvedActorId || undefined,
            badgeUidHex: requestedBadge,
            pinCode: resolvedPinCode,
          });
        } catch {
          pgAuthResult = { status: 'INVALID_CREDENTIALS' };
        }
        if (pgAuthResult.status === 'AMBIGUOUS_STAFF_TENANT') {
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: 'AMBIGUOUS_STAFF_TENANT',
              message: 'Multiple tenant memberships matched credentials; explicit tenantId is required.',
            }),
          );
          return;
        }
        const pgStaffUser = pgAuthResult.status === 'OK' ? pgAuthResult.user : null;
        if (pgStaffUser) {
          const verifiedTenantUuid = pgStaffUser.tenant_id.toLowerCase();
          await staffRepo
            .clearStaffPinFailures(effectiveRateLimitTenantUuid, pinRateKeys)
            .catch(() => {});
          if (verifiedTenantUuid !== effectiveRateLimitTenantUuid) {
            await staffRepo
              .clearStaffPinFailures(verifiedTenantUuid, [
                `STAFF_PIN:${verifiedTenantUuid}:${pinActorKey}`,
                `STAFF_PIN_IP:${verifiedTenantUuid}:${clientIp}`,
              ])
              .catch(() => {});
          }
          const roleMeta = getRoleByCode(pgStaffUser.role_code);
          if (!roleMeta) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                authenticated: false,
                switched: false,
                error: 'UNKNOWN_STAFF_ROLE',
                roleCode: pgStaffUser.role_code,
              }),
            );
            return;
          }
          const tenantVkns = await getFacilityTopologyRepo()
            .listScopedVknNumbers(verifiedTenantUuid, {
              allowedVknUuids: pgStaffUser.allowed_vkn_ids,
              roleCode: roleMeta.roleCode,
            })
            .catch(() => [] as string[]);
          const privilegeTier = resolveRolePrivilegeTier(roleMeta.roleCode);
          const nowMs = Date.now();
          const jti = globalThis.crypto.randomUUID();
          const expiresAtIso = new Date(nowMs + 8 * 3600_000).toISOString();
          const pgToken = mintSignedSessionToken(
            {
              actorId: pgStaffUser.username,
              tenantUuid: verifiedTenantUuid,
              tenantId: explicitTenantRaw || verifiedTenantUuid,
              staffUserUuid: pgStaffUser.user_id,
              roleCode: roleMeta.roleCode,
              roleIndex: roleMeta.roleIndex,
              departmentNo: pgStaffUser.department_no,
              privilegeTier,
              allowedVknIds: tenantVkns,
              allowedOutletIds: [],
              sgkVerified: true,
              stationId: resolvedStationId,
              jti,
              issuedAtIso: new Date(nowMs).toISOString(),
              expiresAtIso,
              authMethod: 'SCRYPT_PIN_AND_BADGE',
              ttlSeconds: 8 * 3600,
            },
            hmacSecret,
          );
          const cookieVal = pgToken.startsWith('panoptesh_session=') ? pgToken : `panoptesh_session=${pgToken}`;
          const sessionId = cookieVal.replace(/^panoptesh_session=/, '');
          const callerCookies = parseCookies(req.headers.cookie);
          const existingSessionId = callerCookies['panoptesh_session'];
          const pgActiveActor: ActorContext = {
            id: pgStaffUser.username,
            tenantUuid: verifiedTenantUuid,
            tenantId: explicitTenantRaw || verifiedTenantUuid,
            staffUserUuid: pgStaffUser.user_id,
            departmentNo: pgStaffUser.department_no,
            privilegeTier,
            isDepartmentLead: privilegeTier >= 20,
            roleCode: roleMeta.roleCode,
            roleIndex: roleMeta.roleIndex,
            isActive: true,
            sgkVerified: true,
            allowedVknIds: tenantVkns,
            allowedOutletIds: [],
          };
          const pgPersistOps: Promise<void>[] = [
            gateway.recordIssuedSessionAsync(sessionId, {
              actorId: pgActiveActor.id,
              roleCode: pgActiveActor.roleCode,
              expiresAtIso,
              jti,
            }),
          ];
          if (existingSessionId && existingSessionId !== sessionId) {
            pgPersistOps.push(
              gateway.revokeSessionTokenAsync(existingSessionId, pgActiveActor.id, pgActiveActor.roleCode),
            );
          }
          await Promise.all(pgPersistOps);
          const secureCookieAttr =
            process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
              ? '; Secure'
              : '';
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Set-Cookie': `${cookieVal}; Path=/; HttpOnly; SameSite=Lax${secureCookieAttr}`,
          });
          res.end(
            JSON.stringify({
              ok: true,
              authenticated: true,
              switched: true,
              authSource: 'POSTGRESQL_IAM_STAFF_USER',
              tenantUuid: verifiedTenantUuid,
              actorId: pgStaffUser.username,
              fullName: pgStaffUser.full_name,
              roleCode: roleMeta.roleCode,
              departmentNo: pgStaffUser.department_no,
              privilegeTier,
            }),
          );
          return;
        }
        if (
          process.env['PANOPTESH_DISABLE_LEGACY_STAFF_FALLBACK'] === 'true' ||
          process.env['NODE_ENV'] === 'production'
        ) {
          const failRl = await staffRepo
            .recordStaffPinFailure(effectiveRateLimitTenantUuid, pinRateKeys)
            .catch(() => ({ locked: false, attemptCount: 1 as number, retryAfterSec: undefined as number | undefined }));
          if (failRl.locked && failRl.retryAfterSec) {
            res.writeHead(429, {
              'Content-Type': 'application/json; charset=utf-8',
              'Retry-After': String(failRl.retryAfterSec),
            });
            res.end(
              JSON.stringify({
                ok: false,
                authenticated: false,
                switched: false,
                error: 'TOO_MANY_ATTEMPTS',
                retryAfterSec: failRl.retryAfterSec,
              }),
            );
            return;
          }
          res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              error: 'INVALID_POSTGRES_STAFF_CREDENTIALS',
              message: 'Legacy in-memory staff fallback is disabled in production mode.',
            }),
          );
          return;
        }

        // 1c. Hydrate staff directory dynamically from PostgreSQL public.iam_staff_user only when tenant explicitly provided
        if (!getStaffDirectoryMember(resolvedActorId) && explicitTenantUuid) {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            await pgDriver.withTenantTransaction(explicitTenantUuid, async (client) => {
              await loadStaffDirectoryFromPostgres(client, explicitTenantUuid);
            });
          } catch {
            // Non-fatal: verifyStaffBadgeSwitchAsync will fail closed with UNKNOWN_STAFF_ACTOR_ID
          }
        }

        // 2. Cryptographic Async scrypt / PBKDF2-SHA256 PIN, Physical Badge UID & SGK Directory Verification
        const authResult = await verifyStaffBadgeSwitchAsync(
          {
            actorId: resolvedActorId,
            ...(explicitTenantUuid ? { tenantUuid: explicitTenantUuid } : {}),
            ...(explicitTenantRaw ? { tenantId: explicitTenantRaw } : {}),
            roleCode: resolvedRoleCode,
            pinCode: resolvedPinCode,
            badgeUidHex: requestedBadge,
            stationId: resolvedStationId,
            allowedVknIds: Array.isArray(allowedVknIds) ? (allowedVknIds as string[]) : undefined,
            sgkVerified: typeof sgkVerified === 'boolean' ? sgkVerified : undefined,
            sgkEmploymentStatus:
              sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED' ||
              sgkEmploymentStatus === 'SUSPENDED' ||
              sgkEmploymentStatus === 'TERMINATED'
                ? sgkEmploymentStatus
                : undefined,
          },
          hmacSecret,
        );

        if (!authResult.authenticated || !authResult.staffMember || !authResult.sessionToken) {
          const isPolicyGate =
            authResult.reason === 'SGK_STAFF_TERMINATED' ||
            authResult.reason === 'SGK_PRE_SHIFT_GATE_BLOCKED' ||
            authResult.reason === 'ROLE_ESCALATION_FORBIDDEN' ||
            authResult.reason === 'VKN_SCOPE_ESCALATION_FORBIDDEN' ||
            authResult.reason === 'TENANT_CONTEXT_MISMATCH';
          if (!isPolicyGate) {
            const failRl = await staffRepo
              .recordStaffPinFailure(effectiveRateLimitTenantUuid, pinRateKeys)
              .catch(() => ({ locked: false, attemptCount: 1 as number, retryAfterSec: undefined as number | undefined }));
            if (failRl.locked && failRl.retryAfterSec) {
              res.writeHead(429, {
                'Content-Type': 'application/json; charset=utf-8',
                'Retry-After': String(failRl.retryAfterSec),
              });
              res.end(
                JSON.stringify({
                  ok: false,
                  authenticated: false,
                  switched: false,
                  error: 'TOO_MANY_ATTEMPTS',
                  retryAfterSec: failRl.retryAfterSec,
                }),
              );
              return;
            }
          }
          const statusCode = isPolicyGate ? 403 : 401;
          res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              authenticated: false,
              switched: false,
              error: authResult.reason ?? 'INVALID_BADGE_PIN',
            }),
          );
          return;
        }

        await staffRepo
          .clearStaffPinFailures(effectiveRateLimitTenantUuid, pinRateKeys)
          .catch(() => {});
        const verifiedMember = authResult.staffMember;
        const memberTenantUuid =
          verifiedMember.tenantUuid ?? explicitTenantUuid ?? effectiveRateLimitTenantUuid;
        const activeActor = buildActorContextFromSessionPayload(
          {
            actorId: verifiedMember.actorId,
            tenantUuid: memberTenantUuid,
            tenantId: verifiedMember.tenantId ?? explicitTenantRaw ?? memberTenantUuid,
            roleCode: verifiedMember.roleCode,
            allowedVknIds: verifiedMember.allowedVknIds,
            allowedOutletIds: verifiedMember.allowedOutletIds,
            maxApprovalLimitTry: verifiedMember.maxApprovalLimitTry,
            sgkVerified: verifiedMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED',
          },
          verifiedMember,
        );

        const callerCookies = parseCookies(req.headers.cookie);
        const signedTokenFull = authResult.sessionToken;
        const signedCookieValue = signedTokenFull.replace(/^panoptesh_session=/, '');
        const tokenVerification = verifySignedSessionToken(signedTokenFull, hmacSecret);
        const existingSessionId = callerCookies['panoptesh_session'];
        const sessionId = signedCookieValue;

        // Rotate session token cleanly in PostgreSQL panoptesh_iam.staff_session ledger
        const sessionPersistOps: Promise<void>[] = [
          gateway.recordIssuedSessionAsync(sessionId, {
            actorId: activeActor.id,
            roleCode: activeActor.roleCode,
            expiresAtIso:
              typeof tokenVerification.payload?.['expiresAtIso'] === 'string'
                ? tokenVerification.payload['expiresAtIso']
                : new Date(Date.now() + 12 * 3600_000).toISOString(),
            jti: tokenVerification.payload?.['jti'],
          }),
        ];
        if (existingSessionId && existingSessionId !== sessionId) {
          sessionPersistOps.push(
            gateway.revokeSessionTokenAsync(existingSessionId, activeActor.id, activeActor.roleCode),
          );
        }
        await Promise.all(sessionPersistOps);
        const elapsedMs = parseInt((performance.now() - startMs).toFixed(0), 10);

        publishPortalTenantSse(memberTenantUuid, 'terminal-session-events', 'TERMINAL_BADGE_SWITCHED', {
          actorId: activeActor.id,
          roleCode: activeActor.roleCode,
          badgeUid: badgeUid ?? verifiedMember.mifareBadgeUidHex ?? null,
          pinProvided: Boolean(pinCode),
          sessionId,
          authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
          sessionSignatureVerified: tokenVerification.valid,
          elapsedMs,
          preservedDraftState: draftState ?? null,
          timestamp: new Date().toISOString(),
        });

        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Set-Cookie': `panoptesh_session=${sessionId}; HttpOnly; Path=/; SameSite=Lax${secureCookieAttr}`,
        });
        res.end(
          JSON.stringify({
            ok: true,
            authenticated: true,
            switched: true,
            tenantUuid: activeActor.tenantUuid,
            actorId: activeActor.id,
            roleCode: activeActor.roleCode,
            stationId: resolvedStationId,
            authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
            sessionSignatureVerified: tokenVerification.valid,
            allowedVknIds: activeActor.allowedVknIds,
            sessionToken: signedTokenFull,
            sessionId,
            elapsedMs,
            activeActor,
            preservedDraftState: draftState ?? null,
          }),
        );
        return;
      }

      // 5A. Staff Portal Session Logout (POST /api/auth/logout)
      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const callerCookies = parseCookies(req.headers.cookie);
        const existingSessionId = callerCookies['panoptesh_session'];
        if (existingSessionId) {
          let logoutActorId = 'LOGOUT';
          let logoutRoleCode = 'STAFF';
          try {
            const hmacSecret = resolvePortalHmacSecret();
            const verified = verifySignedSessionToken(`panoptesh_session=${existingSessionId}`, hmacSecret ?? undefined);
            if (verified.valid && verified.payload) {
              if (typeof verified.payload['actorId'] === 'string' && verified.payload['actorId']) {
                logoutActorId = verified.payload['actorId'];
              }
              if (typeof verified.payload['roleCode'] === 'string' && verified.payload['roleCode']) {
                logoutRoleCode = verified.payload['roleCode'];
              }
            }
          } catch {
            // Proceed to revoke raw session token even if signature parsing fails
          }
          await gateway
            .revokeSessionTokenAsync(existingSessionId, logoutActorId, logoutRoleCode)
            .catch(() => {});
        }
        const secureCookieAttr =
          process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1'
            ? '; Secure'
            : '';
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Set-Cookie': `panoptesh_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secureCookieAttr}`,
        });
        res.end(
          JSON.stringify({
            ok: true,
            authenticated: false,
            loggedOut: true,
            loginPath: '/login',
          }),
        );
        return;
      }

      // 5B. Dedicated Server-Side Maker-Checker Approval Endpoint (/api/maker-checker/:id/approve)
      if (
        (pathname === '/api/maker-checker/approve' ||
          (pathname.startsWith('/api/maker-checker/') && pathname.endsWith('/approve'))) &&
        req.method === 'POST'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const sessionTenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantId) return;
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const {
          checkerApprovedByActorId: _ignoredChecker,
          scopeContext: _ignoredScope,
          ...cleanBody
        } = body ?? {};
        const pathParts = pathname.slice('/api/maker-checker/'.length).split('/').filter(Boolean);
        const pathApprovalId =
          pathParts.length >= 2 && pathParts[1] === 'approve'
            ? decodeURIComponent(pathParts[0]!)
            : undefined;
        const approvalId = String(
          pathApprovalId ?? cleanBody['proposalId'] ?? cleanBody['approvalId'] ?? '',
        ).trim();
        const gwRes = await gateway.handleRpcRequest({
          method: 'POST',
          path: '/workflows/maker-checker/approve',
          headers: {
            ...proxyCtx.headers,
            'content-type': 'application/json',
          },
          body: {
            ...cleanBody,
            tenantId: sessionTenantId,
            proposalId: approvalId,
            approvalId,
          },
        });
        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 6. 192-Screen Action Execution & Cross-Screen SSE Workflow Bus (/api/screen-action or /screen-action)
      if (
        (pathname === '/api/screen-action' || pathname === '/screen-action') &&
        req.method === 'POST'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const rawScreenCode = (body?.screenCode as string | undefined)?.trim();
        if (!rawScreenCode) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              error: 'MISSING_SCREEN_CODE',
              message: 'screenCode is required for /api/screen-action',
            }),
          );
          return;
        }

        const screenCode = rawScreenCode.toUpperCase();
        const actionType =
          ((body?.actionType as string | undefined)?.toUpperCase() === 'QUERY'
            ? 'QUERY'
            : 'MUTATION') as 'QUERY' | 'MUTATION';
        const rawPayload = (body?.payload as Record<string, unknown> | undefined) ?? {};
        const isDrawerPayload =
          SCREEN_CATALOGUE.some(
            (s) => s.code.toUpperCase() === screenCode && s.type === 'DRAWER',
          ) ||
          Object.prototype.hasOwnProperty.call(DRAWER_TO_PARENT_WORKSPACE_MAP, screenCode) ||
          Boolean(body?.parentWorkspace || rawPayload['parentWorkspace']);

        let payload = rawPayload;
        const {
          screenCode: _metaScreenCode,
          parentWorkspace: _metaParentWorkspace,
          buttonAction: _metaButtonAction,
          sourceScreen: _metaSourceScreen,
          ...domainPayloadForValidation
        } = rawPayload;
        if (actionType === 'MUTATION' && isDrawerPayload && isStrictDomainDrawer(screenCode)) {
          const validation = validateDrawerDomainPayload(screenCode, domainPayloadForValidation);
          if (!validation.valid) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                ok: false,
                error: 'VALIDATION_ERROR',
                message: validation.error,
              }),
            );
            return;
          }
          payload = {
            ...validation.sanitizedPayload,
            ...(typeof rawPayload['buttonAction'] === 'string'
              ? { buttonAction: rawPayload['buttonAction'] }
              : {}),
          };
        } else if (actionType === 'MUTATION' && isDrawerPayload) {
          const softValidation = validateDrawerDomainPayload(screenCode, domainPayloadForValidation);
          payload = softValidation.valid
            ? {
                ...softValidation.sanitizedPayload,
                ...(typeof rawPayload['buttonAction'] === 'string'
                  ? { buttonAction: rawPayload['buttonAction'] }
                  : {}),
              }
            : rawPayload;
        }

        const idempotencyKey =
          (body?.idempotencyKey as string | undefined) ||
          (actionType === 'MUTATION'
            ? `idemp_${screenCode}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
            : undefined);

        let router: CanonicalDomainRouterKey;
        let procedure: string;
        let registeredUiTarget: ReturnType<typeof resolveUiActionTarget>;
        try {
          const buttonActionKey =
            typeof payload['buttonAction'] === 'string' ? payload['buttonAction'].trim() : '';
          registeredUiTarget = buttonActionKey ? resolveUiActionTarget(buttonActionKey) : undefined;
          if (registeredUiTarget?.blockedStatus) {
            res.writeHead(registeredUiTarget.blockedStatus, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: registeredUiTarget.blockedCode ?? 'NOT_IMPLEMENTED',
                action: buttonActionKey,
                message:
                  registeredUiTarget.blockedReason ??
                  `UI action '${buttonActionKey}' is blocked (${registeredUiTarget.blockedStatus}).`,
              }),
            );
            return;
          }
          if (registeredUiTarget?.defaultPayload) {
            payload = {
              ...registeredUiTarget.defaultPayload,
              ...payload,
            };
          }
          // Dedicated real RCI Spacebank deposit bridge when triggered via /api/screen-action
          if (registeredUiTarget?.endpoint === '/api/superapp/rci-deposit') {
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'])) {
              return;
            }
            const rawDurationVal = payload['periodDurationDays'] ?? payload['periodDays'] ?? payload['days'];
            const rawDuration =
              rawDurationVal !== undefined ? parseInt(String(rawDurationVal), 10) : 15;
            if (Number.isNaN(rawDuration) || rawDuration < 15) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KMK_59_MIN_15_DAYS_VIOLATION',
                  message:
                    'Deeded Tapulu Devremülk period duration cannot be shorter than 15 days under Law 634 KMK Art. 59.',
                }),
              );
              return;
            }
            const rciTenantId = resolvePortalSessionTenant(
              res,
              proxyCtx.reqActor,
              req.headers['x-tenant-id'],
              body?.['tenantId'],
              payload['tenantId'],
              searchParams.get('tenantId'),
            );
            if (!rciTenantId) return;
            const rciTenantUuid = rciTenantId;
            const rciUuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const deedRef = String(
              payload['tsContractId'] ?? payload['contractId'] ?? payload['deedId'] ?? '',
            ).trim();
            const ownerProfileIdRaw = String(
              payload['ownerProfileId'] ?? payload['ownerId'] ?? '',
            ).trim();
            if (!ownerProfileIdRaw || !rciUuidRe.test(ownerProfileIdRaw)) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'EXPLICIT_OWNER_PROFILE_ID_REQUIRED',
                  message: 'A valid ownerProfileId UUID is required for RCI Spacebank deposit (LIMIT 1 fallback forbidden).',
                }),
              );
              return;
            }
            if (!deedRef) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'TIMESHARE_CONTRACT_REF_REQUIRED',
                  message: 'An existing tsContractId or deedId/contractNo is required for RCI Spacebank deposit.',
                }),
              );
              return;
            }
            const ownerId = ownerProfileIdRaw.toLowerCase();
            const unitNumber = String(payload['unitNumber'] ?? payload['unit'] ?? '').trim();
            const annualPeriodNumber = Math.max(
              1,
              parseInt(String(payload['annualPeriodNumber'] ?? payload['period'] ?? '10'), 10) || 10,
            );
            const pgDriver = getSharedPostgresPoolDriver();
            const depositOutcome = await pgDriver.withTenantTransaction(rciTenantUuid, async (client) => {
              const contractLookup = rciUuidRe.test(deedRef)
                ? await client.query<{ ts_contract_id: string; contract_no: string; buyer_profile_id: string }>(
                    `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text
                       FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
                      LIMIT 1
                      FOR UPDATE`,
                    [rciTenantUuid, deedRef.toLowerCase()],
                  )
                : await client.query<{ ts_contract_id: string; contract_no: string; buyer_profile_id: string }>(
                    `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text
                       FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid AND UPPER(contract_no) = UPPER($2)
                      LIMIT 1
                      FOR UPDATE`,
                    [rciTenantUuid, deedRef],
                  );
              const existingContract = contractLookup.rows[0];
              if (!existingContract) {
                return { status: 404 as const, error: 'TIMESHARE_CONTRACT_NOT_FOUND' };
              }
              if (existingContract.buyer_profile_id.toLowerCase() !== ownerId) {
                return { status: 403 as const, error: 'OWNER_CONTRACT_MISMATCH' };
              }
              await client.query(
                `UPDATE public.timeshare_deed_contract
                    SET contract_status = 'DEPOSITED_RCI'
                  WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
                [rciTenantUuid, existingContract.ts_contract_id],
              );
              await client.query(
                `INSERT INTO public.ts_annual_usage_election (
                   election_id, tenant_id, ts_contract_id, usage_year, election_path
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, EXTRACT(YEAR FROM CURRENT_DATE)::int, 'RCI_SPACEBANK_DEPOSIT')
                 ON CONFLICT (ts_contract_id, usage_year) DO UPDATE SET
                   election_path = EXCLUDED.election_path`,
                [toDeterministicUuid(`ts_elec:${rciTenantUuid}`, existingContract.ts_contract_id), rciTenantUuid, existingContract.ts_contract_id],
              );
              return { status: 200 as const, contractId: existingContract.ts_contract_id, contractNo: existingContract.contract_no };
            });
            if (depositOutcome.status !== 200) {
              res.writeHead(depositOutcome.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: depositOutcome.error }));
              return;
            }
            const deedId = depositOutcome.contractNo;
            const rciSync = getRouterStateSynchronizer(rciTenantId);
            rciSync.state.liveDevremulkContracts.set(deedId, {
              contractId: deedId,
              deedId,
              ownerId,
              buyerName: ownerId,
              unitId: unitNumber,
              weekNo: annualPeriodNumber,
              periodDurationDays: rawDuration,
              rciSpacebankStatus: 'DEPOSITED_RCI',
              contractStatus: 'DEPOSITED_RCI',
            });
            publishPortalTenantSse(rciTenantId, 'all', 'SUPERAPP_RCI_DEPOSIT', {
              deedId,
              ownerId,
              unitNumber,
              annualPeriodNumber,
              periodDurationDays: rawDuration,
              rciSpacebankStatus: 'DEPOSITED_RCI',
              timestamp: new Date().toISOString(),
            }, undefined, false);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                deedId,
                rciSpacebankStatus: 'DEPOSITED_RCI',
                periodDurationDays: rawDuration,
                legalBasis: 'LAW_634_KMK_ART_59',
              }),
            );
            return;
          }
          // Dedicated Maker-Checker rejection handler (separated from approveMakerCheckerProposal)
          if (
            registeredUiTarget?.router === 'execGovernanceMakerChecker' &&
            registeredUiTarget?.procedure === 'rejectMakerCheckerProposal'
          ) {
            const proposalId = String(payload['proposalId'] ?? payload['entityId'] ?? '').trim();
            const rejTenantId = resolvePortalSessionTenant(
              res,
              proxyCtx.reqActor,
              req.headers['x-tenant-id'],
              body?.['tenantId'],
              payload['tenantId'],
              searchParams.get('tenantId'),
            );
            if (!rejTenantId) return;
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (!uuidRe.test(proposalId)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INVALID_PROPOSAL_ID',
                  message: 'Valid UUID proposalId is required to reject Maker-Checker request in PostgreSQL.',
                }),
              );
              return;
            }
            const reviewerId = proxyCtx.reqActor.id;
            const rejResult = await getSharedPostgresPoolDriver().withTenantTransaction(
              rejTenantId,
              async (client) => {
                const rowRes = await client.query<{
                  approval_id: string;
                  maker_user_id: string;
                  maker_username: string | null;
                  approval_status: string;
                }>(
                  `SELECT m.approval_id::text, m.maker_user_id::text, u.username AS maker_username, m.approval_status
                     FROM public.maker_checker_approval_request m
                     LEFT JOIN public.iam_staff_user u ON u.user_id = m.maker_user_id AND u.tenant_id = m.tenant_id
                    WHERE m.tenant_id = $1::uuid AND m.approval_id = $2::uuid
                    FOR UPDATE OF m`,
                  [rejTenantId, proposalId],
                );
                const reqRow = rowRes.rows[0];
                if (!reqRow) {
                  return { kind: 'NOT_FOUND' as const };
                }
                if (reqRow.approval_status !== 'PENDING') {
                  return { kind: 'ALREADY_PROCESSED' as const, status: reqRow.approval_status };
                }
                let checkerUserId = proxyCtx.reqActor.staffUserUuid ?? null;
                if (!checkerUserId) {
                  const cuRes = await client.query<{ user_id: string }>(
                    `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
                    [rejTenantId, reviewerId],
                  );
                  checkerUserId = cuRes.rows[0]?.user_id ?? null;
                }
                if (
                  (checkerUserId && checkerUserId === reqRow.maker_user_id) ||
                  (reqRow.maker_username && reqRow.maker_username.toLowerCase() === reviewerId.toLowerCase()) ||
                  reqRow.maker_user_id === reviewerId
                ) {
                  return { kind: 'SELF_REVIEW' as const };
                }
                const updRes = await client.query<{ approval_id: string; approval_status: string; decided_at: string }>(
                  `UPDATE public.maker_checker_approval_request
                      SET approval_status = 'REJECTED',
                          decided_at = NOW()
                    WHERE tenant_id = $1::uuid AND approval_id = $2::uuid
                    RETURNING approval_id::text, approval_status, decided_at::text`,
                  [rejTenantId, proposalId],
                );
                return { kind: 'REJECTED' as const, row: updRes.rows[0]! };
              },
            );

            if (rejResult.kind === 'NOT_FOUND') {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PROPOSAL_NOT_FOUND',
                  message: `Approval request '${proposalId}' not found for tenant ${rejTenantId}.`,
                }),
              );
              return;
            }
            if (rejResult.kind === 'ALREADY_PROCESSED') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PROPOSAL_ALREADY_PROCESSED',
                  message: `Approval request '${proposalId}' is already ${rejResult.status}.`,
                }),
              );
              return;
            }
            if (rejResult.kind === 'SELF_REVIEW') {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'MAKER_CHECKER_SELF_REVIEW_PROHIBITED',
                  message: 'Requester cannot review their own proposal.',
                }),
              );
              return;
            }

            const rejSync = getRouterStateSynchronizer(rejTenantId);
            if (rejSync.state.liveMakerCheckerProposals.has(proposalId)) {
              const existing = rejSync.state.liveMakerCheckerProposals.get(proposalId)!;
              rejSync.state.liveMakerCheckerProposals.set(proposalId, {
                ...existing,
                status: 'REJECTED',
                reviewedBy: reviewerId,
                reviewedAtIso: rejResult.row.decided_at,
              });
            }
            publishPortalTenantSse(rejTenantId, 'all', 'MAKER_CHECKER_REJECTED', {
              proposalId,
              decision: 'REJECTED',
              status: 'REJECTED',
              reviewedBy: reviewerId,
              persistedToPostgres: true,
              timestamp: rejResult.row.decided_at,
            }, undefined, false);
            await refreshLivePgSnapshot(rejTenantId, true, {
              dynamicTableKeys: ['maker_checker_approval_request'],
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                persistedToPostgres: true,
                proposalId,
                decision: 'REJECTED',
                status: 'REJECTED',
                reviewedBy: reviewerId,
                decidedAt: rejResult.row.decided_at,
              }),
            );
            return;
          }

          // Wave-5 Sprint 06: Direct PostgreSQL Persistence for Secondary ERP Workbenches
          // Covers Spa/FTR (SPA-01..13, MED-01..05), Group/MICE & Revenue (PMS-08, PMS-12*, PMS-13*, PMS-14*),
          // City Ledger AR & Cashier-Drop (FIN-04, FIN-13), and Devremülk Assembly Vote + WebTapu Resale (TS-01..14).
          const SECONDARY_ERP_SCREEN_TABLE_MAP: Readonly<Record<string, string>> = {
            // Spa & Medical FTR
            'SPA-01': 'spa_appointment_booking',
            'SPA-02': 'ftr_clinical_cure_session',
            'SPA-03': 'ftr_clinical_cure_session',
            'SPA-04': 'medical_insurance_gop_guarantee',
            'SPA-04B': 'medical_insurance_gop_guarantee',
            'SPA-05': 'spa_cabin_resource',
            'SPA-06': 'spa_service_menu_item',
            'SPA-07': 'hk_demirbas_and_loan_custody',
            'SPA-08': 'pool_thermal_water_quality_log',
            'SPA-09': 'spa_bath_slot_schedule',
            'SPA-10': 'hr_shift_roster_assignment',
            'SPA-11': 'crm_loyalty_member_tier',
            'SPA-12': 'spa_health_intake_form',
            'SPA-13': 'spa_service_menu_item',
            'MED-01': 'infirmary_and_muster_log',
            'MED-02': 'ftr_clinical_cure_session',
            'MED-03': 'ftr_clinical_cure_session',
            'MED-04': 'medical_insurance_gop_guarantee',
            'MED-05': 'ftr_clinical_cure_session',
            // Group, MICE & Revenue
            'PMS-08': 'group_block_master',
            'PMS-12': 'rms_rate_plan',
            'PMS-12-RTE': 'rms_rate_plan',
            'PMS-12-CHL': 'rms_child_age_bracket',
            'PMS-12-AGE': 'rms_child_age_bracket',
            'PMS-12-POL': 'cancellation_deposit_policy',
            'PMS-12-CAL': 'rms_demand_calendar_day',
            'PMS-12-FC': 'rms_pace_forecast_snapshot',
            'PMS-12-GRP': 'group_block_master',
            'PMS-12-PKG': 'package_wrapper',
            'PMS-13A': 'mice_function_space',
            'PMS-13B': 'banquet_event_order_beo',
            'PMS-14A': 'b2b_tour_operator_contract',
            'PMS-14B': 'b2b_allotment_daily_block',
            'PMS-14C': 'b2b_eb_advance_cash_pool',
            'PMS-14-SPO': 'b2b_contract_spo_offer',
            'PMS-14-CORP': 'corporate_rate_agreement',
            'PMS-14-INB': 'to_voucher_price_check_queue',
            // City Ledger AR & Cashier-Drop
            'FIN-04': 'bank_pos_valor_settlement',
            'FIN-13': 'city_ledger_ar_settlement',
            // Devremülk / Timeshare & HOA
            'TS-01': 'ts_period_calendar_master',
            'TS-02': 'ts_opc_lead_tour',
            'TS-03': 'timeshare_deed_contract',
            'TS-04': 'timeshare_deed_contract',
            'TS-05': 'promissory_senet_note',
            'TS-06': 'ts_annual_usage_election',
            'TS-07': 'ts_club_points_ledger',
            'TS-08A': 'hoa_annual_budget_project',
            'TS-08B': 'hoa_aidat_installment_accrual',
            'TS-09': 'utility_sub_meter_reading',
            'TS-10': 'rental_pool_consignment_payout',
            'TS-11': 'ts_tapu_transfer_dossier',
            'TS-12': 'hoa_general_assembly_proxy_vote',
            'TS-13': 'ts_opc_lead_tour',
            'TS-14': 'ts_qa_and_commission_ledger',
          };

          const hasSecondaryErpTable =
            actionType === 'MUTATION' &&
            Object.prototype.hasOwnProperty.call(SECONDARY_ERP_SCREEN_TABLE_MAP, screenCode);
          if (hasSecondaryErpTable) {
            let targetTableKey = SECONDARY_ERP_SCREEN_TABLE_MAP[screenCode]!;
            // Context-aware specialization for FIN-04 (Cashier-Drop vs Bank POS Valör) & SPA-06 (Therapist Commission)
            if (
              screenCode === 'FIN-04' &&
              (payload['blind_declared_cash'] !== undefined ||
                payload['blindDeclaredCash'] !== undefined ||
                payload['opening_float_try'] !== undefined ||
                payload['openingFloatTry'] !== undefined ||
                payload['shift_status'] !== undefined ||
                payload['shiftStatus'] !== undefined ||
                String(payload['action'] ?? payload['buttonAction'] ?? '').toUpperCase().includes('CASHIER'))
            ) {
              targetTableKey = 'cashier_shift_session';
            } else if (
              screenCode === 'SPA-06' &&
              (payload['earning_source'] !== undefined ||
                payload['earningSource'] !== undefined ||
                payload['commissionAmountTry'] !== undefined ||
                String(payload['action'] ?? payload['buttonAction'] ?? '').toUpperCase().includes('COMMISSION'))
            ) {
              targetTableKey = 'hr_variable_earning_export_line';
            } else if (
              screenCode === 'TS-12' &&
              (payload['agenda_code'] !== undefined ||
                payload['agendaCode'] !== undefined ||
                payload['resolution_title'] !== undefined ||
                payload['resolutionTitle'] !== undefined)
            ) {
              targetTableKey = 'hoa_assembly_agenda_item';
            }

            const SECONDARY_ERP_TABLE_WRITE_ABAC_MAP: Readonly<Record<string, readonly string[]>> = {
              // Spa & Medical FTR
              spa_appointment_booking: ['SPA_BOOKING_CREATE', 'SPA_DOMAIN_WRITE'],
              ftr_clinical_cure_session: ['CLINIC_DOMAIN_WRITE', 'SPA_DOMAIN_WRITE'],
              medical_insurance_gop_guarantee: ['CLINIC_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              spa_cabin_resource: ['SPA_DOMAIN_WRITE'],
              spa_service_menu_item: ['SPA_DOMAIN_WRITE'],
              hk_demirbas_and_loan_custody: ['HK_DOMAIN_WRITE', 'HK_LOAN_ITEM_CUSTODY_LOG'],
              pool_thermal_water_quality_log: ['SPA_DOMAIN_WRITE', 'CMMS_LEGIONELLA_LOG_RECORD'],
              spa_bath_slot_schedule: ['SPA_DOMAIN_WRITE'],
              hr_shift_roster_assignment: ['HR_DOMAIN_WRITE'],
              hr_variable_earning_export_line: ['HR_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              crm_loyalty_member_tier: ['CRM_DOMAIN_WRITE', 'FO_DOMAIN_WRITE'],
              spa_health_intake_form: ['CLINIC_DOMAIN_READ', 'CLINIC_DOMAIN_WRITE', 'SPA_BOOKING_CREATE'],
              infirmary_and_muster_log: ['CLINIC_DOMAIN_WRITE', 'SEC_DOMAIN_WRITE'],
              // Group, MICE & Revenue
              group_block_master: ['RMS_DOMAIN_WRITE', 'FO_RESERVATION_CREATE'],
              rms_rate_plan: ['RMS_DOMAIN_WRITE', 'RMS_RATE_PUBLISH'],
              rms_child_age_bracket: ['RMS_DOMAIN_WRITE'],
              cancellation_deposit_policy: ['RMS_CANCELLATION_POLICY_UPSERT', 'RMS_DOMAIN_WRITE'],
              rms_demand_calendar_day: ['RMS_DOMAIN_WRITE', 'RMS_RATE_PUBLISH'],
              rms_pace_forecast_snapshot: ['RMS_DOMAIN_WRITE'],
              package_wrapper: ['RMS_DOMAIN_WRITE'],
              mice_function_space: ['RMS_DOMAIN_WRITE'],
              banquet_event_order_beo: ['RMS_DOMAIN_WRITE', 'FNB_DOMAIN_WRITE'],
              b2b_tour_operator_contract: ['RMS_DOMAIN_WRITE'],
              b2b_allotment_daily_block: ['RMS_DOMAIN_WRITE'],
              b2b_eb_advance_cash_pool: ['FIN_DOMAIN_WRITE', 'RMS_DOMAIN_WRITE'],
              b2b_contract_spo_offer: ['RMS_DOMAIN_WRITE'],
              corporate_rate_agreement: ['RMS_DOMAIN_WRITE'],
              to_voucher_price_check_queue: ['RMS_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              // City Ledger AR & Cashier-Drop
              bank_pos_valor_settlement: ['FIN_DOMAIN_WRITE'],
              city_ledger_ar_settlement: ['FIN_DOMAIN_WRITE'],
              cashier_shift_session: ['FIN_DOMAIN_WRITE', 'FIN_AUDIT_VERIFY'],
              // Devremülk / Timeshare & HOA
              ts_period_calendar_master: ['TS_DOMAIN_WRITE'],
              ts_opc_lead_tour: ['TS_DOMAIN_WRITE'],
              timeshare_deed_contract: ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'],
              promissory_senet_note: ['TS_CONTRACT_EXECUTE', 'FIN_DOMAIN_WRITE'],
              ts_annual_usage_election: ['TS_DOMAIN_WRITE', 'TS_CONTRACT_EXECUTE'],
              ts_club_points_ledger: ['TS_DOMAIN_WRITE', 'TS_CONTRACT_EXECUTE'],
              hoa_annual_budget_project: ['TS_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              hoa_aidat_installment_accrual: ['TS_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              utility_sub_meter_reading: ['ENG_DOMAIN_WRITE', 'TS_DOMAIN_WRITE'],
              rental_pool_consignment_payout: ['TS_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
              ts_tapu_transfer_dossier: ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'],
              hoa_general_assembly_proxy_vote: ['TS_DOMAIN_WRITE', 'TS_CONTRACT_EXECUTE'],
              hoa_assembly_agenda_item: ['TS_DOMAIN_WRITE', 'TS_CONTRACT_EXECUTE'],
              ts_qa_and_commission_ledger: ['TS_DOMAIN_WRITE', 'FIN_DOMAIN_WRITE'],
            };

            // Wave-13 Sprint 02 (P0-05): Block raw SQL CRUD writes on canonical workflow tables
            // that enforce statutory locks, double-entry GL, or cashier reconciliation.
            const CANONICAL_WORKFLOW_ONLY_TABLES: ReadonlySet<string> = new Set([
              'cashier_shift_session',
              'timeshare_deed_contract',
              'promissory_senet_note',
              'hoa_aidat_installment_accrual',
              'rental_pool_consignment_payout',
              'city_ledger_ar_settlement',
            ]);
            if (CANONICAL_WORKFLOW_ONLY_TABLES.has(targetTableKey)) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'USE_DOMAIN_WORKFLOW_ENDPOINT',
                  tableKey: targetTableKey,
                  screenCode,
                  message: `Raw CRUD writes to '${targetTableKey}' via /api/screen-action are forbidden; use the canonical domain workflow endpoint.`,
                }),
              );
              return;
            }

            const requiredTableActions = SECONDARY_ERP_TABLE_WRITE_ABAC_MAP[targetTableKey];
            if (!requiredTableActions || requiredTableActions.length === 0) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'RBAC_TABLE_POLICY_UNCONFIGURED',
                  tableKey: targetTableKey,
                  message: `Write access to secondary ERP table '${targetTableKey}' is denied by default.`,
                }),
              );
              return;
            }
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, requiredTableActions)) {
              return;
            }

            const erpTenantId = resolvePortalSessionTenant(
              res,
              proxyCtx.reqActor,
              req.headers['x-tenant-id'],
              payload['tenantId'],
              body?.['tenantId'],
              searchParams.get('tenantId'),
            );
            if (!erpTenantId) return;
            const erpRepo = getDynamicDomainTableRepo();
            const camelToSnake = (k: string): string =>
              k.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
            const normalizedErpPayload: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(payload)) {
              if (v === undefined) continue;
              normalizedErpPayload[k] = v;
              const snaked = camelToSnake(k);
              if (!Object.prototype.hasOwnProperty.call(normalizedErpPayload, snaked)) {
                normalizedErpPayload[snaked] = v;
              }
            }
            const todayIso = new Date().toISOString().slice(0, 10);
            // Supply clean domain-specific aliases (excluding rule-governed tables routed via canonical engines below)
            if (targetTableKey === 'bank_pos_valor_settlement') {
              if (!normalizedErpPayload['expected_valor_date']) normalizedErpPayload['expected_valor_date'] = todayIso;
              if (!normalizedErpPayload['bank_terminal_id']) {
                normalizedErpPayload['bank_terminal_id'] = String(
                  normalizedErpPayload['terminal_id'] ?? 'POS-TERM-01',
                );
              }
            } else if (targetTableKey === 'spa_health_intake_form') {
              if (!normalizedErpPayload['guest_name']) {
                normalizedErpPayload['guest_name'] = String(
                  normalizedErpPayload['patient_name'] ?? normalizedErpPayload['full_name'] ?? 'Guest',
                );
              }
            } else if (targetTableKey === 'hr_variable_earning_export_line') {
              if (!normalizedErpPayload['payroll_month']) normalizedErpPayload['payroll_month'] = todayIso.slice(0, 7);
              if (!normalizedErpPayload['earning_source']) normalizedErpPayload['earning_source'] = 'SPA_COMMISSION';
              if (normalizedErpPayload['amount_try'] === undefined && normalizedErpPayload['commission_amount_try'] !== undefined) {
                normalizedErpPayload['amount_try'] = normalizedErpPayload['commission_amount_try'];
              }
            } else if (targetTableKey === 'banquet_event_order_beo') {
              if (!normalizedErpPayload['beo_number']) {
                normalizedErpPayload['beo_number'] = `BEO-${Date.now().toString().slice(-6)}`;
              }
            } else if (targetTableKey === 'group_block_master') {
              if (!normalizedErpPayload['group_code']) {
                normalizedErpPayload['group_code'] = `GRP-${Date.now().toString().slice(-6)}`;
              }
              if (!normalizedErpPayload['group_name']) {
                normalizedErpPayload['group_name'] = String(normalizedErpPayload['name'] ?? normalizedErpPayload['group_code']);
              }
              if (!normalizedErpPayload['arrival_date']) normalizedErpPayload['arrival_date'] = todayIso;
              if (!normalizedErpPayload['departure_date']) {
                normalizedErpPayload['departure_date'] = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
              }
            }

            try {
              const existingRowId = String(
                normalizedErpPayload['row_id'] ?? normalizedErpPayload['record_id'] ?? '',
              ).trim();
              const auditCtx = {
                actorId: proxyCtx.reqActor.id,
                actorUserUuid: proxyCtx.reqActor.staffUserUuid,
                screenCode,
              };
              let persistedRow: Record<string, unknown> | null;
              if (targetTableKey === 'ts_tapu_transfer_dossier') {
                if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'])) {
                  return;
                }
                const pgDriver = getSharedPostgresPoolDriver();
                const tsRepo = new TimeshareHoaRepository(pgDriver);
                let managerUserId = proxyCtx.reqActor.staffUserUuid ?? null;
                if (!managerUserId) {
                  managerUserId = await pgDriver.withTenantTransaction(erpTenantId, async (client) => {
                    const uRes = await client.query<{ user_id: string }>(
                      `SELECT user_id::text FROM public.iam_staff_user
                        WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
                      [erpTenantId, proxyCtx.reqActor.id],
                    );
                    return uRes.rows[0]?.user_id ?? null;
                  });
                }
                const tsContractId = String(
                  normalizedErpPayload['ts_contract_id'] ?? normalizedErpPayload['contract_id'] ?? '',
                ).trim();
                const buyerProfileId = String(
                  normalizedErpPayload['buyer_profile_id'] ?? '',
                ).trim();
                const expectedSellerProfileId = String(
                  normalizedErpPayload['seller_profile_id'] ?? '',
                ).trim();
                const webtapuRef = String(
                  normalizedErpPayload['webtapu_application_no'] ??
                    normalizedErpPayload['application_no'] ??
                    normalizedErpPayload['tapu_ref'] ??
                    '',
                ).trim();
                const tapuTescilNo = normalizedErpPayload['tapu_tescil_no']
                  ? String(normalizedErpPayload['tapu_tescil_no']).trim()
                  : undefined;
                const transferResult = await tsRepo.executeWebTapuResaleTransfer(erpTenantId, {
                  tsContractId,
                  buyerProfileId,
                  ...(expectedSellerProfileId ? { expectedSellerProfileId } : {}),
                  ...(webtapuRef ? { webtapuApplicationNo: webtapuRef } : {}),
                  ...(tapuTescilNo ? { tapuTescilNo } : {}),
                  ...(managerUserId ? { actorUserId: managerUserId } : {}),
                });
                persistedRow = {
                  ...transferResult,
                  transfer_id: transferResult.transferId,
                  ts_contract_id: transferResult.tsContractId,
                  seller_profile_id: transferResult.sellerProfileId,
                  buyer_profile_id: transferResult.buyerProfileId,
                  webtapu_application_no: transferResult.webtapuApplicationNo,
                  completed_at: transferResult.completedAt,
                };
              } else if (targetTableKey === 'hoa_general_assembly_proxy_vote') {
                if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['TS_DOMAIN_WRITE', 'TS_CONTRACT_EXECUTE'])) {
                  return;
                }
                const tsRepo = new TimeshareHoaRepository(getSharedPostgresPoolDriver());
                const voteRes = await tsRepo.recordAssemblyProxyVote(erpTenantId, {
                  ...(normalizedErpPayload['assembly_date'] ? { assemblyDate: String(normalizedErpPayload['assembly_date']) } : {}),
                  ...(normalizedErpPayload['assembly_session_id'] ? { assemblySessionId: String(normalizedErpPayload['assembly_session_id']) } : {}),
                  ...(normalizedErpPayload['owner_profile_id'] ? { ownerProfileId: String(normalizedErpPayload['owner_profile_id']) } : {}),
                  ...(normalizedErpPayload['ts_contract_id'] ? { tsContractId: String(normalizedErpPayload['ts_contract_id']) } : {}),
                  proxyHolderProfileId: normalizedErpPayload['proxy_holder_profile_id']
                    ? String(normalizedErpPayload['proxy_holder_profile_id'])
                    : null,
                  ...(normalizedErpPayload['raw_share_votes'] !== undefined ? { rawShareVotes: Number(normalizedErpPayload['raw_share_votes']) } : {}),
                  ...(normalizedErpPayload['total_pool_shares'] !== undefined ? { totalPoolShares: Number(normalizedErpPayload['total_pool_shares']) } : {}),
                  ...((normalizedErpPayload['total_independent_units'] ?? normalizedErpPayload['total_resort_owners']) !== undefined
                    ? { totalIndependentUnits: Number(normalizedErpPayload['total_independent_units'] ?? normalizedErpPayload['total_resort_owners']) }
                    : {}),
                  ...(normalizedErpPayload['held_proxy_count'] !== undefined ? { heldProxyCount: Number(normalizedErpPayload['held_proxy_count']) } : {}),
                  ibraConflictExcluded:
                    normalizedErpPayload['ibra_conflict_excluded'] === true ||
                    normalizedErpPayload['ibra_conflict_excluded'] === 'true',
                  isBoardMember:
                    normalizedErpPayload['is_board_member'] === true ||
                    normalizedErpPayload['is_board_member'] === 'true',
                  isIbraResolution:
                    normalizedErpPayload['is_ibra_resolution'] === true ||
                    normalizedErpPayload['is_ibra_resolution'] === 'true',
                  ...(normalizedErpPayload['agenda_type'] ? { agendaType: String(normalizedErpPayload['agenda_type']) } : {}),
                  ...(normalizedErpPayload['resolution_no'] !== undefined ? { resolutionNo: Number(normalizedErpPayload['resolution_no']) } : {}),
                  ...(normalizedErpPayload['resolution_title'] ? { resolutionTitle: String(normalizedErpPayload['resolution_title']) } : {}),
                });
                persistedRow = {
                  ...voteRes,
                  assembly_vote_id: voteRes.assemblyVoteId,
                  assembly_date: voteRes.assemblyDate,
                  assembly_session_id: voteRes.assemblySessionId,
                  owner_profile_id: voteRes.ownerProfileId,
                  proxy_holder_profile_id: voteRes.proxyHolderProfileId,
                  raw_share_votes: Number(voteRes.rawShareVotes),
                  capped_effective_votes: Number(voteRes.cappedEffectiveVotes),
                  ibra_conflict_excluded: voteRes.ibraConflictExcluded,
                };
              } else if (targetTableKey === 'spa_appointment_booking') {
                if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['SPA_BOOKING_CREATE', 'SPA_DOMAIN_WRITE'])) {
                  return;
                }
                const spaRepo = new CanonicalFnbSpaRepository(getSharedPostgresPoolDriver());
                const appointmentStartTs = String(
                  normalizedErpPayload['appointment_start_ts'] ??
                    (normalizedErpPayload['appointment_date'] && normalizedErpPayload['start_time']
                      ? `${normalizedErpPayload['appointment_date']}T${normalizedErpPayload['start_time']}`
                      : ''),
                ).trim();
                const spaResult = await spaRepo.bookSpaAppointmentAtomic(erpTenantId, {
                  guestProfileId: String(normalizedErpPayload['guest_profile_id'] ?? '').trim(),
                  cabinId: String(normalizedErpPayload['cabin_id'] ?? '').trim(),
                  serviceId: normalizedErpPayload['service_id']
                    ? String(normalizedErpPayload['service_id']).trim()
                    : null,
                  therapistUserId: normalizedErpPayload['therapist_user_id']
                    ? String(normalizedErpPayload['therapist_user_id']).trim()
                    : null,
                  appointmentStartTs,
                  ...(normalizedErpPayload['duration_minutes'] !== undefined
                    ? { durationMinutes: Number(normalizedErpPayload['duration_minutes']) }
                    : {}),
                  ...(normalizedErpPayload['requires_thermal_refill'] !== undefined
                    ? { requiresThermalRefill: Boolean(normalizedErpPayload['requires_thermal_refill']) }
                    : {}),
                  ...(normalizedErpPayload['requires_medical_clearance'] !== undefined
                    ? { requiresMedicalClearance: Boolean(normalizedErpPayload['requires_medical_clearance']) }
                    : {}),
                  reservationId: normalizedErpPayload['reservation_id']
                    ? String(normalizedErpPayload['reservation_id']).trim()
                    : null,
                  postToFolio: normalizedErpPayload['post_to_folio'] !== false,
                  ...(normalizedErpPayload['folio_window_number'] !== undefined
                    ? { folioWindowNumber: Number(normalizedErpPayload['folio_window_number']) }
                    : {}),
                });
                persistedRow = spaResult as unknown as Record<string, unknown>;
              } else if (targetTableKey === 'spa_health_intake_form') {
                if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['CLINIC_DOMAIN_READ', 'SPA_BOOKING_CREATE'])) {
                  return;
                }
                const pgDriver = getSharedPostgresPoolDriver();
                const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                const rawProf = String(
                  normalizedErpPayload['guest_profile_id'] ?? normalizedErpPayload['guestProfileId'] ?? '',
                ).trim();
                if (!uuidRe.test(rawProf)) {
                  res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'EXPLICIT_GUEST_PROFILE_ID_REQUIRED',
                      message:
                        'An explicit guest_profile_id UUID is required for spa_health_intake_form. Synthetic or fallback profiles are prohibited.',
                    }),
                  );
                  return;
                }
                const guestProfileId = rawProf.toLowerCase();
                const spaRepo = new CanonicalFnbSpaRepository(pgDriver);
                const rawKvkk = normalizedErpPayload['kvkk_signed'];
                const explicitKvkk = rawKvkk === true || rawKvkk === 'true';
                const intake = await spaRepo.signSpaHealthIntakeClearance(erpTenantId, {
                  guestProfileId,
                  guestName: String(normalizedErpPayload['guest_name'] ?? 'Guest'),
                  unitNumber: normalizedErpPayload['unit_number'] ? String(normalizedErpPayload['unit_number']) : null,
                  contraindicationFlags: String(normalizedErpPayload['contraindication_flags'] ?? 'NONE'),
                  thermalClearanceStatus: String(
                    normalizedErpPayload['thermal_clearance_status'] ?? 'PENDING_REVIEW',
                  ),
                  kvkkSigned: explicitKvkk,
                  ...(normalizedErpPayload['kvkk_consent_version']
                    ? { kvkkConsentVersion: String(normalizedErpPayload['kvkk_consent_version']) }
                    : {}),
                  ...(normalizedErpPayload['clinical_notes']
                    ? { clinicalNotes: String(normalizedErpPayload['clinical_notes']) }
                    : {}),
                  physicianClearedBy: normalizedErpPayload['physician_cleared_by']
                    ? String(normalizedErpPayload['physician_cleared_by'])
                    : null,
                });
                persistedRow = intake as unknown as Record<string, unknown>;
              } else {
                persistedRow = existingRowId
                  ? await erpRepo.updateRow(erpTenantId, targetTableKey, existingRowId, normalizedErpPayload, auditCtx)
                  : await erpRepo.insertRow(erpTenantId, targetTableKey, normalizedErpPayload, auditCtx);
              }
              await refreshLivePgSnapshot(erpTenantId, true, { dynamicTableKeys: [targetTableKey] });
              const seqId = wsSeqCounter++;
              const sseEventId = publishPortalTenantSse(
                erpTenantId,
                'god-view-telemetry',
                'SCREEN_ACTION_EXECUTED',
                {
                  ws_seq_id: seqId,
                  screenCode,
                  actionType,
                  tableKey: targetTableKey,
                  persistedToPostgres: true,
                  timestamp: new Date().toISOString(),
                },
              );
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  persistedToPostgres: true,
                  screenCode,
                  tableKey: targetTableKey,
                  row: persistedRow,
                  sseEventId,
                }),
              );
              return;
            } catch (erpErr) {
              const errWithStatus = erpErr as {
                statusCode?: number;
                httpStatus?: number;
                code?: string;
                message?: string;
                details?: Record<string, unknown>;
              };
              const pgCode = errWithStatus.code;
              const derivedStatus =
                typeof errWithStatus.statusCode === 'number'
                  ? errWithStatus.statusCode
                  : typeof errWithStatus.httpStatus === 'number'
                    ? errWithStatus.httpStatus
                    : pgCode === '23P01' || pgCode === '23505'
                      ? 409
                      : 400;
              res.writeHead(derivedStatus, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: errWithStatus.code ?? 'ERP_PG_PERSISTENCE_ERROR',
                  screenCode,
                  tableKey: targetTableKey,
                  message: (erpErr as Error).message,
                  details: errWithStatus.details,
                }),
              );
              return;
            }
          }
          const explicitRouter =
            typeof body?.router === 'string' ? body.router.trim() : '';
          const explicitProcedure =
            typeof body?.procedure === 'string' ? body.procedure.trim() : '';
          const hasValidExplicitTarget =
            explicitRouter.length > 0 &&
            explicitProcedure.length > 0 &&
            Object.prototype.hasOwnProperty.call(DOMAIN_ROUTER_REGISTRY, explicitRouter) &&
            Object.prototype.hasOwnProperty.call(
              DOMAIN_ROUTER_REGISTRY[explicitRouter as CanonicalDomainRouterKey].procedures,
              explicitProcedure,
            );
          if (registeredUiTarget) {
            router = registeredUiTarget.router as CanonicalDomainRouterKey;
            procedure = registeredUiTarget.procedure;
          } else if (hasValidExplicitTarget) {
            router = explicitRouter as CanonicalDomainRouterKey;
            procedure = explicitProcedure;
          } else {
            const resolved = resolveScreenToRpc(screenCode, actionType);
            router = resolved.router;
            procedure = resolved.procedure;
          }
        } catch (err) {
          const safe = toClientSafeError(err, 'UNMAPPED_WORKSPACE_SCREEN');
          if (safe.internal) console.error('[/api/screen-action:resolve]', err);
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error: safe.internal ? 'UNMAPPED_WORKSPACE_SCREEN' : safe.code,
              message: safe.message,
            }),
          );
          return;
        }

        const gwRes = await gateway.handleRpcRequest({
          method: 'POST',
          path: `/trpc/${router}.${procedure}`,
          headers: {
            ...proxyCtx.headers,
            'content-type': 'application/json',
            ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {}),
          },
          body: {
            callType: actionType,
            idempotencyKey,
            input: payload,
          },
        });

        const seqId = wsSeqCounter++;
        const actionTenantUuid = sessionTenantUuid;

        // Cross-Screen SSE Workflow Bus Dispatcher (strictly tenant-scoped)
        let sseEventId = '';
        if (screenCode === 'FNB-01' || screenCode.startsWith('FNB-POS')) {
          const eventData = {
            ws_seq_id: seqId,
            screenCode,
            actionType,
            router,
            procedure,
            targetScreens: ['FNB-02', 'PMS-05'],
            checkId: payload['checkId'] ?? '',
            tableNumber: payload['tableNumber'] ?? 'T-10',
            covers: payload['covers'] ?? 2,
            timestamp: new Date().toISOString(),
            rpcResult: gwRes.body,
          };
          if (actionTenantUuid) {
            sseEventId = publishPortalTenantSse(
              actionTenantUuid,
              'kds-station-events',
              'POS_CHECK_TO_KDS_AND_FOLIO',
              eventData,
            );
            publishPortalTenantSse(actionTenantUuid, 'folio-ledger', 'POS_CHECK_TO_KDS_AND_FOLIO', eventData, undefined, false);
            publishPortalTenantSse(actionTenantUuid, 'god-view-telemetry', 'POS_CHECK_TO_KDS_AND_FOLIO', eventData, undefined, false);
          }
        } else if (screenCode === 'OPS-02' || screenCode === 'OPS-01' || screenCode.startsWith('OPS-HK') || screenCode.startsWith('OPS-')) {
          const eventData = {
            ws_seq_id: seqId,
            screenCode,
            actionType,
            router,
            procedure,
            targetScreens: ['PMS-01', 'PMS-07'],
            roomNumber: payload['roomNumber'] ?? '',
            condition: 'INSPECTED',
            timestamp: new Date().toISOString(),
            rpcResult: gwRes.body,
          };
          if (actionTenantUuid) {
            sseEventId = publishPortalTenantSse(
              actionTenantUuid,
              'pms-tape-chart',
              'HK_ROOM_INSPECTED_QUEUE_READY',
              eventData,
            );
            publishPortalTenantSse(actionTenantUuid, 'queue-room-kale-kilit', 'HK_ROOM_INSPECTED_QUEUE_READY', eventData, undefined, false);
            publishPortalTenantSse(actionTenantUuid, 'god-view-telemetry', 'HK_ROOM_INSPECTED_QUEUE_READY', eventData, undefined, false);
          }
        } else {
          const eventData = {
            ws_seq_id: seqId,
            screenCode,
            actionType,
            router,
            procedure,
            timestamp: new Date().toISOString(),
            rpcResult: gwRes.body,
          };
          if (actionTenantUuid) {
            sseEventId = publishPortalTenantSse(
              actionTenantUuid,
              'god-view-telemetry',
              'SCREEN_ACTION_EXECUTED',
              eventData,
            );
            publishPortalTenantSse(
              actionTenantUuid,
              `screen-${screenCode.toLowerCase()}`,
              'SCREEN_ACTION_EXECUTED',
              eventData,
              undefined,
              false,
            );
          }
        }

        const httpStatus = gwRes.status >= 400 ? gwRes.status : 200;
        const isOk = gwRes.status < 400;
        res.writeHead(httpStatus, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: isOk,
            screenCode,
            router,
            procedure,
            rpcStatus: gwRes.status,
            rpcResult: gwRes.body,
            sseEventId,
          }),
        );
        return;
      }

      // 7. API Workflows (/api/workflows/* or /workflows/*)
      if (pathname.startsWith('/api/workflows/') || pathname.startsWith('/workflows/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const workflowSubpath = pathname.startsWith('/api/workflows/')
          ? pathname.slice('/api/workflows/'.length)
          : pathname.slice('/workflows/'.length);

        const body = await parseRequestBody(req);
        const gwRes = await gateway.handleRpcRequest({
          method: (req.method as 'GET' | 'POST') ?? 'POST',
          path: `/workflows/${workflowSubpath}`,
          headers: proxyCtx.headers,
          body,
        });

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8. tRPC RPC Dispatcher (/api/trpc/* or /trpc/*)
      if (pathname.startsWith('/api/trpc/') || pathname.startsWith('/trpc/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const trpcSubpath = pathname.startsWith('/api/trpc/')
          ? pathname.slice('/api/trpc/'.length)
          : pathname.slice('/trpc/'.length);

        const body = await parseRequestBody(req);
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          (body as Record<string, unknown> | undefined)?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const gwRes = await gateway.handleRpcRequest({
          method: (req.method as 'GET' | 'POST') ?? 'POST',
          path: `/trpc/${trpcSubpath}`,
          headers: proxyCtx.headers,
          body,
        });

        // Publish SSE mutation event if mutation (POST)
        if (req.method === 'POST') {
          const trpcTenantUuid = sessionTenantUuid;
          if (trpcTenantUuid) {
            const seqId = wsSeqCounter++;
            const trpcEventPayload = {
              ws_seq_id: seqId,
              path: trpcSubpath,
              status: gwRes.status,
              timestamp: new Date().toISOString(),
            };
            publishPortalTenantSse(trpcTenantUuid, 'god-view-telemetry', 'TRPC_MUTATION_EXECUTED', trpcEventPayload);
          }
        }

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8B. Portal Offline & WAN-Partition Endpoints (/api/offline/* or /offline/*)
      if (pathname === '/api/offline/status' || pathname === '/offline/status') {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            mode: isWanPartitioned ? 'WAN_PARTITION_AUTONOMOUS_EDGE' : 'ONLINE_CLOUD_CONNECTED',
            isWanPartitioned,
            edgeLeaseStatus: 'LEASE_HOLDER_EDGE',
            queuedOfflineMutationsCount: offlineQueue.length,
            queuedOfflineMutations: offlineQueue,
            unresolvedConflicts,
            syncRevision,
            lastDowntimePack,
          }),
        );
        return;
      }

      if (
        (pathname === '/api/offline/toggle-partition' || pathname === '/offline/toggle-partition') &&
        req.method === 'POST'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        if (typeof body?.['isWanPartitioned'] === 'boolean') {
          isWanPartitioned = body['isWanPartitioned'];
        } else {
          isWanPartitioned = !isWanPartitioned;
        }
        wanPartitionStartedAtMs = isWanPartitioned ? (wanPartitionStartedAtMs ?? Date.now()) : null;
        syncRevision += 1;

        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        if (typeof body?.['passphraseKeyHex'] === 'string' && body['passphraseKeyHex'].trim().length > 0) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'CLIENT_PASSPHRASE_KEY_FORBIDDEN',
              message: 'Client-supplied downtime pack keys are prohibited; server HKDF device key derivation is mandatory.',
            }),
          );
          return;
        }
        const deviceId =
          (typeof body?.['deviceId'] === 'string' && body['deviceId'].trim()) ||
          (typeof body?.['stationId'] === 'string' && body['stationId'].trim()) ||
          'PORTAL-EDGE-01';

        const pack = buildDowntimePackForTenant(tenantId, deviceId);

        // Forward to gateway if it handles /offline/toggle-partition
        try {
          await gateway.handleRpcRequest({
            method: 'POST',
            path: '/offline/toggle-partition',
            headers: proxyCtx.headers,
            body: { isWanPartitioned, tenantId },
          });
        } catch {
          // Gateway forwarding is optional
        }

        const seqId = wsSeqCounter++;
        const mode = isWanPartitioned ? 'WAN_PARTITION_AUTONOMOUS_EDGE' : 'ONLINE_CLOUD_CONNECTED';
        const ssePayload = {
          ws_seq_id: seqId,
          mode,
          isWanPartitioned,
          edgeLeaseStatus: 'LEASE_HOLDER_EDGE',
          packId: pack.packId,
          syncRevision,
          timestamp: new Date().toISOString(),
        };
        publishPortalTenantSse(tenantId, 'god-view-telemetry', 'WAN_PARTITION_STATE_CHANGED', ssePayload);

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            mode,
            isWanPartitioned,
            edgeLeaseStatus: 'LEASE_HOLDER_EDGE',
            downtimePack: pack,
            syncRevision,
          }),
        );
        return;
      }

      if (
        (pathname === '/api/offline/downtime-pack' || pathname === '/offline/downtime-pack') &&
        (req.method === 'GET' || req.method === 'POST')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body =
          req.method === 'POST'
            ? ((await parseRequestBody(req)) as Record<string, unknown>)
            : {};
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const suppliedClientKey =
          (typeof body?.['passphraseKeyHex'] === 'string' && body['passphraseKeyHex'].trim()) ||
          searchParams.get('passphraseKeyHex')?.trim() ||
          '';
        if (suppliedClientKey) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'CLIENT_PASSPHRASE_KEY_FORBIDDEN',
              message: 'Client-supplied downtime pack keys are prohibited; server HKDF device key derivation is mandatory.',
            }),
          );
          return;
        }
        const deviceId =
          (typeof body?.['deviceId'] === 'string' && body['deviceId'].trim()) ||
          searchParams.get('deviceId')?.trim() ||
          'PORTAL-EDGE-01';

        const pack = buildDowntimePackForTenant(tenantId, deviceId);

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ...pack,
            downtimePack: pack,
            tenantId,
            deviceId,
            keyDerivationMethod: 'HKDF_SHA256_DEVICE_KEY',
          }),
        );
        return;
      }

      if (
        (pathname === '/api/offline/enqueue' || pathname === '/offline/enqueue') &&
        req.method === 'POST'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const rawType = (body?.['mutationType'] as string | undefined) || 'PROFILE_PREFERENCE';
        const mutationType: OfflineMutationType =
          rawType === 'FINANCIAL_POSTING' ||
          rawType === 'INVENTORY_LOCK' ||
          rawType === 'PROFILE_PREFERENCE'
            ? rawType
            : 'PROFILE_PREFERENCE';

        const queuedItem: QueuedOfflineHlcMutation = {
          mutationId:
            (typeof body?.['mutationId'] === 'string' && body['mutationId']) ||
            `mut_${Date.now()}_${offlineQueue.length + 1}`,
          entityId:
            (typeof body?.['entityId'] === 'string' && body['entityId']) ||
            'ENTITY-OFFLINE-01',
          screenCode: (
            (typeof body?.['screenCode'] === 'string' && body['screenCode']) ||
            'PMS-01'
          ).toUpperCase(),
          hlcTimestamp:
            (typeof body?.['hlcTimestamp'] === 'string' && body['hlcTimestamp']) ||
            `${new Date().toISOString()}-${String(offlineQueue.length + 1).padStart(4, '0')}-EDGE01`,
          mutationType,
          payload:
            typeof body?.['payload'] === 'object' && body['payload'] !== null
              ? (body['payload'] as Record<string, unknown>)
              : {},
          queuedAtIso: new Date().toISOString(),
        };

        offlineQueue.push(queuedItem);
        syncRevision += 1;

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            queuedItem,
            queuedOfflineMutationsCount: offlineQueue.length,
            syncRevision,
          }),
        );
        return;
      }

      if (
        (pathname === '/api/offline/sync-queue' || pathname === '/offline/sync-queue') &&
        req.method === 'POST'
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const rawCloudMutations = Array.isArray(body?.['cloudConcurrentMutations'])
          ? (body['cloudConcurrentMutations'] as Array<Record<string, unknown>>)
          : [];

        const cloudMutations: OfflineMutationContract[] = rawCloudMutations.map((cm, idx) => {
          const rawType = (cm['mutationType'] as string | undefined) || 'PROFILE_PREFERENCE';
          const mutationType: OfflineMutationType =
            rawType === 'FINANCIAL_POSTING' ||
            rawType === 'INVENTORY_LOCK' ||
            rawType === 'PROFILE_PREFERENCE'
              ? rawType
              : 'PROFILE_PREFERENCE';
          return {
            entityId: (cm['entityId'] as string) || `ENTITY-CLOUD-${idx + 1}`,
            hlcTimestamp:
              (cm['hlcTimestamp'] as string) ||
              `${new Date().toISOString()}-${String(idx + 1).padStart(4, '0')}-CLOUD`,
            mutationType,
            payload:
              typeof cm['payload'] === 'object' && cm['payload'] !== null
                ? (cm['payload'] as Record<string, unknown>)
                : {},
          };
        });

        const drainedCount = offlineQueue.length;
        const reconciliation = OfflineDowntimePackEngine.reconcileOfflineMutationsWithHlc(
          offlineQueue,
          cloudMutations,
        );

        const synchronizer = getRouterStateSynchronizer(tenantId);
        // Bump liveStateRevision for reconciled offline mutations
        synchronizer.state.liveStateRevision += Math.max(1, drainedCount);

        for (const [entityId, winningMutations] of reconciliation.mergedByEntity.entries()) {
          for (const mut of winningMutations) {
            if (mut.mutationType === 'FINANCIAL_POSTING') {
              const lineEntry: Record<string, unknown> = {
                postingId: `OFFLINE-POST-${entityId}-${mut.hlcTimestamp}`,
                entityId,
                folioId: (mut.payload['folioId'] as string) || entityId,
                hlcTimestamp: mut.hlcTimestamp,
                ...mut.payload,
              };
              synchronizer.state.livePostedLineItems.push(lineEntry);
              const targetFolio = synchronizer.state.liveFolios.get(
                (mut.payload['folioId'] as string) || entityId,
              );
              if (targetFolio) {
                targetFolio.lineItems.push(lineEntry);
              }
            } else if (mut.mutationType === 'INVENTORY_LOCK') {
              const unitId = (mut.payload['unitId'] as string) || entityId;
              const reservationId =
                (mut.payload['reservationId'] as string) || `RES-EDGE-${entityId}`;
              const existingUnit = synchronizer.state.units.get(unitId);
              if (existingUnit) {
                existingUnit.assignedReservationId = reservationId;
                existingUnit.foOccupancyStatus =
                  (mut.payload['foOccupancyStatus'] as string) || 'RESERVED';
              } else {
                synchronizer.state.units.set(unitId, {
                  unitId,
                  unitNumber: unitId.replace(/^UNIT-[A-Z]+-/, ''),
                  categoryCode: (mut.payload['categoryCode'] as string) || 'STD_ROOM_A',
                  role: 'STANDALONE_UNIT',
                  foOccupancyStatus: (mut.payload['foOccupancyStatus'] as string) || 'RESERVED',
                  hkConditionStatus: 'INSPECTED',
                  lockOffCoupled: false,
                  assignedReservationId: reservationId,
                  isOutOfOrder: false,
                });
              }
              synchronizer.state.liveAllocations.push({
                allocationId: `alloc_offline_${entityId}_${Date.now()}`,
                reservationId,
                targetUnitId: unitId,
                hlcTimestamp: mut.hlcTimestamp,
                ...mut.payload,
              });
            } else {
              // PROFILE_PREFERENCE
              const existingRes = synchronizer.state.liveReservations.get(entityId) ?? {};
              synchronizer.state.liveReservations.set(entityId, {
                ...existingRes,
                reservationId: entityId,
                hlcTimestamp: mut.hlcTimestamp,
                ...mut.payload,
              });
            }
          }
        }

        offlineQueue.length = 0;
        unresolvedConflicts = [...reconciliation.conflictsDetected];
        isWanPartitioned = false;
        wanPartitionStartedAtMs = null;
        syncRevision += 1;

        const seqId = wsSeqCounter++;
        const syncEventPayload = {
          ws_seq_id: seqId,
          mode: 'ONLINE_CLOUD_CONNECTED',
          isWanPartitioned: false,
          drainedCount,
          conflictsDetected: reconciliation.conflictsDetected,
          syncRevision,
          liveStateRevision: synchronizer.liveStateRevision,
          timestamp: new Date().toISOString(),
        };
        publishPortalTenantSse(tenantId, 'god-view-telemetry', 'OFFLINE_QUEUE_SYNCHRONIZED', syncEventPayload);

        const ackedIds = Array.isArray(body?.['queuedMutations'])
          ? (body['queuedMutations'] as Array<Record<string, unknown>>)
              .map((m) => (typeof m?.['mutationId'] === 'string' ? m['mutationId'] : null))
              .filter((id): id is string => Boolean(id))
          : [];
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            mode: 'ONLINE_CLOUD_CONNECTED',
            isWanPartitioned: false,
            drainedCount,
            ackedIds,
            reconciledEntities: Object.fromEntries(reconciliation.mergedByEntity.entries()),
            conflictsDetected: reconciliation.conflictsDetected,
            syncRevision,
            liveStateRevision: synchronizer.liveStateRevision,
          }),
        );
        return;
      }

      // 8D. Live PostgreSQL 17.11 Write-Through Persistence (/api/persistence/*, /api/v1/persistence/*, /persistence/*)
      if (
        pathname.startsWith('/api/persistence/') ||
        pathname.startsWith('/api/v1/persistence/') ||
        pathname.startsWith('/persistence/')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const reqActor = proxyCtx.reqActor;
        const persistSubpath = pathname.startsWith('/api/v1/persistence/')
          ? pathname.slice('/api/v1/persistence/'.length)
          : pathname.startsWith('/api/persistence/')
            ? pathname.slice('/api/persistence/'.length)
            : pathname.slice('/persistence/'.length);

        const body = req.method === 'GET' ? undefined : await parseRequestBody(req);
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          reqActor,
          req.headers['x-tenant-id'],
          (body as Record<string, unknown> | undefined)?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const gwRes = await gateway.handleRpcRequest({
          method: (req.method as 'GET' | 'POST') ?? 'POST',
          path: `/persistence/${persistSubpath}${parsedUrl.search ? parsedUrl.search : ''}`,
          headers: proxyCtx.headers,
          body,
        });

        const seqId = wsSeqCounter++;
        const eventType =
          persistSubpath === 'restore-from-postgres'
            ? 'POSTGRES_STATE_RESTORED'
            : 'POSTGRES_PERSISTENCE_STATUS_CHECKED';
        const persistTenantUuid = sessionTenantUuid;
        if (persistTenantUuid) {
          publishPortalTenantSse(persistTenantUuid, 'god-view-telemetry', eventType, {
            ws_seq_id: seqId,
            persistenceRoute: persistSubpath,
            actorId: reqActor.id,
            result: gwRes.body,
            timestamp: new Date().toISOString(),
          }, undefined, false);
        }

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8E-0. God-View Hardware Device Offline/Stale Heartbeat Alarms (Wave-16 Sprint 06 / O-P0-6)
      if (
        req.method === 'GET' &&
        (pathname === '/api/hardware/alarms' || pathname === '/api/v1/hardware/alarms')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          undefined,
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const staleSecsRaw = Number.parseInt(searchParams.get('staleThresholdSeconds') ?? '90', 10);
        const staleThresholdSeconds =
          Number.isFinite(staleSecsRaw) && staleSecsRaw > 0 ? staleSecsRaw : 90;
        const alarmSnapshot = await getGodViewHardwareDeviceAlarmsAsync(
          pgDriver,
          sessionTenantUuid,
          staleThresholdSeconds,
        );
        if (alarmSnapshot.alarms.length > 0) {
          publishPortalTenantSse(sessionTenantUuid, 'god-view-telemetry', 'HARDWARE_DEVICE_ALARM', {
            type: 'HARDWARE_DEVICE_ALARM',
            ...alarmSnapshot,
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...alarmSnapshot }));
        return;
      }

      // 8E. HIL Hardware Simulators & ElektraWeb Cutover CLI (/api/hardware/*, /api/v1/hardware/*, /hardware/*, /api/cutover/*, /api/v1/cutover/*, /cutover/*)
      if (
        pathname.startsWith('/api/hardware/') ||
        pathname.startsWith('/api/v1/hardware/') ||
        pathname.startsWith('/hardware/') ||
        pathname.startsWith('/api/usb/') ||
        pathname.startsWith('/api/cutover/') ||
        pathname.startsWith('/api/v1/cutover/') ||
        pathname.startsWith('/cutover/')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const reqActor = proxyCtx.reqActor;
        const isCutoverRoute =
          pathname.startsWith('/api/cutover/') ||
          pathname.startsWith('/api/v1/cutover/') ||
          pathname.startsWith('/cutover/');

        const routeDomain = isCutoverRoute ? 'cutover' : 'hardware';
        const subPath = pathname.startsWith(`/api/v1/${routeDomain}/`)
          ? pathname.slice(`/api/v1/${routeDomain}/`.length)
          : pathname.startsWith(`/api/${routeDomain}/`)
            ? pathname.slice(`/api/${routeDomain}/`.length)
            : pathname.startsWith('/api/usb/')
              ? pathname.slice('/api/usb/'.length)
              : pathname.slice(`/${routeDomain}/`.length);

        const body = req.method === 'GET' ? undefined : await parseRequestBody(req);
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          reqActor,
          req.headers['x-tenant-id'],
          (body as Record<string, unknown> | undefined)?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const gwRes = await gateway.handleRequest({
          method: (req.method as 'GET' | 'POST') ?? 'POST',
          path: `/api/v1/${routeDomain}/${subPath}${parsedUrl.search ? parsedUrl.search : ''}`,
          headers: proxyCtx.headers,
          body,
        });

        const seqId = wsSeqCounter++;
        const eventId = `evt_${routeDomain}_${seqId}`;
        const ssePayload = {
          type: 'HARDWARE_OR_CUTOVER_EVENT',
          ws_seq_id: seqId,
          eventId,
          domain: routeDomain,
          route: subPath,
          method: req.method ?? 'POST',
          actorId: reqActor.id,
          status: gwRes.status,
          result: gwRes.body,
          timestamp: new Date().toISOString(),
        };
        const stateMutatedPayload = {
          type: 'STATE_MUTATED',
          ws_seq_id: seqId,
          eventId: `${eventId}_state`,
          domain: routeDomain,
          route: subPath,
          method: req.method ?? 'POST',
          actorId: reqActor.id,
          status: gwRes.status,
          result: gwRes.body,
          timestamp: new Date().toISOString(),
        };

        const hwTenantUuid = sessionTenantUuid;
        const targetTopics = [
          'god-view-telemetry',
          'all',
          'queue-room-kale-kilit',
          'folio-ledger',
        ];
        if (hwTenantUuid) {
          for (const t of targetTopics) {
            publishPortalTenantSse(
              hwTenantUuid,
              t,
              'HARDWARE_OR_CUTOVER_EVENT',
              ssePayload,
              t === 'god-view-telemetry' ? eventId : undefined,
              false,
            );
            publishPortalTenantSse(
              hwTenantUuid,
              t,
              'STATE_MUTATED',
              stateMutatedPayload,
              t === 'god-view-telemetry' ? `${eventId}_state` : undefined,
              false,
            );
          }

          for (const client of sseClients) {
            if (client.tenantUuid === hwTenantUuid && !targetTopics.includes(client.rawTopic)) {
              try {
                client.res.write(
                  gateway.sseHub.formatSseFrame({
                    id: eventId,
                    event: 'HARDWARE_OR_CUTOVER_EVENT',
                    data: ssePayload,
                  }),
                );
                client.res.write(
                  gateway.sseHub.formatSseFrame({
                    id: `${eventId}_state`,
                    event: 'STATE_MUTATED',
                    data: stateMutatedPayload,
                  }),
                );
              } catch {
                sseClients.delete(client);
              }
            }
          }
        }

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        const responseBody =
          gwRes.status === 200 &&
          subPath === 'gmp3-settle-check' &&
          typeof gwRes.body === 'object' &&
          gwRes.body !== null &&
          !('success' in (gwRes.body as Record<string, unknown>))
            ? { success: true, ...(gwRes.body as Record<string, unknown>) }
            : gwRes.body;
        res.end(JSON.stringify(responseBody));
        return;
      }

      // 8E2. Transactional Outbox Connector Dispatcher (/api/outbox/*, /api/v1/outbox/*, /outbox/*)
      if (
        pathname.startsWith('/api/outbox/') ||
        pathname.startsWith('/api/v1/outbox/') ||
        pathname.startsWith('/outbox/')
      ) {
        // HttpKbsSoapTransmitter retired in Wave-16 Sprint 03 (O-P2-8)
        // Wire connectors (KBS / Logo / OTA) are invoked inside EdgeHttpRpcGateway.handleOutboxRoute.
        void HttpLogoRestApiClient;
        void pushGlMahsupVoucher;
        void HttpSanTsgTourVisioAndOtaClient;
        void encodeGmp3BinaryTlvFrame;
        void computeCrc16Ccitt;
        void buildDesfireEv3ApduSequence;
        void computeIso14443Crc32;

        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const reqActor = proxyCtx.reqActor;
        const outboxSubpath = pathname.startsWith('/api/v1/outbox/')
          ? pathname.slice('/api/v1/outbox/'.length)
          : pathname.startsWith('/api/outbox/')
            ? pathname.slice('/api/outbox/'.length)
            : pathname.slice('/outbox/'.length);

        const body = req.method === 'GET' ? undefined : await parseRequestBody(req);
        const sessionTenantUuid = resolvePortalSessionTenant(
          res,
          reqActor,
          req.headers['x-tenant-id'],
          (body as Record<string, unknown> | undefined)?.['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!sessionTenantUuid) return;
        const gwRes = await gateway.handleRequest({
          method: (req.method as 'GET' | 'POST') ?? 'POST',
          path: `/api/outbox/${outboxSubpath}${parsedUrl.search ? parsedUrl.search : ''}`,
          headers: proxyCtx.headers,
          body,
        });

        const seqId = wsSeqCounter++;
        const ssePayload = {
          ws_seq_id: seqId,
          route: outboxSubpath,
          actorId: reqActor.id,
          status: gwRes.status,
          result: gwRes.body,
          timestamp: new Date().toISOString(),
        };
        const outboxTenantUuid = sessionTenantUuid;
        if (outboxTenantUuid) {
          publishPortalTenantSse(outboxTenantUuid, 'god-view-telemetry', 'OUTBOX_PENDING_DISPATCHED', ssePayload);
        }

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8F. PMS Workstation Convenience Endpoints (/api/pms/*, /api/v1/pms/*, /pms/*)
      // Wave-5 Sprint 06: All lifecycle & tape-chart routes write/read directly against live PostgreSQL.
      if (
        pathname.startsWith('/api/pms/') ||
        pathname.startsWith('/api/v1/pms/') ||
        pathname.startsWith('/pms/')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const reqActor = proxyCtx.reqActor;
        const pmsSubpath = pathname.startsWith('/api/v1/pms/')
          ? pathname.slice('/api/v1/pms/'.length)
          : pathname.startsWith('/api/pms/')
            ? pathname.slice('/api/pms/'.length)
            : pathname.slice('/pms/'.length);

        const body = (req.method === 'GET' ? {} : await parseRequestBody(req)) as Record<string, unknown>;

        const decommissionedLegacyPmsFolioRoutes = new Set([
          'folio-settle-payment',
          'folio-void-rebate',
        ]);
        if (decommissionedLegacyPmsFolioRoutes.has(pmsSubpath)) {
          res.writeHead(410, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'GONE_USE_CORE_PMS',
              message: `Legacy RAM route /api/pms/${pmsSubpath} is decommissioned. Use PostgreSQL-backed /api/core-pms/folio/* endpoints.`,
            }),
          );
          return;
        }

        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const pmsTenantUuid = tenantId;
        const resRepo = getReservationLifecycleRepo();

        const resolveReservationUuid = async (rawIdOrPnr: string): Promise<string> => {
          const cleaned = rawIdOrPnr.trim();
          if (!cleaned) throw new Error('RESERVATION_ID_REQUIRED');
          if (uuidRe.test(cleaned)) return cleaned;
          const found = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
            const r = await client.query<{ reservation_id: string }>(
              `SELECT reservation_id::text
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid AND UPPER(pnr_code) = UPPER($2)
                LIMIT 1`,
              [pmsTenantUuid, cleaned],
            );
            return r.rows[0]?.reservation_id ?? null;
          });
          if (!found) throw new Error(`RESERVATION_NOT_FOUND: ${cleaned}`);
          return found;
        };

        const resolveUnitUuid = async (rawUnitIdOrNo: string): Promise<string> => {
          const cleaned = rawUnitIdOrNo.trim().replace(/^UNIT-[A-Z0-9]+-/i, '').replace(/^ROOM-/i, '');
          if (!cleaned) throw new Error('TARGET_UNIT_ID_REQUIRED');
          if (uuidRe.test(rawUnitIdOrNo.trim())) return rawUnitIdOrNo.trim();
          const found = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
            const u = await client.query<{ unit_id: string }>(
              `SELECT unit_id::text
                 FROM public.physical_unit
                WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
                LIMIT 1`,
              [pmsTenantUuid, cleaned],
            );
            return u.rows[0]?.unit_id ?? null;
          });
          if (!found) throw new Error(`UNIT_NOT_FOUND: ${rawUnitIdOrNo}`);
          return found;
        };

        let gwRes: { status: number; headers: Record<string, string>; body: unknown } | null = null;

        try {
          if (req.method === 'GET' && pmsSubpath === 'reservations') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_RESERVATION_READ', 'FO_CHECKIN_EXECUTE'])) return;
            const rows = await resRepo.listReservations(tenantId);
            gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, rows } };
          } else if (req.method === 'POST' && pmsSubpath === 'reservations') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_CHECKIN_EXECUTE', 'FO_RESERVATION_CREATE'])) return;
            const fullName = String(body['guestName'] ?? '').trim();
            const guestFirstName = String(body['guestFirstName'] ?? (fullName.split(' ')[0] || 'Guest')).trim();
            const guestLastName = String(body['guestLastName'] ?? (fullName.split(' ').slice(1).join(' ') || 'Guest')).trim();
            const created = await resRepo.createReservation(tenantId, {
              pnrCode: body['pnrCode'] ? String(body['pnrCode']) : undefined,
              guest: {
                firstName: guestFirstName,
                lastName: guestLastName,
                citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : 'TR',
                tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
                gender: body['gender'] ? normalizeKbsGender(String(body['gender'])) : null,
                fatherName: body['fatherName'] ? String(body['fatherName']) : null,
                motherName: body['motherName'] ? String(body['motherName']) : null,
                mobilePhoneE164: body['guestPhone'] ? String(body['guestPhone']) : null,
                emailAddress: body['guestEmail'] ? String(body['guestEmail']) : null,
                birthDate: body['guestBirthDate'] ? String(body['guestBirthDate']) : null,
              },
              unitId: body['unitId'] ? String(body['unitId']) : null,
              unitNumber: body['unitNumber']
                ? String(body['unitNumber'])
                : body['selectedUnitNumber']
                  ? String(body['selectedUnitNumber'])
                  : null,
              channelSourceCode: body['channelSourceCode'] ? String(body['channelSourceCode']) : 'DIRECT_PMS',
              arrivalDate: String(body['arrivalDate'] ?? body['checkInDate'] ?? ''),
              departureDate: String(body['departureDate'] ?? body['checkOutDate'] ?? ''),
              adultCount: Math.max(1, Math.trunc(Number(body['adultCount'] ?? body['adults'] ?? 2) || 2)),
              boardBasisCode: String(body['boardBasisCode'] ?? body['boardBasis'] ?? 'BB').trim().toUpperCase() || 'BB',
              agreedTotalTry: body['agreedTotalTry'] !== undefined ? Number(body['agreedTotalTry']) : undefined,
              specialRequests: body['specialRequests'] ? String(body['specialRequests']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            gwRes = {
              status: 201,
              headers: {},
              body: {
                ok: true,
                persistedToPostgres: true,
                reservation: created,
                reservationId: created.reservation_id,
                pnrCode: created.pnr_code,
              },
            };
          } else if (
            req.method === 'POST' &&
            (pmsSubpath === 'check-in' || pmsSubpath === 'check-out' || pmsSubpath === 'cancel')
          ) {
            const requiredPerm =
              pmsSubpath === 'check-in'
                ? 'FO_CHECKIN_EXECUTE'
                : pmsSubpath === 'check-out'
                  ? 'FO_CHECKOUT_EXECUTE'
                  : 'FO_RESERVATION_CANCEL';
            if (!enforcePortalAbacAny(res, reqActor, [requiredPerm])) {
              return;
            }
            const wantsDirtyOverride =
              body['overrideDirtyCheckIn'] === true || body['overrideDirtyCheckIn'] === 'true';
            const wantsOpenBalanceOverride =
              body['allowOpenBalance'] === true || body['allowOpenBalance'] === 'true';
            const wantsPenaltyOverride =
              pmsSubpath === 'cancel' &&
              body['cancellationPenaltyTry'] !== undefined &&
              body['cancellationPenaltyTry'] !== null &&
              String(body['cancellationPenaltyTry']).trim() !== '';

            if (
              (wantsDirtyOverride || wantsOpenBalanceOverride || wantsPenaltyOverride) &&
              !isSupervisorOrHasDualApproval(reqActor, body, req)
            ) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SUPERVISOR_OVERRIDE_REQUIRED',
                  message:
                    'allowOpenBalance, overrideDirtyCheckIn, and cancellationPenaltyTry overrides require supervisor clearance or verified dual-control supervisor approval.',
                }),
              );
              return;
            }
            const rawResKey = String(body['reservationId'] ?? body['pnrCode'] ?? body['id'] ?? '').trim();
            const resUuid = await resolveReservationUuid(rawResKey);
            const nextStatus =
              pmsSubpath === 'check-in'
                ? 'CHECKED_IN'
                : pmsSubpath === 'check-out'
                  ? 'CHECKED_OUT'
                  : 'CANCELLED';
            const updated = await resRepo.transitionReservationStatus(tenantId, resUuid, nextStatus, {
              tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : undefined,
              citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : undefined,
              birthDate: body['birthDate'] ? String(body['birthDate']) : undefined,
              gender: body['gender'] ? normalizeKbsGender(String(body['gender'])) ?? undefined : undefined,
              fatherName: body['fatherName'] ? String(body['fatherName']) : undefined,
              motherName: body['motherName'] ? String(body['motherName']) : undefined,
              overrideDirtyCheckIn: wantsDirtyOverride,
              allowOpenBalance: wantsOpenBalanceOverride,
              cancellationReason: body['reason'] ? String(body['reason']) : body['cancellationReason'] ? String(body['cancellationReason']) : undefined,
              cancellationPenaltyTry: wantsPenaltyOverride ? Number(body['cancellationPenaltyTry']) : undefined,
              actorUserId: reqActor.id,
            });
            // Wave-15 Sprint 04 (O-P1-8): Non-blocking inline KBS dispatch immediately after check-in/check-out commit
            if (pmsSubpath === 'check-in' || pmsSubpath === 'check-out') {
              const inlineSandbox =
                process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true' &&
                process.env['NODE_ENV']?.trim().toLowerCase() !== 'production';
              void getExternalIntegrationHubRepo()
                .dispatchStatutoryOutboxBatch(tenantId, {
                  sandboxMode: inlineSandbox,
                  limit: 10,
                  deadlineAtMs: Date.now() + 8_000,
                })
                .catch(() => undefined);
            }
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            gwRes = {
              status: 200,
              headers: {},
              body: { ok: true, persistedToPostgres: true, status: nextStatus, reservation: updated },
            };
          } else if (req.method === 'POST' && pmsSubpath === 'no-show') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_CHECKIN_EXECUTE', 'NA_BATCH_EXECUTE'])) return;
            const rawResKey = String(body['reservationId'] ?? body['pnrCode'] ?? '').trim();
            if (rawResKey) {
              const resUuid = await resolveReservationUuid(rawResKey);
              const updated = await resRepo.transitionReservationStatus(tenantId, resUuid, 'NO_SHOW', {
                cancellationReason: body['reason'] ? String(body['reason']) : 'NO_SHOW',
                actorUserId: reqActor.id,
              });
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              gwRes = {
                status: 200,
                headers: {},
                body: { ok: true, persistedToPostgres: true, status: 'NO_SHOW', reservation: updated },
              };
            } else {
              const bizDate = String(body['businessDate'] ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
              const batchResult = await resRepo.processNoShowBatch(tenantId, bizDate);
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              gwRes = {
                status: 200,
                headers: {},
                body: { ok: true, persistedToPostgres: true, ...batchResult },
              };
            }
          } else if (req.method === 'POST' && (pmsSubpath === 'room-move' || pmsSubpath === 'tape-chart-move')) {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_CHECKIN_EXECUTE', 'FO_RESERVATION_CREATE'])) return;
            const rawResKey = String(body['reservationId'] ?? body['pnrCode'] ?? body['resId'] ?? '').trim();
            const rawTargetUnit = String(
              body['targetUnitId'] ?? body['targetUnitNumber'] ?? body['unitNumber'] ?? body['toUnitId'] ?? '',
            ).trim();
            const resUuid = await resolveReservationUuid(rawResKey);
            const targetUnitUuid = await resolveUnitUuid(rawTargetUnit);
            const moveResult = await resRepo.moveRoomAtomic(tenantId, resUuid, targetUnitUuid, {
              reason: body['reason'] ? String(body['reason']) : undefined,
              recalculateRate: body['recalculateRate'] === true || body['recalculateRate'] === 'true',
              actorUserId: reqActor.id,
            });
            // Wave-15 Sprint 04 (O-P1-8): Non-blocking inline KBS dispatch immediately after room-move commit
            {
              const inlineSandbox =
                process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true' &&
                process.env['NODE_ENV']?.trim().toLowerCase() !== 'production';
              void getExternalIntegrationHubRepo()
                .dispatchStatutoryOutboxBatch(tenantId, {
                  sandboxMode: inlineSandbox,
                  limit: 10,
                  deadlineAtMs: Date.now() + 8_000,
                })
                .catch(() => undefined);
            }
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            gwRes = {
              status: 200,
              headers: {},
              body: { ok: true, persistedToPostgres: true, ...moveResult },
            };
          } else if (req.method === 'GET' && (pmsSubpath === 'tape-chart-grid' || pmsSubpath === 'tape-chart-window')) {
            const startDateParam = (searchParams.get('startDate') || new Date().toISOString().slice(0, 10)).slice(0, 10);
            const daysCount = Math.min(31, Math.max(1, parseInt(searchParams.get('days') || '10', 10) || 10));
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const nowUtc = new Date();
            const defaultYear = nowUtc.getUTCFullYear();
            const defaultMonth = nowUtc.getUTCMonth() + 1;
            const defaultDay = nowUtc.getUTCDate();
            const shiftIso = (iso: string, delta: number): string => {
              const parts = iso.split('-');
              const y = parseInt(parts[0] || String(defaultYear), 10) || defaultYear;
              const m = (parseInt(parts[1] || String(defaultMonth), 10) || defaultMonth) - 1;
              const d = parseInt(parts[2] || String(defaultDay), 10) || defaultDay;
              const dt = new Date(Date.UTC(y, m, d) + delta * 86400000);
              return `${String(dt.getUTCFullYear())}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
            };
            const diffDays = (startIso: string, endIso: string): number => {
              const sP = startIso.split('-');
              const eP = endIso.split('-');
              const sMs = Date.UTC(
                parseInt(sP[0] || String(defaultYear), 10) || defaultYear,
                (parseInt(sP[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                parseInt(sP[2] || String(defaultDay), 10) || defaultDay,
              );
              const eMs = Date.UTC(
                parseInt(eP[0] || String(defaultYear), 10) || defaultYear,
                (parseInt(eP[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                parseInt(eP[2] || String(defaultDay), 10) || defaultDay,
              );
              return Math.trunc((eMs - sMs) / 86400000);
            };
            const endDateExclusive = shiftIso(startDateParam, daysCount);
            const endDate = shiftIso(startDateParam, daysCount - 1);
            const dateColumns = Array.from({ length: daysCount }, (_, idx) => {
              const iso = shiftIso(startDateParam, idx);
              const p = iso.split('-');
              const dt = new Date(
                Date.UTC(
                  parseInt(p[0] || String(defaultYear), 10) || defaultYear,
                  (parseInt(p[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                  parseInt(p[2] || String(defaultDay), 10) || defaultDay,
                ),
              );
              const label = `${months[dt.getUTCMonth()] ?? 'Jan'} ${String(dt.getUTCDate()).padStart(2, '0')} ${weekdays[dt.getUTCDay()] ?? 'Mon'}`;
              return { date: iso, label, occPct: '0%' };
            });

            const pgGridData = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
              const [unitsRes, bookingsRes] = await Promise.all([
                client.query<{
                  unit_id: string;
                  unit_number: string;
                  fo_occupancy_status: string;
                  hk_condition_status: string;
                }>(
                  `SELECT unit_id::text, unit_number, fo_occupancy_status, hk_condition_status
                     FROM public.physical_unit
                    WHERE tenant_id = $1::uuid
                    ORDER BY unit_number ASC`,
                  [pmsTenantUuid],
                ),
                client.query<{
                  reservation_id: string;
                  pnr_code: string;
                  assigned_unit_id: string;
                  unit_number: string;
                  guest_name: string;
                  arrival_date: string;
                  departure_date: string;
                  reservation_status: string;
                  adult_count: number;
                  agreed_total_try: string;
                  segment_id: string | null;
                  segment_nightly_rate_try: string | null;
                }>(
                  `SELECT rm.reservation_id::text,
                          rm.pnr_code,
                          COALESCE(seg.unit_id, rm.assigned_unit_id)::text AS assigned_unit_id,
                          pu.unit_number,
                          TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
                          TO_CHAR(COALESCE(seg.segment_start, rm.arrival_date), 'YYYY-MM-DD') AS arrival_date,
                          TO_CHAR(COALESCE(seg.segment_end, rm.departure_date), 'YYYY-MM-DD') AS departure_date,
                          rm.reservation_status,
                          COALESCE(rm.adult_count, 2)::int AS adult_count,
                          COALESCE(rm.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                          seg.segment_id::text AS segment_id,
                          seg.nightly_rate_try::numeric(18,2)::text AS segment_nightly_rate_try
                     FROM public.reservation_master rm
                     LEFT JOIN public.reservation_stay_segment seg
                       ON seg.tenant_id = rm.tenant_id
                      AND seg.reservation_id = rm.reservation_id
                      AND seg.segment_end > seg.segment_start
                     INNER JOIN public.physical_unit pu ON pu.unit_id = COALESCE(seg.unit_id, rm.assigned_unit_id)
                     LEFT JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
                    WHERE rm.tenant_id = $1::uuid
                      AND COALESCE(seg.unit_id, rm.assigned_unit_id) IS NOT NULL
                      AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
                      AND COALESCE(seg.segment_end, rm.departure_date) > $2::date
                      AND COALESCE(seg.segment_start, rm.arrival_date) < $3::date
                    ORDER BY pu.unit_number ASC, COALESCE(seg.segment_start, rm.arrival_date) ASC`,
                  [pmsTenantUuid, startDateParam, endDateExclusive],
                ),
              ]);
              return { units: unitsRes.rows, bookings: bookingsRes.rows };
            });

            const sellableUnits = pgGridData.units.filter(
              (u) => u.fo_occupancy_status !== 'OUT_OF_ORDER' && u.hk_condition_status !== 'OUT_OF_ORDER',
            );
            const totalSellable = Math.max(1, sellableUnits.length);
            for (const col of dateColumns) {
              const occupiedOnDay = sellableUnits.filter((u) =>
                pgGridData.bookings.some(
                  (b) => b.assigned_unit_id === u.unit_id && b.arrival_date <= col.date && b.departure_date > col.date,
                ),
              ).length;
              col.occPct = `${Math.min(100, Math.round((occupiedOnDay / totalSellable) * 100))}%`;
            }
            const rows = pgGridData.units.map((u) => ({
              unitId: u.unit_id,
              unitCode: u.unit_number,
              bookings: pgGridData.bookings
                .filter((b) => b.assigned_unit_id === u.unit_id)
                .map((b) => {
                  const effStart = b.arrival_date > startDateParam ? b.arrival_date : startDateParam;
                  const effEnd = b.departure_date < endDateExclusive ? b.departure_date : endDateExclusive;
                  const startCol = b.arrival_date <= startDateParam ? 0 : diffDays(startDateParam, effStart);
                  const spanCols = Math.max(1, diffDays(effStart, effEnd));
                  const st = String(b.reservation_status || 'CONFIRMED').toUpperCase();
                  return {
                    unitCode: u.unit_number,
                    resId: b.reservation_id,
                    pnrCode: b.pnr_code,
                    ...(b.segment_id ? { segmentId: b.segment_id } : {}),
                    ...(b.segment_nightly_rate_try ? { segmentNightlyRateTry: b.segment_nightly_rate_try } : {}),
                    guestName: b.guest_name || 'Registered Guest',
                    checkInDate: b.arrival_date,
                    checkOutDate: b.departure_date,
                    statusClass: st === 'CHECKED_IN' ? 'status-checked-in' : 'status-confirmed',
                    barLabel: `${b.guest_name || 'Registered Guest'} · ${b.pnr_code}`,
                    metaLabel: `${b.adult_count}A · ${st} · ${b.agreed_total_try} TRY`,
                    startCol,
                    spanCols,
                  };
                }),
            }));
            gwRes = {
              status: 200,
              headers: {},
              body: { ok: true, persistedToPostgres: true, startDate: startDateParam, endDate, dateColumns, rows },
            };
          } else if (req.method === 'POST' && pmsSubpath === 'look-to-book-quote') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_RESERVATION_READ', 'RMS_DOMAIN_READ'])) return;
            const checkInDate = String(body['checkInDate'] ?? body['arrivalDate'] ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
            const checkOutDate = String(
              body['checkOutDate'] ??
                body['departureDate'] ??
                new Date(Date.parse(`${checkInDate}T00:00:00Z`) + 2 * 86400_000).toISOString().slice(0, 10),
            ).slice(0, 10);
            const adultCount = Math.max(1, Math.trunc(Number(body['adults'] ?? body['adultCount'] ?? 2) || 2));
            const childAgesMonths = Array.isArray(body['childAgesMonths'])
              ? (body['childAgesMonths'] as unknown[]).map((m) => Math.max(0, Math.trunc(Number(m) || 0)))
              : [];
            const boardBasisCode = String(body['boardBasisCode'] ?? body['boardBasis'] ?? 'BB').trim().toUpperCase() || 'BB';
            const rawCat = String(body['categoryId'] ?? body['roomCategory'] ?? '').trim();
            const rawPlan = String(body['ratePlanId'] ?? body['ratePlanCode'] ?? '').trim();

            const meta = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
              const catRes = await client.query<{ category_id: string }>(
                uuidRe.test(rawCat)
                  ? `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid AND category_id = $2::uuid LIMIT 1`
                  : `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid ORDER BY ($2 <> '' AND UPPER(category_code) = UPPER($2)) DESC LIMIT 1`,
                [pmsTenantUuid, rawCat],
              );
              const rpRes = await client.query<{ rate_plan_id: string }>(
                uuidRe.test(rawPlan)
                  ? `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND rate_plan_id = $2::uuid LIMIT 1`
                  : `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid ORDER BY ($2 <> '' AND UPPER(rate_plan_code) = UPPER($2)) DESC LIMIT 1`,
                [pmsTenantUuid, rawPlan],
              );
              const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(
                client,
                pmsTenantUuid,
                checkInDate,
                true,
              );
              return {
                categoryId: catRes.rows[0]?.category_id ?? '',
                ratePlanId: rpRes.rows[0]?.rate_plan_id ?? '',
                kdvPct,
                konaklamaPct,
              };
            });
            if (!meta.categoryId || !meta.ratePlanId) {
              gwRes = {
                status: 422,
                headers: {},
                body: { ok: false, error: 'CATEGORY_OR_RATE_PLAN_NOT_FOUND' },
              };
            } else {
              const quote = await getRmsRateCalendarRepo().quoteStayPricing(tenantId, {
                categoryId: meta.categoryId,
                ratePlanId: meta.ratePlanId,
                arrivalDate: checkInDate,
                departureDate: checkOutDate,
                adultCount,
                childAgesMonths,
                boardBasisCode,
                overrideRestrictions: body['overrideRestrictions'] === true,
                allowUnconfiguredDates: body['allowUnconfiguredDates'] === true,
              });
              if (!quote.ok) {
                gwRes = {
                  status: 422,
                  headers: {},
                  body: { ok: false, error: quote.errorCode ?? 'QUOTE_FAILED', message: quote.message },
                };
              } else {
                let adultRoomTotal = Money.zero('TRY');
                let boardSuppTotal = Money.zero('TRY');
                let childSuppTotal = Money.zero('TRY');
                for (const item of quote.agreedNightlyBreakdownJsonb) {
                  adultRoomTotal = adultRoomTotal.add(Money.from(item.adultRoomTry, 'TRY'));
                  boardSuppTotal = boardSuppTotal.add(Money.from(item.boardSupplementTry, 'TRY'));
                  childSuppTotal = childSuppTotal.add(Money.from(item.childSupplementTry, 'TRY'));
                }
                const waterfall = computeEightStepHospitalityWaterfall({
                  baseContractRate: adultRoomTotal.add(boardSuppTotal),
                  childSupplements: childSuppTotal.toKurus() > 0n ? [childSuppTotal] : [],
                  stayDate: checkInDate,
                  kdvRate: new Decimal(meta.kdvPct).dividedBy(100),
                  kvRateOverride: new Decimal(meta.konaklamaPct).dividedBy(100),
                });
                let reservation: unknown = undefined;
                if (body['confirmReservation'] === true || body['action'] === 'CONFIRM_RESERVATION') {
                  const fullName = String(body['guestName'] ?? 'LookToBook Guest').trim();
                  const firstName = String(body['guestFirstName'] ?? (fullName.split(' ')[0] || 'Guest')).trim();
                  const lastName = String(body['guestLastName'] ?? (fullName.split(' ').slice(1).join(' ') || 'Guest')).trim();
                  reservation = await resRepo.createReservation(tenantId, {
                    guest: {
                      firstName,
                      lastName,
                      citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : 'TR',
                      tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
                      mobilePhoneE164: body['guestPhone'] ? String(body['guestPhone']) : null,
                      emailAddress: body['guestEmail'] ? String(body['guestEmail']) : null,
                    },
                    categoryId: meta.categoryId,
                    ratePlanId: meta.ratePlanId,
                    arrivalDate: checkInDate,
                    departureDate: checkOutDate,
                    adultCount,
                    childAgesMonths,
                    boardBasisCode,
                    agreedTotalTry: Number(waterfall.step8GrossFolioTotal.amount.toFixed(2)),
                    channelSourceCode: 'LOOK_TO_BOOK',
                  });
                  await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                }
                gwRes = {
                  status: 200,
                  headers: {},
                  body: {
                    ok: true,
                    persistedToPostgres: true,
                    quote,
                    nights: quote.nights,
                    categoryId: meta.categoryId,
                    ratePlanId: meta.ratePlanId,
                    totalAmountTry: waterfall.step8GrossFolioTotal.amount.toFixed(2),
                    netBaseTry: waterfall.step5NetAccommodationBase.amount.toFixed(2),
                    kdvAmountTry: waterfall.step7Kdv.amount.toFixed(2),
                    konaklamaVergisiTry: waterfall.step6KonaklamaVergisi.amount.toFixed(2),
                    reservation,
                  },
                };
              }
            }
          } else if (req.method === 'POST' && pmsSubpath === 'group-rooming-import') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_CHECKIN_EXECUTE', 'FO_RESERVATION_READ'])) return;
            const rawRows = Array.isArray(body['rows'])
              ? (body['rows'] as Array<Record<string, unknown>>)
              : Array.isArray(body['roomingRows'])
                ? (body['roomingRows'] as Array<Record<string, unknown>>)
                : [];
            if (rawRows.length === 0) {
              gwRes = { status: 400, headers: {}, body: { ok: false, error: 'ROOMING_LIST_EMPTY' } };
            } else {
              let groupId = String(body['groupId'] ?? '').trim();
              const groupCode = String(body['groupCode'] ?? `GRP-${Date.now().toString().slice(-6)}`).trim();
              const arrivalDate = String(body['arrivalDate'] ?? rawRows[0]?.['checkInDate'] ?? rawRows[0]?.['arrivalDate'] ?? '').slice(0, 10);
              const departureDate = String(body['departureDate'] ?? rawRows[0]?.['checkOutDate'] ?? rawRows[0]?.['departureDate'] ?? '').slice(0, 10);
              if (!uuidRe.test(groupId)) {
                const requestedOrganizerCariId =
                  typeof body['organizerCariId'] === 'string' ? body['organizerCariId'].trim() : '';
                const requestedAgencyCode =
                  typeof body['agencyCode'] === 'string' && body['agencyCode'].trim()
                    ? body['agencyCode'].trim()
                    : typeof body['logoArpCode'] === 'string' && body['logoArpCode'].trim()
                      ? body['logoArpCode'].trim()
                      : '';
                const requestedAgencyName =
                  typeof body['agencyName'] === 'string' ? body['agencyName'].trim() : '';

                const resolvedGroup = await getSharedPostgresPoolDriver().withTenantTransaction(
                  pmsTenantUuid,
                  async (client) => {
                    const existing = await client.query<{ group_id: string }>(
                      `SELECT group_id::text FROM public.group_block_master WHERE tenant_id = $1::uuid AND UPPER(group_code) = UPPER($2) LIMIT 1`,
                      [pmsTenantUuid, groupCode],
                    );
                    if (existing.rows[0]?.group_id) {
                      return { groupId: existing.rows[0].group_id, cariId: '', missingCari: false };
                    }

                    let cariId = '';
                    if (requestedOrganizerCariId) {
                      if (uuidRe.test(requestedOrganizerCariId)) {
                        const byId = await client.query<{ cari_id: string }>(
                          `SELECT cari_id::text FROM public.b2b_cari_account WHERE tenant_id = $1::uuid AND cari_id = $2::uuid LIMIT 1`,
                          [pmsTenantUuid, requestedOrganizerCariId],
                        );
                        cariId = byId.rows[0]?.cari_id ?? '';
                      }
                    } else if (requestedAgencyCode || requestedAgencyName) {
                      const lookupKey = requestedAgencyCode || requestedAgencyName;
                      const byCodeOrName = await client.query<{ cari_id: string }>(
                        `SELECT cari_id::text
                           FROM public.b2b_cari_account
                          WHERE tenant_id = $1::uuid
                            AND (UPPER(logo_arp_code) = UPPER($2) OR UPPER(legal_title) = UPPER($2))
                          LIMIT 1`,
                        [pmsTenantUuid, lookupKey],
                      );
                      cariId = byCodeOrName.rows[0]?.cari_id ?? '';
                    } else {
                      const anyCari = await client.query<{ cari_id: string }>(
                        `SELECT cari_id::text FROM public.b2b_cari_account WHERE tenant_id = $1::uuid LIMIT 1`,
                        [pmsTenantUuid],
                      );
                      cariId = anyCari.rows[0]?.cari_id ?? '';
                    }

                    if (!cariId) {
                      return { groupId: '', cariId: '', missingCari: true };
                    }
                    return { groupId: '', cariId, missingCari: false };
                  },
                );

                if (resolvedGroup.missingCari) {
                  gwRes = {
                    status: 422,
                    headers: {},
                    body: {
                      ok: false,
                      error: 'B2B_CARI_ACCOUNT_NOT_FOUND',
                      message:
                        'Referenced B2B agency / cari account does not exist in PostgreSQL. Configure the agency in b2b_cari_account before importing a group rooming list.',
                    },
                  };
                } else if (resolvedGroup.groupId) {
                  groupId = resolvedGroup.groupId;
                } else {
                  const grp = await resRepo.createGroupBlockWithMasterFolio(tenantId, {
                    groupCode,
                    groupName: String(body['groupName'] ?? body['agencyName'] ?? groupCode),
                    organizerCariId: resolvedGroup.cariId,
                    arrivalDate,
                    departureDate,
                  });
                  groupId = grp.group_id;
                }
              }
              if (!gwRes) {
                const entries = rawRows.map((row) => {
                  const fullName = String(row['guestName'] ?? 'Group Guest').trim();
                  const firstName = String(row['guestFirstName'] ?? (fullName.split(' ')[0] || 'Group')).trim();
                  const lastName = String(row['guestLastName'] ?? (fullName.split(' ').slice(1).join(' ') || 'Guest')).trim();
                  const arrVal = row['checkInDate'] ? String(row['checkInDate']) : row['arrivalDate'] ? String(row['arrivalDate']) : undefined;
                  const depVal = row['checkOutDate'] ? String(row['checkOutDate']) : row['departureDate'] ? String(row['departureDate']) : undefined;
                  const totalVal = row['agreedTotalTry'] !== undefined ? Number(row['agreedTotalTry']) : row['rateTry'] !== undefined ? Number(row['rateTry']) : undefined;
                  return {
                    guest: {
                      firstName,
                      lastName,
                      citizenshipCountry: row['citizenshipCountry'] ? String(row['citizenshipCountry']) : 'TR',
                      tcknOrPassport: row['tcknOrPassport'] ? String(row['tcknOrPassport']) : null,
                    },
                    unitId: row['unitId'] ? String(row['unitId']) : null,
                    unitNumber: row['unitNumber'] ? String(row['unitNumber']) : null,
                    ...(arrVal !== undefined ? { arrivalDate: arrVal } : {}),
                    ...(depVal !== undefined ? { departureDate: depVal } : {}),
                    boardBasisCode: row['boardBasisCode'] ? String(row['boardBasisCode']) : row['boardCode'] ? String(row['boardCode']) : 'BB',
                    ...(totalVal !== undefined ? { agreedTotalTry: totalVal } : {}),
                  };
                });
                const imported = await resRepo.importGroupRoomingList(tenantId, groupId, entries);
                await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                gwRes = {
                  status: 201,
                  headers: {},
                  body: { ok: true, persistedToPostgres: true, ...imported },
                };
              }
            }
          } else if (req.method === 'POST' && pmsSubpath === 'night-audit-action') {
            if (!enforcePortalAbacAny(res, reqActor, ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST'])) return;
            const actionType = String(body['actionType'] ?? 'EXECUTE_EOD_ROLLOVER').toUpperCase();
            const folioRepo = getCoreFolioNightAuditRepo();
            if (actionType === 'EXECUTE_EOD_ROLLOVER') {
              const forceRollover = body['forceRollover'] === true || body['forceRollover'] === 'true';
              const forceOverrideBlockers =
                body['forceOverride'] === true || body['forceOverrideBlockers'] === true;
              const overrideReason = String(body['overrideReason'] ?? body['reason'] ?? '').trim();
              let rolloverActorId = reqActor.id;
              if (forceRollover || forceOverrideBlockers) {
                if (!overrideReason) {
                  res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED',
                      message: 'Forced Night Audit rollover requires a non-empty overrideReason.',
                    }),
                  );
                  return;
                }
                const supervisorPin = String(body['supervisorPin'] ?? body['pinCode'] ?? '').trim();
                const supervisorActorId = String(body['supervisorActorId'] ?? reqActor.id).trim();
                const pinCheck = await verifyPortalPosSupervisorPinAsync(
                  getSharedPostgresPoolDriver(),
                  pmsTenantUuid,
                  supervisorPin,
                  supervisorActorId,
                );
                if (!pinCheck.authorized || !pinCheck.verifiedActorId) {
                  res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'SUPERVISOR_PIN_REQUIRED',
                      message: 'Forced Night Audit rollover requires live Supervisor PIN verification.',
                    }),
                  );
                  return;
                }
                rolloverActorId = pinCheck.verifiedActorId;
              }
              const rollover = await folioRepo.executeNightAuditRollover(tenantId, {
                forceRollover,
                forceOverrideBlockers,
                overrideReason: overrideReason || null,
                actorUserId: rolloverActorId,
              });
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, ...rollover } };
            } else if (actionType === 'RESOLVE_DISCREPANCY') {
              const hkRepo = getCoreHkCmmsRepo();
              const targetId = String(body['hkTaskId'] ?? body['discrepancyId'] ?? body['targetId'] ?? '').trim();
              const resolvedTaskId = uuidRe.test(targetId)
                ? targetId
                : await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
                    const r = await client.query<{ hk_task_id: string }>(
                      `SELECT hk_task_id::text FROM public.hk_room_cleaning_task
                        WHERE tenant_id = $1::uuid AND sleep_skip_discrepancy <> 'NONE' AND discrepancy_resolved_at IS NULL
                        LIMIT 1`,
                      [pmsTenantUuid],
                    );
                    if (!r.rows[0]?.hk_task_id) throw new Error('HK_DISCREPANCY_NOT_FOUND');
                    return r.rows[0].hk_task_id;
                  });
              const updatedTask = await hkRepo.resolveDiscrepancy(
                tenantId,
                resolvedTaskId,
                body['resolutionChoice'] ? String(body['resolutionChoice']) : null,
              );
              await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
              gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, task: updatedTask } };
            } else if (actionType === 'PROCESS_NO_SHOW') {
              const rawRes = String(body['reservationId'] ?? body['targetId'] ?? '').trim();
              if (rawRes) {
                const resolutionChoice = String(body['resolutionChoice'] ?? '').trim().toUpperCase();
                const resUuid = await resolveReservationUuid(rawRes);
                const addDaysIso = (isoDate: string, days: number): string => {
                  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
                  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + days));
                  return dt.toISOString().slice(0, 10);
                };

                if (resolutionChoice === 'REINSTATE_ARRIVAL') {
                  // P0-04: Keep/restore CONFIRMED for next business date — NEVER mark NO_SHOW!
                  const resMeta = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
                    const bizRes = await client.query<{ business_date: string }>(
                      `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS business_date
                         FROM public.resort_tenant_campus
                        WHERE tenant_id = $1::uuid
                        LIMIT 1`,
                      [pmsTenantUuid],
                    );
                    const rowRes = await client.query<{
                      arrival_date: string;
                      departure_date: string;
                      reservation_status: string;
                    }>(
                      `SELECT TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                              TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                              reservation_status
                         FROM public.reservation_master
                        WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
                      [pmsTenantUuid, resUuid],
                    );
                    if (!rowRes.rows[0]) throw new Error(`RESERVATION_NOT_FOUND: ${resUuid}`);
                    return {
                      businessDate: bizRes.rows[0]?.business_date ?? rowRes.rows[0].arrival_date,
                      ...rowRes.rows[0],
                    };
                  });

                  let updated: unknown;
                  if (resMeta.reservation_status !== 'CONFIRMED') {
                    updated = await resRepo.transitionReservationStatus(tenantId, resUuid, 'CONFIRMED', {
                      actorUserId: reqActor.id,
                    });
                  }
                  const nextBizDate = addDaysIso(resMeta.businessDate, 1);
                  const nextArrival = resMeta.arrival_date <= resMeta.businessDate ? nextBizDate : resMeta.arrival_date;
                  const nextDeparture =
                    resMeta.departure_date > nextArrival ? resMeta.departure_date : addDaysIso(nextArrival, 1);

                  if (nextArrival !== resMeta.arrival_date || nextDeparture !== resMeta.departure_date) {
                    updated = await resRepo.modifyReservation(tenantId, resUuid, {
                      arrivalDate: nextArrival,
                      departureDate: nextDeparture,
                      recalculateRate: true,
                      reason: 'NIGHT_AUDIT_REINSTATE_ARRIVAL',
                    });
                  } else if (!updated) {
                    updated = await resRepo.modifyReservation(tenantId, resUuid, {
                      reason: 'NIGHT_AUDIT_REINSTATE_ARRIVAL',
                    });
                  }
                  await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                  gwRes = {
                    status: 200,
                    headers: {},
                    body: {
                      ok: true,
                      persistedToPostgres: true,
                      resolutionChoice: 'REINSTATE_ARRIVAL',
                      reservation: updated,
                    },
                  };
                } else if (
                  resolutionChoice === 'CHARGE_NOSHOW_1N' ||
                  resolutionChoice === 'MARK_NO_SHOW_CHARGE_1N'
                ) {
                  // P0-04 & P1-15: Post balanced 1-night no-show penalty BEFORE transitioning to NO_SHOW and releasing unit
                  const pricingInfo = await getSharedPostgresPoolDriver().withTenantTransaction(
                    pmsTenantUuid,
                    async (client) => {
                      const rRes = await client.query<{
                        pnr_code: string;
                        arrival_date: string;
                        departure_date: string;
                        rate_plan_id: string | null;
                        booked_category_id: string | null;
                        adult_count: number | null;
                        agreed_total_try: string;
                        reservation_status: string;
                      }>(
                        `SELECT pnr_code,
                                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                                rate_plan_id::text,
                                booked_category_id::text,
                                adult_count,
                                COALESCE(agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                                reservation_status
                           FROM public.reservation_master
                          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
                        [pmsTenantUuid, resUuid],
                      );
                      const row = rRes.rows[0];
                      if (!row) throw new Error(`RESERVATION_NOT_FOUND: ${resUuid}`);

                      let nightlyRateStr: string | null = null;
                      if (row.rate_plan_id && row.booked_category_id) {
                        const gridRes = await client.query<{
                          single_rate: string | null;
                          double_rate: string | null;
                        }>(
                          `SELECT single_rate::numeric(18,2)::text AS single_rate,
                                  double_rate::numeric(18,2)::text AS double_rate
                             FROM public.rms_daily_rate_restriction_grid
                            WHERE tenant_id = $1::uuid
                              AND rate_plan_id = $2::uuid
                              AND category_id = $3::uuid
                              AND stay_date = $4::date
                            LIMIT 1`,
                          [pmsTenantUuid, row.rate_plan_id, row.booked_category_id, row.arrival_date],
                        );
                        const g = gridRes.rows[0];
                        if (g) {
                          const candidate = (row.adult_count ?? 2) <= 1 ? (g.single_rate ?? g.double_rate) : (g.double_rate ?? g.single_rate);
                          if (candidate && Number(candidate) > 0) {
                            nightlyRateStr = candidate;
                          }
                        }
                      }

                      if (!nightlyRateStr) {
                        const agreed = Number(row.agreed_total_try);
                        if (Number.isFinite(agreed) && agreed > 0) {
                          const nights = Math.max(
                            1,
                            Math.round((Date.parse(row.departure_date) - Date.parse(row.arrival_date)) / 86400000),
                          );
                          const perNight = agreed / nights;
                          if (perNight > 0) {
                            nightlyRateStr = perNight.toFixed(2);
                          }
                        }
                      }

                      return {
                        pnrCode: row.pnr_code,
                        nightlyRateStr,
                      };
                    },
                  );

                  if (!pricingInfo.nightlyRateStr || Number(pricingInfo.nightlyRateStr) <= 0) {
                    gwRes = {
                      status: 422,
                      headers: {},
                      body: {
                        ok: false,
                        error: 'NOSHOW_PENALTY_RATE_UNPRICED',
                        message:
                          'Cannot execute CHARGE_NOSHOW_1N: no positive nightly rate found in rms_daily_rate_restriction_grid or reservation.',
                      },
                    };
                  } else {
                    const penaltyEntry = await folioRepo.postFolioCharge(tenantId, {
                      reservationId: resUuid,
                      windowNumber: 1,
                      trxCode: 'NO_SHOW_PENALTY',
                      grossAmountTry: pricingInfo.nightlyRateStr,
                      applyAccommodationTax: false,
                      description: `Night Audit 1-Night No-Show Penalty (${pricingInfo.pnrCode})`,
                      referenceNo: pricingInfo.pnrCode,
                    });
                    const updated = await resRepo.transitionReservationStatus(tenantId, resUuid, 'NO_SHOW', {
                      cancellationReason: 'NIGHT_AUDIT_CHARGE_NOSHOW_1N',
                      cancellationPenaltyTry: Number(pricingInfo.nightlyRateStr),
                      actorUserId: reqActor.id,
                    });
                    await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                    gwRes = {
                      status: 200,
                      headers: {},
                      body: {
                        ok: true,
                        persistedToPostgres: true,
                        resolutionChoice: 'CHARGE_NOSHOW_1N',
                        penaltyPostedTry: pricingInfo.nightlyRateStr,
                        penaltyEntry,
                        reservation: updated,
                      },
                    };
                  }
                } else if (resolutionChoice === 'RELEASE_WITHOUT_PENALTY') {
                  const updated = await resRepo.transitionReservationStatus(tenantId, resUuid, 'NO_SHOW', {
                    cancellationReason: 'NIGHT_AUDIT_RELEASE_WITHOUT_PENALTY',
                    cancellationPenaltyTry: 0,
                    actorUserId: reqActor.id,
                  });
                  await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                  gwRes = {
                    status: 200,
                    headers: {},
                    body: {
                      ok: true,
                      persistedToPostgres: true,
                      resolutionChoice: 'RELEASE_WITHOUT_PENALTY',
                      reservation: updated,
                    },
                  };
                } else {
                  gwRes = {
                    status: 422,
                    headers: {},
                    body: {
                      ok: false,
                      error: 'INVALID_NIGHT_AUDIT_RESOLUTION_CHOICE',
                      actionType,
                      resolutionChoice: resolutionChoice || null,
                      allowedChoices: ['CHARGE_NOSHOW_1N', 'REINSTATE_ARRIVAL', 'RELEASE_WITHOUT_PENALTY'],
                    },
                  };
                }
              } else {
                const bizDate = typeof body['businessDate'] === 'string' && body['businessDate'].trim()
                  ? body['businessDate'].trim().slice(0, 10)
                  : undefined;
                const batch = await resRepo.processNoShowBatch(tenantId, bizDate);
                await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, ...batch } };
              }
            } else if (actionType === 'RESOLVE_DUE_OUT') {
              const rawRes = String(body['reservationId'] ?? body['targetId'] ?? '').trim();
              const resolutionChoice = String(body['resolutionChoice'] ?? '').trim().toUpperCase();
              const resUuid = await resolveReservationUuid(rawRes);
              const addDaysIso = (isoDate: string, days: number): string => {
                const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
                const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + days));
                return dt.toISOString().slice(0, 10);
              };

              if (resolutionChoice === 'EXTEND_STAY_1N') {
                // P0-04: Extend departure_date by +1 night in PG (verifying no room conflict / GIST overlap) — NEVER mark CHECKED_OUT!
                const curRow = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
                  const r = await client.query<{
                    departure_date: string;
                    reservation_status: string;
                  }>(
                    `SELECT TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                            reservation_status
                       FROM public.reservation_master
                      WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
                    [pmsTenantUuid, resUuid],
                  );
                  if (!r.rows[0]) throw new Error(`RESERVATION_NOT_FOUND: ${resUuid}`);
                  return r.rows[0];
                });
                const extendedDepartureDate = addDaysIso(curRow.departure_date, 1);
                const updated = await resRepo.modifyReservation(tenantId, resUuid, {
                  departureDate: extendedDepartureDate,
                  recalculateRate: true,
                  reason: 'NIGHT_AUDIT_EXTEND_STAY_1N',
                });
                await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                gwRes = {
                  status: 200,
                  headers: {},
                  body: {
                    ok: true,
                    persistedToPostgres: true,
                    resolutionChoice: 'EXTEND_STAY_1N',
                    previousDepartureDate: curRow.departure_date,
                    extendedDepartureDate,
                    reservation: updated,
                  },
                };
              } else if (resolutionChoice === 'CHECK_OUT' || resolutionChoice === 'EXPRESS_CHECKOUT') {
                const wantsNaOpenBalance =
                  body['allowOpenBalance'] === true || body['allowOpenBalance'] === 'true';
                if (wantsNaOpenBalance && !isSupervisorOrHasDualApproval(reqActor, body, req)) {
                  res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'SUPERVISOR_OVERRIDE_REQUIRED',
                      message: 'allowOpenBalance during Night Audit resolution requires supervisor clearance or dual-control approval.',
                    }),
                  );
                  return;
                }
                const updated = await resRepo.transitionReservationStatus(tenantId, resUuid, 'CHECKED_OUT', {
                  allowOpenBalance: wantsNaOpenBalance,
                  actorUserId: reqActor.id,
                });
                await refreshLivePgSnapshot(tenantId, true, 'core-pms');
                gwRes = {
                  status: 200,
                  headers: {},
                  body: {
                    ok: true,
                    persistedToPostgres: true,
                    resolutionChoice,
                    reservation: updated,
                  },
                };
              } else {
                gwRes = {
                  status: 422,
                  headers: {},
                  body: {
                    ok: false,
                    error: 'INVALID_NIGHT_AUDIT_RESOLUTION_CHOICE',
                    actionType,
                    resolutionChoice: resolutionChoice || null,
                    allowedChoices: ['EXTEND_STAY_1N', 'CHECK_OUT', 'EXPRESS_CHECKOUT'],
                  },
                };
              }
            } else {
              gwRes = { status: 400, headers: {}, body: { ok: false, error: 'UNSUPPORTED_NIGHT_AUDIT_ACTION', actionType } };
            }
          } else if (req.method === 'POST' && pmsSubpath === 'folio-split-transfer') {
            if (!enforcePortalAbacAny(res, reqActor, ['FO_FOLIO_POST', 'FIN_REBATE_POST'])) return;
            const targetWindowNumber = Number(body['targetWindowNumber'] ?? body['targetWindow'] ?? body['toWindow'] ?? 2);
            const rawEntryId = String(body['entryId'] ?? body['ledgerEntryId'] ?? '').trim();
            const entryId = uuidRe.test(rawEntryId)
              ? rawEntryId
              : await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
                  const resIdParam = String(body['reservationId'] ?? body['folioId'] ?? '').trim();
                  const sourceWin = Number(body['sourceWindowNumber'] ?? body['sourceWindow'] ?? body['fromWindow'] ?? 1);
                  if (!uuidRe.test(resIdParam)) throw new Error('FOLIO_ENTRY_OR_RESERVATION_ID_REQUIRED');
                  const r = await client.query<{ entry_id: string }>(
                    `SELECT le.entry_id::text
                       FROM public.folio_ledger_entry le
                       INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
                      WHERE le.tenant_id = $1::uuid
                        AND fw.reservation_id = $2::uuid
                        AND fw.window_number = $3
                        AND COALESCE(le.debit_amount_try, 0) > 0
                        AND (le.logo_gl_account_code LIKE '120.01.%' OR le.logo_gl_account_code LIKE '120.02.%')
                      ORDER BY le.entry_id DESC LIMIT 1`,
                    [pmsTenantUuid, resIdParam, sourceWin],
                  );
                  if (!r.rows[0]?.entry_id) throw new Error('FOLIO_ENTRY_NOT_FOUND');
                  return r.rows[0].entry_id;
                });
            const transfer = await getCoreFolioNightAuditRepo().transferFolioEntryToWindow(
              tenantId,
              entryId,
              targetWindowNumber,
              {
                operationMode: body['operationMode'] ? String(body['operationMode']) : undefined,
                splitPercent: body['splitPercent'] !== undefined ? Number(body['splitPercent']) : body['splitRatioPercent'] !== undefined ? Number(body['splitRatioPercent']) : undefined,
                amountTry: body['amountTry'] !== undefined ? Number(body['amountTry']) : body['transferAmountTry'] !== undefined ? Number(body['transferAmountTry']) : undefined,
                reason: body['reason'] ? String(body['reason']) : undefined,
              },
            );
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, ...transfer } };
          } else if (req.method === 'POST' && pmsSubpath === 'guest-profile-update') {
            if (!enforcePortalAbacAny(res, reqActor, ['CRM_DOMAIN_WRITE', 'FO_CHECKIN_EXECUTE', 'FO_RESERVATION_READ'])) return;
            const rawProfId = String(body['profileId'] ?? body['guestProfileId'] ?? '').trim();
            const rawResKey = String(body['reservationId'] ?? body['pnrCode'] ?? '').trim();
            if (uuidRe.test(rawProfId) || rawResKey) {
              const updatedProfile = await getSharedPostgresPoolDriver().withTenantTransaction(pmsTenantUuid, async (client) => {
                let targetProfId = uuidRe.test(rawProfId) ? rawProfId : '';
                if (!targetProfId && rawResKey) {
                  const resUuid = await resolveReservationUuid(rawResKey);
                  const rRes = await client.query<{ primary_profile_id: string }>(
                    `SELECT primary_profile_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
                    [pmsTenantUuid, resUuid],
                  );
                  targetProfId = rRes.rows[0]?.primary_profile_id ?? '';
                }
                if (!targetProfId) throw new Error('GUEST_PROFILE_NOT_FOUND');
                const rawDocUpdate = body['tcknOrPassport'] ? String(body['tcknOrPassport']).trim() : '';
                const countryUpdate = body['citizenshipCountry']
                  ? String(body['citizenshipCountry']).trim().toUpperCase().slice(0, 2)
                  : null;
                const encUpdate = rawDocUpdate
                  ? await encryptProfileIdentityFieldsTx(getSharedPostgresPoolDriver(), client, {
                      profileId: targetProfId,
                      tenantId: pmsTenantUuid,
                      rawDocument: rawDocUpdate,
                      identityDocType: countryUpdate ? (countryUpdate === 'TR' ? 'TCKK' : 'PASSPORT') : undefined,
                    })
                  : null;
                const upd = await client.query<{
                  profile_id: string;
                  tenant_id: string;
                  first_name: string;
                  last_name: string;
                  citizenship_country: string;
                  tckn_encrypted: string | null;
                  passport_encrypted: string | null;
                  mobile_phone_e164: string | null;
                  email_address: string | null;
                  birth_date: string | null;
                  gender: string | null;
                  vip_loyalty_tier: string;
                }>(
                  `UPDATE public.golden_profile
                      SET first_name = COALESCE($3, first_name),
                          last_name = COALESCE($4, last_name),
                          citizenship_country = COALESCE($5, citizenship_country),
                          tckn_or_passport = CASE WHEN $6::text IS NOT NULL THEN NULL ELSE tckn_or_passport END,
                          tckn_encrypted = COALESCE($12, tckn_encrypted),
                          passport_encrypted = COALESCE($13, passport_encrypted),
                          identity_doc_blind_index = COALESCE($6, identity_doc_blind_index),
                          key_version = COALESCE($14, key_version),
                          mobile_phone_e164 = COALESCE($7, mobile_phone_e164),
                          email_address = COALESCE($8, email_address),
                          birth_date = COALESCE($9::date, birth_date),
                          gender = COALESCE($10, gender),
                          vip_loyalty_tier = COALESCE($11, vip_loyalty_tier)
                    WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
                    RETURNING profile_id::text, tenant_id::text, first_name, last_name,
                              TRIM(citizenship_country) AS citizenship_country,
                              tckn_encrypted, passport_encrypted,
                              mobile_phone_e164, email_address, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                              gender, vip_loyalty_tier`,
                  [
                    pmsTenantUuid,
                    targetProfId,
                    body['firstName'] ? String(body['firstName']).trim() : null,
                    body['lastName'] ? String(body['lastName']).trim() : null,
                    countryUpdate,
                    encUpdate?.identityDocBlindIndex ?? null,
                    body['mobilePhoneE164'] ?? body['phone'] ? String(body['mobilePhoneE164'] ?? body['phone']).trim() : null,
                    body['emailAddress'] ?? body['email'] ? String(body['emailAddress'] ?? body['email']).trim() : null,
                    body['birthDate'] ? String(body['birthDate']).slice(0, 10) : null,
                    body['gender'] ? normalizeKbsGender(String(body['gender'])) : null,
                    body['vipLoyaltyTier'] ? String(body['vipLoyaltyTier']).trim().toUpperCase() : null,
                    encUpdate?.tcknEncrypted ?? null,
                    encUpdate?.passportEncrypted ?? null,
                    encUpdate?.keyVersion ?? null,
                  ],
                );
                const updRow = upd.rows[0] ?? null;
                if (!updRow) return null;
                const decryptedDoc =
                  rawDocUpdate ||
                  (await decryptProfileIdentityFieldTx(getSharedPostgresPoolDriver(), client, {
                    profileId: updRow.profile_id,
                    tenantId: pmsTenantUuid,
                    tcknEncrypted: updRow.tckn_encrypted,
                    passportEncrypted: updRow.passport_encrypted,
                  }));
                const { tckn_encrypted: _te, passport_encrypted: _pe, ...restUpd } = updRow;
                return { ...restUpd, tckn_or_passport: decryptedDoc };
                if (!upd.rows[0]) throw new Error('GUEST_PROFILE_NOT_FOUND');
                return upd.rows[0];
              });
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, profile: updatedProfile } };
            } else {
              const upserted = await resRepo.upsertProfile(tenantId, {
                firstName: String(body['firstName'] ?? ''),
                lastName: String(body['lastName'] ?? ''),
                citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : 'TR',
                tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
                mobilePhoneE164: body['mobilePhoneE164'] ? String(body['mobilePhoneE164']) : null,
                emailAddress: body['emailAddress'] ? String(body['emailAddress']) : null,
                birthDate: body['birthDate'] ? String(body['birthDate']) : null,
                gender: body['gender'] ? String(body['gender']) : null,
                ...(body['vipLoyaltyTier'] ? { vipLoyaltyTier: String(body['vipLoyaltyTier']) } : {}),
              });
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              gwRes = { status: 200, headers: {}, body: { ok: true, persistedToPostgres: true, profile: upserted } };
            }
          } else {
            gwRes = {
              status: 404,
              headers: {},
              body: { ok: false, error: 'UNKNOWN_PMS_ROUTE', route: pmsSubpath },
            };
          }
        } catch (err) {
          if (err instanceof RateRestrictionViolationError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message, stayDate: err.stayDate }));
            return;
          }
          if (err instanceof RmsPaceForecastError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          const tenantCtxStatus = resolveTenantContextErrorHttpStatus(err);
          if (tenantCtxStatus !== null) {
            const safe = toClientSafeError(err, 'TENANT_CONTEXT_ERROR');
            res.writeHead(tenantCtxStatus, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            return;
          }
          if (err instanceof NightAuditPrecheckError) {
            const safe = toClientSafeError(err, 'NIGHT_AUDIT_PRECHECK_BLOCKED');
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'NIGHT_AUDIT_PRECHECK_BLOCKED', message: safe.message, preCheck: err.preCheck }));
            return;
          }
          if (err instanceof NightAuditAuthorizationError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof KbsIncompleteIdentityError) {
            const safe = toClientSafeError(err, 'KBS_INCOMPLETE_IDENTITY_DATA');
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'KBS_INCOMPLETE_IDENTITY_DATA', message: safe.message, issues: err.issues }));
            return;
          }
          if (err instanceof ReservationConflictError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          const rawMsg = err instanceof Error ? err.message : String(err);
          const status = rawMsg.includes('NOT_FOUND') ? 404 : rawMsg.includes('OVERLAP') || rawMsg.includes('CONFLICT') || rawMsg.includes('23P01') || rawMsg.includes('23505') ? 409 : 400;
          const safe = toClientSafeError(err, 'PMS_PG_OPERATION_ERROR');
          if (safe.internal) console.error('[/api/pms/*]', err);
          res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'PMS_PG_OPERATION_ERROR' : safe.code, message: safe.message }));
          return;
        }

        const seqId = wsSeqCounter++;
        const pmsSseEventBySubpath: Readonly<Record<string, string>> = {
          'tape-chart-move': 'PMS_TAPE_CHART_MOVED',
          'room-move': 'PMS_TAPE_CHART_MOVED',
          'tape-chart-grid': 'PMS_TAPE_CHART_GRID_FETCHED',
          'check-in': 'PMS_RESERVATION_CHECKED_IN',
          'check-out': 'PMS_RESERVATION_CHECKED_OUT',
          'cancel': 'PMS_RESERVATION_CANCELLED',
          'no-show': 'PMS_NO_SHOW_PROCESSED',
          'reservations': 'PMS_RESERVATION_CREATED',
          'look-to-book-quote': 'PMS_LOOK_TO_BOOK_QUOTED',
          'group-rooming-import': 'PMS_GROUP_ROOMING_IMPORTED',
          'night-audit-action': 'NIGHT_AUDIT_UPDATED',
          'folio-split-transfer': 'PMS_FOLIO_SPLIT_TRANSFERRED',
          'guest-profile-update': 'PMS_GUEST_PROFILE_UPDATED',
        };
        const sseEventName = pmsSseEventBySubpath[pmsSubpath] ?? 'PMS_MUTATION_EXECUTED';

        const ssePayload = {
          ws_seq_id: seqId,
          route: pmsSubpath,
          actorId: reqActor.id,
          status: gwRes.status,
          result: gwRes.body,
          timestamp: new Date().toISOString(),
        };
        publishPortalTenantSse(tenantId, 'god-view-telemetry', sseEventName, ssePayload);
        publishPortalTenantSse(tenantId, 'pms-tape-chart', sseEventName, ssePayload, undefined, false);
        publishPortalTenantSse(tenantId, 'folio-ledger', sseEventName, ssePayload, undefined, false);

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8G-0. Real PostgreSQL-Backed RFC-4180 CSV / Excel SpreadsheetML Report Export (/documents/report-export & /api/documents/report-export)
      if (pathname === '/documents/report-export' || pathname === '/api/documents/report-export') {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FIN_CASHFLOW_READ', 'FIN_AUDIT_VERIFY'])) {
          return;
        }
        const format = String(parsedUrl.searchParams.get('format') ?? 'CSV').toUpperCase();
        const reportType = String(parsedUrl.searchParams.get('reportType') ?? '').toUpperCase();
        const screenIdParam = String(parsedUrl.searchParams.get('screenId') ?? '').toUpperCase();
        const reportCode = String(
          parsedUrl.searchParams.get('code') ?? screenIdParam ?? 'RPT-01',
        )
          .toUpperCase()
          .replace(/[^A-Z0-9-_]/g, '');
        const reportTenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          parsedUrl.searchParams.get('tenantId'),
        );
        if (!reportTenantId) return;

        // If PDF format requested, delegate to statutory binary PDF generator
        if (format === 'PDF') {
          const pdfDocType =
            reportType.includes('FOLIO') || screenIdParam.includes('FOLIO')
              ? 'FOLIO_INVOICE'
              : 'NIGHT_AUDIT_PACK';
          const gwRes = await gateway.handleRpcRequest({
            method: 'GET',
            path: `/documents/pdf-download?type=${encodeURIComponent(pdfDocType)}&tenantId=${encodeURIComponent(reportTenantId)}&code=${encodeURIComponent(reportCode)}`,
            headers: proxyCtx.headers,
          });
          if (Buffer.isBuffer(gwRes.body) || gwRes.body instanceof Uint8Array) {
            const pdfBuffer = Buffer.isBuffer(gwRes.body)
              ? gwRes.body
              : Buffer.from(gwRes.body as Uint8Array);
            res.writeHead(gwRes.status, {
              'Content-Type': 'application/pdf',
              'Content-Disposition': `attachment; filename="panoptesh-${reportCode.toLowerCase()}.pdf"`,
              'Cache-Control': 'no-cache',
              'Content-Length': String(pdfBuffer.length),
            });
            res.end(pdfBuffer);
            return;
          }
          res.writeHead(gwRes.status, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(gwRes.body));
          return;
        }

        const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reportTenantId)
          ? reportTenantId.toLowerCase()
          : toDeterministicUuid('tenant', reportTenantId);

        const selectorHint = `${reportType} ${screenIdParam} ${reportCode}`;
        const isNightAuditReport =
          selectorHint.includes('NIGHT_AUDIT') ||
          selectorHint.includes('PMS-10') ||
          selectorHint.includes('AUDIT_RUN');
        const isServiceTicketReport =
          selectorHint.includes('TICKET') ||
          selectorHint.includes('PMS-15') ||
          selectorHint.includes('SLA') ||
          selectorHint.includes('OPS-');

        let columns: string[] = [];
        let numericCols = new Set<string>();
        let dataRows: Array<Record<string, unknown>> = [];
        let sheetName = 'FolioLedger';

        try {
          const pgDriver = getSharedPostgresPoolDriver();
          await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            if (isNightAuditReport) {
              sheetName = 'NightAuditRunLog';
              columns = [
                'audit_run_id',
                'business_date_closed',
                'cutoff_partition_ts',
                'guest_ledger_balance',
                'city_ledger_balance',
                'deposit_ledger_balance',
                'logo_mahsup_pushed',
              ];
              numericCols = new Set([
                'guest_ledger_balance',
                'city_ledger_balance',
                'deposit_ledger_balance',
              ]);
              const q = await client.query<Record<string, unknown>>(
                `SELECT audit_run_id::text,
                        TO_CHAR(business_date_closed, 'YYYY-MM-DD') AS business_date_closed,
                        cutoff_partition_ts::text,
                        COALESCE(guest_ledger_balance, 0)::numeric(18,2)::text AS guest_ledger_balance,
                        COALESCE(city_ledger_balance, 0)::numeric(18,2)::text AS city_ledger_balance,
                        COALESCE(deposit_ledger_balance, 0)::numeric(18,2)::text AS deposit_ledger_balance,
                        logo_mahsup_pushed::text
                 FROM public.night_audit_run_log
                 WHERE tenant_id = $1::uuid
                 ORDER BY business_date_closed DESC
                 LIMIT 500`,
                [tenantUuid],
              );
              dataRows = q.rows;
            } else if (isServiceTicketReport) {
              sheetName = 'ServiceTickets';
              columns = [
                'ticket_no',
                'business_date',
                'inbound_channel',
                'category_code',
                'priority_code',
                'ticket_status',
                'escalation_level',
                'origin_department_no',
                'target_department_no',
                'subject',
                'sla_due_at',
              ];
              numericCols = new Set([
                'escalation_level',
                'origin_department_no',
                'target_department_no',
              ]);
              const q = await client.query<Record<string, unknown>>(
                `SELECT ticket_no,
                        TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                        inbound_channel,
                        category_code,
                        priority_code,
                        ticket_status,
                        escalation_level,
                        origin_department_no,
                        target_department_no,
                        subject,
                        sla_due_at::text
                 FROM public.service_ticket
                 WHERE tenant_id = $1::uuid
                 ORDER BY business_date DESC, ticket_no DESC
                 LIMIT 500`,
                [tenantUuid],
              );
              dataRows = q.rows;
            } else {
              sheetName = 'FolioLedger';
              columns = [
                'entry_id',
                'business_date',
                'occurred_at',
                'pnr_code',
                'unit_number',
                'entry_direction',
                'trx_code',
                'usali_schedule_code',
                'logo_gl_account_code',
                'net_amount_try',
                'kdv_amount_try',
                'konaklama_tax_amt_try',
                'gross_amount_try',
                'debit_amount_try',
                'credit_amount_try',
                'description',
                'reference_no',
              ];
              numericCols = new Set([
                'net_amount_try',
                'kdv_amount_try',
                'konaklama_tax_amt_try',
                'gross_amount_try',
                'debit_amount_try',
                'credit_amount_try',
              ]);
              const q = await client.query<Record<string, unknown>>(
                `SELECT le.entry_id::text,
                        TO_CHAR(le.business_date, 'YYYY-MM-DD') AS business_date,
                        le.occurred_at::text,
                        COALESCE(r.pnr_code, '') AS pnr_code,
                        COALESCE(u.unit_number, '') AS unit_number,
                        TRIM(le.entry_direction) AS entry_direction,
                        COALESCE(le.trx_code, '') AS trx_code,
                        COALESCE(le.usali_schedule_code, '') AS usali_schedule_code,
                        COALESCE(le.logo_gl_account_code, '') AS logo_gl_account_code,
                        COALESCE(le.net_amount_try, 0)::numeric(18,2)::text AS net_amount_try,
                        COALESCE(le.kdv_amount_try, 0)::numeric(18,2)::text AS kdv_amount_try,
                        COALESCE(le.konaklama_tax_amt_try, 0)::numeric(18,2)::text AS konaklama_tax_amt_try,
                        COALESCE(le.gross_amount_try, 0)::numeric(18,2)::text AS gross_amount_try,
                        COALESCE(le.debit_amount_try, 0)::numeric(18,2)::text AS debit_amount_try,
                        COALESCE(le.credit_amount_try, 0)::numeric(18,2)::text AS credit_amount_try,
                        COALESCE(le.description, '') AS description,
                        COALESCE(le.reference_no, '') AS reference_no
                 FROM public.folio_ledger_entry le
                 INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
                 LEFT JOIN public.reservation_master r ON r.reservation_id = fw.reservation_id
                 LEFT JOIN public.physical_unit u ON u.unit_id = le.unit_id
                 WHERE le.tenant_id = $1::uuid
                 ORDER BY le.occurred_at DESC
                 LIMIT 500`,
                [tenantUuid],
              );
              dataRows = q.rows;
            }
          });
        } catch (err) {
          const safe = toClientSafeError(err, 'POSTGRES_EXPORT_UNAVAILABLE');
          if (safe.internal) console.error('[/api/reports/export]', err);
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: safe.internal ? 'POSTGRES_EXPORT_UNAVAILABLE' : safe.code,
              message: safe.message,
            }),
          );
          return;
        }

        const isExcel = format === 'XLSX' || format === 'EXCEL' || format === 'XLS';
        if (isExcel) {
          const escapeXml = (val: unknown): string =>
            String(val ?? '')
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&apos;');

          const headerCells = columns
            .map((col) => `<Cell><Data ss:Type="String">${escapeXml(col)}</Data></Cell>`)
            .join('');
          const bodyRowsXml = dataRows
            .map((row) => {
              const cells = columns
                .map((col) => {
                  const rawVal = row[col];
                  const numVal = Number(rawVal);
                  const isNum = numericCols.has(col) && rawVal !== null && rawVal !== '' && Number.isFinite(numVal);
                  const cellType = isNum ? 'Number' : 'String';
                  const cellContent = isNum ? String(numVal) : escapeXml(rawVal);
                  return `<Cell><Data ss:Type="${cellType}">${cellContent}</Data></Cell>`;
                })
                .join('');
              return `<Row>${cells}</Row>`;
            })
            .join('\n');

          const spreadsheetMl = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<?mso-application progid="Excel.Sheet"?>',
            '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
            `<Worksheet ss:Name="${escapeXml(sheetName)}">`,
            '<Table>',
            `<Row>${headerCells}</Row>`,
            bodyRowsXml,
            '</Table>',
            '</Worksheet>',
            '</Workbook>',
          ].join('\n');

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="panoptesh-${reportCode.toLowerCase()}.xls"`,
          );
          res.end(spreadsheetMl);
          return;
        }

        const escapeCsvCell = (val: unknown): string => {
          const str = String(val ?? '');
          if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        };
        const csvLines = [
          columns.map(escapeCsvCell).join(','),
          ...dataRows.map((row) => columns.map((col) => escapeCsvCell(row[col])).join(',')),
        ];
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="panoptesh-${reportCode.toLowerCase()}.csv"`,
        );
        res.end(csvLines.join('\r\n') + '\r\n');
        return;
      }

      // 8G. Statutory PDF Invoice / Audit Pack Download & Document Generator (/documents/*, /api/documents/*)
      if (pathname.startsWith('/documents/') || pathname.startsWith('/api/documents/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const docSubpath = pathname.startsWith('/api/documents/')
          ? pathname.slice('/api/documents/'.length)
          : pathname.slice('/documents/'.length);

        const body = req.method === 'GET' ? undefined : await parseRequestBody(req);
        const gwRes = await gateway.handleRpcRequest({
          method: (req.method as 'GET' | 'POST') ?? 'GET',
          path: `/documents/${docSubpath}${parsedUrl.search ? parsedUrl.search : ''}`,
          headers: proxyCtx.headers,
          body,
        });

        const isBinaryPdf = Buffer.isBuffer(gwRes.body) || gwRes.body instanceof Uint8Array;
        const wantsJson =
          searchParams.get('format') === 'json' ||
          (req.headers.accept &&
            req.headers.accept.includes('application/json') &&
            !req.headers.accept.includes('application/pdf') &&
            !req.headers.accept.includes('*/*'));

        if (isBinaryPdf) {
          const pdfBuffer = Buffer.isBuffer(gwRes.body)
            ? gwRes.body
            : Buffer.from(gwRes.body as Uint8Array);
          if (wantsJson) {
            const docType = searchParams.get('type') || 'FOLIO_INVOICE';
            const windowNo = searchParams.get('window') || '1';
            const sellerVkn = searchParams.get('vkn') || 'VKN_HOTEL_OPCO_01';
            const tenantId = resolvePortalSessionTenant(
              res,
              proxyCtx.reqActor,
              req.headers['x-tenant-id'],
              searchParams.get('tenantId'),
            );
            if (!tenantId) return;
            const synchronizer = getRouterStateSynchronizer(tenantId);
            const bizDate = synchronizer.state.businessDate || new Date().toISOString().slice(0, 10);
            const filename =
              docType === 'NIGHT_AUDIT_PACK'
                ? `panoptesh-night-audit-pack-${bizDate}.pdf`
                : `panoptesh-folio-win${windowNo}-${sellerVkn}-${bizDate}.pdf`;

            res.writeHead(gwRes.status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                docType,
                window: windowNo,
                sellerVkn,
                businessDate: bizDate,
                filename,
                contentType: 'application/pdf',
                encoding: 'WINANSI_TR_ISO8859_9_DIFFERENCES',
                differencesTable: WINANSI_TR_ISO8859_9_DIFFERENCES,
                pdfHeader: '%PDF-1.4',
                pdfBase64: pdfBuffer.toString('base64'),
                sha256Digest: gwRes.headers?.['x-panoptesh-pdf-sha256'],
              }),
            );
            return;
          }

          res.writeHead(gwRes.status, {
            'Content-Type': 'application/pdf',
            'Cache-Control': 'no-cache',
            ...gwRes.headers,
            'Content-Length': String(pdfBuffer.length),
          });
          res.end(pdfBuffer);
          return;
        }

        res.writeHead(gwRes.status, {
          'Content-Type': 'application/json; charset=utf-8',
          ...gwRes.headers,
        });
        res.end(JSON.stringify(gwRes.body));
        return;
      }

      // 8D-0. Embedded RCI Spacebank Deposit Bridge (Law 634 KMK Art. 59 >= 15 Days + PostgreSQL Persistence)
      if (req.method === 'POST' && pathname === '/api/superapp/rci-deposit') {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'])) {
          return;
        }
        const body = (await parseRequestBody(req)) as Record<string, unknown>;
        const rawDurationVal = body['periodDurationDays'] ?? body['periodDays'] ?? body['days'];
        const rawDuration =
          rawDurationVal !== undefined ? parseInt(String(rawDurationVal), 10) : 15;
        if (Number.isNaN(rawDuration) || rawDuration < 15) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'KMK_59_MIN_15_DAYS_VIOLATION',
              message:
                'Deeded Tapulu Devremülk period duration cannot be shorter than 15 days under Law 634 KMK Art. 59. Minimum 15 days required for RCI Spacebank deposit.',
            }),
          );
          return;
        }
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const tenantUuid = tenantId;
        const rciUuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const deedRef = String(body['tsContractId'] ?? body['contractId'] ?? body['deedId'] ?? '').trim();
        const ownerProfileIdRaw = String(body['ownerProfileId'] ?? body['ownerId'] ?? '').trim();
        if (!ownerProfileIdRaw || !rciUuidRe.test(ownerProfileIdRaw)) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'EXPLICIT_OWNER_PROFILE_ID_REQUIRED',
              message: 'A valid ownerProfileId UUID is required for RCI Spacebank deposit (LIMIT 1 fallback forbidden).',
            }),
          );
          return;
        }
        if (!deedRef) {
          res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'TIMESHARE_CONTRACT_REF_REQUIRED',
              message: 'An existing tsContractId or deedId/contractNo is required for RCI Spacebank deposit.',
            }),
          );
          return;
        }
        const ownerId = ownerProfileIdRaw.toLowerCase();
        const unitNumber = String(body['unitNumber'] ?? body['unit'] ?? '').trim();
        const annualPeriodNumber = Math.max(
          1,
          parseInt(String(body['annualPeriodNumber'] ?? body['period'] ?? '10'), 10) || 10,
        );

        let deedId = deedRef;
        try {
          const pgDriver = getSharedPostgresPoolDriver();
          const depositOutcome = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
            const contractLookup = rciUuidRe.test(deedRef)
              ? await client.query<{ ts_contract_id: string; contract_no: string; buyer_profile_id: string }>(
                  `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text
                     FROM public.timeshare_deed_contract
                    WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid
                    LIMIT 1
                    FOR UPDATE`,
                  [tenantUuid, deedRef.toLowerCase()],
                )
              : await client.query<{ ts_contract_id: string; contract_no: string; buyer_profile_id: string }>(
                  `SELECT ts_contract_id::text, contract_no, buyer_profile_id::text
                     FROM public.timeshare_deed_contract
                    WHERE tenant_id = $1::uuid AND UPPER(contract_no) = UPPER($2)
                    LIMIT 1
                    FOR UPDATE`,
                  [tenantUuid, deedRef],
                );
            const existingContract = contractLookup.rows[0];
            if (!existingContract) {
              return { status: 404 as const, error: 'TIMESHARE_CONTRACT_NOT_FOUND' };
            }
            if (existingContract.buyer_profile_id.toLowerCase() !== ownerId) {
              return { status: 403 as const, error: 'OWNER_CONTRACT_MISMATCH' };
            }
            await client.query(
              `UPDATE public.timeshare_deed_contract
                  SET contract_status = 'DEPOSITED_RCI'
                WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
              [tenantUuid, existingContract.ts_contract_id],
            );
            await client.query(
              `INSERT INTO public.ts_annual_usage_election (
                 election_id, tenant_id, ts_contract_id, usage_year, election_path
               ) VALUES ($1::uuid, $2::uuid, $3::uuid, EXTRACT(YEAR FROM CURRENT_DATE)::int, 'RCI_SPACEBANK_DEPOSIT')
               ON CONFLICT (ts_contract_id, usage_year) DO UPDATE SET
                 election_path = EXCLUDED.election_path`,
              [toDeterministicUuid(`ts_elec:${tenantUuid}`, existingContract.ts_contract_id), tenantUuid, existingContract.ts_contract_id],
            );
            return { status: 200 as const, contractNo: existingContract.contract_no };
          });
          if (depositOutcome.status !== 200) {
            res.writeHead(depositOutcome.status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: depositOutcome.error }));
            return;
          }
          deedId = depositOutcome.contractNo;
        } catch (err) {
          const safe = toClientSafeError(err, 'RCI_DEPOSIT_PERSISTENCE_FAILED');
          if (safe.internal) console.error('[/api/superapp/rci-deposit]', err);
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: safe.internal ? 'RCI_DEPOSIT_PERSISTENCE_FAILED' : safe.code,
              message: safe.message,
            }),
          );
          return;
        }

        const rciSync = getRouterStateSynchronizer(tenantId);
        rciSync.state.liveDevremulkContracts.set(deedId, {
          contractId: deedId,
          deedId,
          ownerId,
          buyerName: ownerId,
          unitId: unitNumber,
          weekNo: annualPeriodNumber,
          periodDurationDays: rawDuration,
          rciSpacebankStatus: 'DEPOSITED_RCI',
          contractStatus: 'DEPOSITED_RCI',
        });
        publishPortalTenantSse(tenantId, 'all', 'SUPERAPP_RCI_DEPOSIT', {
          deedId,
          ownerId,
          unitNumber,
          annualPeriodNumber,
          periodDurationDays: rawDuration,
          rciSpacebankStatus: 'DEPOSITED_RCI',
          timestamp: new Date().toISOString(),
        }, undefined, false);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            deed: {
              deedId,
              ownerId,
              unitNumber,
              annualPeriodNumber,
              periodDurationDays: rawDuration,
              rciSpacebankStatus: 'DEPOSITED_RCI',
            },
            legalBasis: 'LAW_634_KMK_ART_59',
          }),
        );
        return;
      }

      // 8D. Embedded POS/KDS & SuperApp Action Bridges on :4100 (for FNB-01/02 & APP-01..06 rendered inside Enterprise Portal)
      if (
        (req.method === 'GET' && pathname === '/api/pos/wristband-lookup') ||
        (req.method === 'POST' &&
          (pathname === '/api/pos/open-check' ||
            pathname === '/api/pos/fire-course' ||
            pathname === '/api/pos/settle-check' ||
            pathname === '/api/pos/transfer-table' ||
            pathname === '/api/pos/merge-tables' ||
            pathname === '/api/pos/transfer-item' ||
            pathname === '/api/pos/reassign-server' ||
            pathname === '/api/pos/resolve-wristband' ||
            pathname === '/api/pos/void-or-comp-item' ||
            pathname === '/api/pos/apply-discount' ||
            pathname === '/api/pos/split-check' ||
            pathname === '/api/kds/bump-ticket' ||
            pathname === '/api/kds/stage-ticket' ||
            pathname === '/api/kds/recall-ticket' ||
            pathname === '/api/superapp/mobile-checkin' ||
            pathname === '/api/superapp/book-thermal-bath' ||
            pathname === '/api/superapp/aidat-mahsup' ||
            pathname === '/api/superapp/assembly-vote' ||
            pathname === '/api/superapp/express-checkout'))
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const body = req.method === 'POST' ? ((await parseRequestBody(req)) as Record<string, unknown>) : {};
        const embedTenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!embedTenantId) return;
        const embedTenantUuid = embedTenantId;

        if (pathname.startsWith('/api/pos/') || pathname.startsWith('/api/kds/')) {
          const requiredPosAction =
            pathname === '/api/pos/wristband-lookup' || pathname === '/api/pos/resolve-wristband'
              ? 'FB_KDS_READ'
              : 'FNB_ORDER_BILL';
          const posAbacDecision = canEvaluateAbac(proxyCtx.reqActor, requiredPosAction);
          if (!posAbacDecision.allowed) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: posAbacDecision.reason,
                requiredAction: requiredPosAction,
              }),
            );
            return;
          }
        }

        if (pathname.startsWith('/api/superapp/')) {
          const SUPERAPP_PORTAL_ABAC_MAP: Readonly<Record<string, readonly string[]>> = {
            '/api/superapp/express-checkout': ['FO_CHECKIN_EXECUTE', 'FO_FOLIO_POST'],
            '/api/superapp/mobile-checkin': ['FO_CHECKIN_EXECUTE'],
            '/api/superapp/book-thermal-bath': ['SPA_BOOKING_CREATE', 'SPA_DOMAIN_WRITE'],
            '/api/superapp/aidat-mahsup': ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE', 'FIN_AUDIT_VERIFY'],
            '/api/superapp/assembly-vote': ['TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE'],
          };
          const requiredSuperAppActions = SUPERAPP_PORTAL_ABAC_MAP[pathname];
          if (!requiredSuperAppActions || !enforcePortalAbacAny(res, proxyCtx.reqActor, requiredSuperAppActions)) {
            if (!requiredSuperAppActions) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'RBAC_SUPERAPP_ROUTE_DENIED' }));
            }
            return;
          }
        }

        // Wave-3 Sprint 05 (W3-5.3): Full canonical PostgreSQL parity for embedded /api/superapp/* & /api/pos|kds/* routes
        // Zero Edge RAM proxy fallbacks!
        if (pathname === '/api/superapp/express-checkout') {
          try {
            const rawResKey = String(body['reservationId'] ?? body['pnrCode'] ?? body['folioId'] ?? '').trim();
            if (!rawResKey) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_OR_PNR_REQUIRED' }));
              return;
            }
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const isUuid = uuidRe.test(rawResKey);
            let resolvedResId = isUuid ? rawResKey : '';
            if (!resolvedResId) {
              const lookup = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) =>
                client.query<{ reservation_id: string }>(
                  `SELECT reservation_id::text FROM public.reservation_master
                   WHERE tenant_id = $1::uuid AND UPPER(pnr_code) = UPPER($2)
                   LIMIT 1`,
                  [embedTenantUuid, rawResKey],
                ),
              );
              resolvedResId = lookup.rows[0]?.reservation_id ?? '';
            }
            if (!resolvedResId) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'RESERVATION_NOT_FOUND' }));
              return;
            }

            const isGuestPayableWindow = (w: {
              window_number: number;
              window_purpose: string | null;
              payer_cari_id: string | null;
            }): boolean => {
              // P0-08: Only windows explicitly routed to a valid City Ledger cari account (payer_cari_id IS NOT NULL)
              // may remain open after checkout. Any window with payer_cari_id IS NULL (including Window 3) MUST settle.
              return w.payer_cari_id === null;
            };

            const windowSnapshot = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const [winRes, metaRes] = await Promise.all([
                client.query<{
                  folio_window_id: string;
                  window_number: number;
                  window_purpose: string | null;
                  payer_cari_id: string | null;
                  seller_vkn_id: string;
                  balance_try: string;
                }>(
                  `SELECT fw.folio_window_id::text,
                          fw.window_number,
                          fw.window_purpose,
                          fw.payer_cari_id::text,
                          fw.seller_vkn_id::text,
                          COALESCE(SUM(
                            CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                                 THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                                 ELSE 0 END
                          ), 0)::numeric(18,2)::text AS balance_try
                     FROM public.folio_window fw
                     LEFT JOIN public.folio_ledger_entry le
                       ON le.folio_window_id = fw.folio_window_id AND le.tenant_id = fw.tenant_id
                    WHERE fw.tenant_id = $1::uuid
                      AND fw.reservation_id = $2::uuid
                    GROUP BY fw.folio_window_id, fw.window_number, fw.window_purpose, fw.payer_cari_id, fw.seller_vkn_id
                    ORDER BY fw.window_number ASC`,
                  [embedTenantUuid, resolvedResId],
                ),
                client.query<{
                  pnr_code: string;
                  assigned_unit_id: string | null;
                  primary_profile_id: string | null;
                  business_date: string;
                }>(
                  `SELECT rm.pnr_code,
                          rm.assigned_unit_id::text,
                          rm.primary_profile_id::text,
                          COALESCE(tc.current_business_date, CURRENT_DATE)::text AS business_date
                     FROM public.reservation_master rm
                     LEFT JOIN public.resort_tenant_campus tc ON tc.tenant_id = rm.tenant_id
                    WHERE rm.tenant_id = $1::uuid AND rm.reservation_id = $2::uuid
                    LIMIT 1`,
                  [embedTenantUuid, resolvedResId],
                ),
              ]);
              return { windows: winRes.rows, meta: metaRes.rows[0] };
            });

            const guestPayableWindows = windowSnapshot.windows.filter(isGuestPayableWindow);
            const untouchedNonGuestWindowIds = windowSnapshot.windows
              .filter((w) => !isGuestPayableWindow(w))
              .map((w) => w.folio_window_id);

            let guestPayableMoney = Money.zero('TRY');
            for (const w of guestPayableWindows) {
              const wm = Money.from(w.balance_try ?? '0.00', 'TRY');
              if (wm.toKurus() > 0n) {
                guestPayableMoney = guestPayableMoney.add(wm);
              }
            }

            const rawPaymentMethod = String(body['paymentMethod'] ?? body['tenderCode'] ?? '').trim().toUpperCase();
            const isEftMethod =
              rawPaymentMethod === 'EFT_IBAN_REF' ||
              rawPaymentMethod === 'EFT_IBAN' ||
              rawPaymentMethod === 'EFT' ||
              rawPaymentMethod === 'BANK_TRANSFER';

            // Enforce EFT_IBAN_REF 202 PENDING_BANK_VERIFICATION gate (never allow unverified EFT instant checkout!)
            if (isEftMethod && guestPayableMoney.toKurus() > 0n) {
              const ibanRef = String(body['ibanReference'] ?? body['referenceNo'] ?? body['paymentToken'] ?? '').trim();
              const staffActorUuid = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
                const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return tenantCtx.actorStaffUserUuid;
              });
              const ticketRepo = new ServiceTicketRepository(pgDriver);
              const verifyTicket = await ticketRepo.createTicket(
                {
                  tenantId: embedTenantUuid,
                  actorUserUuid: staffActorUuid,
                  actorRoleCode: proxyCtx.reqActor.roleCode || 'FRONT_DESK',
                  actorKind: 'STAFF',
                  departmentNo: 5,
                  privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode || 'FRONT_DESK'),
                },
                {
                  inboundChannel: 'GUEST_SUPERAPP',
                  categoryCode: 'BILLING_FINANCE_DISPUTE',
                  subject: `EFT/IBAN Express Checkout Verification — ${windowSnapshot.meta?.pnr_code ?? resolvedResId}`,
                  descriptionText: `Embedded Express Checkout EFT/IBAN verification required for ${guestPayableMoney.amount.toFixed(2)} TRY (ref: ${ibanRef || 'UNSPECIFIED'}). Stay remains CHECKED_IN until bank confirmation.`,
                  // P1-09: Route EFT bank-transfer verification tickets to Operational Finance & Accounting (Dept 16), never Dept 1 GM
                  targetDepartmentNo: 16,
                  priorityCode: 'HIGH',
                  reservationId: resolvedResId,
                  ...(windowSnapshot.meta?.assigned_unit_id ? { unitId: windowSnapshot.meta.assigned_unit_id } : {}),
                },
              );
              res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  checkedOut: false,
                  status: 'PENDING_BANK_VERIFICATION',
                  reservationId: resolvedResId,
                  folioBalanceTry: guestPayableMoney.amount.toFixed(2),
                  frontDeskTicketId: verifyTicket.ticket_id,
                  frontDeskTicketNo: verifyTicket.ticket_no,
                  untouchedNonGuestWindowIds,
                }),
              );
              return;
            }

            // Wave-4 Sprint 01 (W4-1.3): NEVER allow unpaid express checkout when guestPayableMoney > 0!
            if (guestPayableMoney.toKurus() > 0n && !rawPaymentMethod) {
              res.writeHead(402, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT',
                  folioBalanceTry: guestPayableMoney.amount.toFixed(2),
                  untouchedNonGuestWindowIds,
                  message:
                    'Guest folio has an outstanding balance. A valid paymentMethod and verified payment authorization are required before checkout.',
                }),
              );
              return;
            }

            const folioRepo = getCoreFolioNightAuditRepo();
            const resRepo = getReservationLifecycleRepo();
            let totalSettledMoney = Money.zero('TRY');
            const settledWindowIds: string[] = [];
            let settledAuthRef: string | null = null;
            let settledIntentId: string | null = null;

            if (guestPayableMoney.toKurus() > 0n) {
              const isCashMethod = rawPaymentMethod === 'CASH';
              if (!isCashMethod) {
                // Verify pre-authorized pay_by_link_intent if provided; otherwise online card capture fails closed (D3).
                const rawIntentId =
                  typeof body['paymentIntentId'] === 'string' && uuidRe.test(body['paymentIntentId'].trim())
                    ? body['paymentIntentId'].trim()
                    : null;
                let verifiedIntent: {
                  payment_intent_id: string;
                  amount_requested: string;
                  bank_rrn_auth_code: string | null;
                } | null = null;
                if (rawIntentId) {
                  verifiedIntent = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
                    const r = await client.query<{
                      payment_intent_id: string;
                      amount_requested: string;
                      bank_rrn_auth_code: string | null;
                    }>(
                      `SELECT payment_intent_id::text, amount_requested::text, bank_rrn_auth_code
                         FROM public.pay_by_link_intent
                        WHERE tenant_id = $1::uuid
                          AND payment_intent_id = $2::uuid
                          AND reservation_id = $3::uuid
                          AND webhook_status IN ('AUTHORIZED', 'VERIFIED', 'BANK_CONFIRMED', 'CAPTURED', 'PAID')
                          AND bank_rrn_auth_code IS NOT NULL
                        LIMIT 1`,
                      [embedTenantUuid, rawIntentId, resolvedResId],
                    );
                    return r.rows[0] ?? null;
                  });
                }

                if (
                  verifiedIntent &&
                  verifiedIntent.bank_rrn_auth_code &&
                  Money.from(verifiedIntent.amount_requested, 'TRY').toKurus() >= guestPayableMoney.toKurus()
                ) {
                  settledIntentId = verifiedIntent.payment_intent_id;
                  settledAuthRef = verifiedIntent.bank_rrn_auth_code;
                } else {
                  res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED',
                      message: 'Online card payment is not available. Pay at the front desk or by bank transfer.',
                    }),
                  );
                  return;
                }
              }

              const paymentTender = rawPaymentMethod || 'CREDIT_CARD';
              if (paymentTender.trim().toUpperCase() === 'CASH') {
                res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'CASH_TENDER_REQUIRES_STAFF_ACTOR',
                    message: 'Cash payments cannot be posted via guest express checkout.',
                  }),
                );
                return;
              }
            }

            // P0-10 / Wave-13 P0-02: Execute payment settlement, per-VKN e-Document invoice creation,
            // and CHECKED_OUT transition atomically in ONE single PostgreSQL transaction so no partial
            // failure can strand unpaid checked-out rooms and each seller_vkn_id gets its own invoice.
            const businessDate = windowSnapshot.meta?.business_date ?? new Date().toISOString().slice(0, 10);
            const primaryGuestWindow = guestPayableWindows[0] ?? windowSnapshot.windows[0];
            const paymentTenderAtomic = rawPaymentMethod || 'CREDIT_CARD';
            const createdInvoices: Array<{
              readonly invoiceId: string;
              readonly sellerVknId: string;
              readonly folioWindowIds: readonly string[];
            }> = [];

            const reservation = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const settledWindows: typeof guestPayableWindows = [];
              if (guestPayableMoney.toKurus() > 0n) {
                for (const w of guestPayableWindows) {
                  const wm = Money.from(w.balance_try ?? '0.00', 'TRY');
                  if (wm.toKurus() > 0n) {
                    await folioRepo.postFolioPaymentTx(client, embedTenantUuid, {
                      reservationId: resolvedResId,
                      windowNumber: w.window_number,
                      tenderCode: paymentTenderAtomic,
                      amountTry: wm.amount.toFixed(2),
                      postedByUserId: null,
                      description: `Embedded SuperApp Express Checkout Settlement (W${w.window_number})`,
                      referenceNo:
                        settledAuthRef ??
                        (body['referenceNo']
                          ? String(body['referenceNo'])
                          : body['paymentToken']
                            ? String(body['paymentToken'])
                            : null),
                    });
                    totalSettledMoney = totalSettledMoney.add(wm);
                    settledWindowIds.push(w.folio_window_id);
                    settledWindows.push(w);
                  }
                }

                if (settledIntentId) {
                  await client.query(
                    `UPDATE public.pay_by_link_intent
                        SET webhook_status = 'SETTLED', captured_at = COALESCE(captured_at, NOW()), updated_at = NOW()
                      WHERE tenant_id = $1::uuid AND payment_intent_id = $2::uuid`,
                    [embedTenantUuid, settledIntentId],
                  );
                }
              }

              const windowsToInvoice =
                settledWindows.length > 0
                  ? settledWindows
                  : guestPayableWindows.length > 0
                    ? guestPayableWindows
                    : primaryGuestWindow
                      ? [primaryGuestWindow]
                      : [];

              const windowsBySellerVkn = new Map<string, typeof windowsToInvoice>();
              for (const win of windowsToInvoice) {
                const winSellerVknId = win.seller_vkn_id?.trim() ?? '';
                if (!winSellerVknId) {
                  throw new Error(`LEGAL_ENTITY_VKN_NOT_FOUND: Folio window ${win.folio_window_id} has no seller_vkn_id.`);
                }
                const existing = windowsBySellerVkn.get(winSellerVknId);
                if (existing) {
                  if (!existing.some((x) => x.folio_window_id === win.folio_window_id)) {
                    existing.push(win);
                  }
                } else {
                  windowsBySellerVkn.set(winSellerVknId, [win]);
                }
              }

              for (const [groupSellerVknId, groupWindows] of windowsBySellerVkn.entries()) {
                const groupInvoiceId = crypto.randomUUID();
                const groupWindowIds = groupWindows.map((w) => w.folio_window_id);
                await client.query(
                  `INSERT INTO public.e_document_invoice (
                     invoice_id, tenant_id, folio_window_id, seller_vkn_id, buyer_cari_id,
                     gib_ettn_uuid, document_type, gib_invoice_number, fiscal_document_ts,
                     business_date, earliest_checkout_date, already_sent_to_gib, logo_sync_status
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid, NULL,
                     NULL, 'E_ARSIV', NULL, NOW(),
                     $5::date, $5::date, false, 'QUEUED'
                   )`,
                  [
                    groupInvoiceId,
                    embedTenantUuid,
                    groupWindowIds[0]!,
                    groupSellerVknId,
                    businessDate,
                  ],
                );
                await client.query(
                  `UPDATE public.folio_window
                      SET e_document_invoice_id = $3::uuid
                    WHERE tenant_id = $1::uuid
                      AND folio_window_id = ANY($2::uuid[])
                      AND seller_vkn_id = $4::uuid`,
                  [embedTenantUuid, groupWindowIds, groupInvoiceId, groupSellerVknId],
                );
                await client.query(
                  `INSERT INTO public.integration_transactional_outbox (
                     outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status
                   ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_SALES_INVOICE', $4, $5::jsonb, 'PENDING')
                   ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                  [
                    crypto.randomUUID(),
                    embedTenantUuid,
                    groupSellerVknId,
                    `LOGO_INV:${groupInvoiceId}`,
                    JSON.stringify({
                      invoiceId: groupInvoiceId,
                      sellerVknId: groupSellerVknId,
                      folioWindowIds: groupWindowIds,
                    }),
                  ],
                );
                createdInvoices.push({
                  invoiceId: groupInvoiceId,
                  sellerVknId: groupSellerVknId,
                  folioWindowIds: groupWindowIds,
                });
              }

              return resRepo.transitionReservationStatusTx(
                client,
                embedTenantUuid,
                resolvedResId,
                'CHECKED_OUT',
                {
                  actorUserId: proxyCtx.reqActor.id,
                  allowOpenBalance:
                    untouchedNonGuestWindowIds.length > 0 &&
                    guestPayableMoney.toKurus() === totalSettledMoney.toKurus() &&
                    can(proxyCtx.reqActor, 'FO_CHECKOUT_EXECUTE').allowed,
                },
              );
            });
            const eDocumentInvoiceId = createdInvoices[0]?.invoiceId ?? null;
            // W5-2.1 / W7-02.2: Inline critical statutory dispatch for Logo sales invoice & KBS 1774 departure
            await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(embedTenantId, {
              targetSystems: [
                'LOGO_SALES_INVOICE',
                'KBS_CIKIS',
                'KBS_EGM',
                'KBS_JANDARMA',
              ],
            });
            await refreshLivePgSnapshot(embedTenantId, true, 'core-pms');
            const payloadJson = JSON.stringify({
              ok: true,
              checkedOut: true,
              reservationId: resolvedResId,
              balanceBeforeTry: guestPayableMoney.amount.toFixed(2),
              paymentPostedTry: totalSettledMoney.amount.toFixed(2),
              remainingFolioBalanceTry: '0.00',
              eDocumentInvoiceId,
              eDocumentInvoices: createdInvoices,
              gibInvoiceNumber: null,
              logoSyncStatus: 'QUEUED',
              ettnUuid: null,
              eArchiveDocNo: null,
              settledWindowIds,
              untouchedNonGuestWindowIds,
              reservation,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(payloadJson);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const status =
              msg.includes('OPEN_FOLIO') ||
              msg.includes('CHECKOUT_BLOCKED') ||
              msg.includes('BALANCE') ||
              msg.includes('FOLIO_BUSINESS_DATE_CLOSED') ||
              msg.includes('FOLIO_LEDGER_APPEND_ONLY') ||
              msg.includes('CASHIER_SHIFT_NOT_OPEN')
                ? 409
                : 422;
            const safe = toClientSafeError(err, 'EXPRESS_CHECKOUT_ERROR');
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/superapp/book-thermal-bath') {
          try {
            const spaRepo = new CanonicalFnbSpaRepository(getSharedPostgresPoolDriver());
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let guestProfileId = String(body['guestProfileId'] ?? '').trim();
            let cabinId = String(body['cabinId'] ?? body['bathSuiteId'] ?? '').trim();
            let serviceId = String(body['serviceId'] ?? '').trim();
            let appointmentStartTs = String(body['appointmentStartTs'] ?? body['slotStartIso'] ?? '').trim();

            if (!appointmentStartTs && (body['bookingDate'] || body['startTime'])) {
              const bDate = String(body['bookingDate'] ?? new Date().toISOString().slice(0, 10)).trim();
              const sTime = String(body['startTime'] ?? '10:00').trim();
              const [hh = '10', mm = '00'] = sTime.split(':');
              appointmentStartTs = new Date(`${bDate}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00+03:00`).toISOString();
            }
            if (!appointmentStartTs) {
              appointmentStartTs = new Date().toISOString();
            }

            if (!uuidRe.test(guestProfileId) || !uuidRe.test(cabinId) || (serviceId && !uuidRe.test(serviceId))) {
              const resolved = await getSharedPostgresPoolDriver().withTenantTransaction(embedTenantUuid, async (client) => {
                let gId = guestProfileId;
                if (!uuidRe.test(gId) && body['reservationId'] && uuidRe.test(String(body['reservationId']))) {
                  const r = await client.query<{ primary_profile_id: string }>(
                    `SELECT primary_profile_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
                    [embedTenantUuid, String(body['reservationId'])],
                  );
                  gId = r.rows[0]?.primary_profile_id ?? gId;
                }
                let cId = cabinId;
                if (!uuidRe.test(cId)) {
                  const c = await client.query<{ cabin_id: string }>(
                    cId
                      ? `SELECT cabin_id::text FROM public.spa_cabin_resource WHERE tenant_id = $1::uuid AND UPPER(cabin_code) = UPPER($2) LIMIT 1`
                      : `SELECT cabin_id::text FROM public.spa_cabin_resource WHERE tenant_id = $1::uuid AND is_private_family_bath = true LIMIT 1`,
                    cId ? [embedTenantUuid, cId] : [embedTenantUuid],
                  );
                  cId = c.rows[0]?.cabin_id ?? cId;
                }
                let sId = serviceId;
                if (sId && !uuidRe.test(sId)) {
                  const s = await client.query<{ service_id: string }>(
                    `SELECT service_id::text FROM public.spa_service_menu_item WHERE tenant_id = $1::uuid AND UPPER(service_code) = UPPER($2) LIMIT 1`,
                    [embedTenantUuid, sId],
                  );
                  sId = s.rows[0]?.service_id ?? '';
                }
                return { gId, cId, sId };
              });
              guestProfileId = resolved.gId;
              cabinId = resolved.cId;
              serviceId = resolved.sId;
            }

            const booking = await spaRepo.bookSpaAppointmentAtomic(embedTenantUuid, {
              guestProfileId,
              cabinId,
              ...(serviceId ? { serviceId } : {}),
              ...(body['reservationId'] ? { reservationId: String(body['reservationId']) } : {}),
              ...(body['therapistUserId'] ? { therapistUserId: String(body['therapistUserId']) } : {}),
              appointmentStartTs,
              ...(body['durationMinutes'] !== undefined ? { durationMinutes: Number(body['durationMinutes']) } : {}),
              requiresThermalRefill: body['requiresThermalRefill'] !== false,
              requiresMedicalClearance: body['requiresMedicalClearance'] !== undefined ? Boolean(body['requiresMedicalClearance']) : true,
            });
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          } catch (err) {
            const pgCode =
              typeof err === 'object' && err !== null && 'code' in err
                ? String((err as { code?: unknown }).code ?? '')
                : '';
            if (pgCode === '23P01') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION',
                  message: 'Requested thermal bath cabin overlaps an existing booking (25-minute thermal buffer enforced).',
                }),
              );
              return;
            }
            const msg = err instanceof Error ? err.message : String(err);
            const status =
              typeof err === 'object' && err !== null && 'httpStatus' in err && typeof (err as { httpStatus?: unknown }).httpStatus === 'number'
                ? Number((err as { httpStatus: number }).httpStatus)
                : typeof err === 'object' && err !== null && 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number'
                  ? Number((err as { statusCode: number }).statusCode)
                  : 422;
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: pgCode || msg, message: msg }));
          }
          return;
        }

        if (pathname === '/api/superapp/mobile-checkin') {
          try {
            const rawResId = String(body['reservationId'] ?? '').trim();
            if (!rawResId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'RESERVATION_ID_REQUIRED' }));
              return;
            }
            // Wave-5 Sprint 01 (W5-1.4): Enforce explicit KVKK Law 6698 consent & guest signature on :4100 embedded mobile-checkin
            const kvkkConsentOk = body['kvkkConsent'] === true || body['kvkkConsentAccepted'] === true;
            if (!kvkkConsentOk) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KVKK_CONSENT_REQUIRED',
                  message: 'Explicit KVKK Law 6698 consent (kvkkConsent: true) is required for mobile check-in.',
                }),
              );
              return;
            }
            const rawSigData = String(
              body['signatureData'] ?? body['digitalSignatureData'] ?? body['regCardSignatureUri'] ?? '',
            ).trim();
            const signaturePresent = rawSigData.length > 0 || body['signatureAccepted'] === true;
            if (!signaturePresent) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'SIGNATURE_REQUIRED',
                  message: 'Guest digital signature (signatureData or signatureAccepted: true) is required for mobile check-in.',
                }),
              );
              return;
            }
            // Wave-4 Sprint 01 (W4-1.3): Enforce businessDate >= arrivalDate before flipping reservation to CHECKED_IN!
            const pgDriver = getSharedPostgresPoolDriver();
            const kvkkVersion =
              typeof body['kvkkConsentVersion'] === 'string' && body['kvkkConsentVersion'].trim()
                ? body['kvkkConsentVersion'].trim().slice(0, 64)
                : 'KVKK-6698-2026-V1';
            const resDateCheck = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const r = await client.query<{
                reservation_id: string;
                pnr_code: string;
                reservation_status: string;
                guest_profile_id: string | null;
                arrival_date: string;
                business_date: string;
              }>(
                `SELECT rm.reservation_id::text,
                        rm.pnr_code,
                        rm.reservation_status,
                        rm.primary_profile_id::text AS guest_profile_id,
                        TO_CHAR(rm.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                        TO_CHAR(COALESCE(tc.current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS business_date
                   FROM public.reservation_master rm
                   LEFT JOIN public.resort_tenant_campus tc ON tc.tenant_id = rm.tenant_id
                  WHERE rm.tenant_id = $1::uuid
                    AND (rm.reservation_id::text = $2 OR UPPER(rm.pnr_code) = UPPER($2))
                  LIMIT 1`,
                [embedTenantUuid, rawResId],
              );
              const found = r.rows[0] ?? null;
              if (found?.guest_profile_id) {
                const rawDoc = String(body['tcknOrPassport'] ?? body['tckn'] ?? body['passportNumber'] ?? '').trim();
                const isTckn = /^\d{11}$/.test(rawDoc);
                let tcknEnc: string | null = null;
                let passportEnc: string | null = null;
                let blindIdx: string | null = null;
                let keyVersion: number | null = null;
                if (rawDoc) {
                  blindIdx = computeIdentityDocBlindIndex(rawDoc);
                  const keyRepo = new PostgresSubjectEncryptionKeyRepository({
                    driver: pgDriver,
                    kmsProvider: new EnvKvkkKmsProvider(),
                  });
                  const { dekBuffer, keyVersion: kv } = await keyRepo.ensureOrLoadSubjectDekTx(client, {
                    profileId: found.guest_profile_id,
                    tenantId: embedTenantUuid,
                  });
                  keyVersion = kv;
                  if (isTckn) {
                    tcknEnc = encryptSubjectPiiFieldWithDek(rawDoc, dekBuffer, kv);
                  } else {
                    passportEnc = encryptSubjectPiiFieldWithDek(rawDoc, dekBuffer, kv);
                  }
                }
                await client.query(
                  `UPDATE public.golden_profile
                      SET kvkk_consent_accepted = TRUE,
                          kvkk_consent_at = COALESCE(kvkk_consent_at, NOW()),
                          kvkk_consent_version = COALESCE(NULLIF($3, ''), kvkk_consent_version),
                          tckn_or_passport = CASE WHEN $7::text IS NOT NULL THEN NULL ELSE tckn_or_passport END,
                          tckn_encrypted = COALESCE($4, tckn_encrypted),
                          passport_encrypted = COALESCE($5, passport_encrypted),
                          identity_doc_blind_index = COALESCE($7, identity_doc_blind_index),
                          key_version = COALESCE($6, key_version)
                    WHERE tenant_id = $1::uuid
                      AND profile_id = $2::uuid
                      AND COALESCE(tckn_or_passport, '') <> '[KVKK_SHREDDED]'`,
                  [embedTenantUuid, found.guest_profile_id, kvkkVersion, tcknEnc, passportEnc, keyVersion, blindIdx],
                );
              }
              return found;
            });
            if (
              resDateCheck &&
              resDateCheck.arrival_date &&
              resDateCheck.business_date &&
              resDateCheck.business_date < resDateCheck.arrival_date
            ) {
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  status: 'PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE',
                  preCheckInStatus: 'PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE',
                  checkedIn: false,
                  reservationId: resDateCheck.reservation_id,
                  pnrCode: resDateCheck.pnr_code,
                  reservationStatus: resDateCheck.reservation_status,
                  arrivalDate: resDateCheck.arrival_date,
                  businessDate: resDateCheck.business_date,
                  message:
                    'Pre-check-in recorded. Reservation remains CONFIRMED until property business date reaches arrival date.',
                }),
              );
              return;
            }

            const reservation = await getReservationLifecycleRepo().transitionReservationStatus(
              embedTenantId,
              resDateCheck?.reservation_id ?? rawResId,
              'CHECKED_IN',
              {
                tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : undefined,
                actorUserId: proxyCtx.reqActor.id,
              },
            );
            await refreshLivePgSnapshot(embedTenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, reservation }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: msg }));
          }
          return;
        }

        if (pathname === '/api/superapp/aidat-mahsup') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const rawContractRef = String(body['tsContractId'] ?? body['contractId'] ?? body['deedId'] ?? '').trim();
            const rawOwnerRef = String(body['ownerId'] ?? body['ownerProfileId'] ?? '').trim();
            const rawPayoutId = String(body['payoutId'] ?? '').trim();

            let resolvedContractId = uuidRe.test(rawContractRef) ? rawContractRef : '';
            if (!resolvedContractId) {
              const lookup = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
                if (rawContractRef) {
                  const byNo = await client.query<{ ts_contract_id: string }>(
                    `SELECT ts_contract_id::text FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid AND UPPER(contract_no) = UPPER($2) LIMIT 1`,
                    [embedTenantUuid, rawContractRef],
                  );
                  if (byNo.rows[0]?.ts_contract_id) return byNo.rows[0].ts_contract_id;
                }
                if (uuidRe.test(rawOwnerRef)) {
                  const byOwner = await client.query<{ ts_contract_id: string }>(
                    `SELECT ts_contract_id::text FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid AND buyer_profile_id = $2::uuid
                      ORDER BY signed_at DESC LIMIT 1`,
                    [embedTenantUuid, rawOwnerRef],
                  );
                  if (byOwner.rows[0]?.ts_contract_id) return byOwner.rows[0].ts_contract_id;
                }
                return '';
              });
              resolvedContractId = lookup;
            }
            if (!resolvedContractId) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TIMESHARE_CONTRACT_NOT_FOUND' }));
              return;
            }

            const fiscalYearVal =
              body['fiscalYear'] !== undefined && Number.isFinite(Number(body['fiscalYear']))
                ? Math.trunc(Number(body['fiscalYear']))
                : new Date().getUTCFullYear();
            const paymentDateStr =
              typeof body['mahsupDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body['mahsupDate'])
                ? body['mahsupDate']
                : typeof body['paymentDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body['paymentDate'])
                  ? body['paymentDate']
                  : undefined;

            const tsRepo = new TimeshareHoaRepository(pgDriver);
            const mahsupResult = await tsRepo.executeRentalPoolMahsup(embedTenantUuid, {
              tsContractId: resolvedContractId,
              fiscalYear: fiscalYearVal,
              ...(paymentDateStr ? { paymentDate: paymentDateStr } : {}),
              settleUnsettledPayoutsOnly: true,
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...mahsupResult }));
          } catch (err) {
            if (err instanceof TimeshareConflictError) {
              const safe = toClientSafeError(err, err.code);
              res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
              return;
            }
            const safe = toClientSafeError(err, 'AIDAT_MAHSUP_ERROR');
            if (safe.internal) console.error('[/api/superapp/aidat-mahsup]', err);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/superapp/assembly-vote') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const resolutionId = String(body['resolutionId'] ?? 'GA-2026-RES-01').trim();
            const voterOwnerId = String(body['voterOwnerId'] ?? body['ownerId'] ?? body['ownerProfileId'] ?? '').trim();
            const contractRef = String(body['tsContractId'] ?? body['contractId'] ?? '').trim();
            const voteChoiceRaw = String(body['vote'] ?? body['voteChoice'] ?? 'KABUL').trim().toUpperCase();
            const voteChoice: 'KABUL' | 'RED' | 'CEKIMSER' =
              voteChoiceRaw === 'RED' ? 'RED' : voteChoiceRaw === 'CEKIMSER' ? 'CEKIMSER' : 'KABUL';
            const agendaType = String(body['agendaType'] ?? 'STANDARD').trim().toUpperCase();
            const proxyRepId = String(body['proxyRepresentativeId'] ?? body['proxyHolderProfileId'] ?? '').trim();
            const boardIbraExcluded = Boolean(
              body['boardIbraExcluded'] ?? (agendaType === 'BOARD_DISCHARGE_IBRA' && body['isBoardMember']),
            );

            const voteOutcome = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const bdRes = await client.query<{ bd: string }>(
                `SELECT COALESCE(current_business_date, CURRENT_DATE)::text AS bd
                   FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
                [embedTenantUuid],
              );
              const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
              const assemblySessionId = String(body['assemblySessionId'] ?? resolutionId ?? businessDate).slice(0, 64);

              // Load owner deed contracts from PG — NEVER trust client arsaPayi!
              const contractsRes = await client.query<{
                ts_contract_id: string;
                buyer_profile_id: string;
                tapu_unit_share_num: number;
                tapu_unit_share_den: number;
                period_co_owner_num: number;
                period_co_owner_den: number;
              }>(
                uuidRe.test(contractRef)
                  ? `SELECT ts_contract_id::text, buyer_profile_id::text,
                            tapu_unit_share_num, tapu_unit_share_den,
                            COALESCE(period_co_owner_num, 1) AS period_co_owner_num,
                            COALESCE(period_co_owner_den, 1) AS period_co_owner_den
                       FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`
                  : `SELECT ts_contract_id::text, buyer_profile_id::text,
                            tapu_unit_share_num, tapu_unit_share_den,
                            COALESCE(period_co_owner_num, 1) AS period_co_owner_num,
                            COALESCE(period_co_owner_den, 1) AS period_co_owner_den
                       FROM public.timeshare_deed_contract
                      WHERE tenant_id = $1::uuid
                        AND (buyer_profile_id::text = $2 OR UPPER(contract_no) = UPPER($2))`,
                [embedTenantUuid, uuidRe.test(contractRef) ? contractRef : voterOwnerId],
              );
              if (contractsRes.rows.length === 0) {
                return { notFound: true as const };
              }

              let dbArsaShare = RationalShare.from(0n, 1n);
              for (const c of contractsRes.rows) {
                const unitShare = RationalShare.from(BigInt(c.tapu_unit_share_num), BigInt(c.tapu_unit_share_den));
                const coOwnerShare = RationalShare.from(BigInt(c.period_co_owner_num), BigInt(c.period_co_owner_den));
                dbArsaShare = dbArsaShare.add(unitShare.multiply(coOwnerShare));
              }
              const ONE_THIRD = RationalShare.from(1n, 3n);
              const cappedAtOneThird = dbArsaShare.greaterThan(ONE_THIRD);
              const resolvedOwnerProfileId = contractsRes.rows[0]!.buyer_profile_id;

              const ownerCountRes = await client.query<{ cnt: number }>(
                `SELECT COUNT(DISTINCT buyer_profile_id)::int AS cnt
                   FROM public.timeshare_deed_contract
                  WHERE tenant_id = $1::uuid
                    AND contract_status NOT IN ('CANCELLED', 'CAYMA_RESCINDED')`,
                [embedTenantUuid],
              );
              const dbTotalOwners = Number(ownerCountRes.rows[0]?.cnt ?? 1);
              // P1-07: Compute totalOwners strictly from PostgreSQL (never trust client body.totalResortOwners)
              const totalOwners = Math.max(1, dbTotalOwners);

              let resolvedProxyHolderProfileId: string | null = null;
              if (proxyRepId && proxyRepId !== voterOwnerId && proxyRepId !== resolvedOwnerProfileId) {
                if (uuidRe.test(proxyRepId)) {
                  const pFound = await client.query<{ profile_id: string }>(
                    `SELECT profile_id::text FROM public.golden_profile
                      WHERE tenant_id = $1::uuid AND profile_id = $2::uuid LIMIT 1`,
                    [embedTenantUuid, proxyRepId],
                  );
                  resolvedProxyHolderProfileId = pFound.rows[0]?.profile_id ?? null;
                }
                if (!resolvedProxyHolderProfileId) {
                  const detProxyUuid = toDeterministicUuid(`proxy_holder:${embedTenantUuid}`, proxyRepId);
                  await client.query(
                    `INSERT INTO public.golden_profile (
                       profile_id, tenant_id, first_name, last_name, citizenship_country
                     ) VALUES ($1::uuid, $2::uuid, 'Proxy', $3, 'TR')
                     ON CONFLICT (profile_id) DO NOTHING`,
                    [detProxyUuid, embedTenantUuid, proxyRepId.slice(0, 64)],
                  );
                  resolvedProxyHolderProfileId = detProxyUuid;
                }
              }

              // Enforce Law 634 KMK Art. 31/4 5% (1/20) proxy cap purely from live PG rows
              if (resolvedProxyHolderProfileId && resolvedProxyHolderProfileId !== resolvedOwnerProfileId) {
                const pgCountRes = await client.query<{ held_cnt: number }>(
                  `SELECT COUNT(DISTINCT owner_profile_id)::int AS held_cnt
                     FROM public.hoa_general_assembly_proxy_vote
                    WHERE tenant_id = $1::uuid
                      AND assembly_session_id = $2
                      AND proxy_holder_profile_id = $3::uuid
                      AND owner_profile_id <> $4::uuid`,
                  [embedTenantUuid, assemblySessionId, resolvedProxyHolderProfileId, resolvedOwnerProfileId],
                );
                const pgHeldWithCurrent = Number(pgCountRes.rows[0]?.held_cnt ?? 0) + 1;
                // P1-07: Compute heldProxyCount strictly from PostgreSQL (never trust client body.heldProxyCount)
                const proxyEval = evaluateKmkArt31ProxyLimit(totalOwners, pgHeldWithCurrent);
                if (!proxyEval.allowed) {
                  return { proxyRejected: true as const, proxyEval };
                }
              }

              const assemblyVoteUuid = toDeterministicUuid(
                `hoa_proxy:${embedTenantUuid}`,
                `${assemblySessionId}:${resolvedOwnerProfileId}`,
              );
              const resolutionNo =
                (Math.abs(crypto.createHash('sha256').update(resolutionId).digest().readInt16BE(0)) % 30000) + 1;
              const ballotUuid = toDeterministicUuid(
                `hoa_ballot:${embedTenantUuid}`,
                `${assemblySessionId}:${resolvedOwnerProfileId}:${resolutionId}`,
              );
              const rawShareStr = dbArsaShare.toDecimal().toFixed(4);
              const cappedShareStr = cappedAtOneThird ? '0.3333' : rawShareStr;

              await client.query(
                `INSERT INTO public.hoa_general_assembly_proxy_vote (
                   assembly_vote_id, tenant_id, assembly_date, assembly_session_id,
                   owner_profile_id, proxy_holder_profile_id,
                   raw_share_votes, capped_effective_votes, ibra_conflict_excluded
                 ) VALUES ($1::uuid, $2::uuid, $3::date, $4, $5::uuid, $6::uuid, $7::numeric(10,4), $8::numeric(10,4), $9)
                 ON CONFLICT (assembly_vote_id) DO UPDATE SET
                   assembly_session_id = EXCLUDED.assembly_session_id,
                   proxy_holder_profile_id = EXCLUDED.proxy_holder_profile_id,
                   raw_share_votes = EXCLUDED.raw_share_votes,
                   capped_effective_votes = EXCLUDED.capped_effective_votes,
                   ibra_conflict_excluded = EXCLUDED.ibra_conflict_excluded`,
                [
                  assemblyVoteUuid,
                  embedTenantUuid,
                  businessDate,
                  assemblySessionId,
                  resolvedOwnerProfileId,
                  resolvedProxyHolderProfileId,
                  rawShareStr,
                  cappedShareStr,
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
                  embedTenantUuid,
                  assemblyVoteUuid,
                  resolutionNo,
                  resolutionId.slice(0, 120),
                  agendaType === 'BOARD_DISCHARGE_IBRA',
                  voteChoice,
                  boardIbraExcluded ? '0.0000' : cappedShareStr,
                ],
              );

              return {
                notFound: false as const,
                proxyRejected: false as const,
                assemblyVoteId: assemblyVoteUuid,
                ballotId: ballotUuid,
                assemblySessionId,
                ownerProfileId: resolvedOwnerProfileId,
                proxyHolderProfileId: resolvedProxyHolderProfileId,
                arsaPayi: dbArsaShare.toString(),
                rawShareVotes: rawShareStr,
                cappedEffectiveVotes: cappedShareStr,
                cappedAtOneThird,
                voteChoice,
              };
            });

            if (voteOutcome.notFound) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'OWNER_DEED_NOT_FOUND' }));
              return;
            }
            if (voteOutcome.proxyRejected) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'KMK_ART_31_PROXY_CAP_EXCEEDED',
                  message: `Proxy cap exceeded under Law 634 KMK Art. 31/4 (max ${voteOutcome.proxyEval.maxAllowed} proxies for ${voteOutcome.proxyEval.totalIndependentUnits} owners).`,
                  proxyEval: voteOutcome.proxyEval,
                }),
              );
              return;
            }

            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...voteOutcome }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: msg }));
          }
          return;
        }

        if (pathname === '/api/pos/fire-course') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkId = String(body['checkId'] ?? '').trim();
            if (!checkId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'CHECK_ID_REQUIRED' }));
              return;
            }
            const courseNumber = Math.max(1, parseInt(String(body['courseNumber'] ?? '1'), 10) || 1);
            const explicitStationCode =
              typeof body['station'] === 'string' && body['station'].trim()
                ? body['station'].trim().slice(0, 24)
                : typeof body['kdsStationCode'] === 'string' && body['kdsStationCode'].trim()
                  ? body['kdsStationCode'].trim().slice(0, 24)
                  : undefined;
            const ticketCode = String(body['ticketId'] ?? body['ticketCode'] ?? `TKT-${Date.now().toString(36).toUpperCase()}`).trim().slice(0, 64);

            const firedResult = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId)
                ? checkId.toLowerCase()
                : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

              const existingHdrRes = await client.query<{ profit_center_id: string }>(
                `SELECT profit_center_id::text FROM public.pos_check_header
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid LIMIT 1`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const requestedPcUuid = String(
                body['profitCenterId'] ?? body['profitCenterUuid'] ?? existingHdrRes.rows[0]?.profit_center_id ?? '',
              ).trim();
              if (!requestedPcUuid) {
                throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to fire a POS course.');
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, requestedPcUuid);

              const fireBusinessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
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
                  fireBusinessDate,
                  checkId.slice(0, 64),
                ],
              );

              const pgLines = await client.query<{
                check_line_id: string;
                plu_kds_station_code: string | null;
                existing_kds_station_code: string | null;
              }>(
                `SELECT l.check_line_id::text,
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
                [tenantCtx.tenantUuid, posCheckUuid, courseNumber],
              );

              const targetLines: Array<{ checkLineId: string; stationCode: string }> = pgLines.rows.map((r) => ({
                checkLineId: r.check_line_id,
                stationCode: (
                  r.existing_kds_station_code?.trim() ||
                  r.plu_kds_station_code?.trim() ||
                  explicitStationCode ||
                  'HOT_LINE'
                ).slice(0, 24),
              }));
              if (targetLines.length === 0) {
                throw new Error('POS_PLU_NOT_FOUND: no active check lines found for course fire.');
              }

              const uniqueStations = new Set(targetLines.map((l) => l.stationCode));
              const isMultiStationFire = uniqueStations.size > 1;
              const resolveStationTicketCode = (stCode: string): string =>
                isMultiStationFire
                  ? `${ticketCode.slice(0, Math.max(1, 63 - stCode.length))}-${stCode}`
                  : ticketCode;

              for (const line of targetLines) {
                const stTicketCode = resolveStationTicketCode(line.stationCode);
                await client.query(
                  `INSERT INTO public.pos_kds_ticket_state (
                     check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status, ticket_code, course_number, fired_at
                   ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'FIRED', $5, $6, NOW())
                   ON CONFLICT (check_line_id) DO UPDATE SET
                     kds_station_code = COALESCE(NULLIF(TRIM(public.pos_kds_ticket_state.kds_station_code), ''), EXCLUDED.kds_station_code),
                     kds_status = 'FIRED',
                     ticket_code = EXCLUDED.ticket_code,
                     course_number = EXCLUDED.course_number,
                     fired_at = COALESCE(public.pos_kds_ticket_state.fired_at, NOW())`,
                  [line.checkLineId, tenantCtx.tenantUuid, pc.vknUuid, line.stationCode, stTicketCode, courseNumber],
                );
              }

              const firedStations = Array.from(uniqueStations);
              const firedTickets = firedStations.map((stCode) => ({
                ticketId: resolveStationTicketCode(stCode),
                checkId,
                courseNumber,
                station: stCode,
                status: 'FIRED',
              }));
              return {
                posCheckId: posCheckUuid,
                ticketId: firedTickets[0]?.ticketId ?? ticketCode,
                courseNumber,
                station: firedStations[0] ?? explicitStationCode ?? 'HOT_LINE',
                firedStations,
                firedTickets,
                firedLineIds: targetLines.map((l) => l.checkLineId),
              };
            });

            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, status: 'FIRED', ...firedResult }));
          } catch (err) {
            const safe = toClientSafeError(err, 'POS_FIRE_COURSE_ERROR');
            if (safe.internal) console.error('[/api/pos/fire-course]', err);
            const status = resolveTenantContextErrorHttpStatus(err) ?? 422;
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/kds/bump-ticket' || pathname === '/api/kds/stage-ticket') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const ticketCode = String(body['ticketId'] ?? body['ticketCode'] ?? '').trim();
            const checkLineIdInput = String(body['checkLineId'] ?? '').trim();
            const stationFilter =
              typeof body['station'] === 'string' && body['station'].trim()
                ? body['station'].trim().slice(0, 24)
                : null;
            if (!ticketCode && !uuidRe.test(checkLineIdInput)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TICKET_ID_OR_CHECK_LINE_ID_REQUIRED' }));
              return;
            }
            const rawNext = String(body['nextStatus'] ?? body['status'] ?? 'SERVED').trim().toUpperCase();
            const nextStatus: 'IN_PREP' | 'READY' | 'SERVED' | 'BUMPED' =
              rawNext === 'IN_PREP' ? 'IN_PREP' : rawNext === 'READY' ? 'READY' : rawNext === 'BUMPED' ? 'BUMPED' : 'SERVED';

            const bumped = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const resolvedLineUuid = uuidRe.test(checkLineIdInput)
                ? checkLineIdInput.toLowerCase()
                : toDeterministicUuid(`kds_line:${embedTenantUuid}`, ticketCode);

              const upd = await client.query<{ check_line_id: string; ticket_code: string | null; kds_station_code: string }>(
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
                  RETURNING check_line_id::text, ticket_code, kds_station_code`,
                [embedTenantUuid, ticketCode, nextStatus, resolvedLineUuid, stationFilter],
              );

              if ((upd.rowCount ?? 0) === 0 || upd.rows.length === 0) {
                const err = new Error(`KDS_TICKET_NOT_FOUND: Ticket ${ticketCode || checkLineIdInput} not found in PostgreSQL.`) as Error & {
                  statusCode?: number;
                  code?: string;
                };
                err.statusCode = 404;
                err.code = 'KDS_TICKET_NOT_FOUND';
                throw err;
              }

              const updatedLineIds = upd.rows.map((r) => r.check_line_id);
              const matchedStation = upd.rows[0]?.kds_station_code;
              const matchedTicketCode = upd.rows[0]?.ticket_code || ticketCode || resolvedLineUuid;
              return { ticketId: matchedTicketCode, station: matchedStation, status: nextStatus, updatedLineIds };
            });

            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...bumped }));
          } catch (err) {
            const e = err as Error & { statusCode?: number; code?: string };
            const safe = toClientSafeError(err, 'KDS_BUMP_ERROR');
            if (safe.internal) console.error('[/api/kds/bump-ticket]', err);
            res.writeHead(e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/kds/recall-ticket') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const ticketCode = String(body['ticketId'] ?? body['ticketCode'] ?? '').trim();
            const stationFilter =
              typeof body['station'] === 'string' && body['station'].trim()
                ? body['station'].trim().slice(0, 24)
                : null;
            if (!ticketCode) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_TICKET_ID' }));
              return;
            }
            const recalled = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const kdsLineUuid = toDeterministicUuid(`kds_line:${embedTenantUuid}`, ticketCode);
              const recRes = await client.query<{ recall_count: number }>(
                `UPDATE public.pos_kds_ticket_state
                    SET kds_status = 'IN_PREP',
                        recalled_at = now(),
                        recall_count = COALESCE(recall_count, 0) + 1
                  WHERE tenant_id = $1::uuid
                    AND (ticket_code = $2 OR ticket_code || '-' || kds_station_code = $2 OR check_line_id = $3::uuid)
                    AND ($4::varchar IS NULL OR kds_station_code = $4::varchar)
                  RETURNING recall_count`,
                [embedTenantUuid, ticketCode, kdsLineUuid, stationFilter],
              );
              if ((recRes.rowCount ?? 0) === 0) {
                const err = new Error(`KDS_TICKET_NOT_FOUND: Ticket ${ticketCode} not found.`) as Error & {
                  statusCode?: number;
                  code?: string;
                };
                err.statusCode = 404;
                err.code = 'KDS_TICKET_NOT_FOUND';
                throw err;
              }
              return { ticketId: ticketCode, status: 'IN_PREP', recallCount: recRes.rows[0]?.recall_count ?? 1 };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...recalled }));
          } catch (err) {
            const e = err as Error & { statusCode?: number; code?: string };
            const safe = toClientSafeError(err, 'KDS_RECALL_ERROR');
            if (safe.internal) console.error('[/api/kds/recall-ticket]', err);
            res.writeHead(e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/resolve-wristband' || pathname === '/api/pos/wristband-lookup') {
          try {
            const wristbandUid = String(
              body['wristbandUid'] ??
                body['wristbandId'] ??
                body['uid'] ??
                searchParams.get('uid') ??
                searchParams.get('wristbandUid') ??
                '',
            ).trim();
            if (!wristbandUid) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'WRISTBAND_UID_REQUIRED' }));
              return;
            }
            const pgDriver = getSharedPostgresPoolDriver();
            const lookupResult = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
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
                `SELECT cmp.credential_id::text, cmp.mifare_uid_hex, cmp.scope_1_door_status,
                        cmp.scope_2_wallet_mode, cmp.scope_4_board_code,
                        cmp.daily_spend_cap_try::numeric(18,2)::text AS daily_spend_cap_try,
                        cmp.prepaid_wallet_bal_try::numeric(18,2)::text AS prepaid_wallet_bal_try,
                        cmp.revoked_at, cmp.stay_id::text, rm.reservation_id::text, rm.pnr_code,
                        rm.reservation_status, COALESCE(rm.no_post_flag, FALSE) AS no_post_flag,
                        rm.assigned_unit_id::text AS unit_id, pu.unit_number,
                        gp.first_name AS guest_first_name, gp.last_name AS guest_last_name, gp.vip_loyalty_tier
                   FROM public.credential_media_pass cmp
                   LEFT JOIN public.reservation_stay_occupant rso ON rso.stay_id = cmp.stay_id AND rso.tenant_id = cmp.tenant_id
                   LEFT JOIN public.reservation_master rm ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = cmp.tenant_id
                   LEFT JOIN public.physical_unit pu ON pu.unit_id = COALESCE(rm.assigned_unit_id, rso.unit_id) AND pu.tenant_id = cmp.tenant_id
                   LEFT JOIN public.golden_profile gp ON gp.profile_id = COALESCE(cmp.holder_profile_id, rm.primary_profile_id) AND gp.tenant_id = cmp.tenant_id
                  WHERE cmp.tenant_id = $1::uuid AND LOWER(cmp.mifare_uid_hex) = LOWER($2)
                  ORDER BY (CASE WHEN cmp.revoked_at IS NULL AND cmp.scope_1_door_status = 'ACTIVE' THEN 0 ELSE 1 END) ASC,
                           (CASE WHEN rm.reservation_status = 'CHECKED_IN' THEN 0 ELSE 1 END) ASC,
                           cmp.issued_at DESC
                  LIMIT 1`,
                [embedTenantUuid, wristbandUid],
              );
              return r.rows[0] ?? null;
            });
            if (!lookupResult) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'WRISTBAND_NOT_FOUND' }));
              return;
            }
            if (lookupResult.revoked_at || lookupResult.scope_1_door_status !== 'ACTIVE') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'WRISTBAND_REVOKED_OR_INACTIVE' }));
              return;
            }
            if (!lookupResult.reservation_id || lookupResult.reservation_status !== 'CHECKED_IN' || !lookupResult.unit_number) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'GUEST_NOT_CHECKED_IN', reservationStatus: lookupResult.reservation_status ?? 'UNASSIGNED' }));
              return;
            }
            if (lookupResult.no_post_flag) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'ROOM_NO_POST_ENABLED' }));
              return;
            }
            const guestName = [lookupResult.guest_first_name, lookupResult.guest_last_name].map((s) => (s ?? '').trim()).filter(Boolean).join(' ');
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
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: msg }));
          }
          return;
        }

        if (pathname === '/api/pos/void-or-comp-item') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const managerPin = String(body['managerPin'] ?? '').trim();
            const hasExplicitSupKeyVoid =
              Object.prototype.hasOwnProperty.call(body, 'supervisorActorId') ||
              Object.prototype.hasOwnProperty.call(body, 'managerActorId') ||
              Object.prototype.hasOwnProperty.call(body, 'managerBadgeUid');
            const rawSupActorVoid = String(
              body['supervisorActorId'] ?? body['managerActorId'] ?? body['managerBadgeUid'] ?? '',
            ).trim();
            const supActorIdVoid = hasExplicitSupKeyVoid
              ? rawSupActorVoid
              : proxyCtx.reqActor.id.trim();
            const pinCheckVoid = await verifyPortalPosSupervisorPinAsync(
              pgDriver,
              embedTenantUuid,
              managerPin,
              supActorIdVoid,
            );
            if (!pinCheckVoid.authorized) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_SUPERVISOR_PIN' }));
              return;
            }
            const checkId = String(body['checkId'] ?? '').trim();
            const lineId = String(body['lineId'] ?? '').trim();
            const reasonCode = String(body['reasonCode'] ?? 'GUEST_CHANGED_MIND').trim();
            const operation = String(body['operation'] ?? 'MANAGER_VOID').trim().toUpperCase();
            if (!checkId || !lineId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'CHECK_ID_AND_LINE_ID_REQUIRED' }));
              return;
            }
            const rawVoidQty = body['voidQuantity'];
            const requestedVoidQty =
              rawVoidQty !== undefined && rawVoidQty !== null && String(rawVoidQty).trim() !== ''
                ? new Decimal(String(rawVoidQty).trim())
                : null;
            if (requestedVoidQty !== null && (!requestedVoidQty.isFinite() || requestedVoidQty.lte(0))) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_VOID_QUANTITY' }));
              return;
            }
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const voidRes = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);
              const candidateLineUuid = uuidRe.test(lineId) ? lineId.toLowerCase() : toDeterministicUuid(`pos_line:${tenantCtx.tenantUuid}`, `${checkId}:${lineId}`);
              const hdrPcRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string }>(
                `SELECT pos_check_id::text, profit_center_id::text, check_status FROM public.pos_check_header
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                  FOR UPDATE`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const voidHdrSt = String(hdrPcRes.rows[0]?.check_status ?? '').toUpperCase();
              if (voidHdrSt.startsWith('SETTLED') || voidHdrSt === 'MERGED_CLOSED') {
                const e = new Error(`POS_CHECK_ALREADY_CLOSED: Check ${checkId} is ${voidHdrSt}.`) as Error & { statusCode?: number; code?: string };
                e.statusCode = 409;
                e.code = 'POS_CHECK_ALREADY_CLOSED';
                throw e;
              }
              const sellerVknUuid = hdrPcRes.rows[0]?.profit_center_id
                ? (await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdrPcRes.rows[0].profit_center_id)).vknUuid
                : tenantCtx.operatorVknUuid;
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
                item_name_tr: string | null;
              }>(
                `SELECT l.check_line_id::text, l.plu_id::text, l.seat_no, l.course_no,
                        l.quantity::text, l.unit_price_try::numeric(18,2)::text,
                        l.net_payable_try::numeric(18,2)::text, l.fire_status,
                        k.kds_status, k.kds_station_code AS ticket_kds_station_code,
                        p.kds_station_code AS plu_kds_station_code, p.item_name_tr
                   FROM public.pos_check_line l
                   LEFT JOIN public.pos_kds_ticket_state k ON k.check_line_id = l.check_line_id AND k.tenant_id = l.tenant_id
                   LEFT JOIN public.pos_menu_plu_item p ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                  WHERE l.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid
                    AND (l.line_code = $3 OR l.check_line_id = $4::uuid)
                    AND l.quantity > 0 AND l.reverses_check_line_id IS NULL
                  LIMIT 1
                  FOR UPDATE OF l`,
                [tenantCtx.tenantUuid, posCheckUuid, lineId, candidateLineUuid],
              );
              const pgLine = pgLineRes.rows[0];
              if (!pgLine) {
                const e = new Error('LINE_NOT_FOUND_ON_CHECK') as Error & { statusCode?: number };
                e.statusCode = 404;
                throw e;
              }
              const revAgg = await client.query<{ cnt: string; reversed_qty: string; reversed_payable: string }>(
                `SELECT COUNT(*)::text AS cnt,
                        COALESCE(SUM(ABS(quantity)), 0)::numeric(10,3)::text AS reversed_qty,
                        COALESCE(SUM(ABS(net_payable_try)), 0)::numeric(18,2)::text AS reversed_payable
                   FROM public.pos_check_line
                  WHERE tenant_id = $1::uuid AND reverses_check_line_id = $2::uuid`,
                [tenantCtx.tenantUuid, pgLine.check_line_id],
              );
              const remQtyBefore = new Decimal(pgLine.quantity).minus(new Decimal(revAgg.rows[0]?.reversed_qty ?? '0'));
              if (remQtyBefore.lte(0)) {
                const e = new Error('LINE_ALREADY_VOIDED') as Error & { statusCode?: number };
                e.statusCode = 409;
                throw e;
              }
              const remPayBefore = Decimal.max(new Decimal(0), new Decimal(pgLine.net_payable_try).minus(new Decimal(revAgg.rows[0]?.reversed_payable ?? '0')));
              const voidQtyDec = requestedVoidQty ?? remQtyBefore;
              if (voidQtyDec.gt(remQtyBefore)) {
                const e = new Error('INVALID_VOID_QUANTITY') as Error & { statusCode?: number };
                e.statusCode = 422;
                throw e;
              }
              const newRemQty = remQtyBefore.minus(voidQtyDec);
              const isPartial = newRemQty.gt(0);
              const deductedDec = isPartial
                ? Decimal.min(remPayBefore, new Decimal(pgLine.unit_price_try).abs().times(voidQtyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP))
                : remPayBefore;
              const revUuid = crypto.randomUUID();
              const revSeq = Number(revAgg.rows[0]?.cnt ?? 0);
              await client.query(
                `INSERT INTO public.pos_check_line (
                   check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id,
                   seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb,
                   reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id,
                   fire_status, line_code, void_waste_tracked
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), '[]'::jsonb, $11::uuid, $12, $13, $14::uuid, 'VOIDED', $15, false)`,
                [
                  revUuid, tenantCtx.tenantUuid, sellerVknUuid, posCheckUuid, pgLine.plu_id,
                  pgLine.seat_no, pgLine.course_no, voidQtyDec.negated().toFixed(3), pgLine.unit_price_try,
                  deductedDec.negated().toFixed(2), pgLine.check_line_id, operation.slice(0, 24),
                  reasonCode.slice(0, 32), tenantCtx.actorStaffUserUuid,
                  (revSeq > 0 ? `${lineId}:VOID:${revSeq + 1}` : `${lineId}:VOID`).slice(0, 64),
                ],
              );
              const wasFired = pgLine.fire_status === 'FIRED' || pgLine.kds_status === 'FIRED' || pgLine.kds_status === 'IN_PREP' || pgLine.kds_status === 'READY';
              let voidTicketId: string | null = null;
              if (wasFired) {
                voidTicketId = `VOID-TKT-${Date.now().toString(36).toUpperCase()}`;
                const st = (pgLine.ticket_kds_station_code?.trim() || pgLine.plu_kds_station_code?.trim() || 'HOT_LINE').slice(0, 24);
                await client.query(
                  `INSERT INTO public.pos_kds_ticket_state (check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status, ticket_code, course_number, ticket_type, fired_at)
                   VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'VOID_ALERT', $5, $6, 'VOID_ALERT', now())`,
                  [revUuid, tenantCtx.tenantUuid, sellerVknUuid, st, voidTicketId, pgLine.course_no],
                );
                if (!isPartial) {
                  await client.query(
                    `UPDATE public.pos_kds_ticket_state SET kds_status = 'VOIDED' WHERE tenant_id = $1::uuid AND check_line_id = $2::uuid`,
                    [tenantCtx.tenantUuid, pgLine.check_line_id],
                  );
                }
              }
              const totRes = await client.query<{ net_total: string }>(
                `SELECT (
                   COALESCE((SELECT SUM(net_payable_try) FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                   - COALESCE((SELECT SUM(discount_amount_try) FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                 )::numeric(18,2)::text AS net_total`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              return {
                checkId,
                lineId,
                deductedTry: deductedDec.toFixed(2),
                voidQuantity: Number(voidQtyDec.toFixed(3)),
                remainingQuantity: Number(newRemQty.toFixed(3)),
                isPartialVoid: isPartial,
                newCheckTotalTry: Decimal.max(new Decimal(0), new Decimal(totRes.rows[0]?.net_total ?? '0.00')).toFixed(2),
                ...(voidTicketId ? { voidAlertTicketId: voidTicketId } : {}),
              };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...voidRes }));
          } catch (err) {
            const e = err as Error & { statusCode?: number };
            const safe = toClientSafeError(err, 'POS_VOID_ITEM_ERROR');
            if (safe.internal) console.error('[/api/pos/void-item]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/apply-discount') {
          try {
            const checkId = String(body['checkId'] ?? '').trim();
            const lineId = body['lineId'] ? String(body['lineId']).trim() : '';
            const rawType = String(body['discountType'] ?? 'PERCENT').trim().toUpperCase();
            const discountType: 'PERCENT' | 'FIXED_TRY' = rawType === 'FIXED_TRY' || rawType === 'FIXED' || rawType === 'TRY' ? 'FIXED_TRY' : 'PERCENT';
            const discountValueDec = new Decimal(String(body['discountValue'] ?? '0').trim());
            const reason = String(body['reason'] ?? 'GUEST_RECOVERY').trim();
            const managerPin = String(body['managerPin'] ?? '').trim();
            if (!checkId || !discountValueDec.isFinite() || discountValueDec.lte(0) || (discountType === 'PERCENT' && discountValueDec.gt(100))) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_DISCOUNT_REQUEST' }));
              return;
            }
            const pgDriver = getSharedPostgresPoolDriver();
            const hasExplicitSupKeyDisc =
              Object.prototype.hasOwnProperty.call(body, 'supervisorActorId') ||
              Object.prototype.hasOwnProperty.call(body, 'managerActorId') ||
              Object.prototype.hasOwnProperty.call(body, 'managerBadgeUid');
            const rawSupActorDisc = String(
              body['supervisorActorId'] ?? body['managerActorId'] ?? body['managerBadgeUid'] ?? '',
            ).trim();
            const supActorIdDisc = hasExplicitSupKeyDisc
              ? rawSupActorDisc
              : proxyCtx.reqActor.id.trim();
            const needsPin = (discountType === 'PERCENT' && discountValueDec.gt(10)) || (discountType === 'FIXED_TRY' && discountValueDec.gt(250));
            let authorizedBy: string | null = null;
            if (needsPin || managerPin || hasExplicitSupKeyDisc) {
              const pinCheckDisc = await verifyPortalPosSupervisorPinAsync(
                pgDriver,
                embedTenantUuid,
                managerPin,
                supActorIdDisc,
              );
              if (!pinCheckDisc.authorized) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: false, error: 'SUPERVISOR_PIN_REQUIRED' }));
                return;
              }
              authorizedBy = pinCheckDisc.verifiedActorId ?? null;
            }
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const discountId = crypto.randomUUID();
            const discOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);
              const discHdrRes = await client.query<{ check_status: string }>(
                `SELECT check_status FROM public.pos_check_header
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                  FOR UPDATE`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const discHdrSt = String(discHdrRes.rows[0]?.check_status ?? '').toUpperCase();
              if (discHdrSt.startsWith('SETTLED') || discHdrSt === 'MERGED_CLOSED') {
                const e = new Error(`POS_CHECK_ALREADY_CLOSED: Check ${checkId} is ${discHdrSt}.`) as Error & { statusCode?: number; code?: string };
                e.statusCode = 409;
                e.code = 'POS_CHECK_ALREADY_CLOSED';
                throw e;
              }
              const linesRes = await client.query<{ check_line_id: string; line_code: string | null; rem_pay: string; tax_type_code: string | null; is_alc: boolean | null }>(
                `SELECT l.check_line_id::text, l.line_code,
                        GREATEST(0, l.net_payable_try - COALESCE(rev.rev_pay, 0))::numeric(18,2)::text AS rem_pay,
                        p.tax_type_code, p.is_alcoholic_beverage AS is_alc
                   FROM public.pos_check_line l
                   LEFT JOIN public.pos_menu_plu_item p ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                   LEFT JOIN LATERAL (
                     SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS rev_pay, COALESCE(SUM(ABS(r.quantity)), 0) AS rev_qty
                       FROM public.pos_check_line r WHERE r.tenant_id = l.tenant_id AND r.reverses_check_line_id = l.check_line_id
                   ) rev ON TRUE
                  WHERE l.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid AND l.quantity > 0 AND l.reverses_check_line_id IS NULL
                    AND (l.quantity - COALESCE(rev.rev_qty, 0)) > 0`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              if (linesRes.rows.length === 0) throw new Error('EMPTY_CHECK_NO_ACTIVE_LINES');
              const lines = linesRes.rows.map((r) => ({
                id: r.check_line_id,
                code: r.line_code ?? r.check_line_id,
                gross: new Decimal(r.rem_pay || '0'),
                kdv: r.is_alc || String(r.tax_type_code || '').toUpperCase() === 'KDV_ALCOHOL_GENERAL' ? 20 : 10,
              }));
              const targetLn = lineId ? lines.find((l) => l.code === lineId || l.id === lineId) : undefined;
              const baseGross = targetLn ? targetLn.gross : lines.reduce((a, b) => a.plus(b.gross), new Decimal(0));
              const baseKurus = baseGross.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
              const discKurus = discountType === 'PERCENT'
                ? baseKurus.times(discountValueDec).dividedBy(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
                : Decimal.min(baseKurus, discountValueDec.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP));
              const discAmt = discKurus.dividedBy(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              const shares = targetLn
                ? lines.map((l) => (l.id === targetLn.id ? Money.from(discAmt.toFixed(2), 'TRY') : Money.zero('TRY')))
                : allocateKurusWaterfall(Money.from(discAmt.toFixed(2), 'TRY'), lines.map((l) => (l.gross.gt(0) ? l.gross : new Decimal(1))));
              let newNet = new Decimal(0);
              let newVat = new Decimal(0);
              let prevNet = new Decimal(0);
              let prevVat = new Decimal(0);
              let newTotal = new Decimal(0);
              for (let i = 0; i < lines.length; i++) {
                const ln = lines[i]!;
                const div = new Decimal(1).plus(new Decimal(ln.kdv).dividedBy(100));
                const pNet = ln.gross.dividedBy(div).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
                prevNet = prevNet.plus(pNet);
                prevVat = prevVat.plus(ln.gross.minus(pNet));
                const nGross = Decimal.max(new Decimal(0), ln.gross.minus(shares[i]!.amount));
                const nNet = nGross.dividedBy(div).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
                newNet = newNet.plus(nNet);
                newVat = newVat.plus(nGross.minus(nNet));
                newTotal = newTotal.plus(nGross);
              }
              const netRed = Decimal.max(new Decimal(0), prevNet.minus(newNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              const vatRed = Decimal.max(new Decimal(0), prevVat.minus(newVat)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
              await client.query(
                `INSERT INTO public.pos_check_discount (discount_id, tenant_id, pos_check_id, check_line_id, scope, discount_type, discount_value, discount_amount_try, net_reduction_try, vat_reduction_try, reason, authorized_by_actor)
                 VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7::numeric(18,4), $8::numeric(18,2), $9::numeric(18,2), $10::numeric(18,2), $11, $12)`,
                [discountId, tenantCtx.tenantUuid, posCheckUuid, targetLn ? targetLn.id : null, targetLn ? 'ITEM' : 'CHECK', discountType, discountValueDec.toFixed(4), discAmt.toFixed(2), netRed.toFixed(2), vatRed.toFixed(2), reason, authorizedBy],
              );
              return { discountId, checkId, discountType, discountAmountTry: discAmt.toFixed(2), netReductionTry: netRed.toFixed(2), vatReductionTry: vatRed.toFixed(2), newNetTry: newNet.toFixed(2), newVatTry: newVat.toFixed(2), newTotalTry: newTotal.toFixed(2) };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...discOut }));
          } catch (err) {
            const safe = toClientSafeError(err, 'POS_DISCOUNT_ERROR');
            if (safe.internal) console.error('[/api/pos/apply-discount]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/split-check') {
          try {
            const checkId = String(body['checkId'] ?? '').trim();
            if (!checkId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'CHECK_ID_REQUIRED' }));
              return;
            }
            const rawMode = String(body['splitMode'] ?? 'EQUAL_N_WAYS').trim().toUpperCase();
            const splitMode = rawMode === 'BY_ITEM' || rawMode === 'ITEM' ? 'BY_ITEM' : rawMode === 'BY_SEAT' || rawMode === 'SEAT' ? 'BY_SEAT' : 'EQUAL_N_WAYS';
            const itemIds = Array.isArray(body['itemIds']) ? (body['itemIds'] as unknown[]).map((x) => String(x).trim()).filter(Boolean) : [];
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const splitOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);
              const linesRes = await client.query<{
                check_line_id: string;
                line_code: string | null;
                item_name_tr: string | null;
                rem_qty: string;
                rem_pay: string;
                tax_type_code: string | null;
                is_alc: boolean | null;
              }>(
                `SELECT l.check_line_id::text, l.line_code, p.item_name_tr,
                        GREATEST(0, l.quantity - COALESCE(rev.rev_qty, 0))::numeric(10,3)::text AS rem_qty,
                        GREATEST(0, l.net_payable_try - COALESCE(rev.rev_pay, 0))::numeric(18,2)::text AS rem_pay,
                        p.tax_type_code, p.is_alcoholic_beverage AS is_alc
                   FROM public.pos_check_line l
                   LEFT JOIN public.pos_menu_plu_item p ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                   LEFT JOIN LATERAL (
                     SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS rev_pay, COALESCE(SUM(ABS(r.quantity)), 0) AS rev_qty
                       FROM public.pos_check_line r WHERE r.tenant_id = l.tenant_id AND r.reverses_check_line_id = l.check_line_id
                   ) rev ON TRUE
                  WHERE l.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid AND l.quantity > 0 AND l.reverses_check_line_id IS NULL
                    AND (l.quantity - COALESCE(rev.rev_qty, 0)) > 0
                  ORDER BY l.created_at ASC`,
                [tenantCtx.tenantUuid, posCheckUuid],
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
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                  ORDER BY created_at ASC, discount_id ASC`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const discInputs: DiscountablePosLineInput[] = linesRes.rows.map((r) => {
                const taxUpper = String(r.tax_type_code || '').toUpperCase();
                const kdvRatePct: SupportedKdvRate =
                  r.is_alc || taxUpper === 'KDV_20' || taxUpper === 'KDV_ALCOHOL_GENERAL'
                    ? 20
                    : taxUpper === 'KDV_1' || taxUpper === 'KDV_STAPLE_1'
                      ? 1
                      : taxUpper === 'KDV_0'
                        ? 0
                        : 10;
                return {
                  lineId: r.check_line_id,
                  lineCode: r.line_code ?? r.check_line_id,
                  itemName: r.item_name_tr ?? r.line_code ?? 'POS Item',
                  quantity: Number(r.rem_qty) || 1,
                  grossBeforeDiscountTry: r.rem_pay || '0.00',
                  kdvRatePct,
                };
              });
              const persistedDiscs: PersistedPosDiscountInput[] = discRes.rows.map((d) => ({
                scope: d.scope.toUpperCase() === 'ITEM' ? 'ITEM' : 'CHECK',
                ...(d.check_line_id ? { checkLineId: d.check_line_id } : {}),
                discountType: d.discount_type.toUpperCase() === 'FIXED_TRY' ? 'FIXED_TRY' : 'PERCENT',
                discountValue: d.discount_value,
                discountAmountTry: d.discount_amount_try,
              }));
              const allocated = allocateDiscountsAcrossPosLines(discInputs, persistedDiscs);
              const lines = linesRes.rows.map((r, idx) => {
                const aLine = allocated.lines[idx]!;
                return {
                  id: r.check_line_id,
                  key: r.line_code ?? r.check_line_id,
                  gross: new Decimal(aLine.discountedGrossTry),
                  net: new Decimal(aLine.discountedNetTry),
                  vat: new Decimal(aLine.discountedKdvTry),
                  kdv: aLine.kdvRatePct,
                };
              });
              const totalDec = new Decimal(allocated.totalDiscountedGrossTry);
              if (totalDec.lte(0)) throw new Error('EMPTY_CHECK_CANNOT_SPLIT');
              const subChecks: Array<{ subCheckId: string; shareIndex: number; seatLabel: string; amountTry: string; subtotalTry: string; vatTry: string; assignedLineIds: string[] }> = [];
              if (splitMode === 'BY_ITEM' && itemIds.length > 0) {
                const selected = lines.filter((l) => itemIds.includes(l.key) || itemIds.includes(l.id));
                const rest = lines.filter((l) => !selected.includes(l));
                const buckets = [
                  ...(selected.length > 0 ? [{ label: 'Seat 1 (Selected Items)', rows: selected }] : []),
                  ...(rest.length > 0 ? [{ label: 'Seat 2 (Remaining Items)', rows: rest }] : []),
                ];
                buckets.forEach((b, idx) => {
                  let g = new Decimal(0);
                  let n = new Decimal(0);
                  let v = new Decimal(0);
                  for (const ln of b.rows) {
                    g = g.plus(ln.gross);
                    n = n.plus(ln.net);
                    v = v.plus(ln.vat);
                  }
                  subChecks.push({
                    subCheckId: `${checkId}-S${idx + 1}`,
                    shareIndex: idx + 1,
                    seatLabel: b.label,
                    amountTry: g.toFixed(2),
                    subtotalTry: n.toFixed(2),
                    vatTry: v.toFixed(2),
                    assignedLineIds: b.rows.map((r) => r.key),
                  });
                });
              } else {
                const count = Math.max(2, parseInt(String(body['splitCount'] ?? '2'), 10) || 2);
                const shares = allocateKurusWaterfall(Money.from(totalDec.toFixed(2), 'TRY'), Array.from({ length: count }, () => new Decimal(1)));
                shares.forEach((sh, idx) => {
                  const splitTax = computeNetAndKdvFromGross(sh.amount, 10);
                  subChecks.push({
                    subCheckId: `${checkId}-S${idx + 1}`,
                    shareIndex: idx + 1,
                    seatLabel: `Seat ${idx + 1}`,
                    amountTry: sh.amount.toFixed(2),
                    subtotalTry: splitTax.net.toFixed(2),
                    vatTry: splitTax.kdv.toFixed(2),
                    assignedLineIds: [],
                  });
                });
              }
              for (const sub of subChecks) {
                await client.query(
                  `INSERT INTO public.pos_check_subcheck (tenant_id, pos_check_id, sub_check_code, share_index, seat_label, split_mode, allocated_amount_try, subtotal_try, vat_try, assigned_line_ids_jsonb, sub_check_status)
                   VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::numeric(18,2), $8::numeric(18,2), $9::numeric(18,2), $10::jsonb, 'OPEN')
                   ON CONFLICT (tenant_id, pos_check_id, sub_check_code) DO UPDATE SET
                     seat_label = EXCLUDED.seat_label, allocated_amount_try = EXCLUDED.allocated_amount_try,
                     subtotal_try = EXCLUDED.subtotal_try, vat_try = EXCLUDED.vat_try,
                     assigned_line_ids_jsonb = EXCLUDED.assigned_line_ids_jsonb, split_mode = EXCLUDED.split_mode`,
                  [tenantCtx.tenantUuid, posCheckUuid, sub.subCheckId, sub.shareIndex, sub.seatLabel, splitMode, sub.amountTry, sub.subtotalTry, sub.vatTry, JSON.stringify(sub.assignedLineIds)],
                );
              }
              return { checkId, splitMode, originalTotalTry: totalDec.toFixed(2), subChecks, zeroResidualVerified: true };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...splitOut }));
          } catch (err) {
            const safe = toClientSafeError(err, 'POS_SPLIT_CHECK_ERROR');
            if (safe.internal) console.error('[/api/pos/split-check]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        // Mirrored standalone :4100 POS operational routes (open-check, settle-check, transfer-table, merge-tables, transfer-item, reassign-server)
        if (pathname === '/api/pos/open-check') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkId = String(body['checkId'] || `CHK-${Date.now().toString(36).toUpperCase()}`).trim();
            const tableCode = String(body['tableCode'] || 'T-01').trim();
            const covers = Math.max(1, Number(body['covers'] ?? 2) || 2);
            const defaultCourse = Number(body['courseNumber']) === 2 ? 2 : Number(body['courseNumber']) === 3 ? 3 : 1;
            const defaultFireStatus = String(body['fireStatus'] || 'HELD').toUpperCase() === 'FIRED' ? 'FIRED' : 'HELD';
            const rawItems = Array.isArray(body['items']) ? (body['items'] as Array<Record<string, unknown>>) : [];
            const singleItemName = typeof body['itemName'] === 'string' && body['itemName'].trim() ? body['itemName'].trim() : '';
            const normalizedItems: LivePosCheckItem[] =
              rawItems.length > 0
                ? rawItems.map((it, idx) => ({
                    lineId: String(it['lineId'] || `L-${checkId}-${idx + 1}`),
                    ...(it['itemCode'] || it['code'] ? { code: String(it['itemCode'] || it['code']) } : {}),
                    name: String(it['name'] || it['itemName'] || `Menu Item ${idx + 1}`),
                    quantity: Math.max(1, Number(it['quantity'] ?? 1) || 1),
                    unitPriceTry: String(it['unitPriceTry'] ?? '0.00').replace(/[^0-9.-]/g, '') || '0.00',
                    grossTry: String(it['grossTry'] || `${it['unitPriceTry'] ?? '0.00'} TRY`),
                    kdvPercent: Number(it['kdvPercent'] ?? 10) === 1 ? 1 : Number(it['kdvPercent'] ?? 10) === 20 ? 20 : 10,
                    seatNumber: Math.max(1, Number(it['seatNumber'] ?? 1) || 1),
                    courseNumber: Number(it['courseNumber']) === 2 ? 2 : Number(it['courseNumber']) === 3 ? 3 : defaultCourse,
                    fireStatus: String(it['fireStatus'] || defaultFireStatus).toUpperCase() === 'FIRED' ? 'FIRED' : 'HELD',
                    ...(Array.isArray(it['modifiers']) ? { modifiers: (it['modifiers'] as unknown[]).map(String) } : {}),
                    ...(it['allergyNotes'] ? { allergyNotes: String(it['allergyNotes']) } : {}),
                    ...(it['kdsStationCode'] || it['station'] ? { kdsStationCode: String(it['kdsStationCode'] || it['station']) } : {}),
                    ...(it['requiresModifier'] === true ? { requiresModifier: true } : {}),
                  }))
                : singleItemName
                  ? [
                      {
                        lineId: String(body['lineId'] || `L-${checkId}-1`),
                        ...(body['itemCode'] ? { code: String(body['itemCode']) } : {}),
                        name: singleItemName,
                        quantity: Math.max(1, Number(body['quantity'] ?? 1) || 1),
                        unitPriceTry: String(body['unitPriceTry'] ?? '0.00').replace(/[^0-9.-]/g, '') || '0.00',
                        grossTry: `${String(body['unitPriceTry'] ?? '0.00').replace(/[^0-9.-]/g, '') || '0.00'} TRY`,
                        kdvPercent: Number(body['kdvPercent'] ?? 10) === 1 ? 1 : Number(body['kdvPercent'] ?? 10) === 20 ? 20 : 10,
                        seatNumber: Math.max(1, Number(body['seatNumber'] ?? 1) || 1),
                        courseNumber: defaultCourse,
                        fireStatus: defaultFireStatus,
                        ...(body['station'] ? { kdsStationCode: String(body['station']) } : {}),
                      },
                    ]
                  : [];

            const opened = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
              const tableUuid = toDeterministicUuid(`pos_table:${tenantCtx.tenantUuid}`, tableCode);
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

              const existingHdrRes = await client.query<{ profit_center_id: string }>(
                `SELECT profit_center_id::text FROM public.pos_check_header
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid LIMIT 1`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const requestedPcUuid = String(
                body['profitCenterId'] ?? body['profitCenterUuid'] ?? existingHdrRes.rows[0]?.profit_center_id ?? '',
              ).trim();
              if (!requestedPcUuid) {
                throw new Error('PROFIT_CENTER_REQUIRED: profitCenterId is required to open a POS check.');
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, requestedPcUuid);

              await client.query(
                `INSERT INTO public.pos_dining_table (table_id, tenant_id, profit_center_id, table_number, max_seats, table_state)
                 VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'OCCUPIED')
                 ON CONFLICT (table_id) DO UPDATE SET table_state = 'OCCUPIED'`,
                [tableUuid, tenantCtx.tenantUuid, pc.profitCenterUuid, tableCode.slice(0, 16), Math.max(1, covers)],
              );
              await client.query(
                `INSERT INTO public.pos_check_header (
                   pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, table_id, business_date, guest_cover_count, check_code, check_status
                 ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, $7::date, $8, $9, 'OPEN')
                 ON CONFLICT (pos_check_id) DO UPDATE SET table_id = EXCLUDED.table_id, guest_cover_count = EXCLUDED.guest_cover_count`,
                [posCheckUuid, tenantCtx.tenantUuid, pc.profitCenterUuid, pc.vknUuid, tenantCtx.actorStaffUserUuid, tableUuid, businessDate, covers, checkId.slice(0, 64)],
              );

              for (let idx = 0; idx < normalizedItems.length; idx++) {
                const it = normalizedItems[idx]!;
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
                const reqStation = (it.kdsStationCode || 'HOT_LINE').trim().slice(0, 24);
                const pluRes = await client.query<{
                  plu_id: string;
                  requires_modifier: boolean;
                  kds_station_code: string | null;
                  sale_price_try: string;
                  tax_type_code: string;
                  is_alcoholic_beverage: boolean;
                }>(
                  `SELECT plu_id::text, requires_modifier, kds_station_code, sale_price_try::numeric(18,2)::text AS sale_price_try,
                          tax_type_code, is_alcoholic_beverage
                     FROM public.pos_menu_plu_item
                    WHERE tenant_id = $1::uuid AND plu_code = $2`,
                  [tenantCtx.tenantUuid, pluCode],
                );
                const rowPlu = pluRes.rows[0];
                if (!rowPlu) {
                  const notFoundErr = new Error(
                    `POS_PLU_NOT_FOUND: PLU '${pluCode}' is not registered in pos_menu_plu_item.`,
                  ) as Error & { statusCode?: number; code?: string };
                  notFoundErr.statusCode = 422;
                  notFoundErr.code = 'POS_PLU_NOT_FOUND';
                  throw notFoundErr;
                }
                const dbSale = new Decimal(rowPlu.sale_price_try || '0');
                if (!dbSale.gt(0)) {
                  const priceErr = new Error(
                    `POS_PLU_PRICE_NOT_CONFIGURED: PLU '${pluCode}' has no positive sale_price_try configured.`,
                  ) as Error & { statusCode?: number; code?: string };
                  priceErr.statusCode = 422;
                  priceErr.code = 'POS_PLU_PRICE_NOT_CONFIGURED';
                  throw priceErr;
                }
                const authoritativeKdvPercent = kdvPercentForPluTaxTypeCode(rowPlu.tax_type_code);
                const unitPriceDec = dbSale;
                const qtyDec = new Decimal(it.quantity || 1);
                const lineGrossDec = unitPriceDec.times(qtyDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
                const requiresMod = rowPlu.requires_modifier === true || it.requiresModifier === true;
                const resolvedStation = (
                  (typeof rowPlu.kds_station_code === 'string' && rowPlu.kds_station_code.trim()
                    ? rowPlu.kds_station_code.trim()
                    : reqStation) || 'HOT_LINE'
                ).slice(0, 24);
                const mods = it.modifiers ?? [];
                if ((it.fireStatus === 'FIRED') && requiresMod && mods.length === 0) {
                  const modErr = new Error(`REQUIRED_MODIFIER_MISSING: ${it.name} requires modifiers.`) as Error & { statusCode?: number; code?: string };
                  modErr.statusCode = 422;
                  modErr.code = 'REQUIRED_MODIFIER_MISSING';
                  throw modErr;
                }
                const lineUuid = toDeterministicUuid(`pos_line:${tenantCtx.tenantUuid}`, `${checkId}:${it.lineId}`);
                await client.query(
                  `INSERT INTO public.pos_check_line (
                     check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no,
                     quantity, unit_price_try, net_payable_try, modifiers_jsonb, allergy_clean_protocol, allergy_notes, fire_status, line_code
                   ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb, $12, $13, $14, $15)
                   ON CONFLICT (check_line_id) DO NOTHING`,
                  [
                    lineUuid, tenantCtx.tenantUuid, pc.vknUuid, posCheckUuid, rowPlu.plu_id,
                    Math.max(1, it.seatNumber ?? 1), it.courseNumber ?? 1, qtyDec.toFixed(3),
                    unitPriceDec.toFixed(2), lineGrossDec.toFixed(2),
                    JSON.stringify({ checkId, tableCode, lineId: it.lineId, modifiers: mods, kdvPercent: authoritativeKdvPercent }),
                    Boolean(it.allergyNotes), it.allergyNotes ?? null, it.fireStatus ?? 'HELD', it.lineId.slice(0, 64),
                  ],
                );
                await client.query(
                  `INSERT INTO public.pos_kds_ticket_state (check_line_id, tenant_id, seller_vkn_id, kds_station_code, kds_status, course_number, ticket_type, allergy_notes, modifiers_jsonb, fired_at)
                   VALUES ($1::uuid, $2::uuid, $3::uuid, $4::varchar, $5::varchar, $6, 'ORDER', $7, $8::jsonb, CASE WHEN $5::varchar = 'FIRED' THEN now() ELSE NULL END)
                   ON CONFLICT (check_line_id) DO NOTHING`,
                  [lineUuid, tenantCtx.tenantUuid, pc.vknUuid, resolvedStation, it.fireStatus ?? 'HELD', it.courseNumber ?? 1, it.allergyNotes ?? null, JSON.stringify(mods)],
                );
              }
              const totRes = await client.query<{ total_try: string }>(
                `SELECT COALESCE(SUM(net_payable_try), 0)::numeric(18,2)::text AS total_try
                   FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              return { checkId, tableCode, totalTry: totRes.rows[0]?.total_try ?? '0.00', totalTryFormatted: `${totRes.rows[0]?.total_try ?? '0.00'} TRY`, status: 'OPEN' };
            });

            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, check: opened }));
          } catch (err) {
            const e = err as Error & { statusCode?: number };
            const safe = toClientSafeError(err, 'POS_OPEN_CHECK_ERROR');
            if (safe.internal) console.error('[/api/pos/open-check]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/settle-check') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkId = String(body['checkId'] || '').trim();
            if (!checkId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'CHECK_ID_REQUIRED' }));
              return;
            }
            const subCheckId = typeof body['subCheckId'] === 'string' && body['subCheckId'].trim() ? body['subCheckId'].trim() : undefined;
            const rawPortalTender = body['paymentMethod'] ?? body['tenderType'] ?? body['settlementType'] ?? body['status'];
            const parsePortalTender = (raw: unknown): 'CASH' | 'CREDIT_CARD' | 'WRISTBAND' | 'ROOM_CHARGE' | null => {
              if (typeof raw !== 'string') return null;
              const up = raw.trim().toUpperCase();
              if (!up) return null;
              if (up === 'CASH' || up === 'SETTLED_CASH' || up === 'NAKIT') return 'CASH';
              if (up.includes('WRISTBAND')) return 'WRISTBAND';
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
            const parsedPortalTender = parsePortalTender(rawPortalTender);
            if (!parsedPortalTender) {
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
            const settlementType = String(rawPortalTender).trim();
            const tenderType = String(body['paymentMethod'] ?? body['tenderType'] ?? settlementType).trim();
            const roomNumber = String(body['roomNumber'] || '');
            const wristbandId = String(body['wristbandId'] || '');
            const newStatus = parsedPortalTender === 'ROOM_CHARGE' ? 'SETTLED_ROOM_CHARGE' : 'SETTLED_OKC_FISCAL';
            const tipMoney =
              body['tipAmountTry'] !== undefined || body['tipLiabilityTry'] !== undefined || body['tipTry'] !== undefined
                ? parsePortalPosMoney(body['tipAmountTry'] ?? body['tipLiabilityTry'] ?? body['tipTry'], '0.00')
                : Money.zero('TRY');

            const settleOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const businessDate = await resolveBusinessDateTx(client, tenantCtx.tenantUuid);
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);

              const hdrRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string; closed_at: Date | string | null; guest_cover_count: number; table_number: string | null }>(
                `SELECT h.pos_check_id::text, h.profit_center_id::text, h.check_status, h.closed_at, h.guest_cover_count, dt.table_number
                   FROM public.pos_check_header h
                   LEFT JOIN public.pos_dining_table dt ON dt.table_id = h.table_id AND dt.tenant_id = h.tenant_id
                  WHERE h.tenant_id = $1::uuid AND h.pos_check_id = $2::uuid
                  FOR UPDATE OF h`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const hdr = hdrRes.rows[0];
              if (!hdr) {
                const err = new Error(`CHECK_NOT_FOUND: Check ${checkId} not found in PostgreSQL.`) as Error & { statusCode?: number; code?: string };
                err.statusCode = 404;
                err.code = 'CHECK_NOT_FOUND';
                throw err;
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdr.profit_center_id);
              const hdrSt = String(hdr.check_status || 'OPEN').toUpperCase();
              if (!subCheckId && (hdr.closed_at !== null || hdrSt === 'SETTLED_ROOM_CHARGE' || hdrSt === 'SETTLED_OKC_FISCAL' || hdrSt === 'SETTLED_OKC_CARD' || hdrSt === 'CLOSED' || hdrSt === 'MERGED_CLOSED')) {
                const err = new Error(`CHECK_ALREADY_SETTLED: Check ${checkId} is already ${hdrSt}.`) as Error & { statusCode?: number; code?: string };
                err.statusCode = 409;
                err.code = 'CHECK_ALREADY_SETTLED';
                throw err;
              }

              // P0-10: When subCheckId is passed, lock and validate pos_check_subcheck so ONLY that subcheck's
              // exact allocated_amount_try is settled (never the full parent check total!) and reject already-settled subchecks with 409.
              let subCheckAllocatedTry: string | null = null;
              if (subCheckId) {
                const subRes = await client.query<{
                  sub_check_id: string;
                  allocated_amount_try: string;
                  sub_check_status: string;
                }>(
                  `SELECT sub_check_id::text, allocated_amount_try::numeric(18,2)::text, sub_check_status
                     FROM public.pos_check_subcheck
                    WHERE tenant_id = $1::uuid
                      AND pos_check_id = $2::uuid
                      AND sub_check_code = $3
                    FOR UPDATE`,
                  [tenantCtx.tenantUuid, posCheckUuid, subCheckId],
                );
                const subRow = subRes.rows[0];
                if (!subRow) {
                  const err = new Error(`SUBCHECK_NOT_FOUND: Sub-check ${subCheckId} not found on check ${checkId}.`) as Error & { statusCode?: number; code?: string };
                  err.statusCode = 404;
                  err.code = 'SUBCHECK_NOT_FOUND';
                  throw err;
                }
                if (String(subRow.sub_check_status || '').toUpperCase() === 'SETTLED') {
                  const err = new Error(`SUBCHECK_ALREADY_SETTLED: Sub-check ${subCheckId} is already SETTLED.`) as Error & { statusCode?: number; code?: string };
                  err.statusCode = 409;
                  err.code = 'SUBCHECK_ALREADY_SETTLED';
                  throw err;
                }
                subCheckAllocatedTry = subRow.allocated_amount_try;
              }

              const activeLinesRes = await client.query<{
                check_line_id: string;
                line_code: string | null;
                plu_code: string;
                item_name_tr: string;
                rem_qty: string;
                effective_unit_price_try: string;
                rem_pay: string;
                tax_type_code: string | null;
                is_alc: boolean;
                department_no: number | null;
              }>(
                `SELECT l.check_line_id::text, l.line_code, p.plu_code, p.item_name_tr,
                        GREATEST(0, l.quantity - COALESCE(rev.rev_qty, 0))::numeric(10,3)::text AS rem_qty,
                        CASE WHEN l.unit_price_try > 0 THEN l.unit_price_try ELSE p.sale_price_try END::numeric(18,2)::text AS effective_unit_price_try,
                        CASE
                          WHEN l.unit_price_try > 0 THEN ROUND(GREATEST(0, l.quantity - COALESCE(rev.rev_qty, 0)) * l.unit_price_try, 2)
                          ELSE GREATEST(0, l.net_payable_try - COALESCE(rev.rev_pay, 0))
                        END::numeric(18,2)::text AS rem_pay,
                        p.tax_type_code, p.is_alcoholic_beverage AS is_alc, 2 AS department_no
                   FROM public.pos_check_line l
                   JOIN public.pos_menu_plu_item p ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
                   LEFT JOIN LATERAL (
                     SELECT COALESCE(SUM(ABS(r.quantity)), 0) AS rev_qty, COALESCE(SUM(ABS(r.net_payable_try)), 0) AS rev_pay
                       FROM public.pos_check_line r WHERE r.tenant_id = l.tenant_id AND r.reverses_check_line_id = l.check_line_id
                   ) rev ON TRUE
                  WHERE l.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid AND l.quantity > 0 AND l.reverses_check_line_id IS NULL
                    AND (l.quantity - COALESCE(rev.rev_qty, 0)) > 0
                  ORDER BY l.created_at ASC`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              if (activeLinesRes.rows.length === 0) {
                const err = new Error(`EMPTY_CHECK_CANNOT_SETTLE: Check ${checkId} has no active billable lines.`) as Error & { statusCode?: number; code?: string };
                err.statusCode = 422;
                err.code = 'EMPTY_CHECK_CANNOT_SETTLE';
                throw err;
              }
              const discRes = await client.query<{ check_line_id: string | null; scope: string; discount_type: string; discount_value: string; discount_amount_try: string }>(
                `SELECT check_line_id::text, scope, discount_type, discount_value::text, discount_amount_try::numeric(18,2)::text AS discount_amount_try
                   FROM public.pos_check_discount
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
                  ORDER BY created_at ASC, discount_id ASC`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );

              const discInputs: DiscountablePosLineInput[] = activeLinesRes.rows.map((r) => {
                const tu = String(r.tax_type_code || '').toUpperCase();
                const rate: SupportedKdvRate = r.is_alc || tu === 'KDV_20' || tu === 'KDV_ALCOHOL_GENERAL' ? 20 : tu === 'KDV_1' || tu === 'KDV_STAPLE_1' ? 1 : tu === 'KDV_0' ? 0 : 10;
                return {
                  lineId: r.check_line_id,
                  lineCode: r.line_code ?? r.check_line_id,
                  itemName: r.item_name_tr,
                  quantity: Number(r.rem_qty) || 1,
                  grossBeforeDiscountTry: r.rem_pay,
                  kdvRatePct: rate,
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

              const vknRow = await client.query<{ vkn_tax_number: string; legal_title: string }>(
                `SELECT vkn_tax_number, legal_title FROM public.legal_entity_vkn WHERE vkn_id = $1::uuid AND tenant_id = $2::uuid LIMIT 1`,
                [pc.vknUuid, tenantCtx.tenantUuid],
              );
              const supplierVkn = vknRow.rows[0]?.vkn_tax_number?.trim();
              const supplierTitle = vknRow.rows[0]?.legal_title?.trim();
              if (!supplierVkn || !supplierTitle) {
                throw new Error('TENANT_NOT_PROVISIONED: seller legal_entity_vkn missing for profit center.');
              }

              // Compute KDV buckets — prorated strictly to subCheckAllocatedTry when subCheckId is present!
              const parentTotalDec = new Decimal(alloc.totalDiscountedGrossTry || '0');
              const settleTargetDec = subCheckAllocatedTry !== null ? new Decimal(subCheckAllocatedTry) : parentTotalDec;
              const rawBuckets = new Map<1 | 10 | 20, Decimal>();
              for (const al of alloc.lines) {
                const r: 1 | 10 | 20 = al.kdvRatePct === 1 ? 1 : al.kdvRatePct === 20 ? 20 : 10;
                rawBuckets.set(r, (rawBuckets.get(r) ?? new Decimal(0)).plus(al.discountedGrossTry));
              }
              const kdvBuckets = new Map<1 | 10 | 20, { net: Decimal; kdv: Decimal; gross: Decimal }>();
              const sortedBucketEntries = Array.from(rawBuckets.entries()).sort((a, b) => a[0] - b[0]);
              const prorationFactor =
                subCheckAllocatedTry !== null && parentTotalDec.gt(0)
                  ? settleTargetDec.dividedBy(parentTotalDec)
                  : new Decimal(1);
              let bucketAllocSum = new Decimal(0);
              for (let i = 0; i < sortedBucketEntries.length; i++) {
                const [kPct, rawGross] = sortedBucketEntries[i]!;
                const isLast = i === sortedBucketEntries.length - 1;
                const bucketGross =
                  subCheckAllocatedTry !== null
                    ? isLast
                      ? Decimal.max(new Decimal(0), settleTargetDec.minus(bucketAllocSum)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
                      : rawGross.times(prorationFactor).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
                    : rawGross.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                bucketAllocSum = bucketAllocSum.plus(bucketGross);
                if (!bucketGross.gt(0)) continue;
                const rateDec = new Decimal(kPct).dividedBy(100);
                const bucketNet = bucketGross.dividedBy(new Decimal(1).plus(rateDec)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                const bucketKdv = Decimal.max(new Decimal(0), bucketGross.minus(bucketNet)).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
                kdvBuckets.set(kPct, { net: bucketNet, kdv: bucketKdv, gross: bucketGross });
              }

              const posOrderLines: PosOrderLine[] =
                subCheckAllocatedTry !== null
                  ? Array.from(kdvBuckets.entries()).map(([kPct, vals]) => {
                      const taxCat: PosPluItem['taxCategory'] = kPct === 1 ? 'STAPLE_RETAIL_1' : kPct === 20 ? 'ALCOHOLIC_BEVERAGE_20' : 'FOOD_NON_ALCOHOLIC_10';
                      const grossMoney = Money.from(vals.gross, 'TRY');
                      return {
                        lineId: `${subCheckId}-KDV${kPct}`,
                        plu: {
                          pluId: `${subCheckId}-KDV${kPct}`,
                          code: `SUB-${kPct}`,
                          name: `Sub-Check ${subCheckId} (${kPct}% KDV)`,
                          unitPrice: grossMoney,
                          taxCategory: taxCat,
                          kdvPercent: kPct,
                          isAlcoholic: kPct === 20,
                          sellerVkn: supplierVkn,
                          departmentCode: kPct === 20 ? 3 : 2,
                        },
                        quantity: 1,
                        lineGross: grossMoney,
                        lineKdv: Money.from(vals.kdv, 'TRY'),
                      };
                    })
                  : activeLinesRes.rows.map((row, idx) => {
                      const aLine = alloc.lines[idx]!;
                      const kdvPct: 1 | 10 | 20 = aLine.kdvRatePct === 1 ? 1 : aLine.kdvRatePct === 20 ? 20 : 10;
                      const taxCat: PosPluItem['taxCategory'] = kdvPct === 1 ? 'STAPLE_RETAIL_1' : kdvPct === 20 ? 'ALCOHOLIC_BEVERAGE_20' : 'FOOD_NON_ALCOHOLIC_10';
                      return {
                        lineId: row.line_code ?? row.check_line_id,
                        plu: {
                          pluId: row.plu_code,
                          code: row.plu_code,
                          name: row.item_name_tr,
                          unitPrice: Money.from(row.effective_unit_price_try, 'TRY'),
                          taxCategory: taxCat,
                          kdvPercent: kdvPct,
                          isAlcoholic: kdvPct === 20,
                          sellerVkn: supplierVkn,
                          departmentCode: kdvPct === 20 ? 3 : 2,
                        },
                        quantity: Number(row.rem_qty) || 1,
                        lineGross: Money.from(aLine.discountedGrossTry, 'TRY'),
                        lineKdv: Money.from(aLine.discountedKdvTry, 'TRY'),
                      };
                    });

              const resolvedFolio =
                newStatus === 'SETTLED_ROOM_CHARGE'
                  ? await resolveActiveFolioWindowByRoomOrReservation(client, tenantCtx.tenantUuid, {
                      unitNumber: roomNumber.trim() && roomNumber.trim().toUpperCase() !== 'UNASSIGNED' ? roomNumber.trim() : undefined,
                      wristbandUid: wristbandId.trim() || undefined,
                      reservationId: typeof body['reservationId'] === 'string' && body['reservationId'].trim() ? body['reservationId'].trim() : undefined,
                      departmentCode: 'FNB',
                      trxCode: 'POS_ROOM_CHARGE',
                      sellerVknId: pc.vknUuid,
                    })
                  : null;

              const totalGrossMoney = Money.from(settleTargetDec.toFixed(2), 'TRY');
              const grandTotalMoney = totalGrossMoney.add(tipMoney);
              const gmpTender = parsedPortalTender;
              if (gmpTender === 'CASH') {
                const shiftQ = await client.query<{ shift_session_id: string }>(
                  `SELECT shift_session_id::text
                     FROM public.cashier_shift_session
                    WHERE tenant_id = $1::uuid
                      AND cashier_user_id = $2::uuid
                      AND shift_status = 'OPEN'
                    LIMIT 1`,
                  [tenantCtx.tenantUuid, tenantCtx.actorStaffUserUuid],
                );
                if (shiftQ.rows.length === 0) {
                  const err = new Error('CASHIER_SHIFT_NOT_OPEN: An OPEN cashier_shift_session for the authenticated cashier is required for CASH settlement.') as Error & { statusCode?: number; code?: string };
                  err.statusCode = 409;
                  err.code = 'CASHIER_SHIFT_NOT_OPEN';
                  throw err;
                }
              }

              // Pre-flight validate BEFORE PG commit (zero ÖKC dispatch until PG commits!)
              const portalSettlementRequest = {
                checkId,
                waiterEmployeeId: proxyCtx.reqActor.id,
                outlet: { outletId: 'PORTAL_FNB', outletName: 'Portal F&B', sellerVkn: supplierVkn, sellerTitle: supplierTitle, isTapdkAlcoholLicensed: true, isProhibitedAlcoholZone: false },
                customer: { customerType: 'HOTEL_GUEST' as const, stayId: resolvedFolio?.stayId ?? 'stay_portal', roomNumber, wristbandUid: wristbandId, assignedFolioWindowId: 1, assignedSellerVkn: supplierVkn },
                lines: posOrderLines,
                ...(tipMoney.amount.gt(0) ? { tipLiabilityAmount: tipMoney } : {}),
                tenders: [{ tenderType: gmpTender, amount: grandTotalMoney }],
                isNetworkOnline: true,
              };
              const controller = new TouchPosTerminalController('PORTAL-POS-01', { hmacSecret: options.sessionHmacSecret });
              const preFlight = controller.validateSettlementPreFlight(portalSettlementRequest);
              const initialFiscalStatus = gmpTender === 'ROOM_CHARGE' ? 'NON_FISCAL_ROOM_TRANSFER' : 'FISCAL_PENDING';

              let parentCheckClosed = !subCheckId;
              let remainingBalanceTry = '0.00';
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
                    preFlight.totalTaxableGross.amount.toFixed(2),
                    preFlight.tipLiability.amount.toFixed(2),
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
                parentCheckClosed = Number(remRes.rows[0]?.open_count ?? 0) === 0;
                remainingBalanceTry = remRes.rows[0]?.remaining_try ?? '0.00';
              }

              if (parentCheckClosed) {
                await client.query(
                  `UPDATE public.pos_check_header
                      SET closed_at = now(), check_status = $2, settlement_tender = $3,
                          voluntary_tip_amt_try = COALESCE(voluntary_tip_amt_try, 0) + $4::numeric(18,2),
                          e_adisyon_ettn_uuid = NULL,
                          fiscal_sync_status = $5,
                          stay_id = COALESCE($6::uuid, stay_id),
                          folio_window_id = COALESCE($7::uuid, folio_window_id)
                    WHERE tenant_id = $1::uuid AND pos_check_id = $8::uuid`,
                  [
                    tenantCtx.tenantUuid,
                    newStatus,
                    (subCheckId ? 'SPLIT_SETTLED' : tenderType).slice(0, 32),
                    tipMoney.amount.toFixed(2),
                    initialFiscalStatus,
                    resolvedFolio?.stayId ?? null,
                    resolvedFolio?.folioWindowId ?? null,
                    posCheckUuid,
                  ],
                );
                await client.query(
                  `UPDATE public.pos_dining_table t SET table_state = 'VACANT'
                     FROM public.pos_check_header h
                    WHERE h.pos_check_id = $1::uuid AND h.tenant_id = $2::uuid AND t.table_id = h.table_id AND t.tenant_id = h.tenant_id`,
                  [posCheckUuid, tenantCtx.tenantUuid],
                );
              } else {
                await client.query(
                  `UPDATE public.pos_check_header
                      SET check_status = 'PARTIALLY_SETTLED',
                          voluntary_tip_amt_try = COALESCE(voluntary_tip_amt_try, 0) + $2::numeric(18,2),
                          fiscal_sync_status = $3,
                          stay_id = COALESCE($4::uuid, stay_id),
                          folio_window_id = COALESCE($5::uuid, folio_window_id)
                    WHERE tenant_id = $1::uuid AND pos_check_id = $6::uuid`,
                  [
                    tenantCtx.tenantUuid,
                    tipMoney.amount.toFixed(2),
                    initialFiscalStatus,
                    resolvedFolio?.stayId ?? null,
                    resolvedFolio?.folioWindowId ?? null,
                    posCheckUuid,
                  ],
                );
              }

              if (newStatus === 'SETTLED_ROOM_CHARGE' && resolvedFolio) {
                for (const [kPct, vals] of kdvBuckets.entries()) {
                  if (!vals.gross.gt(0)) continue;
                  const vatGl = kPct === 1 ? '391.01.001' : kPct === 20 ? '391.01.020' : '391.01.010';
                  const legSql = `INSERT INTO public.folio_ledger_entry (
                    entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
                    trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
                    net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
                    gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
                    transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try
                  ) VALUES (
                    $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, $7::char(1),
                    $8, $9, $10, false,
                    $11::numeric(18,2), $12::numeric(5,2), $13::numeric(18,2), 0.00, 0.00,
                    $14::numeric(18,2), 'TRY', $14::numeric(18,2), 1.000000, NULL, $15::uuid,
                    $16, $17::boolean, false, $18::numeric(18,2), $19::numeric(18,2), $11::numeric(18,2)
                  )`;
                  await client.query(legSql, [
                    crypto.randomUUID(), tenantCtx.tenantUuid, resolvedFolio.folioWindowId, resolvedFolio.sellerVknId, resolvedFolio.stayId ?? null,
                    businessDate, 'D', 'POS_ROOM_CHARGE', 'SCH-AR-GUEST', '120.01.001',
                    vals.net.toFixed(2), kPct.toFixed(2), vals.kdv.toFixed(2), vals.gross.toFixed(2), resolvedFolio.unitId ?? null,
                    'RECEIVABLE', false, vals.gross.toFixed(2), '0.00',
                  ]);
                  if (vals.net.gt(0)) {
                    await client.query(legSql, [
                      crypto.randomUUID(), tenantCtx.tenantUuid, resolvedFolio.folioWindowId, resolvedFolio.sellerVknId, resolvedFolio.stayId ?? null,
                      businessDate, 'C', 'FNB_POS_REV', 'SCH-02-FNB', '600.02.001',
                      vals.net.toFixed(2), kPct.toFixed(2), '0.00', vals.net.toFixed(2), resolvedFolio.unitId ?? null,
                      'FNB_REVENUE', true, '0.00', vals.net.toFixed(2),
                    ]);
                  }
                  if (vals.kdv.gt(0)) {
                    await client.query(legSql, [
                      crypto.randomUUID(), tenantCtx.tenantUuid, resolvedFolio.folioWindowId, resolvedFolio.sellerVknId, resolvedFolio.stayId ?? null,
                      businessDate, 'C', `POS_KDV_${kPct}`, 'SCH-TAX-KDV', vatGl,
                      '0.00', kPct.toFixed(2), vals.kdv.toFixed(2), vals.kdv.toFixed(2), resolvedFolio.unitId ?? null,
                      'TAX_LIABILITY', false, '0.00', vals.kdv.toFixed(2),
                    ]);
                  }
                }
              }

              if (tipMoney.amount.gt(0)) {
                let tipWin = resolvedFolio?.folioWindowId ?? null;
                const tipVkn = resolvedFolio?.sellerVknId ?? pc.vknUuid;
                if (!tipWin) {
                  tipWin = toDeterministicUuid(`pos_tip_clearing_window:${tenantCtx.tenantUuid}`, tipVkn);
                  await client.query(
                    `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status)
                     VALUES ($1::uuid, $2::uuid, NULL, 8, 'INCIDENTALS', $3::uuid, 'OPEN') ON CONFLICT (folio_window_id) DO NOTHING`,
                    [tipWin, tenantCtx.tenantUuid, tipVkn],
                  );
                }
                await insertBalancedFolioDoubleEntryTx(client, { tenantUuid: tenantCtx.tenantUuid, operatorVknUuid: pc.vknUuid }, {
                  folioWindowId: tipWin,
                  sellerVknId: tipVkn,
                  stayId: resolvedFolio?.stayId ?? null,
                  unitId: resolvedFolio?.unitId ?? null,
                  businessDate,
                  netAmountTry: tipMoney.amount.toFixed(2),
                  kdvRatePct: 0,
                  kdvAmountTry: '0.00',
                  grossAmountTry: tipMoney.amount.toFixed(2),
                  debitLeg: { trxCode: 'POS_TIP_TENDER', usaliScheduleCode: newStatus === 'SETTLED_ROOM_CHARGE' ? 'SCH-AR-GUEST' : 'SCH-CASH-CLR', logoGlAccountCode: newStatus === 'SETTLED_ROOM_CHARGE' ? '120.01.001' : '108.01.001', transactionGroup: 'RECEIVABLE', isRevenue: false },
                  creditLeg: { trxCode: 'STAFF_TIP_POOL', usaliScheduleCode: 'SCH-TIP-POOL', logoGlAccountCode: '335.02.001', transactionGroup: 'TIP_LIABILITY', isRevenue: false },
                });
              }

              if (parentCheckClosed) {
                await client.query(
                  `INSERT INTO public.integration_transactional_outbox (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status)
                   VALUES ($1::uuid, $2::uuid, $3::uuid, 'LOGO_EADISYON', $4, $5::jsonb, 'PENDING')
                   ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                  [
                    crypto.randomUUID(),
                    tenantCtx.tenantUuid,
                    pc.vknUuid,
                    `LOGO_ADS:${checkId}`,
                    JSON.stringify({
                      checkId,
                      businessDate,
                      tableNumber: hdr.table_number ?? null,
                      lines: activeLinesRes.rows.map((r, idx) => ({
                        itemName: r.item_name_tr,
                        quantity: Number(r.rem_qty) || 1,
                        unitPriceTry: r.effective_unit_price_try,
                        kdvRatePct: alloc.lines[idx]!.kdvRatePct,
                        netAmountTry: alloc.lines[idx]!.discountedNetTry,
                        kdvAmountTry: alloc.lines[idx]!.discountedKdvTry,
                      })),
                    }),
                  ],
                );

                const outletDepotRes = await client.query<{ depot_id: string }>(
                  `SELECT depot_id::text
                     FROM public.wms_depot_location
                    WHERE tenant_id = $1::uuid
                    ORDER BY CASE WHEN profit_center_id = $2::uuid THEN 0 ELSE 1 END, depot_code ASC
                    LIMIT 1`,
                  [tenantCtx.tenantUuid, pc.profitCenterUuid],
                );
                const outletDepotId = outletDepotRes.rows[0]?.depot_id ?? null;
                if (outletDepotId) {
                  for (const r of activeLinesRes.rows) {
                    const bomSpecs = await resolvePosBomRecipeIngredientsTx(client, tenantCtx.tenantUuid, { pluCode: r.plu_code, itemName: r.item_name_tr });
                    for (const spec of bomSpecs) {
                      await depleteFefoBySkuAtomicTx(client, tenantCtx.tenantUuid, spec.skuId, new Decimal(spec.qtyPerPortion).times(Math.max(1, Number(r.rem_qty) || 1)).toFixed(4), {
                        depotId: outletDepotId,
                        movementType: 'POS_BOM_DEPLETION',
                        businessDate,
                        sellerVknId: pc.vknUuid,
                      });
                    }
                  }
                }
              }

              return {
                checkId,
                posCheckUuid,
                vknUuid: pc.vknUuid,
                status: parentCheckClosed ? newStatus : 'PARTIALLY_SETTLED',
                parentCheckClosed,
                remainingBalanceTry,
                totalTaxableGrossTry: preFlight.totalTaxableGross.amount.toFixed(2),
                totalKdvTry: preFlight.totalKdv.amount.toFixed(2),
                tipLiabilityTry: preFlight.tipLiability.amount.toFixed(2),
                grandTotalPaidTry: preFlight.grandTotalPaid.amount.toFixed(2),
                folioWindowId: resolvedFolio?.folioWindowId ?? null,
                reservationId: resolvedFolio?.reservationId ?? null,
                controller,
                portalSettlementRequest,
              };
            });

            // Dispatch ÖKC strictly AFTER PostgreSQL settlement transaction commits
            const ctrlRes = await settleOut.controller.settleCheck(settleOut.portalSettlementRequest);
            const postFiscalStatus = ctrlRes.fiscalSyncStatus ?? 'SYNCED';
            const postReceiptNo = ctrlRes.fiscalReceipt?.fiscalSlipUid
              ? String(ctrlRes.fiscalReceipt.fiscalSlipUid).slice(0, 32)
              : null;
            await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              await client.query(
                `UPDATE public.pos_check_header
                    SET gmp3_okc_receipt_no = COALESCE($2, gmp3_okc_receipt_no),
                        fiscal_sync_status = $3
                  WHERE tenant_id = $1::uuid AND pos_check_id = $4::uuid`,
                [embedTenantUuid, postReceiptNo, postFiscalStatus, settleOut.posCheckUuid],
              );
              if (postFiscalStatus === 'FISCAL_PENDING' || postFiscalStatus === 'QUEUED_OFFLINE_RETRY') {
                await client.query(
                  `INSERT INTO public.integration_transactional_outbox (
                     outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, last_error_detail
                   ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GMP3_FISCAL_RECEIPT', $4, $5::jsonb, 'PENDING', $6)
                   ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
                  [
                    toDeterministicUuid(`gmp3_fiscal_outbox:${embedTenantUuid}`, `${checkId}:${subCheckId ?? 'FULL'}`),
                    embedTenantUuid,
                    settleOut.vknUuid,
                    `gmp3_receipt:${checkId}${subCheckId ? `:${subCheckId}` : ''}`,
                    JSON.stringify({
                      posCheckId: settleOut.posCheckUuid,
                      checkId,
                      ...(subCheckId ? { subCheckId } : {}),
                      fiscalSyncStatus: postFiscalStatus,
                      grandTotalPaidTry: settleOut.grandTotalPaidTry,
                      gmp3Request: ctrlRes.queuedGmp3Payload ?? null,
                    }),
                    ctrlRes.fiscalOfflineError ?? 'GMP3_DEVICE_OFFLINE',
                  ],
                );
              }
            });

            if (settleOut.parentCheckClosed) {
              await new ExternalIntegrationHubRepository(pgDriver).dispatchCriticalStatutoryOutboxIfConfigured(embedTenantId, { targetSystems: ['LOGO_EADISYON'] });
            }
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                check: { checkId, status: settleOut.status, totalTry: settleOut.totalTaxableGrossTry, totalTryFormatted: `${settleOut.totalTaxableGrossTry} TRY` },
                ...(subCheckId ? { subCheckId, parentCheckClosed: settleOut.parentCheckClosed, remainingBalanceTry: settleOut.remainingBalanceTry } : {}),
                fiscalSyncStatus: postFiscalStatus,
                settlement: {
                  checkId: settleOut.checkId,
                  status: settleOut.status,
                  totalTaxableGrossTry: settleOut.totalTaxableGrossTry,
                  totalKdvTry: settleOut.totalKdvTry,
                  tipLiabilityTry: settleOut.tipLiabilityTry,
                  grandTotalPaidTry: settleOut.grandTotalPaidTry,
                  folioWindowId: settleOut.folioWindowId,
                  reservationId: settleOut.reservationId,
                },
                ...(settleOut.folioWindowId ? { folioWindowId: settleOut.folioWindowId } : {}),
                ...(settleOut.reservationId ? { reservationId: settleOut.reservationId } : {}),
              }),
            );
          } catch (err) {
            if (err instanceof FolioResolutionError) {
              const safe = toClientSafeError(err, err.code);
              res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
              return;
            }
            const e = err as Error & { statusCode?: number; code?: string };
            const safe = toClientSafeError(err, 'POS_SETTLE_CHECK_ERROR');
            if (safe.internal) console.error('[/api/pos/settle-check]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/transfer-table') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkId = String(body['checkId'] || '').trim();
            const targetTableCode = String(body['targetTableId'] || body['targetTableCode'] || '').trim();
            if (!checkId || !targetTableCode) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_TRANSFER_PARAMS' }));
              return;
            }
            await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);
              const hdrRes = await client.query<{ pos_check_id: string; profit_center_id: string; table_id: string | null; check_status: string; guest_cover_count: number }>(
                `SELECT pos_check_id::text, profit_center_id::text, table_id::text, check_status, guest_cover_count
                   FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid FOR UPDATE`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              const hdr = hdrRes.rows[0];
              if (!hdr) {
                const err = new Error('CHECK_NOT_FOUND') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              if (hdr.check_status.startsWith('SETTLED') || hdr.check_status === 'MERGED_CLOSED') {
                const err = new Error('CHECK_CLOSED') as Error & { statusCode?: number };
                err.statusCode = 409;
                throw err;
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, hdr.profit_center_id);
              const targetTableRes = uuidRe.test(targetTableCode)
                ? await client.query<{ table_id: string; table_number: string; profit_center_id: string; table_state: string }>(
                    `SELECT table_id::text, table_number, profit_center_id::text, table_state
                       FROM public.pos_dining_table
                      WHERE tenant_id = $1::uuid AND table_id = $2::uuid
                      FOR UPDATE`,
                    [tenantCtx.tenantUuid, targetTableCode.toLowerCase()],
                  )
                : await client.query<{ table_id: string; table_number: string; profit_center_id: string; table_state: string }>(
                    `SELECT table_id::text, table_number, profit_center_id::text, table_state
                       FROM public.pos_dining_table
                      WHERE tenant_id = $1::uuid
                        AND UPPER(TRIM(table_number)) = UPPER(TRIM($2))
                      ORDER BY (profit_center_id = $3::uuid) DESC, table_id ASC
                      LIMIT 1
                      FOR UPDATE`,
                    [tenantCtx.tenantUuid, targetTableCode.slice(0, 16), pc.profitCenterUuid],
                  );
              const targetTable = targetTableRes.rows[0];
              if (!targetTable) {
                const err = new Error('POS_TARGET_TABLE_NOT_FOUND') as Error & { statusCode?: number; code?: string };
                err.statusCode = 404;
                err.code = 'POS_TARGET_TABLE_NOT_FOUND';
                throw err;
              }
              const targetTableUuid = targetTable.table_id;
              const occ = await client.query<{ pos_check_id: string }>(
                `SELECT pos_check_id::text FROM public.pos_check_header
                  WHERE tenant_id = $1::uuid AND table_id = $2::uuid AND pos_check_id <> $3::uuid
                    AND closed_at IS NULL AND check_status NOT IN ('SETTLED_ROOM_CHARGE', 'SETTLED_OKC_FISCAL', 'MERGED_CLOSED') LIMIT 1`,
                [tenantCtx.tenantUuid, targetTableUuid, posCheckUuid],
              );
              if (occ.rows[0]) {
                const err = new Error('TARGET_TABLE_OCCUPIED') as Error & { statusCode?: number; code?: string };
                err.statusCode = 409;
                err.code = 'TARGET_TABLE_OCCUPIED';
                throw err;
              }
              await client.query(
                `UPDATE public.pos_dining_table
                    SET table_state = 'OCCUPIED'
                  WHERE tenant_id = $1::uuid AND table_id = $2::uuid`,
                [tenantCtx.tenantUuid, targetTableUuid],
              );
              if (hdr.table_id && hdr.table_id !== targetTableUuid) {
                await client.query(`UPDATE public.pos_dining_table SET table_state = 'VACANT' WHERE tenant_id = $1::uuid AND table_id = $2::uuid`, [tenantCtx.tenantUuid, hdr.table_id]);
              }
              await client.query(`UPDATE public.pos_check_header SET table_id = $3::uuid WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`, [tenantCtx.tenantUuid, posCheckUuid, targetTableUuid]);
              await recordAuditTrailEventTx(client, { tenantUuid: tenantCtx.tenantUuid, vknUuid: pc.vknUuid, actorUserUuid: tenantCtx.actorStaffUserUuid, departmentCode: 'FNB', screenCode: 'FNB-01', actionType: 'POS_TABLE_TRANSFER', aggregateType: 'POS_CHECK', aggregateUuid: posCheckUuid, payload: { checkId, targetTableCode: targetTable.table_number, targetTableId: targetTableUuid }, reasonCode: 'TABLE_TRANSFER' });
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, checkId, targetTableCode }));
          } catch (err) {
            const e = err as Error & { statusCode?: number; code?: string };
            const safe = toClientSafeError(err, 'POS_TRANSFER_TABLE_ERROR');
            if (safe.internal) console.error('[/api/pos/transfer-table]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: e.code ?? safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/merge-tables') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const sourceCheckId = String(body['sourceCheckId'] || '').trim();
            const targetCheckId = String(body['targetCheckId'] || '').trim();
            if (!sourceCheckId || !targetCheckId || sourceCheckId === targetCheckId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_MERGE_PARAMS' }));
              return;
            }
            const mergeOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const sourceUuid = uuidRe.test(sourceCheckId) ? sourceCheckId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, sourceCheckId);
              const targetUuid = uuidRe.test(targetCheckId) ? targetCheckId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, targetCheckId);
              const hdrRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string; table_id: string | null; guest_cover_count: number }>(
                `SELECT pos_check_id::text, profit_center_id::text, check_status, table_id::text, guest_cover_count
                   FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = ANY($2::uuid[]) ORDER BY pos_check_id ASC FOR UPDATE`,
                [tenantCtx.tenantUuid, [sourceUuid, targetUuid].sort()],
              );
              const srcHdr = hdrRes.rows.find((r) => r.pos_check_id === sourceUuid);
              const tgtHdr = hdrRes.rows.find((r) => r.pos_check_id === targetUuid);
              if (!srcHdr || !tgtHdr) {
                const err = new Error('CHECK_NOT_FOUND') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              if (srcHdr.check_status.startsWith('SETTLED') || srcHdr.check_status === 'MERGED_CLOSED' || tgtHdr.check_status.startsWith('SETTLED') || tgtHdr.check_status === 'MERGED_CLOSED') {
                const err = new Error('CHECK_CLOSED') as Error & { statusCode?: number };
                err.statusCode = 409;
                throw err;
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, tgtHdr.profit_center_id);
              const srcLines = await client.query<{ check_line_id: string; plu_id: string; seat_no: number; course_no: number; quantity: string; unit_price_try: string; net_payable_try: string; modifiers_jsonb: unknown; allergy_notes: string | null; fire_status: string; line_code: string | null }>(
                `SELECT check_line_id::text, plu_id::text, seat_no, course_no, quantity::text, unit_price_try::numeric(18,2)::text, net_payable_try::numeric(18,2)::text, modifiers_jsonb, allergy_notes, fire_status, line_code
                   FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid AND quantity > 0 AND reverses_check_line_id IS NULL
                    AND NOT EXISTS (SELECT 1 FROM public.pos_check_line rev WHERE rev.tenant_id = public.pos_check_line.tenant_id AND rev.reverses_check_line_id = public.pos_check_line.check_line_id)`,
                [tenantCtx.tenantUuid, sourceUuid],
              );
              let mergedLinesCount = 0;
              for (const ln of srcLines.rows) {
                const newTargetLineUuid = crypto.randomUUID();
                await client.query(
                  `INSERT INTO public.pos_check_line (check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb, reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id, fire_status, line_code, void_waste_tracked)
                   VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), '[]'::jsonb, $11::uuid, 'TABLE_MERGE_OUT', 'TABLE_MERGE', $12::uuid, 'VOIDED', $13, FALSE)`,
                  [crypto.randomUUID(), tenantCtx.tenantUuid, pc.vknUuid, sourceUuid, ln.plu_id, ln.seat_no, ln.course_no, new Decimal(ln.quantity).negated().toFixed(3), ln.unit_price_try, new Decimal(ln.net_payable_try).negated().toFixed(2), ln.check_line_id, tenantCtx.actorStaffUserUuid, `${ln.line_code || 'L'}:MOUT`.slice(0, 64)],
                );
                await client.query(
                  `INSERT INTO public.pos_check_line (check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb, allergy_notes, fire_status, line_code)
                   VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb, $12, $13, $14)`,
                  [newTargetLineUuid, tenantCtx.tenantUuid, pc.vknUuid, targetUuid, ln.plu_id, ln.seat_no, ln.course_no, ln.quantity, ln.unit_price_try, ln.net_payable_try, JSON.stringify(ln.modifiers_jsonb ?? []), ln.allergy_notes, ln.fire_status, `${ln.line_code || 'L'}-M`.slice(0, 64)],
                );
                // P1-01: Migrate KDS kitchen ticket & item-scoped discounts to the new target line
                await client.query(
                  `UPDATE public.pos_kds_ticket_state
                      SET check_line_id = $3::uuid
                    WHERE tenant_id = $1::uuid AND check_line_id = $2::uuid`,
                  [tenantCtx.tenantUuid, ln.check_line_id, newTargetLineUuid],
                );
                await client.query(
                  `UPDATE public.pos_check_discount
                      SET pos_check_id = $3::uuid, check_line_id = $4::uuid
                    WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid AND check_line_id = $5::uuid`,
                  [tenantCtx.tenantUuid, sourceUuid, targetUuid, newTargetLineUuid, ln.check_line_id],
                );
                mergedLinesCount += 1;
              }
              // P1-01: Migrate check-scoped discounts from source check to target check
              await client.query(
                `UPDATE public.pos_check_discount
                    SET pos_check_id = $3::uuid
                  WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
                [tenantCtx.tenantUuid, sourceUuid, targetUuid],
              );
              await client.query(`UPDATE public.pos_check_header SET check_status = 'MERGED_CLOSED', closed_at = now(), settlement_tender = 'MERGED_CLOSED' WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`, [tenantCtx.tenantUuid, sourceUuid]);
              await client.query(`UPDATE public.pos_check_header SET guest_cover_count = guest_cover_count + $3 WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`, [tenantCtx.tenantUuid, targetUuid, srcHdr.guest_cover_count]);
              if (srcHdr.table_id && srcHdr.table_id !== tgtHdr.table_id) {
                await client.query(`UPDATE public.pos_dining_table SET table_state = 'VACANT' WHERE tenant_id = $1::uuid AND table_id = $2::uuid`, [tenantCtx.tenantUuid, srcHdr.table_id]);
              }
              const totRes = await client.query<{ net_total: string }>(
                `SELECT GREATEST(
                   0,
                   COALESCE((SELECT SUM(net_payable_try) FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                   - COALESCE((SELECT SUM(discount_amount_try) FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid), 0)
                 )::numeric(18,2)::text AS net_total`,
                [tenantCtx.tenantUuid, targetUuid],
              );
              return { sourceCheckId, targetCheckId, sourceStatus: 'MERGED_CLOSED', mergedLinesCount, targetTotalTry: Decimal.max(new Decimal(0), new Decimal(totRes.rows[0]?.net_total ?? '0.00')).toFixed(2) };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...mergeOut }));
          } catch (err) {
            const e = err as Error & { statusCode?: number };
            const safe = toClientSafeError(err, 'POS_MERGE_TABLES_ERROR');
            if (safe.internal) console.error('[/api/pos/merge-tables]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/transfer-item') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const sourceCheckId = String(body['sourceCheckId'] || body['checkId'] || '').trim();
            const targetCheckId = String(body['targetCheckId'] || '').trim();
            const lineId = String(body['lineId'] || '').trim();
            if (!sourceCheckId || !targetCheckId || !lineId || sourceCheckId === targetCheckId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_TRANSFER_ITEM_PARAMS' }));
              return;
            }
            const xferOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const sourceUuid = uuidRe.test(sourceCheckId) ? sourceCheckId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, sourceCheckId);
              const targetUuid = uuidRe.test(targetCheckId) ? targetCheckId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, targetCheckId);
              const hdrRes = await client.query<{ pos_check_id: string; profit_center_id: string; check_status: string }>(
                `SELECT pos_check_id::text, profit_center_id::text, check_status FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = ANY($2::uuid[]) ORDER BY pos_check_id ASC FOR UPDATE`,
                [tenantCtx.tenantUuid, [sourceUuid, targetUuid].sort()],
              );
              if (hdrRes.rows.length < 2) {
                const err = new Error('CHECK_NOT_FOUND') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              const srcHdr = hdrRes.rows.find((r) => r.pos_check_id === sourceUuid)!;
              const tgtHdr = hdrRes.rows.find((r) => r.pos_check_id === targetUuid)!;
              if (
                srcHdr.check_status.startsWith('SETTLED') ||
                srcHdr.check_status === 'MERGED_CLOSED' ||
                tgtHdr.check_status.startsWith('SETTLED') ||
                tgtHdr.check_status === 'MERGED_CLOSED'
              ) {
                const err = new Error('POS_CHECK_ALREADY_CLOSED: Cannot transfer items between settled or merged checks.') as Error & { statusCode?: number; code?: string };
                err.statusCode = 409;
                err.code = 'POS_CHECK_ALREADY_CLOSED';
                throw err;
              }
              const pc = await resolveProfitCenterVknTx(client, tenantCtx.tenantUuid, srcHdr.profit_center_id);
              const candLineUuid = uuidRe.test(lineId) ? lineId.toLowerCase() : toDeterministicUuid(`pos_line:${tenantCtx.tenantUuid}`, `${sourceCheckId}:${lineId}`);
              const lineRes = await client.query<{ check_line_id: string; plu_id: string; seat_no: number; course_no: number; quantity: string; unit_price_try: string; net_payable_try: string; modifiers_jsonb: unknown; allergy_notes: string | null; fire_status: string; line_code: string | null }>(
                `SELECT check_line_id::text, plu_id::text, seat_no, course_no, quantity::text, unit_price_try::numeric(18,2)::text, net_payable_try::numeric(18,2)::text, modifiers_jsonb, allergy_notes, fire_status, line_code
                   FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid AND (line_code = $3 OR check_line_id = $4::uuid) AND quantity > 0 AND reverses_check_line_id IS NULL LIMIT 1 FOR UPDATE`,
                [tenantCtx.tenantUuid, sourceUuid, lineId, candLineUuid],
              );
              const srcLine = lineRes.rows[0];
              if (!srcLine) {
                const err = new Error('LINE_NOT_FOUND_ON_CHECK') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              const revAgg = await client.query<{ reversed_qty: string; reversed_payable: string }>(
                `SELECT COALESCE(SUM(ABS(quantity)), 0)::numeric(10,3)::text AS reversed_qty, COALESCE(SUM(ABS(net_payable_try)), 0)::numeric(18,2)::text AS reversed_payable
                   FROM public.pos_check_line WHERE tenant_id = $1::uuid AND reverses_check_line_id = $2::uuid`,
                [tenantCtx.tenantUuid, srcLine.check_line_id],
              );
              const remQty = new Decimal(srcLine.quantity).abs().minus(new Decimal(revAgg.rows[0]?.reversed_qty ?? '0'));
              const remPay = Decimal.max(new Decimal(0), new Decimal(srcLine.net_payable_try).abs().minus(new Decimal(revAgg.rows[0]?.reversed_payable ?? '0')));
              if (remQty.lte(0)) {
                const err = new Error('LINE_NOT_ACTIVE') as Error & { statusCode?: number };
                err.statusCode = 409;
                throw err;
              }
              await client.query(
                `INSERT INTO public.pos_check_line (check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb, reverses_check_line_id, void_classification, void_reason_code, void_authorizer_id, fire_status, line_code, void_waste_tracked)
                 VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), '[]'::jsonb, $11::uuid, 'ITEM_TRANSFER_OUT', 'ITEM_TRANSFER', $12::uuid, 'VOIDED', $13, FALSE)`,
                [crypto.randomUUID(), tenantCtx.tenantUuid, pc.vknUuid, sourceUuid, srcLine.plu_id, srcLine.seat_no, srcLine.course_no, remQty.negated().toFixed(3), srcLine.unit_price_try, remPay.negated().toFixed(2), srcLine.check_line_id, tenantCtx.actorStaffUserUuid, `${lineId}:XOUT`.slice(0, 64)],
              );
              const movedLineId = `${(srcLine.line_code || lineId).slice(0, 44)}-X${Date.now().toString(36).slice(-4)}`;
              await client.query(
                `INSERT INTO public.pos_check_line (check_line_id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, modifiers_jsonb, allergy_notes, fire_status, line_code)
                 VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8::numeric(10,3), $9::numeric(18,2), $10::numeric(18,2), $11::jsonb, $12, $13, $14)`,
                [crypto.randomUUID(), tenantCtx.tenantUuid, pc.vknUuid, targetUuid, srcLine.plu_id, srcLine.seat_no, srcLine.course_no, remQty.toFixed(3), srcLine.unit_price_try, remPay.toFixed(2), JSON.stringify(srcLine.modifiers_jsonb ?? []), srcLine.allergy_notes, srcLine.fire_status, movedLineId],
              );
              return { sourceCheckId, targetCheckId, originalLineId: lineId, movedLineId, quantity: Number(remQty.toFixed(3)), transferredAmountTry: remPay.toFixed(2) };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...xferOut }));
          } catch (err) {
            const e = err as Error & { statusCode?: number };
            const safe = toClientSafeError(err, 'POS_TRANSFER_ITEM_ERROR');
            if (safe.internal) console.error('[/api/pos/transfer-item]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }

        if (pathname === '/api/pos/reassign-server') {
          try {
            const pgDriver = getSharedPostgresPoolDriver();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkId = String(body['checkId'] || '').trim();
            const waiterCandidate = String(body['newWaiterActorId'] || body['waiterActorId'] || body['serverActorId'] || '').trim();
            if (!checkId || !waiterCandidate) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_REASSIGN_PARAMS' }));
              return;
            }
            await loadStaffDirectoryFromPostgres(pgDriver, embedTenantUuid).catch(() => {});
            const rsOut = await pgDriver.withTenantTransaction(embedTenantUuid, async (client) => {
              const tenantCtx = await resolveTenantWriteContextTx(client, embedTenantUuid, {
                staffUserUuid: proxyCtx.reqActor.staffUserUuid,
              });
              const posCheckUuid = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantCtx.tenantUuid}`, checkId);
              const hdrRes = await client.query<{ pos_check_id: string }>(
                `SELECT pos_check_id::text FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid FOR UPDATE`,
                [tenantCtx.tenantUuid, posCheckUuid],
              );
              if (!hdrRes.rows[0]) {
                const err = new Error('CHECK_NOT_FOUND') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              const stRes = await client.query<{ user_id: string; full_name: string; username: string }>(
                `SELECT user_id::text, full_name, username FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND is_active = TRUE AND (user_id::text = $2 OR UPPER(username) = UPPER($2) OR UPPER(full_name) = UPPER($2)) LIMIT 1`,
                [tenantCtx.tenantUuid, waiterCandidate],
              );
              let tgtUser = stRes.rows[0];
              if (!tgtUser) {
                const mem = getStaffDirectoryMember(waiterCandidate);
                if (mem && mem.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED') {
                  const stUuid = uuidRe.test(mem.actorId) ? mem.actorId.toLowerCase() : toDeterministicUuid(`staff:${tenantCtx.tenantUuid}`, mem.actorId);
                  await client.query(
                    `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, is_active)
                     VALUES ($1::uuid, $2::uuid, $3, $4, $5, 9, TRUE) ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name`,
                    [stUuid, tenantCtx.tenantUuid, mem.actorId.slice(0, 64), mem.displayName, mem.roleCode.slice(0, 48)],
                  );
                  tgtUser = { user_id: stUuid, full_name: mem.displayName, username: mem.actorId };
                }
              }
              if (!tgtUser) {
                const err = new Error('STAFF_MEMBER_NOT_FOUND') as Error & { statusCode?: number };
                err.statusCode = 404;
                throw err;
              }
              await client.query(`UPDATE public.pos_check_header SET waiter_user_id = $3::uuid WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`, [tenantCtx.tenantUuid, posCheckUuid, tgtUser.user_id]);
              return { checkId, waiterUserId: tgtUser.user_id, serverName: tgtUser.full_name || tgtUser.username };
            });
            await refreshLivePgSnapshot(embedTenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...rsOut }));
          } catch (err) {
            const e = err as Error & { statusCode?: number };
            const safe = toClientSafeError(err, 'POS_REASSIGN_SERVER_ERROR');
            if (safe.internal) console.error('[/api/pos/reassign-server]', err);
            res.writeHead(resolveTenantContextErrorHttpStatus(err) ?? e.statusCode ?? 422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
          }
          return;
        }
      }

      // 8C. Admin Facility Topology CRUD API (Buildings -> Rooms/Flats -> Categories -> Lock-Offs)
      if (pathname.startsWith('/api/admin/facility/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const facilityActions =
          req.method === 'GET'
            ? ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY']
            : ['RMS_CANCELLATION_POLICY_UPSERT', 'FIN_REBATE_POST'];
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, facilityActions)) {
          return;
        }
        const subpath = pathname.slice('/api/admin/facility/'.length);
        const body =
          req.method === 'GET' || req.method === 'DELETE'
            ? {}
            : ((await parseRequestBody(req)) as Record<string, unknown>);
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const repo = getFacilityTopologyRepo();

        try {
          if (req.method === 'GET' && subpath === 'topology') {
            const topology = await repo.getFullTopologySnapshot(tenantId);
            await refreshLivePgSnapshot(tenantId, false, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, topology }));
            return;
          }
          if (req.method === 'GET' && subpath === 'property-profile') {
            const profile = await repo.getPropertyProfile(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, profile }));
            return;
          }
          if (req.method === 'POST' && subpath === 'property-profile') {
            const profile = await repo.updatePropertyProfile(tenantId, {
              campusName: body['campusName'] ? String(body['campusName']) : undefined,
              propertyAddress: body['propertyAddress'] !== undefined ? String(body['propertyAddress'] || '') || null : undefined,
              city: body['city'] !== undefined ? String(body['city'] || '') || null : undefined,
              countryIso2: body['countryIso2'] ? String(body['countryIso2']) : undefined,
              phone: body['phone'] !== undefined ? String(body['phone'] || '') || null : undefined,
              email: body['email'] !== undefined ? String(body['email'] || '') || null : undefined,
              timezone: body['timezone'] ? String(body['timezone']) : undefined,
              defaultCheckinTime: body['defaultCheckinTime'] ? String(body['defaultCheckinTime']) : undefined,
              defaultCheckoutTime: body['defaultCheckoutTime'] ? String(body['defaultCheckoutTime']) : undefined,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, profile }));
            return;
          }
          if (req.method === 'POST' && subpath === 'buildings') {
            const building = await repo.createBuilding(tenantId, {
              blockCode: String(body['blockCode'] ?? body['block_code'] ?? ''),
              blockName: String(body['blockName'] ?? body['block_name'] ?? ''),
              blockType: String(body['blockType'] ?? body['block_type'] ?? 'HOTEL'),
              kbsAuthorityType: String(body['kbsAuthorityType'] ?? body['kbs_authority_type'] ?? 'JANDARMA'),
              kbsTesisKodu: body['kbsTesisKodu'] ? String(body['kbsTesisKodu']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, building }));
            return;
          }
          if (req.method === 'DELETE' && subpath.startsWith('buildings/')) {
            const blockId = decodeURIComponent(subpath.slice('buildings/'.length));
            const deleted = await repo.deleteBuilding(tenantId, blockId);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, deleted }));
            return;
          }
          if (req.method === 'POST' && subpath === 'categories') {
            const category = await repo.createCategory(tenantId, {
              categoryCode: String(body['categoryCode'] ?? body['category_code'] ?? ''),
              categoryNameTr: String(body['categoryNameTr'] ?? body['category_name_tr'] ?? ''),
              isCompositeParent: Boolean(body['isCompositeParent']),
              baseOccupancyAdults: Number(body['baseOccupancyAdults'] ?? 2),
              maxAdults: Number(body['maxAdults'] ?? 4),
              maxChildren: Number(body['maxChildren'] ?? 2),
              maxInfants: Number(body['maxInfants'] ?? 1),
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, category }));
            return;
          }
          if (req.method === 'POST' && subpath === 'units') {
            const unit = await repo.createUnit(tenantId, {
              unitNumber: String(body['unitNumber'] ?? body['unit_number'] ?? ''),
              blockId: String(body['blockId'] ?? body['block_id'] ?? ''),
              categoryId: body['categoryId'] ? String(body['categoryId']) : null,
              floorNumber: Number(body['floorNumber'] ?? body['floor_number'] ?? 1),
              hkSectionCode: String(body['hkSectionCode'] ?? body['hk_section_code'] ?? 'F1'),
              kaleLockDoorAddr: body['kaleLockDoorAddr'] ? String(body['kaleLockDoorAddr']) : null,
              isWheelchairAccessible: Boolean(body['isWheelchairAccessible']),
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, unit }));
            return;
          }
          if (req.method === 'DELETE' && subpath.startsWith('units/')) {
            const unitId = decodeURIComponent(subpath.slice('units/'.length));
            const deleted = await repo.deleteUnit(tenantId, unitId);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, deleted }));
            return;
          }
          if (req.method === 'POST' && subpath === 'lock-off') {
            const edge = await repo.createLockOffEdge(
              tenantId,
              String(body['parentUnitId'] ?? body['parent_unit_id'] ?? ''),
              String(body['childUnitId'] ?? body['child_unit_id'] ?? ''),
              body['connectingDoorId'] ? String(body['connectingDoorId']) : undefined,
            );
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, edge }));
            return;
          }
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_FACILITY_ADMIN_ROUTE' }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'FACILITY_ADMIN_ERROR');
          if (safe.internal) console.error('[/api/admin/facility/*]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'FACILITY_ADMIN_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 8C-bis. Unified Inter-Departmental Communications & Service Ticket API (/api/tickets/*)
      // Strictly RBAC (can) + PostgreSQL 17.11 Forced Actor/Role RLS (withTenantActorTransaction) + Anti-IDOR 404
      if (pathname === '/api/tickets' || pathname.startsWith('/api/tickets/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const reqActor = proxyCtx.reqActor;
        const body =
          req.method === 'GET'
            ? {}
            : ((await parseRequestBody(req)) as Record<string, unknown>);
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;

        const driver = getSharedPostgresPoolDriver();
        const ticketRepo = new ServiceTicketRepository(driver);

        const resolveTicketActor = async (): Promise<TicketActorContext> => {
          const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
            ? tenantId.toLowerCase()
            : toDeterministicUuid('tenant', tenantId);
          const roleMeta = getRoleByCode(reqActor.roleCode);
          const fallbackDept = reqActor.departmentNo ?? roleMeta?.departmentNo ?? 1;
          const fallbackTier = reqActor.privilegeTier ?? resolveRolePrivilegeTier(reqActor.roleCode);

          const uRes = await driver.withTenantTransaction(tenantUuid, async (client) => {
            const found = await client.query<{
              user_id: string;
              department_no: number;
              privilege_tier: number;
              supervised_dept_nos: number[] | null;
              is_readonly_ymm_auditor: boolean;
            }>(
              `SELECT user_id, department_no, privilege_tier, supervised_dept_nos, is_readonly_ymm_auditor
                 FROM public.iam_staff_user
                WHERE tenant_id = $1::uuid AND (username = $2 OR user_id::text = $2)
                LIMIT 1`,
              [tenantUuid, reqActor.id],
            );
            if (found.rows[0]) return found.rows[0];
            const inserted = await client.query<{
              user_id: string;
              department_no: number;
              privilege_tier: number;
              supervised_dept_nos: number[] | null;
              is_readonly_ymm_auditor: boolean;
            }>(
              `INSERT INTO public.iam_staff_user (
                 tenant_id, username, full_name, role_code, department_no,
                 privilege_tier, is_department_lead, is_readonly_ymm_auditor, is_active
               ) VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, true)
               ON CONFLICT (tenant_id, username) DO UPDATE
                 SET role_code = EXCLUDED.role_code,
                     department_no = EXCLUDED.department_no,
                     privilege_tier = EXCLUDED.privilege_tier
               RETURNING user_id, department_no, privilege_tier, supervised_dept_nos, is_readonly_ymm_auditor`,
              [
                tenantUuid,
                reqActor.id,
                reqActor.id,
                reqActor.roleCode,
                fallbackDept,
                fallbackTier,
                fallbackTier >= 20,
                Boolean(reqActor.isReadonlyYmmAuditor),
              ],
            );
            return inserted.rows[0]!;
          });

          const tier = (uRes.privilege_tier === 40 || uRes.privilege_tier === 30 || uRes.privilege_tier === 20
            ? uRes.privilege_tier
            : 10) as 10 | 20 | 30 | 40;

          return {
            tenantId,
            actorUserUuid: uRes.user_id,
            actorRoleCode: reqActor.roleCode,
            actorKind: 'STAFF',
            departmentNo: uRes.department_no || fallbackDept,
            privilegeTier: tier,
            supervisedDeptNos: uRes.supervised_dept_nos ?? [],
            isYmmAuditor: Boolean(uRes.is_readonly_ymm_auditor || reqActor.isReadonlyYmmAuditor),
          };
        };

        const parts = pathname.slice('/api/tickets'.length).split('/').filter(Boolean);
        try {
          // GET /api/tickets/kpi
          if (req.method === 'GET' && parts[0] === 'kpi') {
            const gate = can(reqActor, 'SERVICE_TICKET_KPI_READ');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const kpis = await ticketRepo.getDeptKpis(tActor);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, actor: { departmentNo: tActor.departmentNo, privilegeTier: tActor.privilegeTier }, kpis }));
            return;
          }

          // GET /api/tickets/staff (Active staff directory from public.iam_staff_user for assignee dropdown)
          if (req.method === 'GET' && parts[0] === 'staff') {
            const gate = can(reqActor, 'SERVICE_TICKET_READ');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const staffRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
              const sRes = await client.query<{
                user_id: string;
                username: string;
                full_name: string;
                role_code: string;
                department_no: number;
              }>(
                `SELECT user_id, username, full_name, role_code, department_no
                   FROM public.iam_staff_user
                  WHERE tenant_id = $1::uuid AND is_active = true
                  ORDER BY department_no ASC, full_name ASC
                  LIMIT 200`,
                [tenantUuid],
              );
              return sRes.rows;
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, staff: staffRows }));
            return;
          }

          // POST /api/tickets/evaluate-sla
          if (req.method === 'POST' && parts[0] === 'evaluate-sla') {
            const tActor = await resolveTicketActor();
            if (tActor.privilegeTier < 20) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN_REQUIRES_DEPT_LEAD' }));
              return;
            }
            const result = await ticketRepo.evaluateSlaEscalations(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }

          // GET /api/tickets
          if (req.method === 'GET' && parts.length === 0) {
            const gate = can(reqActor, 'SERVICE_TICKET_READ');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const deptParam = searchParams.get('targetDepartmentNo');
            const tickets = await ticketRepo.listTickets(tActor, {
              status: searchParams.get('status') || undefined,
              targetDepartmentNo: deptParam ? Number(deptParam) : undefined,
              categoryCode: searchParams.get('categoryCode') || undefined,
              priorityCode: searchParams.get('priorityCode') || undefined,
              visibilityScope: searchParams.get('visibilityScope') || undefined,
              assignedToMe: searchParams.get('assignedToMe') === '1',
              escalatedOnly: searchParams.get('escalatedOnly') === '1',
              limit: searchParams.get('limit') ? Number(searchParams.get('limit')) : 100,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, actor: { departmentNo: tActor.departmentNo, privilegeTier: tActor.privilegeTier }, tickets }));
            return;
          }

          // POST /api/tickets
          if (req.method === 'POST' && parts.length === 0) {
            const gate = can(reqActor, 'SERVICE_TICKET_CREATE');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const ticket = await ticketRepo.createTicket(tActor, {
              inboundChannel: (String(body['inboundChannel'] || body['inbound_channel'] || 'CALL_CENTER')) as TicketInboundChannel,
              callerName: typeof body['callerName'] === 'string' ? body['callerName'] : typeof body['caller_name'] === 'string' ? body['caller_name'] : undefined,
              callerPhoneE164: typeof body['callerPhoneE164'] === 'string' ? body['callerPhoneE164'] : typeof body['caller_phone_e164'] === 'string' ? body['caller_phone_e164'] : undefined,
              callerEmail: typeof body['callerEmail'] === 'string' ? body['callerEmail'] : undefined,
              callerLanguage: typeof body['callerLanguage'] === 'string' ? body['callerLanguage'] : 'TR',
              ctiCallId: typeof body['ctiCallId'] === 'string' ? body['ctiCallId'] : undefined,
              isCallbackRequested: body['isCallbackRequested'] === true || body['isCallbackRequested'] === 'true',
              categoryCode: (String(body['categoryCode'] || body['category_code'] || 'GENERAL_SUPPORT')) as TicketCategoryCode,
              subcategoryCode: typeof body['subcategoryCode'] === 'string' ? body['subcategoryCode'] : undefined,
              priorityCode: (String(body['priorityCode'] || body['priority_code'] || 'NORMAL')) as TicketPriorityCode,
              subject: String(body['subject'] || ''),
              descriptionText: String(body['descriptionText'] || body['description_text'] || ''),
              targetDepartmentNo: Number(body['targetDepartmentNo'] || body['target_department_no'] || 6),
              visibilityScope: (body['visibilityScope'] || body['visibility_scope'])
                ? (String(body['visibilityScope'] || body['visibility_scope']) as TicketVisibilityScope)
                : undefined,
              assigneeUserId: typeof body['assigneeUserId'] === 'string' && body['assigneeUserId'] ? body['assigneeUserId'] : undefined,
              isGuestVisible: body['isGuestVisible'] === true || body['isGuestVisible'] === 'true',
              unitId: typeof body['unitId'] === 'string' && body['unitId'] ? body['unitId'] : undefined,
              profileId: typeof body['profileId'] === 'string' && body['profileId'] ? body['profileId'] : undefined,
              reservationId: typeof body['reservationId'] === 'string' && body['reservationId'] ? body['reservationId'] : undefined,
              posCheckId: typeof body['posCheckId'] === 'string' && body['posCheckId'] ? body['posCheckId'] : undefined,
              cmmsWoId: typeof body['cmmsWoId'] === 'string' && body['cmmsWoId'] ? body['cmmsWoId'] : undefined,
              hkTaskId: typeof body['hkTaskId'] === 'string' && body['hkTaskId'] ? body['hkTaskId'] : undefined,
              tsContractId: typeof body['tsContractId'] === 'string' && body['tsContractId'] ? body['tsContractId'] : undefined,
              clientIdempotencyKey: typeof body['clientIdempotencyKey'] === 'string' ? body['clientIdempotencyKey'] : undefined,
            });
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ticket }));
            return;
          }

          const ticketId = decodeURIComponent(parts[0] ?? '');
          const subAction = parts[1];

          // GET /api/tickets/:id (Uniform 404 anti-IDOR)
          if (req.method === 'GET' && ticketId && !subAction) {
            const gate = can(reqActor, 'SERVICE_TICKET_READ');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const found = await ticketRepo.getTicketWithTimeline(tActor, ticketId);
            if (!found) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TICKET_NOT_FOUND_OR_FORBIDDEN' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...found }));
            return;
          }

          // POST /api/tickets/:id/comments
          if (req.method === 'POST' && ticketId && subAction === 'comments') {
            const audience = (String(body['audienceScope'] || 'INTERNAL_STAFF')) as TicketEventAudience;
            const actionKey = audience === 'GUEST_VISIBLE' ? 'SERVICE_TICKET_REPLY_GUEST' : 'SERVICE_TICKET_COMMENT_INTERNAL';
            const gate = can(reqActor, actionKey);
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const ev = await ticketRepo.addComment(tActor, ticketId, {
              commentBody: String(body['commentBody'] || body['comment_body'] || ''),
              audienceScope: audience,
              clientIdempotencyKey: typeof body['clientIdempotencyKey'] === 'string' ? body['clientIdempotencyKey'] : undefined,
            });
            if (!ev) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TICKET_NOT_FOUND_OR_FORBIDDEN' }));
              return;
            }
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, event: ev }));
            return;
          }

          // POST /api/tickets/:id/transition
          if (req.method === 'POST' && ticketId && subAction === 'transition') {
            const targetStatus = String(body['targetStatus'] || body['target_status'] || '') as TicketStatus;
            const actionKey =
              targetStatus === 'RESOLVED'
                ? 'SERVICE_TICKET_RESOLVE'
                : targetStatus === 'VERIFIED_CLOSED'
                  ? 'SERVICE_TICKET_VERIFY_CLOSE'
                  : targetStatus === 'REOPENED'
                    ? 'SERVICE_TICKET_REOPEN'
                    : 'SERVICE_TICKET_CLAIM_AND_WORK';
            const gate = can(reqActor, actionKey);
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const updated = await ticketRepo.transitionStatus(tActor, ticketId, {
              targetStatus,
              commentBody: typeof body['commentBody'] === 'string' ? body['commentBody'] : undefined,
              resolutionSummary: typeof body['resolutionSummary'] === 'string' ? body['resolutionSummary'] : undefined,
              recoveryOfferedCode: typeof body['recoveryOfferedCode'] === 'string' ? body['recoveryOfferedCode'] : undefined,
              recoveryCostTry: body['recoveryCostTry'] !== undefined && body['recoveryCostTry'] !== '' ? Number(body['recoveryCostTry']) : undefined,
              guestCsat1to5: body['guestCsat1to5'] !== undefined && body['guestCsat1to5'] !== '' ? Number(body['guestCsat1to5']) : undefined,
              reasonCode: typeof body['reasonCode'] === 'string' ? body['reasonCode'] : undefined,
              claimSelf: body['claimSelf'] === true || body['claimSelf'] === 'true',
              assigneeUserId: typeof body['assigneeUserId'] === 'string' && body['assigneeUserId'] ? body['assigneeUserId'] : undefined,
            });
            if (!updated) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TICKET_NOT_FOUND_OR_FORBIDDEN' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ticket: updated }));
            return;
          }

          // POST /api/tickets/:id/transfer
          if (req.method === 'POST' && ticketId && subAction === 'transfer') {
            const gate = can(reqActor, 'SERVICE_TICKET_TRANSFER_DEPT');
            if (!gate.allowed) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN', reason: gate.reason }));
              return;
            }
            const tActor = await resolveTicketActor();
            const updated = await ticketRepo.transferDepartment(tActor, ticketId, {
              targetDepartmentNo: Number(body['targetDepartmentNo'] || body['target_department_no']),
              transferReasonCode: String(body['transferReasonCode'] || body['transfer_reason_code'] || 'DEPT_ROUTING'),
              note: typeof body['note'] === 'string' ? body['note'] : undefined,
              visibilityScope: typeof body['visibilityScope'] === 'string' && body['visibilityScope'] ? (body['visibilityScope'] as TicketVisibilityScope) : undefined,
            });
            if (!updated) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TICKET_NOT_FOUND_OR_FORBIDDEN' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ticket: updated }));
            return;
          }

          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_TICKET_ROUTE' }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'SERVICE_TICKET_ERROR');
          if (safe.internal) console.error('[/api/tickets/*]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'SERVICE_TICKET_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 8D. Live PostgreSQL Domain Table CRUD API
      //   - GET/POST/PATCH/DELETE /api/domain/records/:tableKey[/:id]
      //   - PATCH /api/dynamic-domain/:tableKey/:rowId
      //   - POST  /api/dynamic-domain/:tableKey/:rowId/update
      if (
        pathname.startsWith('/api/domain/records/') ||
        pathname.startsWith('/api/dynamic-domain/')
      ) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const isDynamicAlias = pathname.startsWith('/api/dynamic-domain/');
        const parts = (
          isDynamicAlias
            ? pathname.slice('/api/dynamic-domain/'.length)
            : pathname.slice('/api/domain/records/'.length)
        )
          .split('/')
          .filter(Boolean);
        const tableKey = decodeURIComponent(parts[0] ?? '');
        const recordId = parts[1] ? decodeURIComponent(parts[1]) : undefined;
        const actionSuffix = parts[2] ? decodeURIComponent(parts[2]).toLowerCase() : undefined;
        const isUpdateMutation =
          (req.method === 'PATCH' && Boolean(tableKey) && Boolean(recordId)) ||
          (isDynamicAlias &&
            req.method === 'POST' &&
            Boolean(tableKey) &&
            Boolean(recordId) &&
            actionSuffix === 'update');

        const tableDef = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
        if (!tableDef) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNKNOWN_DOMAIN_TABLE_KEY',
              tableKey,
            }),
          );
          return;
        }
        const isGenericWrite =
          req.method === 'POST' ||
          req.method === 'PATCH' ||
          req.method === 'DELETE' ||
          isUpdateMutation;
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, [tableDef.readPermission])) {
          return;
        }
        if (isGenericWrite && tableDef.readOnly) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: false,
              error:
                tableDef.tableName === 'audit_trail_events'
                  ? 'AUDIT_TRAIL_APPEND_ONLY_FORBIDDEN'
                  : 'USE_DOMAIN_WORKFLOW_ENDPOINT',
              tableKey,
              message:
                tableDef.tableName === 'audit_trail_events'
                  ? 'Direct POST/PATCH/DELETE mutations on audit_trail_events are forbidden.'
                  : `Table '${tableDef.tableName}' is read-only through generic CRUD; use its dedicated domain workflow endpoint.`,
            }),
          );
          return;
        }
        if (isGenericWrite && !enforcePortalAbacAny(res, proxyCtx.reqActor, [tableDef.writePermission])) {
          return;
        }
        const body =
          req.method === 'GET' || req.method === 'DELETE'
            ? {}
            : ((await parseRequestBody(req)) as Record<string, unknown>);
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const repo = getDynamicDomainTableRepo();
        const auditCtx = {
          actorId: proxyCtx.reqActor.id,
          actorUserUuid: proxyCtx.reqActor.staffUserUuid,
          screenCode: 'DOMAIN_CRUD',
          ...(typeof body['expectedUpdatedAt'] === 'string'
            ? { expectedUpdatedAt: body['expectedUpdatedAt'] }
            : typeof body['expected_updated_at'] === 'string'
              ? { expectedUpdatedAt: body['expected_updated_at'] }
              : {}),
          ...(body['expectedVersion'] !== undefined
            ? { expectedVersion: Number(body['expectedVersion']) }
            : body['expected_version'] !== undefined
              ? { expectedVersion: Number(body['expected_version']) }
              : {}),
        };

        try {
          if (isUpdateMutation && tableKey && recordId) {
            const updated = await repo.updateRow(tenantId, tableKey, recordId, body, auditCtx);
            if (!updated) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DOMAIN_RECORD_NOT_FOUND',
                  tableKey,
                  rowId: recordId,
                }),
              );
              return;
            }
            await refreshLivePgSnapshot(tenantId, true, { dynamicTableKeys: [tableKey] });
            const seqId = wsSeqCounter++;
            publishPortalTenantSse(tenantId, 'all', 'STATE_MUTATED', {
              ws_seq_id: seqId,
              route: `/api/dynamic-domain/${tableKey}/${recordId}`,
              tableKey,
              rowId: recordId,
              actorId: proxyCtx.reqActor.id,
              timestamp: new Date().toISOString(),
            }, undefined, false);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, tableKey, rowId: recordId, row: updated }));
            return;
          }
          if (req.method === 'GET' && tableKey) {
            const rows = await repo.listRows(tenantId, tableKey, 200);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, tableKey, rows }));
            return;
          }
          if (req.method === 'POST' && tableKey && !isDynamicAlias) {
            const row = await repo.insertRow(tenantId, tableKey, body, auditCtx);
            await refreshLivePgSnapshot(tenantId, true, { dynamicTableKeys: [tableKey] });
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, tableKey, row }));
            return;
          }
          if (req.method === 'DELETE' && tableKey && recordId) {
            const cancelResult = await repo.softCancelRow(tenantId, tableKey, recordId, auditCtx);
            await refreshLivePgSnapshot(tenantId, true, { dynamicTableKeys: [tableKey] });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                tableKey,
                deleted: cancelResult.cancelled,
                softCancelled: cancelResult.cancelled,
                row: cancelResult.row,
              }),
            );
            return;
          }
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_DOMAIN_CRUD_REQUEST' }));
          return;
        } catch (err) {
          if (err instanceof DomainCrudError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: err.code,
                message: safe.message,
                ...(err.details ?? {}),
              }),
            );
            return;
          }
          const safe = toClientSafeError(err, 'DOMAIN_CRUD_ERROR');
          if (safe.internal) console.error('[/api/domain/records/*]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'DOMAIN_CRUD_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 8E-0. Public HMAC-SHA256 / BasicAuth OTA Webhook (/api/ota/webhook/reservation-ingest)
      // Bypasses staff session cookie + RBAC when valid X-OTA-Signature or Authorization: Basic
      // matches channel_manager_connection, while still permitting authenticated ERP staff testing (PMS-11).
      if (req.method === 'POST' && pathname === '/api/ota/webhook/reservation-ingest') {
        try {
          const rawBody = await readRawRequestBody(req);
          let body: Record<string, unknown> = {};
          if (rawBody.trim()) {
            try {
              const parsed = JSON.parse(rawBody);
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                body = parsed as Record<string, unknown>;
              }
            } catch {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_JSON_PAYLOAD' }));
              return;
            }
          }

          let tenantId =
            (typeof body['tenantId'] === 'string' && body['tenantId'].trim()) ||
            (typeof req.headers['x-tenant-id'] === 'string' && req.headers['x-tenant-id'].trim()) ||
            searchParams.get('tenantId') ||
            '';
          const channelCode = String(
            body['channelCode'] ??
              body['channel_code'] ??
              (typeof req.headers['x-ota-channel'] === 'string' ? req.headers['x-ota-channel'] : '') ??
              '',
          ).trim();

          const signatureHeader =
            typeof req.headers['x-ota-signature'] === 'string'
              ? req.headers['x-ota-signature']
              : typeof req.headers['x-hub-signature-256'] === 'string'
                ? req.headers['x-hub-signature-256']
                : undefined;
          const authorizationHeader =
            typeof req.headers['authorization'] === 'string' ? req.headers['authorization'] : undefined;

          const otaRepo = getOtaChannelManagerRepo();
          let authMeta: { readonly signatureSha256?: string | undefined; readonly authMethod?: string | undefined } | null = null;

          if (signatureHeader || (authorizationHeader && authorizationHeader.toLowerCase().startsWith('basic '))) {
            if (!tenantId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'OTA_WEBHOOK_TENANT_REQUIRED' }));
              return;
            }
            const verify = await otaRepo.verifyWebhookCredentials(tenantId, {
              channelCode,
              rawBody,
              signatureHeader,
              authorizationHeader,
            });
            if (!verify.authenticated) {
              res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OTA_WEBHOOK_UNAUTHORIZED',
                  reason: verify.reason ?? 'INVALID_SIGNATURE',
                }),
              );
              return;
            }
            authMeta = {
              authMethod: verify.authMethod,
              ...(verify.signatureSha256 ? { signatureSha256: verify.signatureSha256 } : {}),
            };
          } else {
            // Fallback: allow authenticated ERP staff testing from PMS-11 only when valid staff session + RBAC present
            const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
            if (proxyCtx.errorStatus) {
              res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OTA_WEBHOOK_UNAUTHORIZED',
                  reason: 'MISSING_HMAC_OR_BASIC_AUTH_SIGNATURE',
                }),
              );
              return;
            }
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FO_CHECKIN_EXECUTE', 'RMS_CANCELLATION_POLICY_UPSERT'])) {
              return;
            }
            const resolvedOtaTenant = resolvePortalSessionTenant(
              res,
              proxyCtx.reqActor,
              req.headers['x-tenant-id'],
              body['tenantId'],
              searchParams.get('tenantId'),
            );
            if (!resolvedOtaTenant) return;
            tenantId = resolvedOtaTenant;
            authMeta = { authMethod: 'STAFF_SESSION_RBAC' };
          }

          const ingestResult = await otaRepo.ingestOtaReservationWebhook(
            tenantId,
            {
              action: typeof body['action'] === 'string' ? body['action'] : 'CREATE',
              channelCode,
              externalReservationId:
                typeof body['externalReservationId'] === 'string'
                  ? body['externalReservationId']
                  : typeof body['external_reservation_id'] === 'string'
                    ? body['external_reservation_id']
                    : typeof body['otaBookingRef'] === 'string'
                      ? body['otaBookingRef']
                      : typeof body['externalBookingId'] === 'string'
                        ? body['externalBookingId']
                        : undefined,
              idempotencyKey:
                typeof body['idempotencyKey'] === 'string'
                  ? body['idempotencyKey']
                  : typeof req.headers['x-idempotency-key'] === 'string'
                    ? req.headers['x-idempotency-key']
                    : undefined,
              revision:
                typeof body['revision'] === 'string' || typeof body['revision'] === 'number'
                  ? body['revision']
                  : undefined,
              externalRoomCode:
                typeof body['externalRoomCode'] === 'string'
                  ? body['externalRoomCode']
                  : typeof body['external_room_code'] === 'string'
                    ? body['external_room_code']
                    : undefined,
              externalRateCode:
                typeof body['externalRateCode'] === 'string'
                  ? body['externalRateCode']
                  : typeof body['external_rate_code'] === 'string'
                    ? body['external_rate_code']
                    : undefined,
              checkInDate: typeof body['checkInDate'] === 'string' ? body['checkInDate'] : undefined,
              checkOutDate: typeof body['checkOutDate'] === 'string' ? body['checkOutDate'] : undefined,
              adults: body['adults'] !== undefined ? Number(body['adults']) : undefined,
              childAgesMonths: Array.isArray(body['childAgesMonths'])
                ? (body['childAgesMonths'] as number[])
                : undefined,
              boardBasis: typeof body['boardBasis'] === 'string' ? body['boardBasis'] : undefined,
              agreedTotalTry:
                typeof body['agreedTotalTry'] === 'string' || typeof body['agreedTotalTry'] === 'number'
                  ? body['agreedTotalTry']
                  : undefined,
              guestName: typeof body['guestName'] === 'string' ? body['guestName'] : undefined,
              guestFirstName: typeof body['guestFirstName'] === 'string' ? body['guestFirstName'] : undefined,
              guestLastName: typeof body['guestLastName'] === 'string' ? body['guestLastName'] : undefined,
              citizenshipCountry: typeof body['citizenshipCountry'] === 'string' ? body['citizenshipCountry'] : undefined,
              tcknOrPassport: typeof body['tcknOrPassport'] === 'string' ? body['tcknOrPassport'] : undefined,
              guestEmail: typeof body['guestEmail'] === 'string' ? body['guestEmail'] : undefined,
              guestPhone: typeof body['guestPhone'] === 'string' ? body['guestPhone'] : undefined,
              specialRequests: typeof body['specialRequests'] === 'string' ? body['specialRequests'] : undefined,
              cancellationReason: typeof body['cancellationReason'] === 'string' ? body['cancellationReason'] : undefined,
            },
            authMeta,
          );

          if (ingestResult.ok) {
            await refreshLivePgSnapshot(tenantId, true, 'core-pms').catch(() => {});
          }

          res.writeHead(ingestResult.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(ingestResult));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'OTA_WEBHOOK_ERROR');
          if (safe.internal) console.error('[/api/ota/webhook/reservation-ingest]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'OTA_WEBHOOK_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 8E. Live OTA Channel Manager API (/api/ota/state, /api/ota/sku-mappings, /api/ota/push-ari)
      if (pathname.startsWith('/api/ota/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const subpath = pathname.slice('/api/ota/'.length);
        const otaActions =
          req.method === 'GET'
            ? ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY']
            : ['RMS_CANCELLATION_POLICY_UPSERT'];
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, otaActions)) {
          return;
        }
        const body =
          req.method === 'GET' || req.method === 'DELETE'
            ? {}
            : ((await parseRequestBody(req)) as Record<string, unknown>);
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const otaRepo = getOtaChannelManagerRepo();

        try {
          if (req.method === 'GET' && subpath === 'state') {
            const [connections, skuMappings] = await Promise.all([
              otaRepo.listConnections(tenantId),
              otaRepo.listSkuMappings(tenantId),
            ]);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, connections, skuMappings }));
            return;
          }
          if (req.method === 'POST' && subpath === 'sku-mappings') {
            const mapping = await otaRepo.upsertSkuMapping(tenantId, {
              channelId: String(body['channelId'] ?? body['channel_id'] ?? ''),
              categoryId: String(body['categoryId'] ?? body['category_id'] ?? ''),
              ratePlanId: String(body['ratePlanId'] ?? body['rate_plan_id'] ?? ''),
              externalRoomCode: String(body['externalRoomCode'] ?? body['external_room_code'] ?? ''),
              externalRateCode: String(body['externalRateCode'] ?? body['external_rate_code'] ?? ''),
              rateMultiplierPct: Number(body['rateMultiplierPct'] ?? body['rate_multiplier_pct'] ?? 100),
            });
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, mapping }));
            return;
          }
          if (req.method === 'DELETE' && subpath.startsWith('sku-mappings/')) {
            const mappingId = decodeURIComponent(subpath.slice('sku-mappings/'.length));
            const deleted = await otaRepo.deleteSkuMapping(tenantId, mappingId);
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, deleted }));
            return;
          }
          if (req.method === 'POST' && subpath === 'push-ari') {
            const channelId = String(body['channelId'] ?? body['channel_id'] ?? '');
            const pushResult = await otaRepo.pushAriInventoryUpdate(tenantId, channelId);
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, pushResult }));
            return;
          }
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_OTA_ROUTE' }));
          return;
        } catch (err) {
          const safe = toClientSafeError(err, 'OTA_ENGINE_ERROR');
          if (safe.internal) console.error('[/api/ota/*]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'OTA_ENGINE_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 8F. Core PMS Spine Live PostgreSQL API (/api/core-pms/rates/*, /guests, /reservations/*, /housekeeping/unit-status)
      if (pathname.startsWith('/api/core-pms/')) {
        const proxyCtx = await buildPortalGatewayProxyContextAsync(req);
        if (proxyCtx.errorStatus) {
          res.writeHead(proxyCtx.errorStatus, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(proxyCtx.errorBody));
          return;
        }
        const subpath = pathname.slice('/api/core-pms/'.length);
        const corePmsActions: string[] = (() => {
          if (subpath === 'rates/bulk-upsert') return ['RMS_CANCELLATION_POLICY_UPSERT'];
          if (subpath === 'rates/grid' || subpath === 'guest-portal/rates' || subpath === 'rms/quote') return ['FO_RESERVATION_READ'];
          if (
            subpath === 'housekeeping/unit-status' ||
            (subpath.startsWith('units/') && subpath.endsWith('/hk-status')) ||
            subpath === 'hk/tasks' ||
            subpath.startsWith('hk/tasks/') ||
            subpath === 'hk/discrepancies' ||
            subpath.startsWith('hk/discrepancies/')
          ) {
            return ['HK_STATUS_SET', 'FO_RESERVATION_READ'];
          }
          if (subpath === 'cmms/work-orders') return ['ENG_PROPOSE_WO'];
          if (
            subpath.startsWith('cmms/work-orders/') &&
            (subpath.endsWith('/complete') || subpath.endsWith('/transition'))
          ) {
            return ['ENG_WO_CLOSE', 'ENG_PROPOSE_WO'];
          }
          if (subpath === 'night-audit/rollover' || subpath === 'night-audit/set-business-date') {
            return ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST'];
          }
          if (subpath === 'night-audit/pre-check' || subpath === 'night-audit/status') return ['FIN_AUDIT_VERIFY', 'FO_FOLIO_POST'];
          if (subpath.startsWith('folio/entries/') && subpath.endsWith('/reverse')) {
            return ['FIN_REBATE_POST', 'FO_FOLIO_POST'];
          }
          if (
            subpath === 'folio/charge' ||
            subpath === 'folio/charges' ||
            subpath === 'folio/payment' ||
            subpath === 'folio/payments' ||
            subpath === 'pos/post-room-charge' ||
            (subpath.startsWith('folio/entries/') && subpath.endsWith('/transfer')) ||
            (subpath.startsWith('folio/') && subpath.endsWith('/issue-invoice'))
          ) {
            return ['FO_FOLIO_POST'];
          }
          if (
            (subpath.startsWith('folio/') && subpath.endsWith('/statement')) ||
            subpath === 'folio/printable-statement' ||
            subpath === 'folio/entries'
          ) {
            return ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY'];
          }
          if (subpath.startsWith('reservations/') && subpath.endsWith('/folio-routing')) {
            return req.method === 'GET' ? ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY'] : ['FO_FOLIO_POST', 'FO_CHECKIN_EXECUTE'];
          }
          if (subpath.startsWith('groups/') && (subpath.endsWith('/routing') || subpath.endsWith('/rooming-import'))) {
            return ['FO_CHECKIN_EXECUTE', 'FO_FOLIO_POST', 'FO_RESERVATION_CREATE'];
          }
          if (subpath === 'allotments' || subpath === 'allotments/release-expired') {
            return req.method === 'GET'
              ? ['FO_RESERVATION_READ', 'RMS_RATE_PUBLISH']
              : ['RMS_RATE_PUBLISH', 'FO_CHECKIN_EXECUTE'];
          }
          if (
            subpath === 'spa/bookings' ||
            subpath === 'spa/book' ||
            (subpath.startsWith('spa/bookings/') && subpath.endsWith('/complete'))
          ) {
            return req.method === 'GET'
              ? ['FO_RESERVATION_READ', 'SPA_SLOT_READ']
              : ['SPA_BOOKING_CREATE', 'SPA_DOMAIN_WRITE', 'FO_FOLIO_POST', 'FO_CHECKIN_EXECUTE'];
          }
          if (
            subpath === 'finance/bank-pos/close-batch' ||
            subpath === 'finance/vuk231-batch-invoice' ||
            subpath === 'finance/city-ledger-aging'
          ) {
            return req.method === 'GET'
              ? ['FIN_AUDIT_VERIFY', 'FO_FOLIO_POST']
              : ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST', 'FO_FOLIO_POST'];
          }
          if (subpath === 'timeshare/aidat-accrual-batch') {
            return ['FIN_AUDIT_VERIFY', 'TS_CONTRACT_EXECUTE', 'TS_DOMAIN_WRITE', 'FO_CHECKIN_EXECUTE'];
          }
          if (req.method === 'GET' && subpath === 'timeshare/owner-statement') {
            return ['TS_AIDAT_READ'];
          }
          if (subpath === 'management/flash') return ['FIN_CASHFLOW_READ', 'FIN_AUDIT_VERIFY'];
          if (subpath === 'audit-events') return ['FIN_AUDIT_VERIFY'];
          if (subpath === 'messages/outbox') return ['FIN_OUTBOX_READ', 'FO_RESERVATION_READ'];
          if (subpath === 'messages/outbox/dispatch') return ['FO_CHECKIN_EXECUTE'];
          if (subpath === 'integrations/credentials') {
            return req.method === 'GET'
              ? ['INTEGRATION_CREDENTIAL_ADMIN', 'FIN_AUDIT_VERIFY']
              : ['INTEGRATION_CREDENTIAL_ADMIN'];
          }
          if (subpath === 'staff' || subpath.startsWith('staff/')) {
            return req.method === 'GET'
              ? ['IAM_STAFF_ADMIN', 'FIN_AUDIT_VERIFY']
              : ['IAM_STAFF_ADMIN'];
          }
          if (subpath.startsWith('invoices/') && subpath.endsWith('/ubl-xml')) {
            return ['FIN_AUDIT_VERIFY', 'FO_FOLIO_POST'];
          }
          if (
            (req.method === 'GET' && subpath === 'rms/pace') ||
            (req.method === 'GET' && subpath === 'rms/pace/segments') ||
            (req.method === 'GET' && subpath === 'rms/bar-rules') ||
            (req.method === 'GET' && subpath === 'rms/bar-recommendations')
          ) {
            return ['RMS_DOMAIN_READ'];
          }
          if (
            (req.method === 'POST' && subpath === 'rms/pace/capture') ||
            (req.method === 'POST' && subpath === 'rms/pace/reconstruct') ||
            (req.method === 'POST' && subpath === 'rms/bar-rules') ||
            (req.method === 'POST' && subpath.startsWith('rms/bar-rules/') && subpath.endsWith('/deactivate')) ||
            (req.method === 'POST' && subpath === 'rms/bar-recommendations/apply')
          ) {
            return ['RMS_DOMAIN_WRITE'];
          }
          if (req.method === 'GET' && subpath === 'cashier/shifts') {
            return ['FO_FOLIO_POST', 'FIN_AUDIT_VERIFY'];
          }
          if (req.method === 'POST' && subpath === 'cashier/shifts/open') {
            return ['FO_FOLIO_POST'];
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('cashier/shifts/') &&
            subpath.endsWith('/close-blind')
          ) {
            return ['FO_FOLIO_POST', 'FIN_AUDIT_VERIFY'];
          }
          if (req.method === 'GET' && subpath === 'deposits/balances') {
            return ['FO_FOLIO_POST', 'FO_RESERVATION_READ'];
          }
          if (
            req.method === 'POST' &&
            (subpath === 'deposits/advance' || subpath === 'deposits/apply' || subpath === 'deposits/refund')
          ) {
            return ['FO_FOLIO_POST'];
          }
          if (req.method === 'GET') return ['FO_RESERVATION_READ', 'FIN_AUDIT_VERIFY'];
          return ['FO_CHECKIN_EXECUTE'];
        })();
        const deferMakerCheckerToHandler =
          req.method !== 'GET' &&
          (subpath === 'integrations/credentials' || subpath === 'staff' || subpath.startsWith('staff/'));
        if (!enforcePortalAbacAny(res, proxyCtx.reqActor, corePmsActions, { deferMakerCheckerToHandler })) {
          return;
        }
        const body =
          req.method === 'GET' || req.method === 'DELETE'
            ? {}
            : ((await parseRequestBody(req)) as Record<string, unknown>);
        const tenantId = resolvePortalSessionTenant(
          res,
          proxyCtx.reqActor,
          req.headers['x-tenant-id'],
          body['tenantId'],
          searchParams.get('tenantId'),
        );
        if (!tenantId) return;
        const rateRepo = getRmsRateCalendarRepo();
        const resRepo = getReservationLifecycleRepo();
        const resolveCoreReservationUuid = async (rawIdOrPnr: string): Promise<string> => {
          const cleaned = rawIdOrPnr.trim();
          if (!cleaned) throw new Error('RESERVATION_ID_REQUIRED');
          if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleaned)) {
            return cleaned.toLowerCase();
          }
          const tenantUuidResolved = toDeterministicUuid('tenant', tenantId);
          const found = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuidResolved, async (client) => {
            const r = await client.query<{ reservation_id: string }>(
              `SELECT reservation_id::text
                 FROM public.reservation_master
                WHERE tenant_id = $1::uuid AND UPPER(pnr_code) = UPPER($2)
                LIMIT 1`,
              [tenantUuidResolved, cleaned],
            );
            return r.rows[0]?.reservation_id ?? null;
          });
          if (!found) throw new Error(`RESERVATION_NOT_FOUND: ${cleaned}`);
          return found;
        };

        try {
          if (req.method === 'GET' && subpath === 'rates/grid') {
            const rows = await rateRepo.listDailyRates(tenantId, {
              ratePlanId: searchParams.get('ratePlanId') ?? undefined,
              categoryId: searchParams.get('categoryId') ?? undefined,
              startDate: searchParams.get('startDate') ?? undefined,
              endDate: searchParams.get('endDate') ?? undefined,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          const triggerAutoOtaAriPushSafe = async (
            startDate?: string | null,
            endDate?: string | null,
            maxDays = 60,
          ): Promise<void> => {
            try {
              const start =
                startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate.trim()) ? startDate.trim() : undefined;
              let days = 14;
              if (start && endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
                const diffMs =
                  Date.parse(`${endDate.trim()}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
                if (Number.isFinite(diffMs)) {
                  days = Math.min(Math.max(1, Math.round(diffMs / 86_400_000) + 1), maxDays);
                }
              }
              await getOtaChannelManagerRepo().pushAriToAllActiveChannels(tenantId, {
                ...(start ? { startDate: start } : {}),
                days,
              });
            } catch {
              // Bounded & error-safe: OTA HTTP outages never roll back committed PMS mutations;
              // durable PENDING/FAILED_RETRY rows remain in integration_transactional_outbox.
            }
          };

          const rmsPaceRepo = getRmsPaceForecastRepo();
          if (req.method === 'GET' && subpath === 'rms/pace') {
            const rawHorizon = searchParams.get('horizonDays');
            const horizonDays = rawHorizon !== null && rawHorizon !== '' ? Number(rawHorizon) : 30;
            const report = await rmsPaceRepo.getPaceReport(tenantId, { horizonDays });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...report }));
            return;
          }
          if (req.method === 'GET' && subpath === 'rms/pace/segments') {
            const stayDate = (searchParams.get('stayDate') ?? '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(stayDate)) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'RMS_STAY_DATE_REQUIRED',
                  message: 'Query parameter stayDate is required in YYYY-MM-DD format.',
                }),
              );
              return;
            }
            const segReport = await rmsPaceRepo.listPaceBySegment(tenantId, stayDate);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...segReport }));
            return;
          }
          if (req.method === 'POST' && subpath === 'rms/pace/capture') {
            const result = await rmsPaceRepo.captureLivePaceSnapshot(tenantId);
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'POST' && subpath === 'rms/pace/reconstruct') {
            const fromSnapshotDate = String(body['fromSnapshotDate'] ?? body['from_snapshot_date'] ?? '').trim();
            const toSnapshotDate = String(body['toSnapshotDate'] ?? body['to_snapshot_date'] ?? '').trim();
            const result = await rmsPaceRepo.reconstructHistoricalPace(tenantId, {
              fromSnapshotDate,
              toSnapshotDate,
            });
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'GET' && subpath === 'rms/bar-rules') {
            const rules = await rmsPaceRepo.listBarRules(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows: rules }));
            return;
          }
          if (req.method === 'POST' && subpath === 'rms/bar-rules') {
            const tenantUuidResolved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              tenantUuidResolved,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, tenantUuidResolved, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return writeCtx.actorStaffUserUuid;
              },
            );
            const rule = await rmsPaceRepo.createBarRule(tenantId, {
              categoryId: String(body['categoryId'] ?? body['category_id'] ?? '').trim(),
              ratePlanId: String(body['ratePlanId'] ?? body['rate_plan_id'] ?? '').trim(),
              occupancyFromPct: Number(body['occupancyFromPct'] ?? body['occupancy_from_pct']),
              occupancyToPct: Number(body['occupancyToPct'] ?? body['occupancy_to_pct']),
              singleRate: Number(body['singleRate'] ?? body['single_rate']),
              doubleRate: Number(body['doubleRate'] ?? body['double_rate']),
              createdByUserId: actorStaffUserUuid,
            });
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rule }));
            return;
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('rms/bar-rules/') &&
            subpath.endsWith('/deactivate')
          ) {
            const ruleId = decodeURIComponent(
              subpath.slice('rms/bar-rules/'.length, -'/deactivate'.length),
            ).trim();
            const result = await rmsPaceRepo.deactivateBarRule(
              tenantId,
              ruleId,
              proxyCtx.reqActor.staffUserUuid ?? proxyCtx.reqActor.id,
            );
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'GET' && subpath === 'rms/bar-recommendations') {
            const rawHorizon = searchParams.get('horizonDays');
            const horizonDays = rawHorizon !== null && rawHorizon !== '' ? Number(rawHorizon) : 30;
            const rec = await rmsPaceRepo.getBarRecommendations(tenantId, { horizonDays });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...rec }));
            return;
          }
          if (req.method === 'POST' && subpath === 'rms/bar-recommendations/apply') {
            let parsedItems: { stayDate: string; categoryId: string; ratePlanId: string }[] = [];
            if (Array.isArray(body['items'])) {
              parsedItems = (body['items'] as Record<string, unknown>[]).map((it) => ({
                stayDate: String(it['stayDate'] ?? it['stay_date'] ?? ''),
                categoryId: String(it['categoryId'] ?? it['category_id'] ?? ''),
                ratePlanId: String(it['ratePlanId'] ?? it['rate_plan_id'] ?? ''),
              }));
            } else {
              const checkboxKeys = Object.keys(body).filter((k) => k.startsWith('recItem:'));
              if (checkboxKeys.length > 0) {
                for (const k of checkboxKeys) {
                  const v = body[k];
                  if (v === true || v === 'true' || v === 'on' || v === '1') {
                    const [stayDate = '', categoryId = '', ratePlanId = ''] = k.slice('recItem:'.length).split('|');
                    if (stayDate && categoryId && ratePlanId) {
                      parsedItems.push({ stayDate, categoryId, ratePlanId });
                    }
                  }
                }
              } else if (typeof body['itemsJson'] === 'string' && body['itemsJson'].trim() !== '') {
                let rawJson: unknown;
                try {
                  rawJson = JSON.parse(body['itemsJson']);
                } catch {
                  res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'RMS_BAR_APPLY_INVALID_JSON',
                      message: 'itemsJson must be valid JSON array.',
                    }),
                  );
                  return;
                }
                if (Array.isArray(rawJson)) {
                  parsedItems = (rawJson as Record<string, unknown>[]).map((it) => ({
                    stayDate: String(it['stayDate'] ?? it['stay_date'] ?? ''),
                    categoryId: String(it['categoryId'] ?? it['category_id'] ?? ''),
                    ratePlanId: String(it['ratePlanId'] ?? it['rate_plan_id'] ?? ''),
                  }));
                }
              }
            }

            const result = await rmsPaceRepo.applyBarRecommendations(
              tenantId,
              {
                items: parsedItems,
                actorUserId: proxyCtx.reqActor.staffUserUuid ?? proxyCtx.reqActor.id,
              },
              rateRepo,
            );
            if (result.appliedStayDates.length > 0) {
              const sortedDates = [...result.appliedStayDates].sort();
              const minStayDate = sortedDates[0]!;
              const maxStayDate = sortedDates[sortedDates.length - 1]!;
              await triggerAutoOtaAriPushSafe(minStayDate, maxStayDate, 90);
            }
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                appliedCount: result.appliedCount,
                skipped: result.skipped,
              }),
            );
            return;
          }

          if (req.method === 'POST' && subpath === 'rates/bulk-upsert') {
            const bulkStartDate = String(body['startDate'] ?? body['start_date'] ?? '');
            const bulkEndDate = String(body['endDate'] ?? body['end_date'] ?? '');
            const result = await rateRepo.bulkUpsertDailyRates(tenantId, {
              ratePlanId: String(body['ratePlanId'] ?? body['rate_plan_id'] ?? ''),
              categoryId: String(body['categoryId'] ?? body['category_id'] ?? ''),
              startDate: bulkStartDate,
              endDate: bulkEndDate,
              singleRate: Number(body['singleRate'] ?? body['single_rate'] ?? 0),
              doubleRate: Number(body['doubleRate'] ?? body['double_rate'] ?? 0),
              extraAdultRate: Number(body['extraAdultRate'] ?? body['extra_adult_rate'] ?? 0),
              bidHurdlePrice: Number(body['bidHurdlePrice'] ?? body['bid_hurdle_price'] ?? 0),
              stopSell: body['stopSell'] === true || body['stopSell'] === 'true' || body['stopSell'] === 'on',
              closedToArrival: body['closedToArrival'] === true || body['closedToArrival'] === 'true' || body['closedToArrival'] === 'on',
              closedToDeparture: body['closedToDeparture'] === true || body['closedToDeparture'] === 'true' || body['closedToDeparture'] === 'on',
              minLosNights: Number(body['minLosNights'] ?? body['min_los_nights'] ?? 1),
              maxLosNights: Number(body['maxLosNights'] ?? body['max_los_nights'] ?? 30),
            });
            await triggerAutoOtaAriPushSafe(bulkStartDate, bulkEndDate);
            await refreshLivePgSnapshot(tenantId, true, 'ota-rates');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'GET' && subpath === 'guests') {
            const rows = await resRepo.listProfiles(tenantId, searchParams.get('q') ?? undefined);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          if (req.method === 'POST' && subpath === 'guests') {
            const profile = await resRepo.upsertProfile(tenantId, {
              firstName: String(body['firstName'] ?? body['first_name'] ?? ''),
              lastName: String(body['lastName'] ?? body['last_name'] ?? ''),
              citizenshipCountry: String(body['citizenshipCountry'] ?? body['citizenship_country'] ?? 'TR'),
              tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
              mobilePhoneE164: body['mobilePhoneE164'] ? String(body['mobilePhoneE164']) : null,
              emailAddress: body['emailAddress'] ? String(body['emailAddress']) : null,
              birthDate: body['birthDate'] ? String(body['birthDate']) : null,
              vipLoyaltyTier: String(body['vipLoyaltyTier'] ?? 'CLASSIC'),
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, profile }));
            return;
          }
          if (req.method === 'GET' && subpath === 'tape-chart-grid') {
            const startDateParam = (searchParams.get('startDate') || new Date().toISOString().slice(0, 10)).slice(0, 10);
            const daysCount = Math.min(31, Math.max(1, parseInt(searchParams.get('days') || '10', 10) || 10));
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const nowUtc = new Date();
            const defaultYear = nowUtc.getUTCFullYear();
            const defaultMonth = nowUtc.getUTCMonth() + 1;
            const defaultDay = nowUtc.getUTCDate();
            const shiftIso = (iso: string, delta: number): string => {
              const parts = iso.split('-');
              const y = parseInt(parts[0] || String(defaultYear), 10) || defaultYear;
              const m = (parseInt(parts[1] || String(defaultMonth), 10) || defaultMonth) - 1;
              const d = parseInt(parts[2] || String(defaultDay), 10) || defaultDay;
              const dt = new Date(Date.UTC(y, m, d) + delta * 86400000);
              return `${String(dt.getUTCFullYear())}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
            };
            const diffDays = (startIso: string, endIso: string): number => {
              const sP = startIso.split('-');
              const eP = endIso.split('-');
              const sMs = Date.UTC(
                parseInt(sP[0] || String(defaultYear), 10) || defaultYear,
                (parseInt(sP[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                parseInt(sP[2] || String(defaultDay), 10) || defaultDay,
              );
              const eMs = Date.UTC(
                parseInt(eP[0] || String(defaultYear), 10) || defaultYear,
                (parseInt(eP[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                parseInt(eP[2] || String(defaultDay), 10) || defaultDay,
              );
              return Math.trunc((eMs - sMs) / 86400000);
            };
            const endDateExclusive = shiftIso(startDateParam, daysCount);
            const endDate = shiftIso(startDateParam, daysCount - 1);
            const dateColumns = Array.from({ length: daysCount }, (_, idx) => {
              const iso = shiftIso(startDateParam, idx);
              const p = iso.split('-');
              const dt = new Date(
                Date.UTC(
                  parseInt(p[0] || String(defaultYear), 10) || defaultYear,
                  (parseInt(p[1] || String(defaultMonth), 10) || defaultMonth) - 1,
                  parseInt(p[2] || String(defaultDay), 10) || defaultDay,
                ),
              );
              const label = `${months[dt.getUTCMonth()] ?? 'Jan'} ${String(dt.getUTCDate()).padStart(2, '0')} ${weekdays[dt.getUTCDay()] ?? 'Mon'}`;
              return { date: iso, label, occPct: '0%' };
            });

            const gridTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const pgGridData = await getSharedPostgresPoolDriver().withTenantTransaction(gridTenantUuid, async (client) => {
              const [unitsRes, bookingsRes] = await Promise.all([
                client.query<{
                  unit_id: string;
                  unit_number: string;
                  fo_occupancy_status: string;
                  hk_condition_status: string;
                }>(
                  `SELECT unit_id::text, unit_number, fo_occupancy_status, hk_condition_status
                     FROM public.physical_unit
                    WHERE tenant_id = $1::uuid
                    ORDER BY unit_number ASC`,
                  [gridTenantUuid],
                ),
                client.query<{
                  reservation_id: string;
                  pnr_code: string;
                  assigned_unit_id: string;
                  unit_number: string;
                  guest_name: string;
                  arrival_date: string;
                  departure_date: string;
                  reservation_status: string;
                  adult_count: number;
                  agreed_total_try: string;
                  segment_id: string | null;
                  segment_nightly_rate_try: string | null;
                }>(
                  `SELECT rm.reservation_id::text,
                          rm.pnr_code,
                          COALESCE(seg.unit_id, rm.assigned_unit_id)::text AS assigned_unit_id,
                          pu.unit_number,
                          TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
                          TO_CHAR(COALESCE(seg.segment_start, rm.arrival_date), 'YYYY-MM-DD') AS arrival_date,
                          TO_CHAR(COALESCE(seg.segment_end, rm.departure_date), 'YYYY-MM-DD') AS departure_date,
                          rm.reservation_status,
                          COALESCE(rm.adult_count, 2)::int AS adult_count,
                          COALESCE(rm.agreed_total_try, 0)::numeric(18,2)::text AS agreed_total_try,
                          seg.segment_id::text AS segment_id,
                          seg.nightly_rate_try::numeric(18,2)::text AS segment_nightly_rate_try
                     FROM public.reservation_master rm
                     LEFT JOIN public.reservation_stay_segment seg
                       ON seg.tenant_id = rm.tenant_id
                      AND seg.reservation_id = rm.reservation_id
                      AND seg.segment_end > seg.segment_start
                     INNER JOIN public.physical_unit pu ON pu.unit_id = COALESCE(seg.unit_id, rm.assigned_unit_id)
                     LEFT JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
                    WHERE rm.tenant_id = $1::uuid
                      AND COALESCE(seg.unit_id, rm.assigned_unit_id) IS NOT NULL
                      AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
                      AND COALESCE(seg.segment_end, rm.departure_date) > $2::date
                      AND COALESCE(seg.segment_start, rm.arrival_date) < $3::date
                    ORDER BY pu.unit_number ASC, COALESCE(seg.segment_start, rm.arrival_date) ASC`,
                  [gridTenantUuid, startDateParam, endDateExclusive],
                ),
              ]);
              return { units: unitsRes.rows, bookings: bookingsRes.rows };
            });

            const sellableUnits = pgGridData.units.filter(
              (u) => u.fo_occupancy_status !== 'OUT_OF_ORDER' && u.hk_condition_status !== 'OUT_OF_ORDER',
            );
            const totalSellable = Math.max(1, sellableUnits.length);
            for (const col of dateColumns) {
              const occupiedOnDay = sellableUnits.filter((u) =>
                pgGridData.bookings.some(
                  (b) => b.assigned_unit_id === u.unit_id && b.arrival_date <= col.date && b.departure_date > col.date,
                ),
              ).length;
              col.occPct = `${Math.min(100, Math.round((occupiedOnDay / totalSellable) * 100))}%`;
            }

            const rows = pgGridData.units.map((u) => {
              const matching = pgGridData.bookings
                .filter((b) => b.assigned_unit_id === u.unit_id)
                .map((b) => {
                  const effStart = b.arrival_date > startDateParam ? b.arrival_date : startDateParam;
                  const effEnd = b.departure_date < endDateExclusive ? b.departure_date : endDateExclusive;
                  const startCol = b.arrival_date <= startDateParam ? 0 : diffDays(startDateParam, effStart);
                  const spanCols = Math.max(1, diffDays(effStart, effEnd));
                  const st = String(b.reservation_status || 'CONFIRMED').toUpperCase();
                  const statusClass = st === 'CHECKED_IN' ? 'status-checked-in' : 'status-confirmed';
                  const guestLabel = b.guest_name || 'Registered Guest';
                  return {
                    unitCode: u.unit_number,
                    resId: b.reservation_id,
                    pnrCode: b.pnr_code,
                    ...(b.segment_id ? { segmentId: b.segment_id } : {}),
                    ...(b.segment_nightly_rate_try ? { segmentNightlyRateTry: b.segment_nightly_rate_try } : {}),
                    guestName: guestLabel,
                    checkInDate: b.arrival_date,
                    checkOutDate: b.departure_date,
                    statusClass,
                    barLabel: `${guestLabel} · ${b.pnr_code}`,
                    metaLabel: `${b.adult_count}A · ${st} · ${b.agreed_total_try} TRY`,
                    startCol,
                    spanCols,
                  };
                });
              return {
                unitId: u.unit_id,
                unitCode: u.unit_number,
                foOccupancyStatus: u.fo_occupancy_status,
                hkConditionStatus: u.hk_condition_status,
                bookings: matching,
              };
            });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                startDate: startDateParam,
                endDate,
                dateColumns,
                rows,
              }),
            );
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('profiles/') && subpath.length > 'profiles/'.length) {
            const rawTargetId = decodeURIComponent(subpath.slice('profiles/'.length)).trim();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const profTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const rawGuestName = String(body['guestName'] ?? body['fullName'] ?? '').trim();
            const nameParts = rawGuestName ? rawGuestName.split(/\s+/) : [];
            const firstName = String(body['firstName'] ?? body['first_name'] ?? nameParts[0] ?? '').trim();
            const lastName = String(
              body['lastName'] ?? body['last_name'] ?? (nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''),
            ).trim();
            const tcknOrPassport = body['tcknOrPassport'] !== undefined ? String(body['tcknOrPassport']).trim() || null : undefined;
            const citizenshipCountry = body['citizenshipCountry'] ? String(body['citizenshipCountry']).trim().toUpperCase().slice(0, 2) : undefined;
            const mobilePhoneE164 = body['mobilePhoneE164'] !== undefined ? String(body['mobilePhoneE164']).trim() || null : undefined;
            const emailAddress = body['emailAddress'] !== undefined ? String(body['emailAddress']).trim() || null : undefined;
            const vipTierRaw = String(body['vipLoyaltyTier'] ?? body['vipTier'] ?? '').trim().toUpperCase();
            const vipLoyaltyTier = vipTierRaw ? vipTierRaw.slice(0, 24) : undefined;
            const reservationIdParam = String(body['reservationId'] ?? '').trim();
            const specialTrace = body['specialTrace'] !== undefined ? String(body['specialTrace']).trim() : undefined;
            const rawRoutingInput = body['routingRules'] !== undefined ? body['routingRules'] : body['routingRule'];
            const routingRule = body['routingRule'] !== undefined ? String(body['routingRule']).trim() : undefined;

            interface ParsedSharerInput {
              readonly firstName: string;
              readonly lastName: string;
              readonly tcknOrPassport: string | null;
              readonly citizenshipCountry: string;
              readonly birthDate: string | null;
            }
            const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
            const computeCompletedMonthsAtRef = (
              birthDateIso: string | null | undefined,
              refDateIso: string | null | undefined,
            ): number => {
              if (!birthDateIso || !isoDateRe.test(birthDateIso.trim())) return 0;
              if (!refDateIso || !isoDateRe.test(refDateIso.trim())) return 0;
              const [by, bm, bd] = birthDateIso.trim().split('-').map(Number);
              const [ry, rm, rd] = refDateIso.trim().split('-').map(Number);
              if (!by || !bm || !bd || !ry || !rm || !rd) return 0;
              let months = (ry - by) * 12 + (rm - bm);
              if (rd < bd) months -= 1;
              return Math.max(0, months);
            };
            const hasExplicitSharersField =
              (Object.prototype.hasOwnProperty.call(body, 'sharers') && body['sharers'] !== undefined) ||
              (Object.prototype.hasOwnProperty.call(body, 'sharersRaw') && body['sharersRaw'] !== undefined);
            const parsedSharers: ParsedSharerInput[] = [];
            const pushSharerString = (rawEntry: string): void => {
              const cleaned = rawEntry.trim();
              if (!cleaned) return;
              // Support formats like "Ayse Yilmaz", "Ayse Yilmaz (12345678901)", "Ayse Yilmaz | 12345678901", "Ayse Yilmaz | 12345678901 | 2019-05-10", "Ayse Yilmaz | 2019-05-10"
              let namePart = cleaned;
              let tcknPart: string | null = null;
              let birthDatePart: string | null = null;
              const parenMatch = cleaned.match(/^(.+?)\s*\(([A-Za-z0-9-]+)\)\s*$/);
              if (parenMatch) {
                namePart = parenMatch[1]!.trim();
                const inside = parenMatch[2]!.trim();
                if (isoDateRe.test(inside)) {
                  birthDatePart = inside;
                } else {
                  tcknPart = inside;
                }
              } else if (cleaned.includes('|')) {
                const segs = cleaned.split('|').map((s) => s.trim());
                namePart = segs[0] || '';
                if (segs[1]) {
                  if (isoDateRe.test(segs[1])) {
                    birthDatePart = segs[1];
                  } else {
                    tcknPart = segs[1];
                  }
                }
                if (segs[2] && isoDateRe.test(segs[2])) {
                  birthDatePart = segs[2];
                }
              }
              const parts = namePart.split(/\s+/).filter(Boolean);
              if (parts.length === 0) return;
              const shFirst = parts[0]!.slice(0, 80);
              const shLast = (parts.length > 1 ? parts.slice(1).join(' ') : 'Guest').slice(0, 80);
              parsedSharers.push({
                firstName: shFirst,
                lastName: shLast,
                tcknOrPassport: tcknPart ? tcknPart.slice(0, 32) : null,
                citizenshipCountry: 'TR',
                birthDate: birthDatePart,
              });
            };
            if (Array.isArray(body['sharers'])) {
              for (const item of body['sharers'] as unknown[]) {
                if (typeof item === 'string') {
                  pushSharerString(item);
                } else if (item && typeof item === 'object') {
                  const rec = item as Record<string, unknown>;
                  const full = String(rec['fullName'] ?? rec['guestName'] ?? rec['name'] ?? '').trim();
                  const fName = String(rec['firstName'] ?? rec['first_name'] ?? '').trim();
                  const lName = String(rec['lastName'] ?? rec['last_name'] ?? '').trim();
                  const rawDob = String(rec['birthDate'] ?? rec['dob'] ?? rec['birth_date'] ?? '').trim();
                  const cleanDob = isoDateRe.test(rawDob) ? rawDob : null;
                  if (fName) {
                    parsedSharers.push({
                      firstName: fName.slice(0, 80),
                      lastName: (lName || 'Guest').slice(0, 80),
                      tcknOrPassport: rec['tcknOrPassport'] ? String(rec['tcknOrPassport']).trim().slice(0, 32) : null,
                      citizenshipCountry: rec['citizenshipCountry']
                        ? String(rec['citizenshipCountry']).trim().toUpperCase().slice(0, 2)
                        : 'TR',
                      birthDate: cleanDob,
                    });
                  } else if (full) {
                    pushSharerString(cleanDob ? `${full} | ${cleanDob}` : full);
                  }
                }
              }
            } else if (typeof body['sharers'] === 'string' && body['sharers'].trim()) {
              for (const seg of body['sharers'].split(/[\n,;]+/)) {
                pushSharerString(seg);
              }
            }
            if (parsedSharers.length === 0 && typeof body['sharersRaw'] === 'string' && body['sharersRaw'].trim()) {
              for (const seg of body['sharersRaw'].split(/[\n,;]+/)) {
                pushSharerString(seg);
              }
            }

            const parseRoutingRulesMap = (raw: unknown): Record<string, number> | null => {
              if (raw === undefined || raw === null) return null;
              if (typeof raw === 'object' && !Array.isArray(raw)) {
                const out: Record<string, number> = {};
                for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
                  const cleanKey = k.trim().toUpperCase().slice(0, 32);
                  const win = typeof v === 'number' ? v : parseInt(String(v).replace(/^W/i, ''), 10);
                  if (cleanKey && Number.isInteger(win) && win >= 1 && win <= 8) {
                    out[cleanKey] = win;
                  }
                }
                return Object.keys(out).length > 0 ? out : null;
              }
              if (typeof raw === 'string') {
                const trimmed = raw.trim();
                if (!trimmed) return null;
                if (trimmed.startsWith('{')) {
                  try {
                    const parsed = JSON.parse(trimmed) as unknown;
                    return parseRoutingRulesMap(parsed);
                  } catch {
                    // fall through to preset / key-value parsing
                  }
                }
                const upper = trimmed.toUpperCase();
                if (upper === 'WIN1_ROOM_WIN2_EXTRAS') {
                  return { ROOM: 1, ACCOM: 1, FNB: 2, SPA: 2, MINIBAR: 2, EXTRA: 2 };
                }
                if (upper === 'ALL_TO_COMPANY_WIN1') {
                  return { '*': 1, ROOM: 1, FNB: 1, SPA: 1, MINIBAR: 1 };
                }
                if (upper === 'SPLIT_SHARERS_50_50') {
                  return { ROOM: 1, FNB: 2, SPA: 2, MINIBAR: 2 };
                }
                if (upper === 'WIN3_MEDICAL_13L') {
                  return { ROOM: 1, FNB: 2, SPA: 3, CLINIC: 3, MEDICAL: 3, FTR: 3, THERMAL: 3 };
                }
                // Parse key:window or key=window pairs (e.g. "ROOM:1,FNB:2,SPA:3")
                const kvOut: Record<string, number> = {};
                for (const token of trimmed.split(/[\n,;]+/)) {
                  const match = token.trim().match(/^([A-Za-z0-9_*%-]+)\s*[:=]\s*W?([1-8])$/i);
                  if (match) {
                    kvOut[match[1]!.toUpperCase().slice(0, 32)] = Number(match[2]);
                  }
                }
                return Object.keys(kvOut).length > 0 ? kvOut : null;
              }
              return null;
            };
            const parsedRoutingRules = parseRoutingRulesMap(rawRoutingInput);

            const updatedProfile = await getSharedPostgresPoolDriver().withTenantTransaction(profTenantUuid, async (client) => {
              let resolvedProfileId: string | null = null;
              let resolvedResId: string | null = null;

              if (uuidRe.test(rawTargetId)) {
                const directProf = await client.query<{ profile_id: string }>(
                  `SELECT profile_id::text FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid LIMIT 1`,
                  [profTenantUuid, rawTargetId],
                );
                if (directProf.rows[0]?.profile_id) {
                  resolvedProfileId = directProf.rows[0].profile_id;
                } else {
                  const resByUuid = await client.query<{ reservation_id: string; primary_profile_id: string }>(
                    `SELECT reservation_id::text, primary_profile_id::text
                       FROM public.reservation_master
                      WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                      LIMIT 1`,
                    [profTenantUuid, rawTargetId],
                  );
                  if (resByUuid.rows[0]) {
                    resolvedResId = resByUuid.rows[0].reservation_id;
                    resolvedProfileId = resByUuid.rows[0].primary_profile_id;
                  }
                }
              }

              const lookupResKey = reservationIdParam || (rawTargetId && rawTargetId !== 'upsert' && rawTargetId !== 'new' ? rawTargetId : '');
              if ((!resolvedProfileId || !resolvedResId) && lookupResKey) {
                const resLookup = await client.query<{ reservation_id: string; primary_profile_id: string }>(
                  uuidRe.test(lookupResKey)
                    ? `SELECT reservation_id::text, primary_profile_id::text
                         FROM public.reservation_master
                        WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                        LIMIT 1`
                    : `SELECT reservation_id::text, primary_profile_id::text
                         FROM public.reservation_master
                        WHERE tenant_id = $1::uuid AND UPPER(pnr_code) = UPPER($2)
                        LIMIT 1`,
                  [profTenantUuid, lookupResKey],
                );
                if (resLookup.rows[0]) {
                  if (!resolvedResId) resolvedResId = resLookup.rows[0].reservation_id;
                  if (!resolvedProfileId) resolvedProfileId = resLookup.rows[0].primary_profile_id;
                }
              }

              let profileRow: Record<string, unknown> | null = null;
              const trimmedDoc = tcknOrPassport?.trim() || '';
              if (resolvedProfileId) {
                const enc = trimmedDoc
                  ? await encryptProfileIdentityFieldsTx(getSharedPostgresPoolDriver(), client, {
                      profileId: resolvedProfileId,
                      tenantId: profTenantUuid,
                      rawDocument: trimmedDoc,
                      identityDocType: citizenshipCountry ? (citizenshipCountry === 'TR' ? 'TCKK' : 'PASSPORT') : undefined,
                    })
                  : null;
                const upd = await client.query<Record<string, unknown>>(
                  `UPDATE public.golden_profile
                      SET first_name = COALESCE(NULLIF($3, ''), first_name),
                          last_name = COALESCE(NULLIF($4, ''), last_name),
                          tckn_or_passport = CASE WHEN $5::text IS NOT NULL THEN NULL ELSE tckn_or_passport END,
                          tckn_encrypted = COALESCE($10, tckn_encrypted),
                          passport_encrypted = COALESCE($11, passport_encrypted),
                          identity_doc_blind_index = COALESCE($5, identity_doc_blind_index),
                          key_version = COALESCE($12, key_version),
                          citizenship_country = COALESCE($6, citizenship_country),
                          mobile_phone_e164 = COALESCE($7, mobile_phone_e164),
                          email_address = COALESCE($8, email_address),
                          vip_loyalty_tier = COALESCE($9, vip_loyalty_tier)
                    WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
                    RETURNING profile_id::text, first_name, last_name, tckn_encrypted, passport_encrypted, citizenship_country, mobile_phone_e164, email_address, vip_loyalty_tier`,
                  [
                    profTenantUuid,
                    resolvedProfileId,
                    firstName,
                    lastName,
                    enc?.identityDocBlindIndex ?? null,
                    citizenshipCountry ?? null,
                    mobilePhoneE164 ?? null,
                    emailAddress ?? null,
                    vipLoyaltyTier ?? null,
                    enc?.tcknEncrypted ?? null,
                    enc?.passportEncrypted ?? null,
                    enc?.keyVersion ?? null,
                  ],
                );
                const updRow = upd.rows[0] ?? null;
                if (updRow) {
                  const decrypted =
                    trimmedDoc ||
                    (await decryptProfileIdentityFieldTx(getSharedPostgresPoolDriver(), client, {
                      profileId: String(updRow['profile_id']),
                      tenantId: profTenantUuid,
                      tcknEncrypted: updRow['tckn_encrypted'] as string | null,
                      passportEncrypted: updRow['passport_encrypted'] as string | null,
                    }));
                  const { tckn_encrypted: _te, passport_encrypted: _pe, ...restRow } = updRow;
                  profileRow = { ...restRow, tckn_or_passport: decrypted };
                }
              } else {
                const insertedId = uuidRe.test(rawTargetId) ? rawTargetId : crypto.randomUUID();
                const ins = await client.query<Record<string, unknown>>(
                  `INSERT INTO public.golden_profile (
                     profile_id, tenant_id, first_name, last_name, tckn_or_passport,
                     citizenship_country, mobile_phone_e164, email_address, vip_loyalty_tier
                   ) VALUES ($1::uuid, $2::uuid, $3, $4, NULL, $5, $6, $7, $8)
                   RETURNING profile_id::text, first_name, last_name, citizenship_country, mobile_phone_e164, email_address, vip_loyalty_tier`,
                  [
                    insertedId,
                    profTenantUuid,
                    firstName || 'Guest',
                    lastName || 'Profile',
                    citizenshipCountry || 'TR',
                    mobilePhoneE164 ?? null,
                    emailAddress ?? null,
                    vipLoyaltyTier || 'CLASSIC',
                  ],
                );
                if (trimmedDoc) {
                  const enc = await encryptProfileIdentityFieldsTx(getSharedPostgresPoolDriver(), client, {
                    profileId: insertedId,
                    tenantId: profTenantUuid,
                    rawDocument: trimmedDoc,
                    identityDocType: (citizenshipCountry || 'TR') === 'TR' ? 'TCKK' : 'PASSPORT',
                  });
                  await client.query(
                    `UPDATE public.golden_profile
                        SET tckn_or_passport = NULL,
                            tckn_encrypted = $3,
                            passport_encrypted = $4,
                            identity_doc_blind_index = $5,
                            key_version = $6
                      WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
                    [
                      profTenantUuid,
                      insertedId,
                      enc.tcknEncrypted,
                      enc.passportEncrypted,
                      enc.identityDocBlindIndex,
                      enc.keyVersion,
                    ],
                  );
                }
                profileRow = ins.rows[0] ? { ...ins.rows[0], tckn_or_passport: trimmedDoc || null } : null;
              }

              if (resolvedResId && (specialTrace !== undefined || routingRule !== undefined)) {
                await client.query(
                  `UPDATE public.reservation_master
                      SET special_requests = CASE WHEN $3::text IS NOT NULL THEN $3::text ELSE special_requests END
                    WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
                  [profTenantUuid, resolvedResId, specialTrace ?? null],
                );
              }

              // Persist or clear accompanying sharers in public.golden_profile + public.reservation_stay_occupant
              const persistedSharers: Array<{
                stayId: string;
                profileId: string;
                firstName: string;
                lastName: string;
                completedMonthsAtRef: number;
              }> = [];
              let removedSharerCount = 0;
              if (resolvedResId && (parsedSharers.length > 0 || hasExplicitSharersField)) {
                const resMetaQ = await client.query<{
                  primary_profile_id: string;
                  assigned_unit_id: string | null;
                  arrival_date: string;
                  departure_date: string;
                  reservation_status: string;
                  booked_category_id: string | null;
                }>(
                  `SELECT primary_profile_id::text,
                          assigned_unit_id::text,
                          TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                          TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                          reservation_status,
                          booked_category_id::text
                     FROM public.reservation_master
                    WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                    LIMIT 1`,
                  [profTenantUuid, resolvedResId],
                );
                const resMeta = resMetaQ.rows[0];
                if (resMeta) {
                  if (parsedSharers.length === 0 && hasExplicitSharersField) {
                    const delRes = await client.query(
                      `DELETE FROM public.reservation_stay_occupant
                        WHERE tenant_id = $1::uuid
                          AND reservation_id = $2::uuid
                          AND profile_id <> $3::uuid`,
                      [profTenantUuid, resolvedResId, resMeta.primary_profile_id],
                    );
                    removedSharerCount = delRes.rowCount ?? 0;
                  } else if (parsedSharers.length > 0) {
                    let sharerUnitId = resMeta.assigned_unit_id;
                    let sellerVknId: string | null = null;
                    if (sharerUnitId) {
                      const uQ = await client.query<{ seller_vkn_id: string | null }>(
                        `SELECT seller_vkn_id::text FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid LIMIT 1`,
                        [profTenantUuid, sharerUnitId],
                      );
                      sellerVknId = uQ.rows[0]?.seller_vkn_id ?? null;
                    } else {
                      const fallbackUnitQ = await client.query<{ unit_id: string; seller_vkn_id: string | null }>(
                        `SELECT unit_id::text, seller_vkn_id::text
                           FROM public.physical_unit
                          WHERE tenant_id = $1::uuid
                          ORDER BY CASE WHEN category_id = $2::uuid THEN 0 ELSE 1 END, unit_number ASC
                          LIMIT 1`,
                        [profTenantUuid, resMeta.booked_category_id],
                      );
                      sharerUnitId = fallbackUnitQ.rows[0]?.unit_id ?? null;
                      sellerVknId = fallbackUnitQ.rows[0]?.seller_vkn_id ?? null;
                    }
                    if (!sellerVknId) {
                      const vknQ = await client.query<{ vkn_id: string }>(
                        `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid AND entity_role = 'HOTEL_OPERATOR' LIMIT 1`,
                        [profTenantUuid],
                      );
                      sellerVknId = vknQ.rows[0]?.vkn_id ?? null;
                    }

                    if (sharerUnitId && sellerVknId) {
                      // Ensure Window 1 exists for target_folio_window_id FK
                      let targetWinId: string | null = null;
                      const winQ = await client.query<{ folio_window_id: string }>(
                        `SELECT folio_window_id::text
                           FROM public.folio_window
                          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                          ORDER BY window_number ASC
                          LIMIT 1`,
                        [profTenantUuid, resolvedResId],
                      );
                      if (winQ.rows[0]?.folio_window_id) {
                        targetWinId = winQ.rows[0].folio_window_id;
                      } else {
                        const newWinId = crypto.randomUUID();
                        await client.query(
                          `INSERT INTO public.folio_window
                             (folio_window_id, tenant_id, seller_vkn_id, reservation_id, window_number, window_purpose, window_status)
                           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
                          [newWinId, profTenantUuid, sellerVknId, resolvedResId],
                        );
                        targetWinId = newWinId;
                      }

                      const occStatus = resMeta.reservation_status === 'CHECKED_IN' ? 'IN_HOUSE' : 'RESERVED';
                      const keptSharerProfileIds: string[] = [];
                      for (const sh of parsedSharers) {
                        let shProfileId: string | null = null;
                        let existingBirthDate: string | null = null;
                        if (sh.tcknOrPassport) {
                          const shBlindIdx = computeIdentityDocBlindIndex(sh.tcknOrPassport);
                          const byTckn = await client.query<{ profile_id: string; birth_date: string | null }>(
                            `SELECT profile_id::text, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date
                               FROM public.golden_profile
                              WHERE tenant_id = $1::uuid AND identity_doc_blind_index = $2
                              LIMIT 1`,
                            [profTenantUuid, shBlindIdx],
                          );
                          shProfileId = byTckn.rows[0]?.profile_id ?? null;
                          existingBirthDate = byTckn.rows[0]?.birth_date ?? null;
                        }
                        if (!shProfileId) {
                          const byName = await client.query<{ profile_id: string; birth_date: string | null }>(
                            `SELECT profile_id::text, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date
                               FROM public.golden_profile
                              WHERE tenant_id = $1::uuid
                                AND LOWER(first_name) = LOWER($2)
                                AND LOWER(last_name) = LOWER($3)
                              LIMIT 1`,
                            [profTenantUuid, sh.firstName, sh.lastName],
                          );
                          shProfileId = byName.rows[0]?.profile_id ?? null;
                          existingBirthDate = byName.rows[0]?.birth_date ?? null;
                        }
                        const effectiveBirthDate = sh.birthDate ?? existingBirthDate;
                        if (!shProfileId) {
                          shProfileId = crypto.randomUUID();
                          await client.query(
                            `INSERT INTO public.golden_profile (
                               profile_id, tenant_id, first_name, last_name, tckn_or_passport,
                               citizenship_country, birth_date, vip_loyalty_tier
                             ) VALUES ($1::uuid, $2::uuid, $3, $4, NULL, $5, $6::date, 'CLASSIC')`,
                            [
                              shProfileId,
                              profTenantUuid,
                              sh.firstName,
                              sh.lastName,
                              sh.citizenshipCountry,
                              effectiveBirthDate,
                            ],
                          );
                          if (sh.tcknOrPassport) {
                            const shEnc = await encryptProfileIdentityFieldsTx(getSharedPostgresPoolDriver(), client, {
                              profileId: shProfileId,
                              tenantId: profTenantUuid,
                              rawDocument: sh.tcknOrPassport,
                              identityDocType: sh.citizenshipCountry === 'TR' ? 'TCKK' : 'PASSPORT',
                            });
                            await client.query(
                              `UPDATE public.golden_profile
                                  SET tckn_or_passport = NULL,
                                      tckn_encrypted = $3,
                                      passport_encrypted = $4,
                                      identity_doc_blind_index = $5,
                                      key_version = $6
                                WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
                              [
                                profTenantUuid,
                                shProfileId,
                                shEnc.tcknEncrypted,
                                shEnc.passportEncrypted,
                                shEnc.identityDocBlindIndex,
                                shEnc.keyVersion,
                              ],
                            );
                          }
                        } else if (sh.tcknOrPassport || sh.birthDate) {
                          const shEnc = sh.tcknOrPassport
                            ? await encryptProfileIdentityFieldsTx(getSharedPostgresPoolDriver(), client, {
                                profileId: shProfileId,
                                tenantId: profTenantUuid,
                                rawDocument: sh.tcknOrPassport,
                                identityDocType: sh.citizenshipCountry === 'TR' ? 'TCKK' : 'PASSPORT',
                              })
                            : null;
                          await client.query(
                            `UPDATE public.golden_profile
                                SET tckn_or_passport = CASE WHEN $3::text IS NOT NULL THEN NULL ELSE tckn_or_passport END,
                                    tckn_encrypted = COALESCE($5, tckn_encrypted),
                                    passport_encrypted = COALESCE($6, passport_encrypted),
                                    identity_doc_blind_index = COALESCE($3, identity_doc_blind_index),
                                    key_version = COALESCE($7, key_version),
                                    birth_date = COALESCE($4::date, birth_date)
                              WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
                            [
                              profTenantUuid,
                              shProfileId,
                              shEnc?.identityDocBlindIndex ?? null,
                              sh.birthDate,
                              shEnc?.tcknEncrypted ?? null,
                              shEnc?.passportEncrypted ?? null,
                              shEnc?.keyVersion ?? null,
                            ],
                          );
                        }

                        const completedMonths = computeCompletedMonthsAtRef(effectiveBirthDate, resMeta.arrival_date);
                        keptSharerProfileIds.push(shProfileId);

                        const occRes = await client.query<{ stay_id: string; profile_id: string }>(
                          `INSERT INTO public.reservation_stay_occupant (
                             stay_id, tenant_id, seller_vkn_id, unit_id,
                             arrival_date, departure_date, reservation_id, profile_id,
                             sharer_arrival_date, sharer_departure_date,
                             completed_months_at_ref, target_folio_window_id,
                             occupant_status
                           ) VALUES (
                             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
                             $5::date, $6::date, $7::uuid, $8::uuid,
                             $5::date, $6::date,
                             $9::smallint, $10::uuid,
                             $11
                           )
                           ON CONFLICT (tenant_id, reservation_id, profile_id)
                           DO UPDATE SET
                             unit_id = EXCLUDED.unit_id,
                             sharer_arrival_date = EXCLUDED.sharer_arrival_date,
                             sharer_departure_date = EXCLUDED.sharer_departure_date,
                             completed_months_at_ref = EXCLUDED.completed_months_at_ref,
                             target_folio_window_id = EXCLUDED.target_folio_window_id
                           RETURNING stay_id::text, profile_id::text`,
                          [
                            crypto.randomUUID(),
                            profTenantUuid,
                            sellerVknId,
                            sharerUnitId,
                            resMeta.arrival_date,
                            resMeta.departure_date,
                            resolvedResId,
                            shProfileId,
                            completedMonths,
                            targetWinId,
                            occStatus,
                          ],
                        );
                        if (occRes.rows[0]) {
                          persistedSharers.push({
                            stayId: occRes.rows[0].stay_id,
                            profileId: occRes.rows[0].profile_id,
                            firstName: sh.firstName,
                            lastName: sh.lastName,
                            completedMonthsAtRef: completedMonths,
                          });
                        }
                      }

                      if (hasExplicitSharersField && keptSharerProfileIds.length > 0) {
                        const pruneRes = await client.query(
                          `DELETE FROM public.reservation_stay_occupant
                            WHERE tenant_id = $1::uuid
                              AND reservation_id = $2::uuid
                              AND profile_id <> $3::uuid
                              AND NOT (profile_id = ANY($4::uuid[]))`,
                          [profTenantUuid, resolvedResId, resMeta.primary_profile_id, keptSharerProfileIds],
                        );
                        removedSharerCount = pruneRes.rowCount ?? 0;
                      }
                    }
                  }
                }
              }

              return { profile: profileRow, reservationId: resolvedResId, sharers: persistedSharers, removedSharerCount };
            });

            let savedRoutingRules: Record<string, number> | null = null;
            if (updatedProfile.reservationId && parsedRoutingRules) {
              savedRoutingRules = await getCoreFolioNightAuditRepo().setReservationFolioRoutingRules(
                profTenantUuid,
                updatedProfile.reservationId,
                parsedRoutingRules,
              );
            }

            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                ...updatedProfile,
                ...(savedRoutingRules ? { routingRules: savedRoutingRules } : {}),
              }),
            );
            return;
          }
          if (req.method === 'GET' && subpath === 'units/available') {
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const availTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const excludeUnitId = searchParams.get('excludeUnitId')?.trim() || '';
            const payload = await getSharedPostgresPoolDriver().withTenantTransaction(availTenantUuid, async (client) => {
              const [unitsQ, ratePlansQ, bdQ] = await Promise.all([
                client.query<{
                  unit_id: string;
                  unit_number: string;
                  fo_occupancy_status: string;
                  hk_condition_status: string;
                  floor_number: number | null;
                  category_id: string | null;
                  category_code: string | null;
                  category_name_tr: string | null;
                }>(
                  `SELECT u.unit_id::text,
                          u.unit_number,
                          u.fo_occupancy_status,
                          u.hk_condition_status,
                          u.floor_number,
                          u.category_id::text,
                          c.category_code,
                          c.category_name_tr
                     FROM public.physical_unit u
                     LEFT JOIN public.unit_category c
                       ON c.tenant_id = u.tenant_id AND c.category_id = u.category_id
                    WHERE u.tenant_id = $1::uuid
                      AND u.fo_occupancy_status = 'VACANT'
                      AND u.hk_condition_status = 'INSPECTED'
                      AND ($2::text = '' OR u.unit_id::text <> $2::text)
                    ORDER BY u.unit_number ASC`,
                  [availTenantUuid, excludeUnitId],
                ),
                client.query<{
                  rate_plan_id: string;
                  rate_plan_code: string;
                  rate_plan_name_tr: string;
                }>(
                  `SELECT rate_plan_id::text, rate_plan_code, rate_plan_name_tr
                     FROM public.rms_rate_plan
                    WHERE tenant_id = $1::uuid
                    ORDER BY rate_plan_code ASC`,
                  [availTenantUuid],
                ),
                client.query<{ current_business_date: string }>(
                  `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_business_date
                     FROM public.resort_tenant_campus
                    WHERE tenant_id = $1::uuid
                    LIMIT 1`,
                  [availTenantUuid],
                ),
              ]);
              return {
                units: unitsQ.rows.map((u) => ({
                  unitId: u.unit_id,
                  unit_id: u.unit_id,
                  unitNumber: u.unit_number,
                  unit_number: u.unit_number,
                  foOccupancyStatus: u.fo_occupancy_status,
                  hkConditionStatus: u.hk_condition_status,
                  floorNumber: u.floor_number,
                  categoryId: u.category_id,
                  categoryCode: u.category_code || 'STD',
                  categoryName: u.category_name_tr || u.category_code || 'Standard',
                })),
                ratePlans: ratePlansQ.rows.map((rp) => ({
                  ratePlanId: rp.rate_plan_id,
                  ratePlanCode: rp.rate_plan_code,
                  ratePlanName: rp.rate_plan_name_tr,
                })),
                businessDate: bdQ.rows[0]?.current_business_date ?? null,
              };
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...payload }));
            return;
          }
          if (req.method === 'POST' && subpath === 'walk-in') {
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
            const walkInTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const fullName = String(body['guestName'] ?? body['fullName'] ?? '').trim();
            const nameParts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];
            const guestFirstName = String(body['guestFirstName'] ?? body['firstName'] ?? nameParts[0] ?? '').trim();
            const guestLastName = String(
              body['guestLastName'] ?? body['lastName'] ?? (nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''),
            ).trim();
            const tcknOrPassport = String(body['tcknOrPassport'] ?? body['idNumber'] ?? '').trim();
            const citizenshipCountry = String(body['citizenshipCountry'] ?? 'TR').trim().toUpperCase().slice(0, 2) || 'TR';
            const birthDate = String(body['birthDate'] ?? body['guestBirthDate'] ?? body['dob'] ?? '').trim();
            const rawGender = String(body['gender'] ?? body['guestGender'] ?? '').trim();
            const gender = normalizeKbsGender(rawGender);
            const rawUnitId = String(body['unitId'] ?? body['assignedUnitId'] ?? '').trim();
            const rawUnitNumber = String(body['unitNumber'] ?? body['selectedUnitNumber'] ?? '').trim();
            const rawRatePlan = String(body['ratePlanId'] ?? body['ratePlanCode'] ?? '').trim();
            const overrideDirtyCheckIn =
              body['overrideDirtyCheckIn'] === true || body['overrideDirtyCheckIn'] === 'true';

            if (!guestFirstName || !guestLastName) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'GUEST_FULL_NAME_REQUIRED', message: 'Guest first and last name are required for Walk-In check-in.' }));
              return;
            }
            if (!tcknOrPassport) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'KBS_IDENTITY_REQUIRED', message: 'TCKN or Passport number is mandatory for Walk-In check-in.' }));
              return;
            }
            if (!isoDateRe.test(birthDate)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'KBS_BIRTH_DATE_REQUIRED', message: 'Valid guest birthDate (YYYY-MM-DD) is mandatory for KBS 1774 Walk-In check-in.' }));
              return;
            }
            if (!gender) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'KBS_INCOMPLETE_IDENTITY_DATA', message: 'Valid guest gender (M/F) is mandatory for KBS 1774 Walk-In check-in.' }));
              return;
            }
            if (!rawUnitId && !rawUnitNumber) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'UNIT_SELECTION_REQUIRED', message: 'Select an available Vacant + Inspected unit for Walk-In check-in.' }));
              return;
            }

            // Pre-validate unit readiness & resolve tenant business date, categoryId, and ratePlanId in PG
            const preCheck = await getSharedPostgresPoolDriver().withTenantTransaction(walkInTenantUuid, async (client) => {
              const bdQ = await client.query<{ bd: string }>(
                `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
                   FROM public.resort_tenant_campus
                  WHERE tenant_id = $1::uuid
                  LIMIT 1`,
                [walkInTenantUuid],
              );
              const businessDate = bdQ.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);

              const unitQ = await client.query<{
                unit_id: string;
                unit_number: string;
                category_id: string;
                fo_occupancy_status: string;
                hk_condition_status: string;
              }>(
                uuidRe.test(rawUnitId)
                  ? `SELECT unit_id::text, unit_number, category_id::text, fo_occupancy_status, hk_condition_status
                       FROM public.physical_unit
                      WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
                      LIMIT 1`
                  : `SELECT unit_id::text, unit_number, category_id::text, fo_occupancy_status, hk_condition_status
                       FROM public.physical_unit
                      WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
                      LIMIT 1`,
                [walkInTenantUuid, uuidRe.test(rawUnitId) ? rawUnitId : rawUnitNumber || rawUnitId],
              );
              const unit = unitQ.rows[0] ?? null;

              let ratePlanId: string | null = uuidRe.test(rawRatePlan) ? rawRatePlan : null;
              if (!ratePlanId && rawRatePlan) {
                const rpQ = await client.query<{ rate_plan_id: string }>(
                  `SELECT rate_plan_id::text FROM public.rms_rate_plan
                    WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2)
                    LIMIT 1`,
                  [walkInTenantUuid, rawRatePlan],
                );
                ratePlanId = rpQ.rows[0]?.rate_plan_id ?? null;
              }
              return { businessDate, unit, ratePlanId };
            });

            if (!preCheck.unit) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'UNIT_NOT_FOUND', message: 'Selected walk-in unit does not exist.' }));
              return;
            }
            if (preCheck.unit.fo_occupancy_status !== 'VACANT') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'UNIT_NOT_VACANT', message: `Unit ${preCheck.unit.unit_number} is currently ${preCheck.unit.fo_occupancy_status}.` }));
              return;
            }
            if (preCheck.unit.hk_condition_status === 'OUT_OF_ORDER') {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'UNIT_OUT_OF_ORDER', message: `Unit ${preCheck.unit.unit_number} is OUT_OF_ORDER.` }));
              return;
            }
            if (preCheck.unit.hk_condition_status !== 'INSPECTED' && !overrideDirtyCheckIn) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'ROOM_NOT_INSPECTED_FOR_CHECKIN', message: `Unit ${preCheck.unit.unit_number} is ${preCheck.unit.hk_condition_status} (must be INSPECTED).` }));
              return;
            }

            const rawArrival = String(body['arrivalDate'] ?? body['checkInDate'] ?? '').trim();
            const arrivalDate = isoDateRe.test(rawArrival) ? rawArrival : preCheck.businessDate;
            const rawDeparture = String(body['departureDate'] ?? body['checkOutDate'] ?? '').trim();
            let departureDate = isoDateRe.test(rawDeparture) ? rawDeparture : '';
            if (!departureDate) {
              const nights = Math.max(1, Math.min(30, Math.trunc(Number(body['nights'] ?? 1) || 1)));
              const depMs = Date.parse(`${arrivalDate}T00:00:00Z`) + nights * 86_400_000;
              departureDate = new Date(depMs).toISOString().slice(0, 10);
            }
            if (departureDate <= arrivalDate) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_STAY_DATES', message: 'Departure date must be after arrival date.' }));
              return;
            }

            const adultCount = Math.max(1, Math.trunc(Number(body['adultCount'] ?? body['adults'] ?? 2) || 2));
            const childCount = Math.max(0, Math.trunc(Number(body['childCount'] ?? body['children'] ?? 0) || 0));
            const childAgesMonths = Array.isArray(body['childAgesMonths'])
              ? (body['childAgesMonths'] as unknown[]).map((n) => Math.max(0, Math.trunc(Number(n)))).filter(Number.isFinite)
              : Array.from({ length: childCount }, () => 72);

            const checkedInRes = await resRepo.createAndCheckInWalkInAtomic(tenantId, {
              guest: {
                firstName: guestFirstName,
                lastName: guestLastName,
                citizenshipCountry,
                tcknOrPassport,
                mobilePhoneE164: body['guestPhone'] ? String(body['guestPhone']) : null,
                emailAddress: body['guestEmail'] ? String(body['guestEmail']) : null,
                birthDate,
                gender,
              },
              unitId: preCheck.unit.unit_id,
              categoryId: preCheck.unit.category_id,
              ratePlanId: preCheck.ratePlanId,
              channelSourceCode: 'WALK_IN',
              arrivalDate,
              departureDate,
              adultCount,
              childAgesMonths,
              boardBasisCode: String(body['boardBasisCode'] ?? body['boardBasis'] ?? 'BB').trim().toUpperCase() || 'BB',
              agreedTotalTry: body['agreedTotalTry'] !== undefined && body['agreedTotalTry'] !== '' ? Number(body['agreedTotalTry']) : undefined,
              paymentGuaranteeMethod: String(body['paymentGuaranteeMethod'] ?? body['paymentMethod'] ?? 'PAY_AT_HOTEL'),
              specialRequests: body['specialRequests'] ? String(body['specialRequests']) : 'Walk-In Express Check-In',
              overrideDirtyCheckIn,
              actorUserId: proxyCtx.reqActor.id,
            });

            // W6-2.3: Bounded inline KBS 1774 dispatch on Walk-In check-in
            await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(tenantId, {
              targetSystems: ['KBS_EGM', 'KBS_JANDARMA'],
            });

            await getCorePmsOpsRepo()
              .recordAuditEvent(tenantId, {
                actorId: proxyCtx.reqActor.id,
                departmentCode: 'FO',
                screenCode: 'PMS-01',
                actionType: 'WALK_IN_CHECKIN_COMPLETED',
                aggregateType: 'RESERVATION',
                aggregateId: checkedInRes.reservation_id,
                diffPayload: {
                  pnrCode: checkedInRes.pnr_code,
                  unitId: checkedInRes.assigned_unit_id,
                  unitNumber: checkedInRes.unit_number,
                  arrivalDate: checkedInRes.arrival_date,
                  departureDate: checkedInRes.departure_date,
                },
              })
              .catch(() => {});

            await triggerAutoOtaAriPushSafe(checkedInRes.arrival_date, checkedInRes.departure_date);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                reservation: checkedInRes,
                reservationId: checkedInRes.reservation_id,
                pnrCode: checkedInRes.pnr_code,
                profileId: checkedInRes.primary_profile_id,
                assignedUnitId: checkedInRes.assigned_unit_id,
                assignedUnitNumber: checkedInRes.unit_number,
                status: checkedInRes.reservation_status,
                totalGrossTry: `${checkedInRes.agreed_total_try} TRY`,
              }),
            );
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('units/') && subpath.endsWith('/hk-status')) {
            const rawUnitKey = decodeURIComponent(subpath.slice('units/'.length, -'/hk-status'.length)).trim();
            const normalizedUnitKey = rawUnitKey.replace(/^ROOM-/i, '');
            const requestedStatus = String(
              body['hkConditionStatus'] ?? body['hk_condition_status'] ?? body['nextStatus'] ?? body['condition'] ?? 'CLEAN',
            )
              .trim()
              .toUpperCase();
            const hkActor = {
              userId: proxyCtx.reqActor.id,
              roleCode: proxyCtx.reqActor.roleCode,
              privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode),
              supervisedDeptNos: proxyCtx.reqActor.supervisedDeptNos,
            };
            const hkTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

            if (requestedStatus === 'INSPECTED' && hkActor.privilegeTier < 30) {
              throw new HkAuthorizationError(
                'SUPERVISOR_INSPECTION_REQUIRED',
                `Role '${hkActor.roleCode}' (tier ${hkActor.privilegeTier}) cannot mark unit INSPECTED; supervisor privilege (tier >= 30) is required.`,
              );
            }

            const hkResult = await getSharedPostgresPoolDriver().withTenantTransaction(hkTenantUuid, async (client) => {
              const unitRes = await client.query<{
                unit_id: string;
                unit_number: string;
                hk_condition_status: string;
                fo_occupancy_status: string;
              }>(
                uuidRe.test(normalizedUnitKey)
                  ? `SELECT unit_id::text, unit_number, hk_condition_status, fo_occupancy_status
                       FROM public.physical_unit
                      WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
                      FOR UPDATE`
                  : `SELECT unit_id::text, unit_number, hk_condition_status, fo_occupancy_status
                       FROM public.physical_unit
                      WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
                      FOR UPDATE`,
                [hkTenantUuid, normalizedUnitKey],
              );
              const unitRow = unitRes.rows[0];
              if (!unitRow) throw new Error(`UNIT_NOT_FOUND: ${rawUnitKey}`);

              if (requestedStatus === 'INSPECTED') {
                const blockingWo = await client.query<{ wo_id: string }>(
                  `SELECT wo_id::text
                     FROM public.cmms_engineering_work_order
                    WHERE tenant_id = $1::uuid
                      AND unit_id = $2::uuid
                      AND hold_classification IN ('OOO', 'OOO_BLOCK')
                      AND wo_status NOT IN ('COMPLETED', 'RESOLVED', 'VERIFIED', 'VERIFIED_CLOSED', 'CLOSED')
                    LIMIT 1`,
                  [hkTenantUuid, unitRow.unit_id],
                );
                if (blockingWo.rows[0]) {
                  throw new HkInterlockError(
                    'CMMS_HK_RECLEAN_INTERLOCK_ACTIVE',
                    `Cannot mark unit ${unitRow.unit_number} INSPECTED while OOO work order ${blockingWo.rows[0].wo_id} is still open.`,
                    409,
                    blockingWo.rows[0].wo_id,
                  );
                }
              }

              const openTaskRes = await client.query<{ hk_task_id: string }>(
                `SELECT hk_task_id::text
                   FROM public.hk_room_cleaning_task
                  WHERE tenant_id = $1::uuid
                    AND unit_id = $2::uuid
                    AND task_status NOT IN ('INSPECTED', 'CANCELLED')
                  ORDER BY business_date DESC, queued_at DESC
                  LIMIT 1`,
                [hkTenantUuid, unitRow.unit_id],
              );
              return { unitRow, openTaskId: openTaskRes.rows[0]?.hk_task_id ?? null };
            });

            if (
              hkResult.openTaskId &&
              ['IN_PROGRESS', 'CLEANING_IN_PROGRESS', 'CLEAN', 'CLEAN_DONE', 'CLEAN_UNINSPECTED', 'INSPECTED', 'FAILED_RECLEAN'].includes(
                requestedStatus,
              )
            ) {
              const task = await getCoreHkCmmsRepo().advanceHkTaskStatus(
                tenantId,
                hkResult.openTaskId,
                requestedStatus as 'IN_PROGRESS' | 'CLEANING_IN_PROGRESS' | 'CLEAN' | 'CLEAN_DONE' | 'CLEAN_UNINSPECTED' | 'INSPECTED' | 'FAILED_RECLEAN',
                hkActor,
              );
              await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  unit: {
                    unit_id: hkResult.unitRow.unit_id,
                    unit_number: hkResult.unitRow.unit_number,
                    hk_condition_status: requestedStatus === 'CLEAN' ? 'CLEAN_UNINSPECTED' : requestedStatus,
                    fo_occupancy_status: hkResult.unitRow.fo_occupancy_status,
                  },
                  task,
                }),
              );
              return;
            }

            if (requestedStatus === 'OUT_OF_ORDER') {
              const workOrder = await getCoreHkCmmsRepo().createWorkOrder(tenantId, {
                unitId: hkResult.unitRow.unit_id,
                woPriority: String(body['woPriority'] ?? 'HIGH'),
                holdClassification: 'OOO',
                issueDescription:
                  body['reason']
                    ? String(body['reason'])
                    : body['issueDescription']
                      ? String(body['issueDescription'])
                      : 'Placed Out of Order via HK status endpoint',
                oooStartDate: body['oooStartDate'] ? String(body['oooStartDate']) : body['ooo_start_date'] ? String(body['ooo_start_date']) : null,
                oooEndDate: body['oooEndDate'] ? String(body['oooEndDate']) : body['ooo_end_date'] ? String(body['ooo_end_date']) : null,
                forceOccupiedOverride:
                  body['forceOccupiedOverride'] === true || body['forceOccupiedOverride'] === 'true',
                overrideReason: body['overrideReason'] ? String(body['overrideReason']) : null,
                actorUserId: proxyCtx.reqActor.id,
              });
              await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  unit: {
                    ...hkResult.unitRow,
                    hk_condition_status: 'OUT_OF_ORDER',
                  },
                  workOrder,
                }),
              );
              return;
            }

            const mappedUnitStatus = (
              requestedStatus === 'INSPECTED'
                ? 'INSPECTED'
                : requestedStatus === 'DIRTY' || requestedStatus === 'FAILED_RECLEAN'
                  ? 'DIRTY'
                  : 'CLEAN'
            ) as 'INSPECTED' | 'CLEAN' | 'DIRTY';
            const updatedUnit = await resRepo.updateUnitHousekeepingStatus(
              tenantId,
              hkResult.unitRow.unit_id,
              mappedUnitStatus,
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, unit: updatedUnit }));
            return;
          }
          if (req.method === 'POST' && subpath === 'rms/quote') {
            const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const checkInDate = String(body['arrivalDate'] ?? body['checkInDate'] ?? '').trim().slice(0, 10);
            const checkOutDate = String(body['departureDate'] ?? body['checkOutDate'] ?? '').trim().slice(0, 10);
            const adultCount = Math.max(1, Math.trunc(Number(body['adultCount'] ?? body['adults'] ?? 2) || 2));
            const childAgesMonths = Array.isArray(body['childAgesMonths'])
              ? (body['childAgesMonths'] as unknown[])
                  .map((n) => Math.max(0, Math.trunc(Number(n))))
                  .filter((n) => Number.isFinite(n))
              : [];
            const boardBasisCode = String(body['boardBasisCode'] ?? body['boardBasis'] ?? 'BB')
              .trim()
              .toUpperCase() || 'BB';

            const rawCat = String(body['categoryId'] ?? body['categoryCode'] ?? body['roomCategory'] ?? '').trim();
            const rawRp = String(body['ratePlanId'] ?? body['ratePlanCode'] ?? '').trim();

            const resolvedMeta = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
              let catId = uuidRe.test(rawCat) ? rawCat : '';
              if (!catId) {
                const c = await client.query<{ category_id: string }>(
                  rawCat
                    ? `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid AND UPPER(category_code) = UPPER($2) LIMIT 1`
                    : `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid ORDER BY category_code ASC LIMIT 1`,
                  rawCat ? [tenantUuid, rawCat] : [tenantUuid],
                );
                catId = c.rows[0]?.category_id ?? '';
              }
              let rpId = uuidRe.test(rawRp) ? rawRp : '';
              if (!rpId) {
                const r = await client.query<{ rate_plan_id: string }>(
                  rawRp
                    ? `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2) LIMIT 1`
                    : `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid ORDER BY rate_plan_code ASC LIMIT 1`,
                  rawRp ? [tenantUuid, rawRp] : [tenantUuid],
                );
                rpId = r.rows[0]?.rate_plan_id ?? '';
              }
              const availUnits = await client.query<{ unit_id: string; unit_number: string }>(
                `SELECT u.unit_id::text, u.unit_number
                 FROM public.physical_unit u
                 WHERE u.tenant_id = $1::uuid
                   AND ($2::uuid IS NULL OR u.category_id = $2::uuid)
                   AND u.hk_condition_status <> 'OUT_OF_ORDER'
                   AND NOT EXISTS (
                     SELECT 1 FROM public.reservation_master rm
                     WHERE rm.tenant_id = u.tenant_id
                       AND rm.assigned_unit_id = u.unit_id
                       AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
                       AND rm.departure_date > $3::date
                       AND rm.arrival_date < $4::date
                   )
                 ORDER BY u.unit_number ASC`,
                [tenantUuid, catId || null, checkInDate, checkOutDate],
              );
              const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(
                client,
                tenantUuid,
                checkInDate,
                true,
              );
              return {
                catId,
                rpId,
                availableUnits: availUnits.rows,
                kdvPct,
                konaklamaPct,
              };
            });

            if (!resolvedMeta.catId || !resolvedMeta.rpId) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'CATEGORY_OR_RATE_PLAN_NOT_FOUND' }));
              return;
            }

            const canonicalQuote = await getRmsRateCalendarRepo().quoteStayPricing(tenantId, {
              categoryId: resolvedMeta.catId,
              ratePlanId: resolvedMeta.rpId,
              arrivalDate: checkInDate,
              departureDate: checkOutDate,
              adultCount,
              childAgesMonths,
              boardBasisCode,
              overrideRestrictions: body['overrideRestrictions'] === true,
              allowUnconfiguredDates: true,
            });
            if (!canonicalQuote.ok) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: canonicalQuote.errorCode ?? 'QUOTE_FAILED', message: canonicalQuote.message }));
              return;
            }

            let adultRoomTotal = Money.zero('TRY');
            let boardSuppTotal = Money.zero('TRY');
            let childSuppTotal = Money.zero('TRY');
            for (const item of canonicalQuote.agreedNightlyBreakdownJsonb) {
              adultRoomTotal = adultRoomTotal.add(Money.from(item.adultRoomTry, 'TRY'));
              boardSuppTotal = boardSuppTotal.add(Money.from(item.boardSupplementTry, 'TRY'));
              childSuppTotal = childSuppTotal.add(Money.from(item.childSupplementTry, 'TRY'));
            }
            const baseContractRate = adultRoomTotal.add(boardSuppTotal);
            const kdvRateDec = new Decimal(resolvedMeta.kdvPct).dividedBy(100);
            const kvRateDec = new Decimal(resolvedMeta.konaklamaPct).dividedBy(100);
            const waterfall = computeEightStepHospitalityWaterfall({
              baseContractRate,
              childSupplements: childSuppTotal.toKurus() > 0n ? [childSuppTotal] : [],
              stayDate: checkInDate,
              kdvRate: kdvRateDec,
              kvRateOverride: kvRateDec,
            });

            const selectedUnitNum = typeof body['selectedUnitNumber'] === 'string' && body['selectedUnitNumber'].trim()
              ? body['selectedUnitNumber'].trim()
              : resolvedMeta.availableUnits[0]?.unit_number ?? null;

            const quoteResponseJson = JSON.stringify({
              ok: true,
              nights: canonicalQuote.nights,
              boardBasisCode: canonicalQuote.boardBasisCode,
              categoryId: canonicalQuote.categoryId,
              ratePlanId: canonicalQuote.ratePlanId,
              ratePlanCode: canonicalQuote.ratePlanCode,
              availableUnitCount: resolvedMeta.availableUnits.length,
              recommendedUnitId: selectedUnitNum,
              agreedTotalTry: canonicalQuote.agreedTotalTry,
              agreedNightlyBreakdownJsonb: canonicalQuote.agreedNightlyBreakdownJsonb,
              quote: {
                nightlyBaseRateTry: Money.from(
                  baseContractRate.amount.dividedBy(Math.max(1, canonicalQuote.nights)),
                  'TRY',
                ).amount.toFixed(2),
                grossTry: canonicalQuote.agreedTotalTry,
                adultRoomTry: adultRoomTotal.amount.toFixed(2),
                boardSupplementTry: boardSuppTotal.amount.toFixed(2),
                childSupplementTry: childSuppTotal.amount.toFixed(2),
                netMatrahTry: waterfall.step5NetAccommodationBase.amount.toFixed(2),
                konaklamaTax2PctTry: waterfall.step6KonaklamaVergisi.amount.toFixed(2),
                kdv10PctTry: waterfall.step7Kdv.amount.toFixed(2),
                totalPayableTry: waterfall.step8GrossFolioTotal.amount.toFixed(2),
              },
              canonicalQuote,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(quoteResponseJson);
            return;
          }
          if (req.method === 'GET' && subpath === 'reservations') {
            const startDate = searchParams.get('startDate')?.trim() || undefined;
            const endDate = searchParams.get('endDate')?.trim() || undefined;
            const rawPage = searchParams.get('page');
            const rawPageSize = searchParams.get('pageSize') ?? searchParams.get('limit');
            const page = rawPage ? Math.max(1, Number(rawPage) || 1) : 1;
            const pageSize = rawPageSize ? Math.min(1000, Math.max(1, Number(rawPageSize) || 100)) : 200;
            const paged = await resRepo.listReservationsPaginated(tenantId, {
              ...(startDate ? { startDate } : {}),
              ...(endDate ? { endDate } : {}),
              page,
              pageSize,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                rows: paged.rows,
                totalCount: paged.totalCount,
                page: paged.page,
                pageSize: paged.pageSize,
                totalPages: paged.totalPages,
                hasMore: paged.hasMore,
              }),
            );
            return;
          }
          if (req.method === 'POST' && subpath === 'reservations') {
            const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const rawCat = String(body['categoryId'] ?? body['categoryCode'] ?? body['roomCategory'] ?? '').trim();
            const rawRp = String(body['ratePlanId'] ?? body['ratePlanCode'] ?? '').trim();
            const resolvedIds = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
              let catId: string | null = uuidRe.test(rawCat) ? rawCat : null;
              if (!catId && rawCat) {
                const c = await client.query<{ category_id: string }>(
                  `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid AND UPPER(category_code) = UPPER($2) LIMIT 1`,
                  [tenantUuid, rawCat],
                );
                catId = c.rows[0]?.category_id ?? null;
              }
              let rpId: string | null = uuidRe.test(rawRp) ? rawRp : null;
              if (!rpId && rawRp) {
                const r = await client.query<{ rate_plan_id: string }>(
                  `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2) LIMIT 1`,
                  [tenantUuid, rawRp],
                );
                rpId = r.rows[0]?.rate_plan_id ?? null;
              }
              return { catId, rpId };
            });

            const fullName = String(body['guestName'] ?? '').trim();
            const guestFirstName = String(body['guestFirstName'] ?? (fullName.split(' ')[0] || 'Guest')).trim();
            const guestLastName = String(body['guestLastName'] ?? (fullName.split(' ').slice(1).join(' ') || 'Guest')).trim();
            const boardBasisCode = String(body['boardBasisCode'] ?? body['boardBasis'] ?? 'BB').trim().toUpperCase() || 'BB';
            const childAgesMonths = Array.isArray(body['childAgesMonths'])
              ? (body['childAgesMonths'] as unknown[]).map((n) => Math.max(0, Math.trunc(Number(n)))).filter(Number.isFinite)
              : [];

            const created = await resRepo.createReservation(tenantId, {
              pnrCode: body['pnrCode'] ? String(body['pnrCode']) : undefined,
              guest: {
                firstName: guestFirstName,
                lastName: guestLastName,
                citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : 'TR',
                tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
                gender: body['gender'] ? normalizeKbsGender(String(body['gender'])) : null,
                fatherName: body['fatherName'] ? String(body['fatherName']) : null,
                motherName: body['motherName'] ? String(body['motherName']) : null,
                mobilePhoneE164: body['guestPhone'] ? String(body['guestPhone']) : null,
                emailAddress: body['guestEmail'] ? String(body['guestEmail']) : null,
                birthDate: body['guestBirthDate'] ? String(body['guestBirthDate']) : null,
              },
              unitId: body['unitId'] ? String(body['unitId']) : null,
              unitNumber: body['selectedUnitNumber']
                ? String(body['selectedUnitNumber'])
                : body['unitNumber']
                  ? String(body['unitNumber'])
                  : null,
              categoryId: resolvedIds.catId,
              ratePlanId: resolvedIds.rpId,
              ratePlanCode: body['ratePlanCode'] ? String(body['ratePlanCode']) : undefined,
              channelSourceCode: body['channelSourceCode'] ? String(body['channelSourceCode']) : 'DIRECT_PMS',
              arrivalDate: String(body['arrivalDate'] ?? body['checkInDate'] ?? ''),
              departureDate: String(body['departureDate'] ?? body['checkOutDate'] ?? ''),
              adultCount: Math.max(1, Math.trunc(Number(body['adultCount'] ?? body['adults'] ?? 2) || 2)),
              childAgesMonths,
              boardBasisCode,
              agreedTotalTry: body['agreedTotalTry'] !== undefined ? Number(body['agreedTotalTry']) : undefined,
              paymentGuaranteeMethod: body['paymentMethod']
                ? String(body['paymentMethod'])
                : body['paymentGuaranteeMethod']
                  ? String(body['paymentGuaranteeMethod'])
                  : 'PAY_AT_HOTEL',
              specialRequests: body['specialRequests'] ? String(body['specialRequests']) : null,
              otaBookingRef: body['otaBookingRef'] ? String(body['otaBookingRef']) : null,
            });
            await triggerAutoOtaAriPushSafe(created.arrival_date, created.departure_date);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                reservation: created,
                reservationId: created.reservation_id,
                pnrCode: created.pnr_code,
                assignedUnitNumber: created.unit_number,
                totalGrossTry: `${created.agreed_total_try} TRY`,
              }),
            );
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/modify')) {
            const resId = await resolveCoreReservationUuid(
              decodeURIComponent(subpath.slice('reservations/'.length, -'/modify'.length)),
            );
            const reservation = await resRepo.modifyReservation(tenantId, resId, {
              arrivalDate: body['arrivalDate'] ? String(body['arrivalDate']) : undefined,
              departureDate: body['departureDate'] ? String(body['departureDate']) : undefined,
              assignedUnitId: body['assignedUnitId'] ? String(body['assignedUnitId']) : undefined,
              recalculateRate: body['recalculateRate'] === true || body['recalculateRate'] === 'true',
              reason: body['reason'] ? String(body['reason']) : undefined,
            });
            await triggerAutoOtaAriPushSafe(reservation.arrival_date, reservation.departure_date);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, reservation }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/move-room')) {
            const resId = await resolveCoreReservationUuid(
              decodeURIComponent(subpath.slice('reservations/'.length, -'/move-room'.length)),
            );
            const targetUnitId = String(body['targetUnitId'] ?? body['target_unit_id'] ?? body['assignedUnitId'] ?? '').trim();
            const nextArrivalDate = String(body['arrivalDate'] ?? body['checkInDate'] ?? '').trim() || undefined;
            const nextDepartureDate = String(body['departureDate'] ?? body['checkOutDate'] ?? '').trim() || undefined;
            const recalculateRate = body['recalculateRate'] === true || body['recalculateRate'] === 'true';
            const reason = body['reason'] ? String(body['reason']) : undefined;

            if (!targetUnitId && !nextArrivalDate && !nextDepartureDate) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'TARGET_UNIT_ID_REQUIRED' }));
              return;
            }

            // Determine whether targetUnitId differs from current assigned unit (or is empty for pure date shift)
            let isSameUnit = !targetUnitId;
            if (targetUnitId) {
              const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
              const moveTenantUuid = uuidRe.test(tenantId)
                ? tenantId.toLowerCase()
                : toDeterministicUuid('tenant', tenantId);
              isSameUnit = await getSharedPostgresPoolDriver().withTenantTransaction(moveTenantUuid, async (client) => {
                const cur = await client.query<{ assigned_unit_id: string | null; unit_number: string | null }>(
                  `SELECT rm.assigned_unit_id::text, pu.unit_number
                     FROM public.reservation_master rm
                     LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
                    WHERE rm.tenant_id = $1::uuid AND rm.reservation_id = $2::uuid
                    LIMIT 1`,
                  [moveTenantUuid, resId],
                );
                const row = cur.rows[0];
                if (!row) return false;
                if (uuidRe.test(targetUnitId)) {
                  return row.assigned_unit_id?.toLowerCase() === targetUnitId.toLowerCase();
                }
                return (row.unit_number ?? '').toUpperCase() === targetUnitId.toUpperCase();
              });
            }

            if (isSameUnit && (nextArrivalDate || nextDepartureDate)) {
              const reservation = await resRepo.modifyReservation(tenantId, resId, {
                arrivalDate: nextArrivalDate,
                departureDate: nextDepartureDate,
                recalculateRate,
                reason,
              });
              await triggerAutoOtaAriPushSafe(reservation.arrival_date, reservation.departure_date);
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, reservation, dateShiftOnly: true }));
              return;
            }

            const result = await resRepo.moveRoomAtomic(tenantId, resId, targetUnitId, {
              recalculateRate,
              upgradeFeeTry: body['upgradeFeeTry'] !== undefined ? Number(body['upgradeFeeTry']) : undefined,
              reason,
              actorUserId: proxyCtx.reqActor.id,
              overrideDirtyTarget: body['overrideDirtyTarget'] === true || body['overrideDirtyTarget'] === 'true',
              arrivalDate: nextArrivalDate,
              departureDate: nextDepartureDate,
            });
            await triggerAutoOtaAriPushSafe(result.reservation.arrival_date, result.reservation.departure_date);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/reissue-keycard')) {
            const resId = await resolveCoreReservationUuid(
              decodeURIComponent(subpath.slice('reservations/'.length, -'/reissue-keycard'.length)),
            );
            const keyRes = await resRepo.revokeAndReissueKeycard(tenantId, resId, {
              mediaType: body['mediaType'] ? String(body['mediaType']) : undefined,
              mifareUidHex: body['mifareUidHex'] ? String(body['mifareUidHex']) : undefined,
              actorUserId: proxyCtx.reqActor.id,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...keyRes }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/early-late-fee')) {
            const resId = await resolveCoreReservationUuid(
              decodeURIComponent(subpath.slice('reservations/'.length, -'/early-late-fee'.length)),
            );
            const feeType = String(body['feeType'] ?? 'LATE_CHECKOUT_FEE').trim().toUpperCase();
            const amountTry = Number(body['amountTry'] ?? body['grossAmountTry'] ?? 0);
            if (!Number.isFinite(amountTry) || amountTry <= 0) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'POSITIVE_FEE_AMOUNT_REQUIRED' }));
              return;
            }
            const trxCode = feeType === 'EARLY_CHECKIN_FEE' ? 'EARLY_CHECKIN_FEE' : 'LATE_CHECKOUT_FEE';
            const entry = await getCoreFolioNightAuditRepo().postFolioCharge(tenantId, {
              reservationId: resId,
              windowNumber: 1,
              trxCode,
              grossAmountTry: amountTry,
              applyAccommodationTax: true,
              description: body['description']
                ? String(body['description'])
                : `${trxCode.replace(/_/g, ' ')} posted by Front Desk`,
              referenceNo: resId.slice(0, 12),
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, trxCode, entry }));
            return;
          }
          if (req.method === 'POST' && subpath === 'reservations/no-show-batch') {
            const batchResult = await resRepo.processNoShowBatch(
              tenantId,
              body['businessDate'] ? String(body['businessDate']) : undefined,
            );
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...batchResult }));
            return;
          }
          if (req.method === 'GET' && subpath === 'groups') {
            const groups = await resRepo.listGroupBlocks(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, groups }));
            return;
          }
          if (req.method === 'POST' && subpath === 'groups') {
            const group = await resRepo.createGroupBlockWithMasterFolio(tenantId, {
              groupCode: String(body['groupCode'] ?? body['group_code'] ?? ''),
              groupName: String(body['groupName'] ?? body['group_name'] ?? ''),
              organizerCariId: String(body['organizerCariId'] ?? body['organizer_cari_id'] ?? ''),
              arrivalDate: String(body['arrivalDate'] ?? body['arrival_date'] ?? ''),
              departureDate: String(body['departureDate'] ?? body['departure_date'] ?? ''),
              routingTemplateCode: body['routingTemplateCode'] ? String(body['routingTemplateCode']) : undefined,
              categoryId: body['categoryId'] ? String(body['categoryId']) : body['category_id'] ? String(body['category_id']) : null,
              allocatedRooms:
                body['allocatedRooms'] !== undefined
                  ? Number(body['allocatedRooms'])
                  : body['allocated_rooms'] !== undefined
                    ? Number(body['allocated_rooms'])
                    : undefined,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, group }));
            return;
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('groups/') &&
            subpath.endsWith('/routing')
          ) {
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let rawGroupKey = decodeURIComponent(
              subpath.slice('groups/'.length, -'/routing'.length),
            ).trim();
            if (rawGroupKey === 'selected' && typeof body['groupId'] === 'string') {
              rawGroupKey = body['groupId'].trim();
            }
            let groupId = rawGroupKey;
            if (!uuidRe.test(groupId)) {
              const gTenantUuid = uuidRe.test(tenantId)
                ? tenantId.toLowerCase()
                : toDeterministicUuid('tenant', tenantId);
              const gRes = await getSharedPostgresPoolDriver().withTenantTransaction(
                gTenantUuid,
                async (client) =>
                  client.query<{ group_id: string }>(
                    `SELECT group_id::text FROM public.group_block_master
                      WHERE tenant_id = $1::uuid AND UPPER(group_code) = UPPER($2) LIMIT 1`,
                    [gTenantUuid, rawGroupKey],
                  ),
              );
              if (gRes.rows[0]?.group_id) {
                groupId = gRes.rows[0].group_id;
              }
            }
            const explicitRouting =
              body['windowRouting'] && typeof body['windowRouting'] === 'object'
                ? (body['windowRouting'] as Record<string, unknown>)
                : {};
            const windowRouting: Record<string, number> = {};
            for (const [k, v] of Object.entries(explicitRouting)) {
              const num = Number(v);
              if (Number.isInteger(num) && num >= 1 && num <= 8) {
                windowRouting[k] = num;
              }
            }
            for (let w = 1; w <= 8; w += 1) {
              const formVal = body[`w${w}Target`];
              if (formVal !== undefined && String(formVal).trim() !== '') {
                const parsed = Number(formVal);
                if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 8) {
                  windowRouting[`W${w}`] = parsed;
                }
              }
            }
            const routingRes = await resRepo.updateGroupMasterRoutingRules(tenantId, groupId, {
              routingTemplateCode: body['routingTemplateCode']
                ? String(body['routingTemplateCode'])
                : undefined,
              windowRouting,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...routingRes }));
            return;
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('groups/') &&
            (subpath.endsWith('/rooming-list') || subpath.endsWith('/rooming-import'))
          ) {
            const suffix = subpath.endsWith('/rooming-import') ? '/rooming-import' : '/rooming-list';
            let rawGroupKey = decodeURIComponent(subpath.slice('groups/'.length, -suffix.length)).trim();
            if (rawGroupKey === 'selected' && typeof body['groupId'] === 'string') {
              rawGroupKey = body['groupId'].trim();
            }
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let groupId = rawGroupKey;
            if (!uuidRe.test(groupId)) {
              const gTenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
              const gRes = await getSharedPostgresPoolDriver().withTenantTransaction(gTenantUuid, async (client) =>
                client.query<{ group_id: string }>(
                  `SELECT group_id::text FROM public.group_block_master
                   WHERE tenant_id = $1::uuid AND UPPER(group_code) = UPPER($2)
                   LIMIT 1`,
                  [gTenantUuid, rawGroupKey],
                ),
              );
              if (gRes.rows[0]?.group_id) {
                groupId = gRes.rows[0].group_id;
              }
            }
            let rawList: Array<Record<string, unknown>> = [];
            if (Array.isArray(body['guests'])) {
              rawList = body['guests'] as Array<Record<string, unknown>>;
            } else if (Array.isArray(body['rows'])) {
              rawList = body['rows'] as Array<Record<string, unknown>>;
            } else if (Array.isArray(body['roomingRows'])) {
              rawList = body['roomingRows'] as Array<Record<string, unknown>>;
            } else {
              const rawText = String(body['roomingListText'] ?? body['csv'] ?? body['payload'] ?? '').trim();
              const fmt = String(body['format'] ?? (rawText.startsWith('[') || rawText.startsWith('{') ? 'json' : 'csv')).trim().toLowerCase();
              if (rawText.length > 0) {
                if (fmt === 'json') {
                  const parsedJson = JSON.parse(rawText) as unknown;
                  rawList = Array.isArray(parsedJson)
                    ? (parsedJson as Array<Record<string, unknown>>)
                    : Array.isArray((parsedJson as Record<string, unknown>)['rows'])
                      ? ((parsedJson as Record<string, unknown>)['rows'] as Array<Record<string, unknown>>)
                      : [];
                } else {
                  const lines = rawText
                    .replace(/^\uFEFF/, '')
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter((l) => l.length > 0);
                  if (lines.length >= 2) {
                    const delim = lines[0]!.includes(';') && !lines[0]!.includes(',') ? ';' : ',';
                    const hdrs = lines[0]!.split(delim).map((h) => h.trim());
                    for (let idx = 1; idx < lines.length; idx += 1) {
                      const cols = lines[idx]!.split(delim).map((c) => c.trim());
                      const rec: Record<string, unknown> = {};
                      hdrs.forEach((hName, colIdx) => {
                        if (cols[colIdx] !== undefined && cols[colIdx] !== '') {
                          rec[hName] = cols[colIdx];
                        }
                      });
                      rawList.push(rec);
                    }
                  }
                }
              }
            }
            const entries = rawList.map((row) => {
              if (row['guest'] && typeof row['guest'] === 'object') {
                return row as unknown as Parameters<typeof resRepo.importGroupRoomingList>[2][number];
              }
              const fullName = String(row['guestName'] ?? 'Group Guest').trim();
              const parts = fullName.split(/\s+/);
              const categoryCodeVal = row['categoryCode']
                ? String(row['categoryCode'])
                : row['roomType']
                  ? String(row['roomType'])
                  : null;
              const arrivalDateVal = row['arrivalDate']
                ? String(row['arrivalDate'])
                : row['checkInDate']
                  ? String(row['checkInDate'])
                  : undefined;
              const departureDateVal = row['departureDate']
                ? String(row['departureDate'])
                : row['checkOutDate']
                  ? String(row['checkOutDate'])
                  : undefined;
              return {
                guest: {
                  firstName: String(row['firstName'] ?? parts[0] ?? 'Group'),
                  lastName: String(row['lastName'] ?? (parts.slice(1).join(' ') || 'Guest')),
                  tcknOrPassport: row['tcknOrPassport'] ? String(row['tcknOrPassport']) : null,
                  citizenshipCountry: row['citizenshipCountry'] ? String(row['citizenshipCountry']) : 'TR',
                },
                unitId: row['unitId'] && uuidRe.test(String(row['unitId'])) ? String(row['unitId']) : null,
                unitNumber: row['unitNumber']
                  ? String(row['unitNumber'])
                  : row['unitId'] && !uuidRe.test(String(row['unitId']))
                    ? String(row['unitId'])
                    : null,
                categoryCode: categoryCodeVal,
                ...(arrivalDateVal ? { arrivalDate: arrivalDateVal } : {}),
                ...(departureDateVal ? { departureDate: departureDateVal } : {}),
                boardBasisCode: row['boardBasisCode']
                  ? String(row['boardBasisCode'])
                  : row['boardCode']
                    ? String(row['boardCode'])
                    : 'BB',
                agreedTotalTry: row['agreedTotalTry'] !== undefined
                  ? Number(row['agreedTotalTry'])
                  : row['rateTry'] !== undefined && String(row['rateTry']).trim() !== ''
                    ? Number(row['rateTry'])
                    : 0,
              };
            });
            const importRes = await resRepo.importGroupRoomingList(tenantId, groupId, entries);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...importRes }));
            return;
          }
          if (req.method === 'GET' && subpath === 'allotments') {
            const allotments = await resRepo.listB2bAllotments(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, allotments }));
            return;
          }
          if (req.method === 'POST' && subpath === 'allotments/release-expired') {
            const releaseRes = await resRepo.releaseExpiredB2bAllotments(tenantId, {
              contractId: body['contractId'] ? String(body['contractId']) : undefined,
              asOfDate: body['asOfDate'] ? String(body['asOfDate']) : undefined,
              actorUserId: proxyCtx.reqActor.id,
            });
            let otaAriPushed = false;
            try {
              const firstDate = releaseRes.releasedBlocks[0]?.stayDate ?? undefined;
              await triggerAutoOtaAriPushSafe(firstDate, firstDate);
              otaAriPushed = true;
            } catch {
              otaAriPushed = false;
            }
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, otaAriPushed, ...releaseRes }));
            return;
          }
          if (req.method === 'GET' && subpath === 'spa/bookings') {
            const spaRepo = getCanonicalFnbSpaRepo();
            const spaSnapshot = await spaRepo.listSpaWorkbenchSnapshot(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...spaSnapshot }));
            return;
          }
          if (req.method === 'POST' && subpath === 'spa/book') {
            const spaRepo = getCanonicalFnbSpaRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let resolvedGuestId = body['guestProfileId'] ? String(body['guestProfileId']).trim() : '';
            const reservationId = body['reservationId'] ? String(body['reservationId']).trim() : null;
            if (!resolvedGuestId && reservationId && uuidRe.test(reservationId)) {
              const rTenantUuid = uuidRe.test(tenantId)
                ? tenantId.toLowerCase()
                : toDeterministicUuid('tenant', tenantId);
              const resLookup = await getSharedPostgresPoolDriver().withTenantTransaction(
                rTenantUuid,
                async (client) =>
                  client.query<{ primary_profile_id: string }>(
                    `SELECT primary_profile_id::text FROM public.reservation_master
                      WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
                    [rTenantUuid, reservationId],
                  ),
              );
              resolvedGuestId = resLookup.rows[0]?.primary_profile_id ?? '';
            }
            if (!resolvedGuestId) {
              const rawFull = String(body['guestFullName'] ?? 'Spa Guest').trim();
              const parts = rawFull.split(/\s+/);
              const prof = await resRepo.upsertProfile(tenantId, {
                firstName: String(body['firstName'] ?? parts[0] ?? 'Spa'),
                lastName: String(body['lastName'] ?? (parts.slice(1).join(' ') || 'Guest')),
                citizenshipCountry: 'TR',
              });
              resolvedGuestId = prof.profile_id;
            }
            const booked = await spaRepo.bookSpaAppointmentAtomic(tenantId, {
              guestProfileId: resolvedGuestId,
              cabinId: String(body['cabinId'] ?? ''),
              serviceId: body['serviceId'] ? String(body['serviceId']) : null,
              therapistUserId: body['therapistUserId'] ? String(body['therapistUserId']) : null,
              appointmentStartTs: String(body['appointmentStartTs'] ?? body['slotStartIso'] ?? ''),
              ...(body['durationMinutes'] !== undefined && String(body['durationMinutes']).trim() !== ''
                ? { durationMinutes: Number(body['durationMinutes']) }
                : {}),
              reservationId,
              postToFolio: body['postToFolio'] === true || body['postToFolio'] === 'true',
              ...(body['grossAmountTry'] !== undefined && String(body['grossAmountTry']).trim() !== ''
                ? { grossAmountTry: Number(body['grossAmountTry']) }
                : {}),
              description: body['description'] ? String(body['description']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'full');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...booked }));
            return;
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('spa/bookings/') &&
            subpath.endsWith('/complete')
          ) {
            const bookingId = decodeURIComponent(
              subpath.slice('spa/bookings/'.length, -'/complete'.length),
            );
            const spaRepo = getCanonicalFnbSpaRepo();
            const completed = await spaRepo.completeSpaAppointmentAndAccrueCommission(
              tenantId,
              bookingId,
            );
            await refreshLivePgSnapshot(tenantId, true, 'full');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...completed }));
            return;
          }
          if (req.method === 'POST' && subpath === 'finance/bank-pos/close-batch') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const batchRes = await folioRepo.closeBankPosValorBatch(tenantId, {
              bankTerminalId:
                typeof body['bankTerminalId'] === 'string' && body['bankTerminalId'].trim()
                  ? body['bankTerminalId'].trim()
                  : undefined,
              posTrxIds: Array.isArray(body['posTrxIds'])
                ? (body['posTrxIds'] as string[])
                : undefined,
              targetStatus: body['targetStatus'] === 'SETTLED' ? 'SETTLED' : 'BATCHED',
              defaultMdrPct:
                body['defaultMdrPct'] !== undefined && String(body['defaultMdrPct']).trim() !== ''
                  ? Number(body['defaultMdrPct'])
                  : undefined,
            });
            await refreshLivePgSnapshot(tenantId, true, 'full');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...batchRes }));
            return;
          }
          if (req.method === 'GET' && subpath === 'finance/city-ledger-aging') {
            const aging = await getCoreFolioNightAuditRepo().getCityLedgerAging(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...aging }));
            return;
          }
          if (req.method === 'POST' && subpath === 'finance/vuk231-batch-invoice') {
            const batchInv = await getCoreFolioNightAuditRepo().generateBatchAgencyInvoice(
              tenantId,
              {
                ...(body['agencyCode'] ? { agencyCode: String(body['agencyCode']) } : {}),
                cariId: body['cariId'] ? String(body['cariId']) : null,
              },
            );
            await refreshLivePgSnapshot(tenantId, true, 'full');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...batchInv }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/status')) {
            const resId = await resolveCoreReservationUuid(
              decodeURIComponent(subpath.slice('reservations/'.length, -'/status'.length)),
            );
            const nextStatus = String(body['status'] ?? body['targetStatus'] ?? body['nextStatus'] ?? '').trim().toUpperCase() as
              | 'CHECKED_IN'
              | 'CHECKED_OUT'
              | 'CANCELLED'
              | 'NO_SHOW'
              | 'CONFIRMED';
            const waivePenalty =
              body['waivePenalty'] === true ||
              body['waivePenalty'] === 'true' ||
              body['waivePenalty'] === 'on';
            let autoPenaltyTry: number | undefined =
              body['cancellationPenaltyTry'] !== undefined ? Number(body['cancellationPenaltyTry']) : undefined;
            let autoCancelReason: string | undefined = body['cancellationReason']
              ? String(body['cancellationReason'])
              : undefined;
            if (nextStatus === 'CANCELLED') {
              if (waivePenalty) {
                autoPenaltyTry = 0;
                autoCancelReason = autoCancelReason
                  ? `${autoCancelReason} (Penalty waived by representative)`
                  : 'Penalty waived by representative';
              } else if (autoPenaltyTry === undefined) {
                const evalPol = await getExternalIntegrationHubRepo()
                  .evaluateCancellationPolicyPenalty(tenantId, resId)
                  .catch(() => null);
                if (evalPol) {
                  autoPenaltyTry = Number(evalPol.computedPenaltyTry);
                  autoCancelReason = autoCancelReason || evalPol.reasonSummary;
                }
              }
            }
            const reservation = await resRepo.transitionReservationStatus(tenantId, resId, nextStatus, {
              tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : undefined,
              citizenshipCountry: body['citizenshipCountry'] ? String(body['citizenshipCountry']) : undefined,
              birthDate: body['birthDate'] ? String(body['birthDate']) : undefined,
              gender: body['gender'] ? String(body['gender']) : body['guestGender'] ? String(body['guestGender']) : undefined,
              fatherName: body['fatherName'] ? String(body['fatherName']) : undefined,
              motherName: body['motherName'] ? String(body['motherName']) : undefined,
              overrideDirtyCheckIn: body['overrideDirtyCheckIn'] === true || body['overrideDirtyCheckIn'] === 'true',
              actorUserId: proxyCtx.reqActor.id,
              earlyCheckInFeeTry: body['earlyCheckInFeeTry'] !== undefined ? Number(body['earlyCheckInFeeTry']) : undefined,
              lateCheckOutFeeTry: body['lateCheckOutFeeTry'] !== undefined ? Number(body['lateCheckOutFeeTry']) : undefined,
              allowCityLedgerTransfer: body['allowCityLedgerTransfer'] === true || body['allowCityLedgerTransfer'] === 'true',
              targetCariId: body['targetCariId'] ? String(body['targetCariId']) : undefined,
              cancellationReason: autoCancelReason,
              cancellationPenaltyTry: autoPenaltyTry,
              earlyDeparturePenaltyTry:
                body['earlyDeparturePenaltyTry'] !== undefined && body['earlyDeparturePenaltyTry'] !== ''
                  ? Number(body['earlyDeparturePenaltyTry'])
                  : undefined,
              applyEarlyDeparturePolicy:
                body['applyEarlyDeparturePolicy'] === true || body['applyEarlyDeparturePolicy'] === 'true',
              waiveEarlyDeparturePenalty:
                body['waiveEarlyDeparturePenalty'] === true || body['waiveEarlyDeparturePenalty'] === 'true',
            });
            // P0-10: CANCELLATION_PENALTY is posted atomically inside resRepo.transitionReservationStatus -> transitionReservationStatusTx
            // (never fire a duplicate non-atomic postFolioCharge(...).catch(() => {}) outside the status transaction).
            const opsRepo = getCorePmsOpsRepo();
            await opsRepo.recordAuditEvent(tenantId, {
              actorId: proxyCtx.reqActor.id,
              departmentCode: 'FO',
              screenCode: 'PMS-02',
              actionType: `RESERVATION_${nextStatus}`,
              aggregateType: 'RESERVATION',
              aggregateId: reservation.reservation_id,
              reasonCode: body['cancellationReason'] ? String(body['cancellationReason']) : null,
              diffPayload: { pnrCode: reservation.pnr_code, nextStatus },
            }).catch(() => {});
            if (nextStatus === 'CANCELLED') {
              await opsRepo.enqueueTemplateMessage(tenantId, {
                recipientProfileId: reservation.primary_profile_id,
                templateCode: 'CANCELLATION_NOTICE',
                localeCode: reservation.guest_citizenship === 'TR' ? 'tr' : 'en',
                channelType: 'EMAIL',
                originScreenCode: 'PMS-02',
                variables: {
                  pnr: reservation.pnr_code,
                  guest_name: `${reservation.guest_first_name} ${reservation.guest_last_name}`.trim(),
                  arrival_date: reservation.arrival_date,
                  departure_date: reservation.departure_date,
                  unit_number: reservation.unit_number ?? '',
                  total_try: reservation.agreed_total_try,
                },
              }).catch(() => {});
            }
            if (nextStatus === 'CHECKED_IN') {
              await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(tenantId, {
                targetSystems: ['KBS_EGM', 'KBS_JANDARMA'],
              });
            } else if (nextStatus === 'CHECKED_OUT') {
              await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(tenantId, {
                targetSystems: ['KBS_CIKIS', 'KBS_EGM', 'KBS_JANDARMA'],
              });
            }
            await triggerAutoOtaAriPushSafe(reservation.arrival_date, reservation.departure_date);
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, reservation }));
            return;
          }
          if (req.method === 'POST' && subpath === 'housekeeping/unit-status') {
            const unitId = String(body['unitId'] ?? body['unit_id'] ?? '');
            const hkStatus = String(body['hkConditionStatus'] ?? body['hk_condition_status'] ?? 'INSPECTED')
              .trim()
              .toUpperCase() as 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'OUT_OF_ORDER' | 'OOO';
            if (hkStatus === 'OUT_OF_ORDER' || hkStatus === 'OOO') {
              const workOrder = await getCoreHkCmmsRepo().createWorkOrder(tenantId, {
                unitId,
                woPriority: String(body['woPriority'] ?? 'HIGH'),
                holdClassification: 'OOO',
                issueDescription:
                  body['reason']
                    ? String(body['reason'])
                    : body['issueDescription']
                      ? String(body['issueDescription'])
                      : 'Placed Out of Order via HK unit-status endpoint',
                oooStartDate: body['oooStartDate'] ? String(body['oooStartDate']) : body['ooo_start_date'] ? String(body['ooo_start_date']) : null,
                oooEndDate: body['oooEndDate'] ? String(body['oooEndDate']) : body['ooo_end_date'] ? String(body['ooo_end_date']) : null,
                forceOccupiedOverride:
                  body['forceOccupiedOverride'] === true || body['forceOccupiedOverride'] === 'true',
                overrideReason: body['overrideReason'] ? String(body['overrideReason']) : null,
                actorUserId: proxyCtx.reqActor.id,
              });
              await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, workOrder, unit: { unit_id: unitId, hk_condition_status: 'OUT_OF_ORDER' } }));
              return;
            }
            const unit = await resRepo.updateUnitHousekeepingStatus(
              tenantId,
              unitId,
              hkStatus as 'INSPECTED' | 'CLEAN' | 'DIRTY',
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, unit }));
            return;
          }
          if (req.method === 'POST' && (subpath === 'folio/charge' || subpath === 'folio/charges')) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let resolvedResId = String(body['reservationId'] ?? body['reservation_id'] ?? '').trim();
            const rawFolioId = String(body['folioId'] ?? body['folioWindowId'] ?? '').trim();
            const rawRoomNo = String(body['roomNumber'] ?? body['unitCode'] ?? '').trim().replace(/^ROOM-/i, '');
            if (!resolvedResId && (rawFolioId || rawRoomNo)) {
              const cTenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
              resolvedResId = await getSharedPostgresPoolDriver().withTenantTransaction(cTenantUuid, async (client) => {
                if (rawFolioId && uuidRe.test(rawFolioId)) {
                  const fwRes = await client.query<{ reservation_id: string | null }>(
                    `SELECT reservation_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid LIMIT 1`,
                    [cTenantUuid, rawFolioId],
                  );
                  if (fwRes.rows[0]?.reservation_id) return fwRes.rows[0].reservation_id;
                }
                const roomLookupKey = rawRoomNo || rawFolioId.replace(/^FOLIO-/i, '').replace(/^ROOM-/i, '');
                if (roomLookupKey) {
                  const rmRes = await client.query<{ reservation_id: string }>(
                    `SELECT rm.reservation_id::text
                       FROM public.reservation_master rm
                       INNER JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
                      WHERE rm.tenant_id = $1::uuid
                        AND UPPER(pu.unit_number) = UPPER($2)
                        AND rm.reservation_status IN ('CHECKED_IN', 'CONFIRMED')
                      ORDER BY CASE WHEN rm.reservation_status = 'CHECKED_IN' THEN 0 ELSE 1 END, rm.arrival_date DESC
                      LIMIT 1`,
                    [cTenantUuid, roomLookupKey],
                  );
                  if (rmRes.rows[0]?.reservation_id) return rmRes.rows[0].reservation_id;
                }
                return rawFolioId;
              });
            }
            const trxCode = String(body['trxCode'] ?? body['trx_code'] ?? body['departmentCode'] ?? 'ROOM_CHARGE');
            const rawWinNum = body['windowNumber'];
            const parsedWinNum =
              rawWinNum !== undefined && rawWinNum !== null && String(rawWinNum).trim() !== ''
                ? Number(rawWinNum)
                : undefined;
            const explicitWindowNumber =
              parsedWinNum !== undefined && Number.isInteger(parsedWinNum) && parsedWinNum >= 1 && parsedWinNum <= 8
                ? parsedWinNum
                : undefined;
            // Wave-17 Sprint 02 (O-P1-1): Never infer Konaklama Vergisi via a trxCode substring regex
            // (which falsely taxes ROOM_SERVICE, ROOM_DAMAGE, etc.). Leave `applyAccommodationTax` undefined
            // so `resolveRevenueGlAccountTx` decides authoritatively, unless a privileged finance/admin actor
            // supplies an explicit boolean override.
            const actorRoleUpper = String(proxyCtx.reqActor.role ?? '').trim().toUpperCase();
            const isPrivilegedKvOverrideActor =
              actorRoleUpper === 'SUPER_ADMIN' ||
              actorRoleUpper === 'HOTEL_GM' ||
              actorRoleUpper === 'FINANCE_CONTROLLER' ||
              actorRoleUpper === 'SYSTEM_ADMIN';
            const explicitKvOverride =
              isPrivilegedKvOverrideActor && body['applyAccommodationTax'] !== undefined && body['applyAccommodationTax'] !== null
                ? body['applyAccommodationTax'] === true || body['applyAccommodationTax'] === 'true'
                : undefined;
            const entry = await folioRepo.postFolioCharge(tenantId, {
              reservationId: resolvedResId,
              ...(explicitWindowNumber !== undefined ? { windowNumber: explicitWindowNumber } : {}),
              trxCode,
              grossAmountTry: Number(body['grossAmountTry'] ?? body['amountTry'] ?? 0),
              ...(explicitKvOverride !== undefined ? { applyAccommodationTax: explicitKvOverride } : {}),
              description: body['description'] ? String(body['description']) : null,
              referenceNo: body['referenceNo'] ? String(body['referenceNo']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, entry }));
            return;
          }
          if (req.method === 'POST' && (subpath === 'folio/payment' || subpath === 'folio/payments')) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const pTenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
            const rawTender = String(body['tenderCode'] ?? body['tender_code'] ?? body['tenderType'] ?? '').trim();
            if (!rawTender) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PAYMENT_TENDER_REQUIRED',
                  message: 'A valid payment tenderCode is required.',
                }),
              );
              return;
            }
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              pTenantUuid,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, pTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return writeCtx.actorStaffUserUuid;
              },
            );
            let resolvedResId = String(body['reservationId'] ?? body['reservation_id'] ?? '').trim();
            const rawFolioId = String(body['folioId'] ?? body['folioWindowId'] ?? '').trim();
            if (!resolvedResId && rawFolioId) {
              if (uuidRe.test(rawFolioId)) {
                const fwRes = await getSharedPostgresPoolDriver().withTenantTransaction(pTenantUuid, async (client) =>
                  client.query<{ reservation_id: string | null }>(
                    `SELECT reservation_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid LIMIT 1`,
                    [pTenantUuid, rawFolioId],
                  ),
                );
                resolvedResId = fwRes.rows[0]?.reservation_id ?? rawFolioId;
              } else {
                resolvedResId = rawFolioId;
              }
            }
            const entry = await folioRepo.postFolioPayment(tenantId, {
              reservationId: resolvedResId,
              windowNumber: Number(body['windowNumber'] ?? 1),
              tenderCode: rawTender,
              amountTry: Number(body['amountTry'] ?? body['amount_try'] ?? 0),
              postedByUserId: actorStaffUserUuid,
              description: body['description'] ? String(body['description']) : null,
              referenceNo: body['referenceNo']
                ? String(body['referenceNo'])
                : body['cariAccountCode']
                  ? String(body['cariAccountCode'])
                  : null,
            });
            const updatedBal = await folioRepo.getReservationBalanceTry(tenantId, resolvedResId).catch(() => null);
            const updatedBalStr = updatedBal !== null && Number.isFinite(Number(updatedBal)) ? Number(updatedBal).toFixed(2) : null;
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            const pmtPayloadJson = JSON.stringify({
              ok: true,
              entry,
              ...(updatedBalStr !== null ? { updatedWindowBalanceTry: updatedBalStr, balanceTry: updatedBalStr } : {}),
            });
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(pmtPayloadJson);
            return;
          }
          if (req.method === 'GET' && subpath === 'cashier/shifts') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const rawStatus = searchParams.get('status')?.trim().toUpperCase();
            const statusFilter =
              rawStatus === 'OPEN' || rawStatus === 'CLOSED' ? rawStatus : undefined;
            const businessDateFilter = searchParams.get('businessDate')?.trim() || undefined;
            const rawLimit = searchParams.get('limit');
            const parsedLimit =
              rawLimit !== null && rawLimit !== '' && Number.isFinite(Number(rawLimit))
                ? Number(rawLimit)
                : 50;
            const shifts = await folioRepo.listCashierShifts(tenantId, {
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(businessDateFilter ? { businessDate: businessDateFilter } : {}),
              limit: parsedLimit,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, shifts }));
            return;
          }
          if (req.method === 'POST' && subpath === 'cashier/shifts/open') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const cTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const profitCenterId = String(
              body['profitCenterId'] ?? body['profit_center_id'] ?? '',
            ).trim();
            if (!profitCenterId || !uuidRe.test(profitCenterId)) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'PROFIT_CENTER_REQUIRED',
                  message: 'A valid profitCenterId UUID is required.',
                }),
              );
              return;
            }
            const rawFloat = body['openingFloatTry'] ?? body['opening_float_try'];
            const openingFloatNum = Number(rawFloat);
            if (
              rawFloat === undefined ||
              rawFloat === null ||
              String(rawFloat).trim() === '' ||
              !Number.isFinite(openingFloatNum) ||
              openingFloatNum < 0
            ) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OPENING_FLOAT_INVALID',
                  message: 'openingFloatTry is required and must be >= 0.',
                }),
              );
              return;
            }
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              cTenantUuid,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, cTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                await resolveProfitCenterVknTx(client, cTenantUuid, profitCenterId);
                return writeCtx.actorStaffUserUuid;
              },
            );
            const shift = await folioRepo.openCashierShift(tenantId, {
              cashierUserId: actorStaffUserUuid,
              profitCenterId,
              openingFloatTry: openingFloatNum,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, shift }));
            return;
          }
          if (
            req.method === 'POST' &&
            subpath.startsWith('cashier/shifts/') &&
            subpath.endsWith('/close-blind')
          ) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const cTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const shiftId = subpath
              .slice('cashier/shifts/'.length, -'/close-blind'.length)
              .trim();
            if (!uuidRe.test(shiftId)) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CASHIER_SHIFT_NOT_FOUND',
                  message: 'Cashier shift not found.',
                }),
              );
              return;
            }
            const rawDeclared =
              body['blindDeclaredCashTry'] ??
              body['blind_declared_cash'] ??
              body['blindDeclaredCash'];
            const blindDeclaredNum = Number(rawDeclared);
            if (
              rawDeclared === undefined ||
              rawDeclared === null ||
              String(rawDeclared).trim() === '' ||
              !Number.isFinite(blindDeclaredNum) ||
              blindDeclaredNum < 0
            ) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'BLIND_DECLARED_CASH_REQUIRED',
                  message: 'blindDeclaredCashTry is required and must be >= 0.',
                }),
              );
              return;
            }
            const { actorStaffUserUuid, shiftRow } =
              await getSharedPostgresPoolDriver().withTenantTransaction(
                cTenantUuid,
                async (client) => {
                  const writeCtx = await resolveTenantWriteContextTx(client, cTenantUuid, {
                    staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                  });
                  const sRes = await client.query<{
                    shift_session_id: string;
                    cashier_user_id: string;
                    shift_status: string;
                  }>(
                    `SELECT shift_session_id::text, cashier_user_id::text, shift_status
                       FROM public.cashier_shift_session
                      WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid
                      LIMIT 1`,
                    [cTenantUuid, shiftId],
                  );
                  return {
                    actorStaffUserUuid: writeCtx.actorStaffUserUuid,
                    shiftRow: sRes.rows[0] ?? null,
                  };
                },
              );
            if (!shiftRow) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CASHIER_SHIFT_NOT_FOUND',
                  message: 'Cashier shift not found.',
                }),
              );
              return;
            }
            if (
              shiftRow.cashier_user_id !== actorStaffUserUuid &&
              !can(proxyCtx.reqActor, 'FIN_AUDIT_VERIFY').allowed
            ) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CASHIER_SHIFT_NOT_OWNER',
                  message:
                    'Only the shift owner or an actor with FIN_AUDIT_VERIFY can close this shift.',
                }),
              );
              return;
            }
            const rawReason = body['varianceReasonCode'] ?? body['variance_reason_code'];
            const shift = await folioRepo.closeCashierShiftBlind(tenantId, {
              shiftSessionId: shiftId,
              blindDeclaredCashTry: blindDeclaredNum,
              closedByUserId: actorStaffUserUuid,
              varianceReasonCode:
                typeof rawReason === 'string' && rawReason.trim() ? rawReason.trim() : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, shift }));
            return;
          }
          if (req.method === 'GET' && subpath === 'deposits/balances') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const rawLimit = searchParams.get('limit');
            const parsedLimit =
              rawLimit !== null && rawLimit !== '' && Number.isFinite(Number(rawLimit))
                ? Number(rawLimit)
                : 100;
            const balances = await folioRepo.listAdvanceDepositBalances(tenantId, {
              limit: parsedLimit,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, balances }));
            return;
          }
          if (req.method === 'POST' && subpath === 'deposits/advance') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const cTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const tenderCode = String(
              body['tenderCode'] ?? body['tender_code'] ?? '',
            ).trim();
            if (!tenderCode) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DEPOSIT_TENDER_REQUIRED',
                  message: 'A valid tenderCode is required.',
                }),
              );
              return;
            }
            const rawAmt = body['amountTry'] ?? body['amount_try'];
            const amountNum = Number(rawAmt);
            if (
              rawAmt === undefined ||
              rawAmt === null ||
              String(rawAmt).trim() === '' ||
              !Number.isFinite(amountNum) ||
              amountNum <= 0
            ) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'ADVANCE_DEPOSIT_AMOUNT_MUST_BE_POSITIVE',
                  message: 'amountTry must be a positive number.',
                }),
              );
              return;
            }
            const rawResId = String(
              body['reservationId'] ??
                body['reservation_id'] ??
                body['pnrCode'] ??
                body['pnr_code'] ??
                '',
            ).trim();
            const reservationId = await resolveCoreReservationUuid(rawResId);
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              cTenantUuid,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, cTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return writeCtx.actorStaffUserUuid;
              },
            );
            const result = await folioRepo.postAdvanceDeposit(tenantId, {
              reservationId,
              amountTry: amountNum,
              tenderCode,
              postedByUserId: actorStaffUserUuid,
              referenceNo:
                typeof (body['referenceNo'] ?? body['reference_no']) === 'string'
                  ? String(body['referenceNo'] ?? body['reference_no']).trim() || null
                  : null,
              description:
                typeof body['description'] === 'string'
                  ? body['description'].trim() || null
                  : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, result }));
            return;
          }
          if (req.method === 'POST' && subpath === 'deposits/apply') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const cTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const rawResId = String(
              body['reservationId'] ??
                body['reservation_id'] ??
                body['pnrCode'] ??
                body['pnr_code'] ??
                '',
            ).trim();
            const rawAmt = body['amountTry'] ?? body['amount_try'];
            const hasAmt =
              rawAmt !== undefined && rawAmt !== null && String(rawAmt).trim() !== '';
            const amountNum = hasAmt ? Number(rawAmt) : undefined;
            if (hasAmt && (!Number.isFinite(amountNum) || (amountNum ?? 0) <= 0)) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DEPOSIT_APPLICATION_AMOUNT_MUST_BE_POSITIVE',
                  message: 'amountTry must be a positive number when provided.',
                }),
              );
              return;
            }
            const reservationId = await resolveCoreReservationUuid(rawResId);
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              cTenantUuid,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, cTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return writeCtx.actorStaffUserUuid;
              },
            );
            const result = await folioRepo.applyDepositToStayFolio(tenantId, {
              reservationId,
              ...(amountNum !== undefined ? { amountTry: amountNum } : {}),
              postedByUserId: actorStaffUserUuid,
              referenceNo:
                typeof (body['referenceNo'] ?? body['reference_no']) === 'string'
                  ? String(body['referenceNo'] ?? body['reference_no']).trim() || null
                  : null,
              description:
                typeof body['description'] === 'string'
                  ? body['description'].trim() || null
                  : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, result }));
            return;
          }
          if (req.method === 'POST' && subpath === 'deposits/refund') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const cTenantUuid = uuidRe.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            const reasonCode = String(
              body['reasonCode'] ?? body['reason_code'] ?? '',
            ).trim();
            if (!reasonCode) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DEPOSIT_REFUND_REASON_REQUIRED',
                  message: 'A non-empty reasonCode is required to refund an advance deposit.',
                }),
              );
              return;
            }
            const tenderCode = String(
              body['tenderCode'] ?? body['tender_code'] ?? '',
            ).trim();
            if (!tenderCode) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DEPOSIT_TENDER_REQUIRED',
                  message: 'A valid tenderCode is required.',
                }),
              );
              return;
            }
            const rawAmt = body['amountTry'] ?? body['amount_try'];
            const amountNum = Number(rawAmt);
            if (
              rawAmt === undefined ||
              rawAmt === null ||
              String(rawAmt).trim() === '' ||
              !Number.isFinite(amountNum) ||
              amountNum <= 0
            ) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'DEPOSIT_REFUND_AMOUNT_MUST_BE_POSITIVE',
                  message: 'amountTry must be a positive number.',
                }),
              );
              return;
            }
            const rawResId = String(
              body['reservationId'] ??
                body['reservation_id'] ??
                body['pnrCode'] ??
                body['pnr_code'] ??
                '',
            ).trim();
            const reservationId = await resolveCoreReservationUuid(rawResId);
            const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(
              cTenantUuid,
              async (client) => {
                const writeCtx = await resolveTenantWriteContextTx(client, cTenantUuid, {
                  staffUserUuid: proxyCtx.reqActor.staffUserUuid,
                });
                return writeCtx.actorStaffUserUuid;
              },
            );
            const result = await folioRepo.refundAdvanceDeposit(tenantId, {
              reservationId,
              amountTry: amountNum,
              tenderCode,
              postedByUserId: actorStaffUserUuid,
              reasonCode,
              referenceNo:
                typeof (body['referenceNo'] ?? body['reference_no']) === 'string'
                  ? String(body['referenceNo'] ?? body['reference_no']).trim() || null
                  : null,
              description:
                typeof body['description'] === 'string'
                  ? body['description'].trim() || null
                  : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, result }));
            return;
          }
          if (req.method === 'POST' && subpath === 'night-audit/rollover') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const preCheck = await folioRepo.getNightAuditPreCheck(tenantId);
            const forceRollover = body['forceRollover'] === true || body['forceRollover'] === 'true' || body['forceRollover'] === 'on';
            const overrideReason = String(body['overrideReason'] ?? body['reason'] ?? '').trim();
            if (!preCheck.canRolloverCleanly && !forceRollover) {
              const blockerParts: string[] = [];
              if (preCheck.unresolvedDueIns.length > 0) {
                blockerParts.push(`${preCheck.unresolvedDueIns.length} Due-Ins`);
              }
              if (preCheck.unresolvedDueOuts.length > 0) {
                blockerParts.push(`${preCheck.unresolvedDueOuts.length} Due-Outs`);
              }
              if (preCheck.inHouseMissingRates.length > 0) {
                blockerParts.push(`${preCheck.inHouseMissingRates.length} Unposted Room Charges / Missing Rates`);
              }
              if (preCheck.openCashierShiftsCount > 0) {
                blockerParts.push(`${preCheck.openCashierShiftsCount} Open Cashier Shifts`);
              }
              if (preCheck.openPosChecksCount > 0) {
                blockerParts.push(`${preCheck.openPosChecksCount} Open POS Checks`);
              }
              if (preCheck.unbatchedEftPosCount > 0) {
                blockerParts.push(`${preCheck.unbatchedEftPosCount} Unbatched EFT-POS Batches`);
              }
              if (preCheck.unresolvedHkDiscrepanciesCount > 0) {
                blockerParts.push(`${preCheck.unresolvedHkDiscrepanciesCount} Unresolved HK Discrepancies`);
              }
              const blockerSummary =
                blockerParts.length > 0
                  ? blockerParts.join(', ')
                  : (preCheck.blockers ?? []).map((b) => b.message).join('; ');
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'NIGHT_AUDIT_PRECHECK_BLOCKED',
                  message: `Pre-audit blocked for ${preCheck.currentBusinessDate}: ${blockerSummary}. Resolve all blockers or authorize Force Rollover with Supervisor PIN.`,
                  blockers: preCheck.blockers,
                  preCheck,
                }),
              );
              return;
            }
            let rolloverActorId = proxyCtx.reqActor.id;
            if (forceRollover) {
              if (!overrideReason) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'NIGHT_AUDIT_OVERRIDE_REASON_REQUIRED',
                    message: 'Forced Night Audit rollover requires a non-empty overrideReason.',
                  }),
                );
                return;
              }
              const naTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
                ? tenantId.toLowerCase()
                : toDeterministicUuid('tenant', tenantId);
              const supervisorPin = String(body['supervisorPin'] ?? body['pinCode'] ?? '').trim();
              const supervisorActorId = String(body['supervisorActorId'] ?? proxyCtx.reqActor.id).trim();
              const pinCheck = await verifyPortalPosSupervisorPinAsync(
                getSharedPostgresPoolDriver(),
                naTenantUuid,
                supervisorPin,
                supervisorActorId,
              );
              if (!pinCheck.authorized || !pinCheck.verifiedActorId) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'SUPERVISOR_PIN_REQUIRED',
                    message: 'Forced Night Audit rollover requires live Supervisor PIN verification.',
                  }),
                );
                return;
              }
              rolloverActorId = pinCheck.verifiedActorId;
            }
            // Wave-16 Sprint 04 (O-P1-11): When running under Vercel serverless (or async=true),
            // enqueue into public.night_audit_batch_checkpoint for the dedicated background worker
            // and return 202 QUEUED with live checkpoint polling instead of blocking inside 30s limit.
            const asyncRequested =
              Boolean(process.env['VERCEL']) ||
              body['async'] === true ||
              body['async'] === 'true';
            if (asyncRequested) {
              const checkpoint = await folioRepo.enqueueNightAuditRolloverJob(tenantId);
              res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: true,
                  jobId: checkpoint.job_id,
                  status: 'QUEUED',
                  businessDate: checkpoint.business_date,
                  checkpoint,
                }),
              );
              return;
            }
            const result = await folioRepo.executeNightAuditRollover(tenantId, {
              forceRollover,
              overrideReason: overrideReason || null,
              actorUserId: rolloverActorId,
            });
            // W6-2.3: Inline Logo REST Mahsup GL push after Night Audit Rollover commits
            const logoInlineDispatch = await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(
              tenantId,
              { targetSystems: ['LOGO_REST'] },
            );
            const updatedAuditRun =
              logoInlineDispatch && logoInlineDispatch.ackConfirmed > 0
                ? { ...result.auditRun, logo_mahsup_pushed: true }
                : result.auditRun;
            await getCorePmsOpsRepo().recordAuditEvent(tenantId, {
              actorId: proxyCtx.reqActor.id,
              departmentCode: 'FIN',
              screenCode: 'PMS-10',
              actionType: 'NIGHT_AUDIT_ROLLOVER',
              aggregateType: 'NIGHT_AUDIT',
              aggregateId: result.auditRun.audit_run_id,
              diffPayload: {
                closedBusinessDate: result.closedBusinessDate,
                nextBusinessDate: result.nextBusinessDate,
                roomChargesPostedCount: result.roomChargesPostedCount,
                totalRoomRevenuePostedTry: result.totalRoomRevenuePostedTry,
              },
            }).catch(() => {});
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result, auditRun: updatedAuditRun }));
            return;
          }
          if (req.method === 'GET' && subpath === 'night-audit/pre-check') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const preCheck = await folioRepo.getNightAuditPreCheck(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, preCheck }));
            return;
          }
          if (req.method === 'GET' && subpath === 'night-audit/status') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const requestedDate = url.searchParams.get('businessDate') ?? null;
            const checkpoint = await folioRepo.getNightAuditBatchCheckpoint(tenantId, requestedDate);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, checkpoint }));
            return;
          }
          if (req.method === 'POST' && subpath === 'night-audit/set-business-date') {
            const targetDateStr = String(body['businessDate'] ?? '').trim();
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';

            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'night-audit:set-business-date',
              requestFingerprint: `${tenantId}|${targetDateStr}`,
              requiredActionKeys: ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }

            const folioRepo = getCoreFolioNightAuditRepo();
            try {
              const nextDate = await folioRepo.setBusinessDate(tenantId, targetDateStr, {
                makerActorId: proxyCtx.reqActor.id,
                makerUserUuid: proxyCtx.reqActor.staffUserUuid,
                approverActorId: mcResult.approverActorId,
                approverUserUuid: mcResult.approverStaffUuid,
              });
              await refreshLivePgSnapshot(tenantId, true, 'core-pms');
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, businessDate: nextDate, approverActorId: mcResult.approverActorId }));
              return;
            } catch (bdErr) {
              const msg = bdErr instanceof Error ? bdErr.message : String(bdErr);
              if (
                msg.includes('INVALID_BUSINESS_DATE_TRANSITION') ||
                msg.includes('INVALID_BUSINESS_DATE_FORMAT')
              ) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: msg.includes('INVALID_BUSINESS_DATE_FORMAT')
                      ? 'INVALID_BUSINESS_DATE_FORMAT'
                      : 'INVALID_BUSINESS_DATE_TRANSITION',
                    message: msg,
                  }),
                );
                return;
              }
              throw bdErr;
            }
          }
          if (req.method === 'POST' && subpath.startsWith('folio/entries/') && subpath.endsWith('/reverse')) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const entryId = decodeURIComponent(subpath.slice('folio/entries/'.length, -'/reverse'.length));
            const revTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);

            // Sprint 01 Step 1.5 + Wave-4 Sprint 02 — Validate Supervisor Actor ID / PIN / Badge before reverseFolioEntry
            const supervisorPin = String(body['supervisorPin'] ?? body['pinCode'] ?? '').trim();
            const badgeUidHex = String(body['badgeUidHex'] ?? '').trim();
            const rawSupActorInput = String(body['supervisorActorId'] ?? '').trim();
            let supervisorActorId = rawSupActorInput || proxyCtx.reqActor.id;

            let actorOverrideCap = 0;
            let entryGrossTry = 0;
            try {
              const checkRes = await getSharedPostgresPoolDriver().withTenantTransaction(revTenantUuid, async (client) => {
                const [uRes, eRes] = await Promise.all([
                  client.query<{ supervisor_override_cap: string }>(
                    `SELECT COALESCE(supervisor_override_cap, 0)::numeric(18,2)::text AS supervisor_override_cap
                     FROM public.iam_staff_user
                     WHERE tenant_id = $1::uuid AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
                     LIMIT 1`,
                    [revTenantUuid, proxyCtx.reqActor.id],
                  ),
                  client.query<{ gross_amount_try: string }>(
                    `SELECT COALESCE(gross_amount_try, 0)::numeric(18,2)::text AS gross_amount_try
                     FROM public.folio_ledger_entry
                     WHERE tenant_id = $1::uuid AND entry_id = $2::uuid
                     LIMIT 1`,
                    [revTenantUuid, entryId],
                  ),
                ]);
                return {
                  cap: Number(uRes.rows[0]?.supervisor_override_cap ?? '0'),
                  gross: Number(eRes.rows[0]?.gross_amount_try ?? '0'),
                };
              });
              actorOverrideCap = checkRes.cap;
              entryGrossTry = checkRes.gross;
            } catch {
              actorOverrideCap = 0;
            }

            let verifiedSupervisorId = proxyCtx.reqActor.id;
            const needsSupAuth =
              actorOverrideCap <= 0 ||
              entryGrossTry > actorOverrideCap ||
              Boolean(supervisorPin || badgeUidHex || rawSupActorInput);
            if (needsSupAuth) {
              if (!supervisorPin && !badgeUidHex) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'SUPERVISOR_PIN_REQUIRED',
                    message: `Supervisor PIN or RFID badge override is required to reverse entry (${entryGrossTry.toFixed(2)} TRY > cap ${actorOverrideCap.toFixed(2)} TRY).`,
                  }),
                );
                return;
              }
              // Resolve badgeUidHex to username when supervisorActorId was omitted (strictly within session tenant)
              if (!rawSupActorInput && badgeUidHex) {
                try {
                  const badgeRes = await getSharedPostgresPoolDriver().withTenantTransaction(revTenantUuid, async (client) =>
                    client.query<{ username: string }>(
                      `SELECT username FROM public.iam_staff_user
                        WHERE tenant_id = $1::uuid AND LOWER(rfid_badge_uid_hex) = LOWER($2)
                        LIMIT 1`,
                      [revTenantUuid, badgeUidHex],
                    ),
                  );
                  if (badgeRes.rows[0]?.username) {
                    supervisorActorId = badgeRes.rows[0].username;
                  }
                } catch {
                  // fail closed in verifyStaffBadgeSwitchAsync
                }
              }
              if (!getStaffDirectoryMember(supervisorActorId)) {
                try {
                  await getSharedPostgresPoolDriver().withTenantTransaction(revTenantUuid, async (client) => {
                    await loadStaffDirectoryFromPostgres(client, revTenantUuid);
                  });
                } catch {
                  // fail closed in verifyStaffBadgeSwitchAsync
                }
              }
              const revHmacSecret = resolvePortalHmacSecret();
              if (!revHmacSecret) {
                res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: false, error: 'SESSION_HMAC_SECRET_NOT_CONFIGURED' }));
                return;
              }
              const supAuth = await verifyStaffBadgeSwitchAsync(
                {
                  actorId: supervisorActorId,
                  tenantUuid: revTenantUuid,
                  pinCode: supervisorPin,
                  ...(badgeUidHex ? { badgeUidHex } : {}),
                  stationId: 'PMS-05-FOLIO-REVERSE',
                },
                revHmacSecret,
              );
              if (!supAuth.authenticated || !supAuth.staffMember) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'SUPERVISOR_PIN_INVALID',
                    reason: supAuth.reason ?? 'INVALID_SUPERVISOR_CREDENTIALS',
                  }),
                );
                return;
              }
              // Verify the authenticated supervisor actually holds supervisor override authority
              let supCap = 0;
              try {
                const sCapRes = await getSharedPostgresPoolDriver().withTenantTransaction(revTenantUuid, async (client) =>
                  client.query<{ supervisor_override_cap: string }>(
                    `SELECT COALESCE(supervisor_override_cap, 0)::numeric(18,2)::text AS supervisor_override_cap
                       FROM public.iam_staff_user
                      WHERE tenant_id = $1::uuid
                        AND (LOWER(username) = LOWER($2) OR user_id::text = $2)
                      LIMIT 1`,
                    [revTenantUuid, supAuth.staffMember!.actorId],
                  ),
                );
                if (sCapRes.rows[0]) {
                  supCap = Number(sCapRes.rows[0].supervisor_override_cap ?? '0');
                }
              } catch {
                supCap = Number(supAuth.staffMember.maxApprovalLimitTry ?? '0');
              }
              const supTier = resolveRolePrivilegeTier(supAuth.staffMember.roleCode);
              const isSupervisorRole = supTier >= 20;
              if (!isSupervisorRole && supCap <= 0) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'SUPERVISOR_ROLE_REQUIRED',
                    message: `Authenticated user ${supAuth.staffMember.actorId} (${supAuth.staffMember.roleCode}) does not have supervisor override authority.`,
                  }),
                );
                return;
              }
              if (supCap > 0 && entryGrossTry > supCap) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'SUPERVISOR_OVERRIDE_CAP_EXCEEDED',
                    message: `Entry ${entryGrossTry.toFixed(2)} TRY exceeds supervisor ${supAuth.staffMember.actorId} override cap (${supCap.toFixed(2)} TRY).`,
                  }),
                );
                return;
              }
              verifiedSupervisorId = supAuth.staffMember.actorId;
            }

            const rawAllowance =
              body['allowanceAmountTry'] !== undefined
                ? (body['allowanceAmountTry'] as number | string)
                : String(body['operation'] ?? '').toUpperCase() === 'PARTIAL_REBATE' && body['rebateAmountTry'] !== undefined
                  ? (body['rebateAmountTry'] as number | string)
                  : null;
            const result = await folioRepo.reverseFolioEntry(tenantId, entryId, {
              reasonCode: typeof body['reasonCode'] === 'string' ? body['reasonCode'] : null,
              allowanceAmountTry: rawAllowance,
            });
            await getCorePmsOpsRepo().recordAuditEvent(tenantId, {
              actorId: proxyCtx.reqActor.id,
              departmentCode: 'FIN',
              screenCode: 'PMS-05',
              actionType: 'FOLIO_ENTRY_REVERSED',
              aggregateType: 'FOLIO_LEDGER',
              aggregateId: entryId,
              diffPayload: {
                reversalBatchId: result.reversalBatchId,
                revenueGlAccountCode: result.revenueGlAccountCode,
                authorizedBySupervisorId: verifiedSupervisorId,
              },
            }).catch(() => {});
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result, authorizedBySupervisorId: verifiedSupervisorId }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('folio/entries/') && subpath.endsWith('/transfer')) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const entryId = decodeURIComponent(subpath.slice('folio/entries/'.length, -'/transfer'.length));
            const targetWin = Number(body['targetWindowNumber'] ?? body['targetWindow'] ?? 2);
            const rawSplitAmount =
              body['splitAmountTry'] !== undefined && String(body['splitAmountTry']).trim() !== ''
                ? String(body['splitAmountTry']).trim()
                : undefined;
            const rawAmountTry =
              rawSplitAmount !== undefined
                ? rawSplitAmount
                : body['amountTry'] !== undefined && body['amountTry'] !== ''
                  ? (body['amountTry'] as number | string)
                  : body['transferredAmountTry'] !== undefined && body['transferredAmountTry'] !== ''
                    ? (body['transferredAmountTry'] as number | string)
                    : undefined;
            const explicitMode = body['operationMode'] ? String(body['operationMode']).trim() : '';
            const resolvedOpMode = explicitMode || (rawSplitAmount !== undefined ? 'SPLIT_AMOUNT' : undefined);
            const result = await folioRepo.transferFolioEntryToWindow(tenantId, entryId, targetWin, {
              operationMode: resolvedOpMode,
              splitPercent:
                body['splitPercent'] !== undefined && body['splitPercent'] !== ''
                  ? (body['splitPercent'] as number | string)
                  : undefined,
              amountTry: rawAmountTry,
              reason: body['reason'] ? String(body['reason']) : undefined,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('folio/') && subpath.endsWith('/issue-invoice')) {
            const resId = decodeURIComponent(subpath.slice('folio/'.length, -'/issue-invoice'.length));
            const opsRepo = getCorePmsOpsRepo();
            const docType = String(body['documentType'] ?? 'E_ARSIV').toUpperCase() as 'E_ARSIV' | 'E_FATURA' | 'PROFORMA';
            const invoice = await opsRepo.issueFolioInvoice(tenantId, {
              reservationId: resId,
              windowNumber: Number(body['windowNumber'] ?? 1),
              documentType: docType,
            });
            await opsRepo.recordAuditEvent(tenantId, {
              actorId: proxyCtx.reqActor.id,
              departmentCode: 'FIN',
              screenCode: 'PMS-05',
              actionType: 'FOLIO_INVOICE_ISSUED',
              aggregateType: 'E_DOCUMENT_INVOICE',
              aggregateId: invoice.invoice_id,
              diffPayload: { reservationId: resId, invoiceNo: invoice.gib_invoice_number, docType },
            }).catch(() => {});
            if (docType !== 'PROFORMA') {
              await getExternalIntegrationHubRepo().dispatchCriticalStatutoryOutboxIfConfigured(tenantId, {
                targetSystems: ['LOGO_SALES_INVOICE'],
              });
            }
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, invoice }));
            return;
          }
          if (req.method === 'GET' && subpath === 'audit-events') {
            const rows = await getCorePmsOpsRepo().listAuditEvents(tenantId, 100);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          if (req.method === 'GET' && subpath === 'messages/outbox') {
            const rows = await getCorePmsOpsRepo().listOutboundMessages(tenantId, 100);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          if (req.method === 'POST' && subpath === 'messages/outbox/dispatch') {
            const webhookEndpoint = (
              process.env['PANOPTESH_OUTBOX_WEBHOOK_URL'] ||
              process.env['OUTBOX_WEBHOOK_URL'] ||
              process.env['MESSAGE_TRANSPORT_WEBHOOK_URL'] ||
              ''
            ).trim();
            const webhookBearerToken = (
              process.env['PANOPTESH_OUTBOX_WEBHOOK_TOKEN'] ||
              process.env['OUTBOX_WEBHOOK_TOKEN'] ||
              ''
            ).trim();
            const httpTransport = webhookEndpoint
              ? {
                  async send(msg: {
                    readonly messageId: string;
                    readonly channelType: string;
                    readonly recipientEmail: string | null;
                    readonly recipientPhone: string | null;
                    readonly subject: string;
                    readonly body: string;
                  }) {
                    try {
                      const resp = await fetch(webhookEndpoint, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          ...(webhookBearerToken
                            ? { Authorization: `Bearer ${webhookBearerToken}` }
                            : {}),
                        },
                        body: JSON.stringify({ tenantId, ...msg }),
                      });
                      if (!resp.ok) {
                        return { ok: false, error: `HTTP_${resp.status}` };
                      }
                      const respBody = (await resp.json().catch(() => ({}))) as {
                        providerRef?: string;
                        id?: string;
                      };
                      return {
                        ok: true,
                        providerRef: respBody.providerRef ?? respBody.id ?? msg.messageId,
                      };
                    } catch (err) {
                      const safe = toClientSafeError(err, 'OUTBOX_HTTP_TRANSPORT_ERROR');
                      if (safe.internal) console.error('[/api/core-pms/outbox-dispatch:http]', err);
                      return {
                        ok: false,
                        error: safe.code,
                      };
                    }
                  },
                }
              : undefined;
            const summary = await getExternalIntegrationHubRepo().dispatchPendingOutboxBatch(
              tenantId,
              httpTransport,
            );
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                ...summary,
                transportMode: httpTransport ? 'HTTP_WEBHOOK' : 'PENDING_EXTERNAL_TRANSPORT',
              }),
            );
            return;
          }
          if (req.method === 'GET' && subpath === 'integrations/credentials') {
            const rows = await getExternalIntegrationHubRepo().listMaskedCredentials(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          if (req.method === 'POST' && subpath === 'integrations/credentials') {
            const integrationCode = String(body['integrationCode'] ?? body['integration_code'] ?? '').trim();
            const rawEndpointUrl = body['endpointUrl'] ? String(body['endpointUrl']).trim() : null;
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';
            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'integration:credential-upsert',
              requestFingerprint: `${tenantId}|${integrationCode}|${rawEndpointUrl ?? ''}`,
              requiredActionKeys: ['INTEGRATION_CREDENTIAL_ADMIN'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
            if (rawEndpointUrl) {
              await assertSafeOutboundHttpUrlWithDnsAsync(rawEndpointUrl);
            }
            const rawMeta =
              (body['metadata'] && typeof body['metadata'] === 'object' ? (body['metadata'] as Record<string, unknown>) : undefined) ??
              (body['metadataJsonb'] && typeof body['metadataJsonb'] === 'object' ? (body['metadataJsonb'] as Record<string, unknown>) : undefined);
            const cred = await getExternalIntegrationHubRepo().upsertEncryptedCredential(
              tenantId,
              {
                integrationCode,
                providerName: String(body['providerName'] ?? body['provider_name'] ?? ''),
                environmentMode: String(body['environmentMode'] ?? 'SANDBOX').toUpperCase() as 'SANDBOX' | 'PRODUCTION',
                endpointUrl: rawEndpointUrl,
                accountOrMerchantId: body['accountOrMerchantId'] ? String(body['accountOrMerchantId']) : null,
                secretPlaintext: body['secretPlaintext'] ? String(body['secretPlaintext']) : null,
                ...(rawMeta !== undefined ? { metadata: rawMeta } : {}),
                connectionStatus: body['connectionStatus']
                  ? (String(body['connectionStatus']).toUpperCase() as 'UNCONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'ERROR')
                  : undefined,
              },
              {
                actorUserUuid: proxyCtx.reqActor.staffUserUuid,
                actorId: proxyCtx.reqActor.id,
                approverUserUuid: mcResult.approverStaffUuid,
                approverActorId: mcResult.approverActorId,
                reasonCode: 'CREDENTIAL_UPSERT',
              },
            );
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, credential: cred, approverActorId: mcResult.approverActorId }));
            return;
          }
          if (req.method === 'GET' && subpath.startsWith('reservations/') && subpath.endsWith('/reg-card')) {
            const resId = decodeURIComponent(subpath.slice('reservations/'.length, -'/reg-card'.length));
            const reg = await getExternalIntegrationHubRepo().getRegistrationCardData(tenantId, resId);
            const propLine = [reg.propertyAddress, reg.city, reg.phone, reg.email].filter(Boolean).join(' · ');
            const regHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Registration Card ${escapePortalHtml(reg.pnrCode)}</title><style>body{font-family:system-ui,sans-serif;padding:32px;max-width:780px;margin:auto;color:#0f172a}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0;padding:16px;border:1px solid #cbd5e1;border-radius:8px}.sig{margin-top:40px;display:flex;justify-content:space-between}.sig div{width:44%;border-top:1px solid #334155;padding-top:6px;font-size:12px}</style></head><body><h1>${escapePortalHtml(reg.campusName)} — Guest Registration Card</h1>${propLine ? `<p style="margin-top:-8px;color:#475569;font-size:12px">${escapePortalHtml(propLine)}</p>` : ''}<div class="grid"><div><strong>PNR:</strong> ${escapePortalHtml(reg.pnrCode)}</div><div><strong>Room:</strong> ${reg.blockName ? `${escapePortalHtml(reg.blockName)} · ` : ''}${escapePortalHtml(reg.unitNumber || 'UNASSIGNED')}</div><div><strong>Guest Name:</strong> ${escapePortalHtml(reg.guestFirstName)} ${escapePortalHtml(reg.guestLastName)}</div><div><strong>Citizenship / ID:</strong> ${escapePortalHtml(reg.citizenshipCountry)} · ${escapePortalHtml(reg.tcknOrPassport || 'PENDING')}</div><div><strong>Birth Date:</strong> ${escapePortalHtml(reg.birthDate || '—')}</div><div><strong>Phone / Email:</strong> ${escapePortalHtml(reg.mobilePhone || '—')} / ${escapePortalHtml(reg.guestEmail || '—')}</div><div><strong>Arrival / Departure:</strong> ${escapePortalHtml(reg.arrivalDate)} → ${escapePortalHtml(reg.departureDate)}</div><div><strong>Guests / Board:</strong> ${escapePortalHtml(reg.adultCount)}A / ${escapePortalHtml(reg.childCount)}C · ${escapePortalHtml(reg.boardBasisCode)}</div><div><strong>Agreed Total:</strong> ${escapePortalHtml(reg.agreedTotalTry)} TRY</div><div><strong>Guarantee:</strong> ${escapePortalHtml(reg.paymentGuaranteeMethod)}</div><div><strong>Check-In / Out Policy:</strong> ${escapePortalHtml(reg.defaultCheckinTime)} / ${escapePortalHtml(reg.defaultCheckoutTime)}</div><div><strong>Special Requests:</strong> ${escapePortalHtml(reg.specialRequests || '—')}</div></div><p style="font-size:11px;color:#475569"><strong>KVKK &amp; 1774 Identity Reporting Notice:</strong> Guest identity information is processed in compliance with Law No. 6698 (KVKK) and reported to Emniyet / Jandarma KBS pursuant to Law No. 1774.</p><div class="sig"><div>Guest Signature</div><div>Front Desk Representative</div></div><p style="margin-top:24px"><button onclick="window.print()">Print / Save Registration Card</button></p></body></html>`;
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(regHtml);
            return;
          }
          if (req.method === 'GET' && subpath.startsWith('reservations/') && subpath.endsWith('/kbs-xml')) {
            const resId = decodeURIComponent(subpath.slice('reservations/'.length, -'/kbs-xml'.length));
            const xml = await getExternalIntegrationHubRepo().buildKbsXmlPreview(tenantId, resId);
            res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
            res.end(xml);
            return;
          }
          if (req.method === 'POST' && subpath === 'attachments/upload') {
            const saved = await getExternalIntegrationHubRepo().uploadGuestAttachment(tenantId, {
              reservationId: body['reservationId'] ? String(body['reservationId']) : null,
              profileId: body['profileId'] ? String(body['profileId']) : null,
              documentType: body['documentType'] ? String(body['documentType']) : 'PASSPORT_SCAN',
              fileName: String(body['fileName'] ?? 'document.pdf'),
              mimeType: body['mimeType'] ? String(body['mimeType']) : 'application/pdf',
              contentBase64: String(body['contentBase64'] ?? ''),
              signedByGuest: body['signedByGuest'] === true || body['signedByGuest'] === 'true',
            });
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, attachment: saved }));
            return;
          }
          if (req.method === 'GET' && subpath.startsWith('attachments/') && subpath.endsWith('/download')) {
            const attId = decodeURIComponent(subpath.slice('attachments/'.length, -'/download'.length));
            const fileData = await getExternalIntegrationHubRepo().readGuestAttachmentBinary(tenantId, attId);
            res.writeHead(200, {
              'Content-Type': fileData.mimeType,
              'Content-Disposition': `inline; filename="${fileData.fileName}"`,
            });
            res.end(fileData.buffer);
            return;
          }
          if (req.method === 'GET' && subpath.startsWith('invoices/') && subpath.endsWith('/ubl-xml')) {
            const invId = decodeURIComponent(subpath.slice('invoices/'.length, -'/ubl-xml'.length));
            const xml = await getExternalIntegrationHubRepo().buildGibUblTrXmlPreview(tenantId, invId);
            res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
            res.end(xml);
            return;
          }
          if (req.method === 'GET' && subpath === 'e-documents') {
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FIN_AUDIT_VERIFY'])) return;
            const logoSyncStatus = parsedUrl.searchParams.get('logoSyncStatus')?.trim() || undefined;
            const documents = await getExternalIntegrationHubRepo().listLogoDocuments(
              tenantId,
              logoSyncStatus,
            );
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, documents }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('e-documents/') && subpath.endsWith('/logo-status')) {
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FIN_AUDIT_VERIFY'])) return;
            const invoiceId = decodeURIComponent(
              subpath.slice('e-documents/'.length, -'/logo-status'.length),
            ).trim();
            try {
              const updated = await getExternalIntegrationHubRepo().recordLogoDocumentStatus(
                tenantId,
                invoiceId,
                {
                  status: String(body['status'] ?? '').trim().toUpperCase() as 'ISSUED' | 'REJECTED',
                  gibInvoiceNumber:
                    typeof body['gibInvoiceNumber'] === 'string' ? body['gibInvoiceNumber'] : undefined,
                  gibEttnUuid:
                    typeof body['gibEttnUuid'] === 'string' ? body['gibEttnUuid'] : undefined,
                  evidenceRef: String(body['evidenceRef'] ?? ''),
                  actorId: proxyCtx.reqActor.id,
                },
              );
              await refreshLivePgSnapshot(tenantId, true);
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, document: updated }));
            } catch (docErr: unknown) {
              const statusCode = (docErr as { statusCode?: number })?.statusCode ?? 422;
              const safe = toClientSafeError(docErr, 'LOGO_DOCUMENT_STATUS_ERROR');
              if (safe.internal) console.error('[/api/core-pms/e-documents/:invoiceId/logo-status]', docErr);
              res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            }
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('e-documents/') && subpath.endsWith('/requeue')) {
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FIN_AUDIT_VERIFY'])) return;
            const invoiceId = decodeURIComponent(
              subpath.slice('e-documents/'.length, -'/requeue'.length),
            ).trim();
            try {
              const requeued = await getExternalIntegrationHubRepo().requeueLogoDocument(
                tenantId,
                invoiceId,
                proxyCtx.reqActor.id,
              );
              await refreshLivePgSnapshot(tenantId, true);
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, ...requeued }));
            } catch (docErr: unknown) {
              const statusCode = (docErr as { statusCode?: number })?.statusCode ?? 422;
              const safe = toClientSafeError(docErr, 'LOGO_DOCUMENT_REQUEUE_ERROR');
              if (safe.internal) console.error('[/api/core-pms/e-documents/:invoiceId/requeue]', docErr);
              res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            }
            return;
          }
          if (req.method === 'GET' && subpath === 'integrations/outbox/status') {
            const hub = getExternalIntegrationHubRepo();
            const [summary, items] = await Promise.all([
              hub.getOutboxQueueSummary(tenantId),
              hub.listOutboxItems(tenantId, { limit: 50 }),
            ]);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, summary, items }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('integrations/outbox/') && subpath.endsWith('/resolve')) {
            if (!enforcePortalAbacAny(res, proxyCtx.reqActor, ['FIN_AUDIT_VERIFY'])) return;
            const outboxId = decodeURIComponent(
              subpath.slice('integrations/outbox/'.length, -'/resolve'.length),
            ).trim();
            try {
              const resolved = await getExternalIntegrationHubRepo().resolveOutboxFinalStatus(
                tenantId,
                outboxId,
                {
                  resolution: String(body['resolution'] ?? '').trim().toUpperCase() as
                    | 'CONFIRMED_FINAL'
                    | 'REQUEUE',
                  evidenceRef: String(body['evidenceRef'] ?? ''),
                  actorId: proxyCtx.reqActor.id,
                },
              );
              await refreshLivePgSnapshot(tenantId, true);
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, item: resolved }));
            } catch (resolveErr: unknown) {
              const statusCode = (resolveErr as { statusCode?: number })?.statusCode ?? 422;
              const safe = toClientSafeError(resolveErr, 'OUTBOX_RESOLVE_ERROR');
              if (safe.internal) console.error('[/api/core-pms/integrations/outbox/:outboxId/resolve]', resolveErr);
              res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            }
            return;
          }
          if (req.method === 'POST' && subpath === 'integrations/outbox/dispatch') {
            const serverSandboxMode =
              process.env['PANOPTES_INTEGRATION_SANDBOX_MODE']?.trim().toLowerCase() === 'true';
            if (serverSandboxMode && process.env['NODE_ENV']?.trim().toLowerCase() === 'production') {
              res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INTEGRATION_SANDBOX_FORBIDDEN_IN_PRODUCTION',
                  message: 'PANOPTES_INTEGRATION_SANDBOX_MODE cannot be enabled when NODE_ENV=production.',
                }),
              );
              return;
            }
            const result = await getExternalIntegrationHubRepo().dispatchStatutoryOutboxBatch(
              tenantId,
              { sandboxMode: serverSandboxMode, deadlineAtMs: Date.now() + 20_000 },
            );
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          }
          if (req.method === 'GET' && subpath === 'integrations/gib/xml-preview') {
            const invId = parsedUrl.searchParams.get('invoiceId')?.trim() ?? '';
            if (!invId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_INVOICE_ID' }));
              return;
            }
            const xml = await getExternalIntegrationHubRepo().buildGibUblTrXmlPreview(tenantId, invId);
            res.writeHead(200, {
              'Content-Type': 'application/xml; charset=utf-8',
              'Content-Disposition': `inline; filename="gib-ubl-tr-${invId.slice(0, 8)}.xml"`,
            });
            res.end(xml);
            return;
          }
          if (req.method === 'POST' && subpath === 'wms/blind-receive-and-create-lot') {
            const skuId = String(body['skuId'] ?? '').trim();
            const depotCode = String(body['depotCode'] ?? 'MAIN_KITCHEN').trim().toUpperCase().slice(0, 32);
            const poId = String(body['poId'] ?? body['po_id'] ?? '').trim();
            const poExpectedQty = Number(body['poExpectedQty'] ?? 0);
            const actualReceivedQty = Number(body['actualReceivedQty'] ?? 0);
            const unitCostTry = Number(body['unitCostTry'] ?? 0);
            const expiryDateSkt = String(body['expiryDateSkt'] ?? '').trim();
            const measuredTempCelsius = Number(body['measuredTempCelsius'] ?? 0);
            const temperatureRegimeRaw = String(body['temperatureRegime'] ?? 'CHILLED_0_4C').trim().toUpperCase();
            if (
              !skuId ||
              !/^\d{4}-\d{2}-\d{2}$/.test(expiryDateSkt) ||
              !Number.isFinite(actualReceivedQty) ||
              actualReceivedQty <= 0 ||
              !Number.isFinite(unitCostTry) ||
              unitCostTry < 0
            ) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_WMS_RECEIVING_INPUT' }));
              return;
            }
            const varianceQty = Number((actualReceivedQty - poExpectedQty).toFixed(3));
            const variancePct =
              poExpectedQty > 0 ? Number(((varianceQty / poExpectedQty) * 100).toFixed(2)) : 0;
            const isChilledRegime = temperatureRegimeRaw !== 'AMBIENT' && temperatureRegimeRaw !== 'DRY';
            const coldChainCompliant =
              body['coldChainCompliant'] === false
                ? false
                : isChilledRegime
                  ? Number.isFinite(measuredTempCelsius) && measuredTempCelsius <= 4.0
                  : true;
            const wmsTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId
              : toDeterministicUuid('tenant', tenantId);
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (poId && !uuidRe.test(poId)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_PO_ID_FORMAT' }));
              return;
            }
            const receiveOutcome = await getSharedPostgresPoolDriver().withTenantTransaction(
              wmsTenantUuid,
              async (client) => {
                const bdRes = await client.query<{ bd: string }>(
                  `SELECT COALESCE(
                            (SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD')
                               FROM public.resort_tenant_campus
                              WHERE tenant_id = $1::uuid
                              LIMIT 1),
                            TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD')
                          ) AS bd`,
                  [wmsTenantUuid],
                );
                const businessDate = bdRes.rows[0]!.bd;
                const isExpiredSkt = expiryDateSkt <= businessDate;
                if (!coldChainCompliant || isExpiredSkt) {
                  const reasons: string[] = [];
                  if (!coldChainCompliant) {
                    reasons.push(`COLD_CHAIN_BREACH(${measuredTempCelsius}C > 4.0C)`);
                  }
                  if (isExpiredSkt) {
                    reasons.push(`EXPIRED_SKT(${expiryDateSkt} <= ${businessDate})`);
                  }
                  return {
                    quarantined: true as const,
                    businessDate,
                    quarantineReason: reasons.join('; '),
                  };
                }

                if (poId) {
                  const poRes = await client.query<{ po_id: string }>(
                    `SELECT po_id::text FROM public.wms_purchase_order
                      WHERE tenant_id = $1::uuid AND po_id = $2::uuid
                      LIMIT 1`,
                    [wmsTenantUuid, poId],
                  );
                  if (!poRes.rows[0]?.po_id) {
                    return {
                      quarantined: false as const,
                      poNotFound: true as const,
                    };
                  }
                }

                const skuRes = await client.query<{ moving_weighted_avg_try: string }>(
                  `SELECT moving_weighted_avg_try::text
                     FROM public.wms_sku_master
                    WHERE tenant_id = $1::uuid AND sku_id = $2::uuid
                    FOR UPDATE`,
                  [wmsTenantUuid, skuId],
                );
                if (!skuRes.rows[0]) {
                  return {
                    quarantined: false as const,
                    skuNotFound: true as const,
                  };
                }
                const existingMwac = new Decimal(skuRes.rows[0].moving_weighted_avg_try || '0');
                const qtyRes = await client.query<{ total_qty: string }>(
                  `SELECT COALESCE(SUM(qty_on_hand_stock_uom), 0)::text AS total_qty
                     FROM public.wms_depot_physical_lot
                    WHERE tenant_id = $1::uuid AND sku_id = $2::uuid AND qty_on_hand_stock_uom > 0`,
                  [wmsTenantUuid, skuId],
                );
                const existingQty = new Decimal(qtyRes.rows[0]?.total_qty ?? '0');
                const recvQtyDec = new Decimal(actualReceivedQty.toFixed(4));
                const unitCostDec = new Decimal(Math.max(0, unitCostTry).toFixed(4));
                const newTotalQty = existingQty.plus(recvQtyDec);
                const newMwac = newTotalQty.gt(0)
                  ? existingQty
                      .mul(existingMwac)
                      .plus(recvQtyDec.mul(unitCostDec))
                      .div(newTotalQty)
                      .toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
                  : unitCostDec;

                const depRes = await client.query<{ depot_id: string }>(
                  `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr, temperature_regime)
                   VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4)
                   ON CONFLICT (tenant_id, depot_code) DO UPDATE SET depot_name_tr = EXCLUDED.depot_name_tr
                   RETURNING depot_id::text`,
                  [
                    wmsTenantUuid,
                    depotCode,
                    depotCode,
                    isChilledRegime ? 'CHILLED_0_4C' : 'AMBIENT',
                  ],
                );
                const depotId = depRes.rows[0]!.depot_id;
                const lotId = crypto.randomUUID();
                const ins = await client.query<{
                  lot_id: string;
                  depot_id: string;
                  qty_on_hand_stock_uom: string;
                  expiry_date_skt: string;
                }>(
                  `INSERT INTO public.wms_depot_physical_lot (
                     lot_id, tenant_id, depot_id, sku_id, lot_allergen_mask,
                     received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost
                   ) VALUES (
                     $1::uuid, $2::uuid, $3::uuid, $4::uuid, 0,
                     $5::date, $6::date, $7::numeric, $8::numeric
                   )
                   RETURNING lot_id::text, depot_id::text, qty_on_hand_stock_uom::text, TO_CHAR(expiry_date_skt, 'YYYY-MM-DD') AS expiry_date_skt`,
                  [
                    lotId,
                    wmsTenantUuid,
                    depotId,
                    skuId,
                    businessDate,
                    expiryDateSkt,
                    actualReceivedQty.toFixed(3),
                    Math.max(0, unitCostTry).toFixed(4),
                  ],
                );
                await client.query(
                  `UPDATE public.wms_sku_master
                      SET moving_weighted_avg_try = $3::numeric
                    WHERE tenant_id = $1::uuid AND sku_id = $2::uuid`,
                  [wmsTenantUuid, skuId, newMwac.toFixed(4)],
                );
                return {
                  quarantined: false as const,
                  createdLot: ins.rows[0]!,
                  movingWeightedAvgTry: newMwac.toFixed(4),
                };
              },
            );
            if (receiveOutcome.quarantined) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'WMS_COLD_CHAIN_OR_SKT_QUARANTINE',
                  message: `Delivery rejected to quarantine: ${receiveOutcome.quarantineReason}. No usable stock lot created.`,
                  quarantineReason: receiveOutcome.quarantineReason,
                  coldChainCompliant,
                  measuredTempCelsius,
                  expiryDateSkt,
                  businessDate: receiveOutcome.businessDate,
                }),
              );
              return;
            }
            if ('poNotFound' in receiveOutcome && receiveOutcome.poNotFound) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'WMS_PURCHASE_ORDER_NOT_FOUND', poId }));
              return;
            }
            if ('skuNotFound' in receiveOutcome && receiveOutcome.skuNotFound) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'WMS_SKU_NOT_FOUND', skuId }));
              return;
            }
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                lot: receiveOutcome.createdLot,
                movingWeightedAvgTry: receiveOutcome.movingWeightedAvgTry,
                poId: poId || null,
                poVarianceQty: varianceQty,
                poVariancePct: variancePct,
                coldChainCompliant,
              }),
            );
            return;
          }
          if (req.method === 'POST' && subpath === 'timeshare/trigger-cayma-clawback') {
            const tsContractId = String(body['tsContractId'] ?? '').trim();
            if (!tsContractId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_TS_CONTRACT_ID' }));
              return;
            }
            const terminationMode =
              body['terminationMode'] === 'CONTRACTUAL_PENALTY'
                ? ('CONTRACTUAL_PENALTY' as const)
                : ('STATUTORY_14D_PENALTY_FREE' as const);
            const supervisorApproved = body['supervisorApproved'] === true;
            const supervisorUserId =
              typeof body['supervisorUserId'] === 'string' && body['supervisorUserId'].trim().length > 0
                ? body['supervisorUserId'].trim()
                : supervisorApproved
                  ? proxyCtx.reqActor.staffUserUuid ??
                    (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(proxyCtx.reqActor.id)
                      ? proxyCtx.reqActor.id
                      : undefined)
                  : undefined;
            const penaltyAmountTry =
              typeof body['penaltyAmountTry'] === 'string' || typeof body['penaltyAmountTry'] === 'number'
                ? body['penaltyAmountTry']
                : undefined;
            const tsTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId
              : toDeterministicUuid('tenant', tenantId);
            const noticeDispatchedAtIso =
              typeof body['noticeDispatchedAtIso'] === 'string' && body['noticeDispatchedAtIso'].trim().length > 0
                ? body['noticeDispatchedAtIso'].trim()
                : undefined;
            const noticeEvidenceRef =
              typeof body['noticeEvidenceRef'] === 'string'
                ? body['noticeEvidenceRef']
                : undefined;

            let checkerContext: PolicyEvaluationContext | undefined = undefined;
            if (noticeDispatchedAtIso) {
              const rawBodyApprover =
                body['approverActor'] && typeof body['approverActor'] === 'object'
                  ? (body['approverActor'] as ActorContext)
                  : undefined;
              const explicitApproverId =
                typeof body['approverActorId'] === 'string' ? body['approverActorId'].trim() : undefined;
              const requestedApproverId = rawBodyApprover?.id ?? explicitApproverId;
              const approverPinCode =
                typeof body['approverPinCode'] === 'string' ? body['approverPinCode'].trim() : '';
              const approverSignature =
                typeof body['approverSignature'] === 'string' ? body['approverSignature'].trim() : '';

              let verifiedApproverActor: ActorContext | null = null;
              if (requestedApproverId && approverPinCode) {
                const hmacSecret = resolvePortalHmacSecret();
                if (!hmacSecret) {
                  res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'SESSION_HMAC_SECRET_NOT_CONFIGURED',
                      message: 'Session HMAC secret is required for checker PIN approval.',
                    }),
                  );
                  return;
                }
                const authResult = await verifyStaffBadgeSwitchAsync(
                  {
                    actorId: requestedApproverId,
                    tenantUuid: tsTenantUuid,
                    roleCode: String(rawBodyApprover?.roleCode ?? body['approverRoleCode'] ?? ''),
                    pinCode: approverPinCode,
                    stationId: String(body['stationId'] ?? 'STATION-CHECKER-01'),
                  },
                  hmacSecret,
                );
                if (!authResult.authenticated || !authResult.staffMember) {
                  res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: authResult.reason ?? 'INVALID_APPROVER_PIN',
                      message: 'Checker credential verification failed.',
                    }),
                  );
                  return;
                }
                const verifiedMember = authResult.staffMember;
                verifiedApproverActor = buildActorContextFromSessionPayload(
                  {
                    actorId: verifiedMember.actorId,
                    tenantUuid: verifiedMember.tenantUuid ?? tsTenantUuid,
                    roleCode: verifiedMember.roleCode,
                    allowedVknIds: verifiedMember.allowedVknIds,
                    allowedOutletIds: verifiedMember.allowedOutletIds,
                    maxApprovalLimitTry: verifiedMember.maxApprovalLimitTry,
                  },
                  verifiedMember,
                );
              } else if (approverSignature && rawBodyApprover) {
                const hmacSecret = resolvePortalHmacSecret();
                const rawApproverPayload =
                  typeof body['approverActorRaw'] === 'string'
                    ? body['approverActorRaw']
                    : JSON.stringify(rawBodyApprover);
                const sigVerify = hmacSecret
                  ? verifyActorSessionHeader(rawApproverPayload, approverSignature, hmacSecret)
                  : { valid: false, reason: 'SESSION_HMAC_SECRET_NOT_CONFIGURED' };
                if (!sigVerify.valid) {
                  res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: sigVerify.reason ?? 'INVALID_APPROVER_SIGNATURE',
                      message: 'Approver HMAC signature verification failed.',
                    }),
                  );
                  return;
                }
                verifiedApproverActor = rawBodyApprover;
              }

              if (verifiedApproverActor) {
                if (verifiedApproverActor.id === proxyCtx.reqActor.id) {
                  res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'SELF_APPROVAL_FORBIDDEN',
                      message: 'Checker and maker must be distinct actors.',
                    }),
                  );
                  return;
                }
                checkerContext = grantServerVerifiedCheckerApproval(
                  verifiedApproverActor,
                  proxyCtx.reqActor.id,
                  {},
                );
              }
            }

            const tsRepo = new TimeshareHoaRepository(getSharedPostgresPoolDriver());
            // Server NOW() governs the 14-day TKHK 6502 Art. 50 window by default; when consumer dispatch date
            // (noticeDispatchedAtIso) is provided, it requires evidence (3-200 chars) and server-verified checker approval.
            const caymaResult = await tsRepo.exerciseCaymaAndClawback(tsTenantUuid, {
              tsContractId,
              terminationMode,
              supervisorApproved,
              supervisorUserId,
              penaltyAmountTry,
              noticeDispatchedAtIso,
              noticeEvidenceRef,
              checkerContext,
            });
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...caymaResult }));
            return;
          }
          if (req.method === 'GET' && subpath === 'timeshare/owner-statement') {
            const rawOwnerProfileId = (searchParams.get('ownerProfileId') ?? '').trim();
            const rawContractNo = (searchParams.get('contractNo') ?? '').trim();
            if (!rawOwnerProfileId && !rawContractNo) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OWNER_REFERENCE_REQUIRED',
                  message: 'Either ownerProfileId or contractNo is required.',
                }),
              );
              return;
            }
            const fromDate = (searchParams.get('from') ?? '').trim();
            const toDate = (searchParams.get('to') ?? '').trim();
            if (!fromDate || !toDate) {
              res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'OWNER_STATEMENT_PERIOD_INVALID',
                  message: 'Both from and to dates (YYYY-MM-DD) are required.',
                }),
              );
              return;
            }
            const format = (searchParams.get('format') ?? 'json').trim().toLowerCase();
            const lang = (searchParams.get('lang') ?? 'tr').trim().toLowerCase() === 'en' ? 'en' : 'tr';
            const tsTenantUuid =
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
                ? tenantId
                : toDeterministicUuid('tenant', tenantId);
            const tsRepo = new TimeshareHoaRepository(getSharedPostgresPoolDriver());
            const resolvedOwnerProfileId = rawOwnerProfileId
              ? rawOwnerProfileId
              : await tsRepo.findOwnerProfileIdByContractNo(tsTenantUuid, rawContractNo);
            const statement = await tsRepo.getOwnerAccountStatement(tsTenantUuid, {
              ownerProfileId: resolvedOwnerProfileId,
              fromDate,
              toDate,
            });
            if (format === 'html') {
              const html = renderOwnerStatementHtml(statement, { lang });
              res.writeHead(200, {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'no-store',
              });
              res.end(html);
              return;
            }
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(JSON.stringify({ ok: true, statement }));
            return;
          }
          if (req.method === 'POST' && subpath === 'timeshare/aidat-accrual-batch') {
            const billingYearMonth = String(
              body['fiscalPeriodCode'] ?? body['billingYearMonth'] ?? '',
            ).trim();
            const rawBudget = body['totalMonthlyBudgetTry'] ?? body['totalBudgetTry'];
            if (!/^\d{4}-\d{2}$/.test(billingYearMonth)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INVALID_BILLING_YEAR_MONTH',
                  message: 'fiscalPeriodCode / billingYearMonth must be YYYY-MM.',
                }),
              );
              return;
            }
            if (rawBudget === undefined || rawBudget === null || String(rawBudget).trim() === '') {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'MISSING_MONTHLY_BUDGET',
                  message: 'totalMonthlyBudgetTry / totalBudgetTry is required.',
                }),
              );
              return;
            }
            const tsTenantUuid =
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
                ? tenantId
                : toDeterministicUuid('tenant', tenantId);
            const tsRepo = new TimeshareHoaRepository(getSharedPostgresPoolDriver());
            const batchRes = await tsRepo.runMonthlyAidatAccrualBatch(tsTenantUuid, {
              billingYearMonth,
              totalBudgetTry: rawBudget as string | number,
              ...(body['dueDate'] ? { dueDate: String(body['dueDate']) } : {}),
              ...(body['budgetProjectId'] ? { budgetProjectId: String(body['budgetProjectId']) } : {}),
              ...(body['hoaVknId'] ? { hoaVknId: String(body['hoaVknId']) } : {}),
            });
            await refreshLivePgSnapshot(tenantId, true, 'full');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...batchRes }));
            return;
          }
          if (
            (req.method === 'GET' || req.method === 'POST') &&
            subpath.startsWith('reservations/') &&
            subpath.endsWith('/folio-routing')
          ) {
            const resId = decodeURIComponent(subpath.slice('reservations/'.length, -'/folio-routing'.length));
            const rTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
              ? tenantId.toLowerCase()
              : toDeterministicUuid('tenant', tenantId);
            if (req.method === 'GET') {
              const rules = await getSharedPostgresPoolDriver().withTenantTransaction(rTenantUuid, async (client) => {
                const r = await client.query<{ folio_routing_rules_jsonb: Record<string, number> | null }>(
                  `SELECT COALESCE(folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
                     FROM public.reservation_master
                    WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                    LIMIT 1`,
                  [rTenantUuid, resId],
                );
                return r.rows[0]?.folio_routing_rules_jsonb ?? {};
              });
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, reservationId: resId, rules }));
              return;
            }
            let mergedRules: Record<string, number> = {};
            if (body['rules'] && typeof body['rules'] === 'object' && !Array.isArray(body['rules'])) {
              for (const [k, v] of Object.entries(body['rules'] as Record<string, unknown>)) {
                const win = Number(v);
                if (k.trim() && Number.isInteger(win) && win >= 1 && win <= 8) {
                  mergedRules[k.trim().toUpperCase()] = win;
                }
              }
            } else {
              const existing = await getSharedPostgresPoolDriver().withTenantTransaction(rTenantUuid, async (client) => {
                const r = await client.query<{ folio_routing_rules_jsonb: Record<string, number> | null }>(
                  `SELECT COALESCE(folio_routing_rules_jsonb, '{}'::jsonb) AS folio_routing_rules_jsonb
                     FROM public.reservation_master
                    WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
                    LIMIT 1`,
                  [rTenantUuid, resId],
                );
                return r.rows[0]?.folio_routing_rules_jsonb ?? {};
              });
              mergedRules = { ...existing };
              const trxCode = String(body['trxCode'] ?? body['trx_code'] ?? body['pattern'] ?? '').trim().toUpperCase();
              const targetWin = Number(body['windowNumber'] ?? body['targetWindowNumber'] ?? 0);
              if (trxCode && Number.isInteger(targetWin) && targetWin >= 1 && targetWin <= 8) {
                mergedRules[trxCode] = targetWin;
              }
            }
            const savedRules = await setReservationFolioRoutingRules(
              getSharedPostgresPoolDriver(),
              rTenantUuid,
              resId,
              mergedRules,
            );
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, reservationId: resId, rules: savedRules }));
            return;
          }
          if (req.method === 'GET' && subpath === 'folio/entries') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const reservationId = searchParams.get('reservationId')?.trim() || undefined;
            const folioWindowId = searchParams.get('folioWindowId')?.trim() || undefined;
            const startDate = searchParams.get('startDate')?.trim() || undefined;
            const endDate = searchParams.get('endDate')?.trim() || undefined;
            const rawPage = searchParams.get('page');
            const rawPageSize = searchParams.get('pageSize') ?? searchParams.get('limit');
            const page = rawPage ? Math.max(1, Number(rawPage) || 1) : 1;
            const pageSize = rawPageSize ? Math.min(1000, Math.max(1, Number(rawPageSize) || 120)) : 200;
            const paged = await folioRepo.listFolioEntriesPaginated(tenantId, {
              ...(reservationId ? { reservationId } : {}),
              ...(folioWindowId ? { folioWindowId } : {}),
              ...(startDate ? { startDate } : {}),
              ...(endDate ? { endDate } : {}),
              page,
              pageSize,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                rows: paged.rows,
                totalCount: paged.totalCount,
                page: paged.page,
                pageSize: paged.pageSize,
                totalPages: paged.totalPages,
                hasMore: paged.hasMore,
              }),
            );
            return;
          }
          if (req.method === 'GET' && subpath === 'folio/printable-statement') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const docType = (searchParams.get('type') ?? '').trim().toUpperCase();
            if (docType === 'NIGHT_AUDIT_PACK') {
              const auditData = await folioRepo.listNightAuditRuns(tenantId);
              const runsHtml = auditData.runs
                .slice(0, 15)
                .map(
                  (run) =>
                    `<tr><td>${escapePortalHtml(run.business_date)}</td><td>${escapePortalHtml(run.audit_status)}</td><td style="text-align:right">${escapePortalHtml(run.guest_ledger_balance)}</td><td style="text-align:right">${escapePortalHtml(run.city_ledger_balance)}</td><td style="text-align:right">${escapePortalHtml(run.deposit_ledger_balance)}</td><td>${run.logo_mahsup_pushed ? 'SYNCED' : 'PENDING'}</td></tr>`,
                )
                .join('');
              const packHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Night Audit Pack — ${escapePortalHtml(auditData.currentBusinessDate)}</title><style>body{font-family:system-ui,sans-serif;padding:32px;max-width:900px;margin:auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #cbd5e1;padding:8px;font-size:13px}th{background:#f1f5f9;text-align:left}</style></head><body><h1>Night Audit Statutory Pack</h1><p><strong>Current Business Date:</strong> ${escapePortalHtml(auditData.currentBusinessDate)}</p><table><thead><tr><th>Business Date</th><th>Status</th><th style="text-align:right">Guest Ledger (120.01)</th><th style="text-align:right">City Ledger (120.02)</th><th style="text-align:right">Deposit Ledger (340)</th><th>Logo Mahsup</th></tr></thead><tbody>${runsHtml || '<tr><td colspan="6">No Night Audit runs recorded yet.</td></tr>'}</tbody></table><p style="margin-top:24px"><button onclick="window.print()">Print / Save PDF</button></p></body></html>`;
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end(packHtml);
              return;
            }
            const rawResId = (searchParams.get('reservationId') ?? searchParams.get('id') ?? '').trim();
            const rawWin = searchParams.get('windowNumber') ?? searchParams.get('window');
            const winNum = rawWin ? parseInt(rawWin, 10) : null;
            const validWinNum = winNum && Number.isInteger(winNum) && winNum >= 1 && winNum <= 8 ? winNum : null;
            const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let resolvedResId = rawResId;
            if (rawResId && uuidRe.test(rawResId)) {
              const pTenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
              const fwLookup = await getSharedPostgresPoolDriver().withTenantTransaction(pTenantUuid, async (client) =>
                client.query<{ reservation_id: string | null }>(
                  `SELECT reservation_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid LIMIT 1`,
                  [pTenantUuid, rawResId],
                ),
              );
              if (fwLookup.rows[0]?.reservation_id) {
                resolvedResId = fwLookup.rows[0].reservation_id;
              }
            }
            if (!resolvedResId) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'MISSING_RESERVATION_ID' }));
              return;
            }
            const stmt = await folioRepo.getPrintableFolioStatementData(tenantId, resolvedResId, validWinNum);
            const rowsHtml = stmt.entries
              .map(
                (e) =>
                  `<tr><td>${escapePortalHtml(e.business_date)}</td><td>${escapePortalHtml(e.trx_code)}${e.description ? `<div style="color:#475569;font-size:11px">${escapePortalHtml(e.description)}</div>` : ''}${e.reference_no ? `<div style="color:#64748b;font-size:10px">Ref: ${escapePortalHtml(e.reference_no)}</div>` : ''}</td><td style="text-align:right">${escapePortalHtml(e.net_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.konaklama_tax_amt_try)}</td><td style="text-align:right">${escapePortalHtml(e.kdv_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.debit_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.credit_amount_try)}</td></tr>`,
              )
              .join('');
            const propLine = [stmt.propertyAddress, stmt.city, stmt.phone, stmt.email].filter(Boolean).join(' · ');
            const winBadge = validWinNum ? ` — Window W${validWinNum}` : ' — All Windows (W1–W8)';
            const htmlDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Folio Statement ${escapePortalHtml(stmt.pnrCode)}${escapePortalHtml(winBadge)}</title><style>body{font-family:system-ui,sans-serif;padding:32px;max-width:860px;margin:auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #cbd5e1;padding:8px;font-size:13px}th{background:#f1f5f9;text-align:left}.tot{font-weight:700;font-size:15px}</style></head><body><h1>${escapePortalHtml(stmt.campusName)} — Folio Statement${escapePortalHtml(winBadge)}</h1>${propLine ? `<p style="margin-top:-8px;color:#475569;font-size:12px">${escapePortalHtml(propLine)}</p>` : ''}<p><strong>PNR:</strong> ${escapePortalHtml(stmt.pnrCode)} &nbsp;|&nbsp; <strong>Guest:</strong> ${escapePortalHtml(stmt.guestName)} (${escapePortalHtml(stmt.guestTcknOrPassport || 'N/A')}) &nbsp;|&nbsp; <strong>Room:</strong> ${stmt.blockName ? `${escapePortalHtml(stmt.blockName)} · ` : ''}${escapePortalHtml(stmt.unitNumber || '—')}<br><strong>Stay:</strong> ${escapePortalHtml(stmt.arrivalDate)} → ${escapePortalHtml(stmt.departureDate)}</p><table><thead><tr><th>Date</th><th>Code / Description</th><th style="text-align:right">Net</th><th style="text-align:right">Konaklama 2%</th><th style="text-align:right">KDV 10%</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="7">No entries</td></tr>'}</tbody></table><div style="margin-top:20px;text-align:right"><div>Total Net: ${escapePortalHtml(stmt.totalNetTry)} TRY · Konaklama (2%): ${escapePortalHtml(stmt.totalKonaklamaTry)} TRY · KDV (10%): ${escapePortalHtml(stmt.totalKdvTry)} TRY</div><div>Total Debits: ${escapePortalHtml(stmt.totalDebitsTry)} TRY · Total Credits: ${escapePortalHtml(stmt.totalCreditsTry)} TRY</div><div class="tot" style="margin-top:6px">Balance Due: ${escapePortalHtml(stmt.balanceDueTry)} TRY</div></div><p style="margin-top:24px"><button onclick="window.print()">Print / Save PDF</button></p></body></html>`;
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(htmlDoc);
            return;
          }
          if (req.method === 'GET' && subpath.startsWith('folio/') && subpath.endsWith('/statement')) {
            const folioRepo = getCoreFolioNightAuditRepo();
            const resId = decodeURIComponent(subpath.slice('folio/'.length, -'/statement'.length));
            const stmt = await folioRepo.getPrintableFolioStatementData(tenantId, resId);
            const rowsHtml = stmt.entries
              .map(
                (e) =>
                  `<tr><td>${escapePortalHtml(e.business_date)}</td><td>${escapePortalHtml(e.trx_code)}${e.description ? `<div style="color:#475569;font-size:11px">${escapePortalHtml(e.description)}</div>` : ''}${e.reference_no ? `<div style="color:#64748b;font-size:10px">Ref: ${escapePortalHtml(e.reference_no)}</div>` : ''}</td><td style="text-align:right">${escapePortalHtml(e.net_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.konaklama_tax_amt_try)}</td><td style="text-align:right">${escapePortalHtml(e.kdv_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.debit_amount_try)}</td><td style="text-align:right">${escapePortalHtml(e.credit_amount_try)}</td></tr>`,
              )
              .join('');
            const propLine = [stmt.propertyAddress, stmt.city, stmt.phone, stmt.email].filter(Boolean).join(' · ');
            const htmlDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Folio Statement ${escapePortalHtml(stmt.pnrCode)}</title><style>body{font-family:system-ui,sans-serif;padding:32px;max-width:860px;margin:auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #cbd5e1;padding:8px;font-size:13px}th{background:#f1f5f9;text-align:left}.tot{font-weight:700;font-size:15px}</style></head><body><h1>${escapePortalHtml(stmt.campusName)} — Folio Statement</h1>${propLine ? `<p style="margin-top:-8px;color:#475569;font-size:12px">${escapePortalHtml(propLine)}</p>` : ''}<p><strong>PNR:</strong> ${escapePortalHtml(stmt.pnrCode)} &nbsp;|&nbsp; <strong>Guest:</strong> ${escapePortalHtml(stmt.guestName)} (${escapePortalHtml(stmt.guestTcknOrPassport || 'N/A')}) &nbsp;|&nbsp; <strong>Room:</strong> ${stmt.blockName ? `${escapePortalHtml(stmt.blockName)} · ` : ''}${escapePortalHtml(stmt.unitNumber || '—')}<br><strong>Stay:</strong> ${escapePortalHtml(stmt.arrivalDate)} → ${escapePortalHtml(stmt.departureDate)}</p><table><thead><tr><th>Date</th><th>Code / Description</th><th style="text-align:right">Net</th><th style="text-align:right">Konaklama 2%</th><th style="text-align:right">KDV 10%</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="7">No entries</td></tr>'}</tbody></table><div style="margin-top:20px;text-align:right"><div>Total Net: ${escapePortalHtml(stmt.totalNetTry)} TRY · Konaklama (2%): ${escapePortalHtml(stmt.totalKonaklamaTry)} TRY · KDV (10%): ${escapePortalHtml(stmt.totalKdvTry)} TRY</div><div>Total Debits: ${escapePortalHtml(stmt.totalDebitsTry)} TRY · Total Credits: ${escapePortalHtml(stmt.totalCreditsTry)} TRY</div><div class="tot" style="margin-top:6px">Balance Due: ${escapePortalHtml(stmt.balanceDueTry)} TRY</div></div><p style="margin-top:24px"><button onclick="window.print()">Print / Save PDF</button></p></body></html>`;
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(htmlDoc);
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('reservations/') && subpath.endsWith('/occupants')) {
            const resId = decodeURIComponent(subpath.slice('reservations/'.length, -'/occupants'.length));
            const occ = await resRepo.addStayOccupant(tenantId, resId, {
              firstName: String(body['firstName'] ?? ''),
              lastName: String(body['lastName'] ?? ''),
              citizenshipCountry: String(body['citizenshipCountry'] ?? 'TR'),
              tcknOrPassport: body['tcknOrPassport'] ? String(body['tcknOrPassport']) : null,
              mobilePhoneE164: body['mobilePhoneE164'] ? String(body['mobilePhoneE164']) : null,
              birthDate: body['birthDate'] ? String(body['birthDate']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, occupant: occ }));
            return;
          }
          if (req.method === 'GET' && subpath === 'staff') {
            const staffRepo = getCoreStaffIamRepo();
            const rows = await staffRepo.listStaffUsers(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows }));
            return;
          }
          if (req.method === 'POST' && subpath === 'staff') {
            const staffRepo = getCoreStaffIamRepo();
            const parsedDeptNo = Number(body['departmentNo']);
            if (!Number.isInteger(parsedDeptNo) || parsedDeptNo < 1 || parsedDeptNo > 20) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'INVALID_DEPARTMENT_NO',
                  message: 'Valid integer departmentNo (1..20) is required.',
                }),
              );
              return;
            }
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';
            const reqUsername = String(body['username'] ?? '').trim().toLowerCase();
            const reqRoleCode = String(body['roleCode'] ?? '').trim().toUpperCase();
            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'iam:staff-create',
              requestFingerprint: `${tenantId}|${reqUsername}|${reqRoleCode}`,
              requiredActionKeys: ['IAM_STAFF_ADMIN'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
            const user = await staffRepo.createStaffUser(
              tenantId,
              {
                username: reqUsername,
                fullName: String(body['fullName'] ?? ''),
                roleCode: reqRoleCode,
                departmentNo: parsedDeptNo,
                mifareBadgeUidHex: body['mifareBadgeUidHex'] ? String(body['mifareBadgeUidHex']) : null,
                pinCode: body['pinCode'] ? String(body['pinCode']) : undefined,
                supervisorOverrideCap: Number(body['supervisorOverrideCap'] ?? 0),
                isActive: body['isActive'] !== false && body['isActive'] !== 'false',
                ...(Array.isArray(body['allowedVknIds'])
                  ? { allowedVknIds: body['allowedVknIds'].map((v) => String(v)) }
                  : {}),
              },
              {
                actorUserUuid: proxyCtx.reqActor.staffUserUuid,
                actorId: proxyCtx.reqActor.id,
                actorRoleCode: proxyCtx.reqActor.roleCode,
                actorPrivilegeTier: proxyCtx.reqActor.privilegeTier,
                approverUserUuid: mcResult.approverStaffUuid,
                approverActorId: mcResult.approverActorId,
                reasonCode: 'IAM_STAFF_CREATE',
              },
            );
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, user, approverActorId: mcResult.approverActorId }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('staff/') && subpath.endsWith('/active')) {
            const staffRepo = getCoreStaffIamRepo();
            const userId = decodeURIComponent(subpath.slice('staff/'.length, -'/active'.length));
            const isActive = body['isActive'] === true || body['isActive'] === 'true';
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';
            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'iam:staff-active',
              requestFingerprint: `${tenantId}|${userId}|${String(isActive)}`,
              requiredActionKeys: ['IAM_STAFF_ADMIN'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
            const user = await staffRepo.setStaffActive(tenantId, userId, isActive, {
              actorUserUuid: proxyCtx.reqActor.staffUserUuid,
              actorId: proxyCtx.reqActor.id,
              actorRoleCode: proxyCtx.reqActor.roleCode,
              actorPrivilegeTier: proxyCtx.reqActor.privilegeTier,
              approverUserUuid: mcResult.approverStaffUuid,
              approverActorId: mcResult.approverActorId,
              reasonCode: 'IAM_STAFF_ACTIVE_TOGGLE',
            });
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, user, approverActorId: mcResult.approverActorId }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('staff/') && subpath.endsWith('/reset-pin')) {
            const staffRepo = getCoreStaffIamRepo();
            const userId = decodeURIComponent(subpath.slice('staff/'.length, -'/reset-pin'.length));
            const newPinCode = String(body['pinCode'] ?? body['newPinCode'] ?? '');
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';
            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'iam:staff-reset-pin',
              requestFingerprint: `${tenantId}|${userId}|reset-pin`,
              requiredActionKeys: ['IAM_STAFF_ADMIN'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
            const user = await staffRepo.resetStaffPin(tenantId, userId, newPinCode, {
              actorUserUuid: proxyCtx.reqActor.staffUserUuid,
              actorId: proxyCtx.reqActor.id,
              actorRoleCode: proxyCtx.reqActor.roleCode,
              actorPrivilegeTier: proxyCtx.reqActor.privilegeTier,
              approverUserUuid: mcResult.approverStaffUuid,
              approverActorId: mcResult.approverActorId,
              reasonCode: 'IAM_STAFF_PIN_RESET',
            });
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, user, approverActorId: mcResult.approverActorId }));
            return;
          }
          if (
            (req.method === 'PATCH' || req.method === 'POST') &&
            subpath.startsWith('staff/') &&
            subpath.endsWith('/role')
          ) {
            const staffRepo = getCoreStaffIamRepo();
            const userId = decodeURIComponent(subpath.slice('staff/'.length, -'/role'.length));
            const newRoleCode = String(body['roleCode'] ?? body['newRoleCode'] ?? '').trim().toUpperCase();
            const rawApproverToken =
              typeof body['approverSessionToken'] === 'string' && body['approverSessionToken'].trim()
                ? body['approverSessionToken'].trim()
                : typeof req.headers['x-approver-session'] === 'string' && req.headers['x-approver-session'].trim()
                  ? req.headers['x-approver-session'].trim()
                  : '';
            const rawApprovalNonce =
              typeof body['approvalNonce'] === 'string' && body['approvalNonce'].trim()
                ? body['approvalNonce'].trim()
                : typeof req.headers['x-approval-nonce'] === 'string' && req.headers['x-approval-nonce'].trim()
                  ? req.headers['x-approval-nonce'].trim()
                  : '';
            const mcResult = await directVerifyCryptographicMakerCheckerAsync({
              driver: getSharedPostgresPoolDriver(),
              makerActor: proxyCtx.reqActor,
              approverSessionToken: rawApproverToken,
              approvalNonce: rawApprovalNonce,
              actionScope: 'iam:staff-role-change',
              requestFingerprint: `${tenantId}|${userId}|${newRoleCode}`,
              requiredActionKeys: ['IAM_STAFF_ADMIN'],
              hmacSecret: resolvePortalHmacSecret() ?? undefined,
            });
            if (!mcResult.ok) {
              res.writeHead(mcResult.status, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: mcResult.error,
                  message: mcResult.message,
                }),
              );
              return;
            }
            const user = await staffRepo.updateStaffRole(tenantId, userId, newRoleCode, {
              actorUserUuid: proxyCtx.reqActor.staffUserUuid,
              actorId: proxyCtx.reqActor.id,
              actorRoleCode: proxyCtx.reqActor.roleCode,
              actorPrivilegeTier: proxyCtx.reqActor.privilegeTier,
              approverUserUuid: mcResult.approverStaffUuid,
              approverActorId: mcResult.approverActorId,
              reasonCode: 'IAM_STAFF_ROLE_CHANGE',
            });
            await refreshLivePgSnapshot(tenantId, true);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, user, approverActorId: mcResult.approverActorId }));
            return;
          }
          if (req.method === 'GET' && subpath === 'management/flash') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const flash = await folioRepo.getLiveManagementFlash(tenantId);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, flash }));
            return;
          }
          if (req.method === 'POST' && subpath === 'pos/post-room-charge') {
            const folioRepo = getCoreFolioNightAuditRepo();
            const posted = await folioRepo.postPosRoomChargeByUnit(tenantId, {
              unitNumber: String(body['unitNumber'] ?? body['roomNumber'] ?? ''),
              trxCode: String(body['trxCode'] ?? 'FNB_POS'),
              grossAmountTry: Number(body['grossAmountTry'] ?? body['amountTry'] ?? 0),
              description: body['description'] ? String(body['description']) : null,
              referenceNo: body['referenceNo'] ? String(body['referenceNo']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'core-pms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...posted }));
            return;
          }
          if (req.method === 'GET' && subpath === 'guest-portal/stay') {
            const pnr = (searchParams.get('pnr') ?? '').trim();
            const allRes = await resRepo.listReservations(tenantId, 200);
            const found = allRes.find((r) => r.pnr_code.toUpperCase() === pnr.toUpperCase());
            if (!found) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'PNR_NOT_FOUND' }));
              return;
            }
            const folioRepo = getCoreFolioNightAuditRepo();
            const statement = await folioRepo.getPrintableFolioStatementData(tenantId, found.reservation_id);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, reservation: found, statement }));
            return;
          }
          if (req.method === 'GET' && subpath === 'guest-portal/rates') {
            const rows = await rateRepo.listDailyRates(tenantId, {
              startDate: searchParams.get('startDate') ?? undefined,
              endDate: searchParams.get('endDate') ?? undefined,
              limit: 60,
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, rows: rows.filter((r) => !r.stop_sell) }));
            return;
          }
          if (req.method === 'POST' && subpath === 'hk/tasks') {
            const hkRepo = getCoreHkCmmsRepo();
            const task = await hkRepo.createHkTask(tenantId, {
              unitId: String(body['unitId'] ?? body['unit_id'] ?? ''),
              taskType: String(body['taskType'] ?? 'DEPARTURE_CLEAN'),
              effortCredits: Number(body['effortCredits'] ?? 1.0),
              notes: body['notes'] ? String(body['notes']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, task }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('hk/tasks/') && subpath.endsWith('/advance')) {
            const hkRepo = getCoreHkCmmsRepo();
            const taskId = decodeURIComponent(subpath.slice('hk/tasks/'.length, -'/advance'.length));
            const nextStatus = String(body['nextStatus'] ?? 'CLEAN_UNINSPECTED').trim().toUpperCase() as
              | 'IN_PROGRESS'
              | 'CLEANING_IN_PROGRESS'
              | 'CLEAN'
              | 'CLEAN_DONE'
              | 'CLEAN_UNINSPECTED'
              | 'INSPECTED'
              | 'FAILED_RECLEAN';
            const hkActor = {
              userId: proxyCtx.reqActor.id,
              roleCode: proxyCtx.reqActor.roleCode,
              privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode),
              supervisedDeptNos: proxyCtx.reqActor.supervisedDeptNos,
            };
            const task = await hkRepo.advanceHkTaskStatus(tenantId, taskId, nextStatus, hkActor);
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, task }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('hk/tasks/') && subpath.endsWith('/fail-inspection')) {
            const hkRepo = getCoreHkCmmsRepo();
            const taskId = decodeURIComponent(subpath.slice('hk/tasks/'.length, -'/fail-inspection'.length));
            const failedReason = String(body['failedReason'] ?? body['reason'] ?? '').trim();
            const hkActor = {
              userId: proxyCtx.reqActor.id,
              roleCode: proxyCtx.reqActor.roleCode,
              privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode),
              supervisedDeptNos: proxyCtx.reqActor.supervisedDeptNos,
            };
            const task = await hkRepo.failInspection(tenantId, { hkTaskId: taskId }, failedReason, hkActor);
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, task }));
            return;
          }
          if (req.method === 'GET' && subpath === 'hk/discrepancies') {
            const hkRepo = getCoreHkCmmsRepo();
            const discrepancies = await hkRepo.listDiscrepancies(tenantId, 100);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, discrepancies }));
            return;
          }
          if (req.method === 'POST' && subpath === 'hk/discrepancies') {
            const hkRepo = getCoreHkCmmsRepo();
            const hkActor = {
              userId: proxyCtx.reqActor.id,
              roleCode: proxyCtx.reqActor.roleCode,
              privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode),
              supervisedDeptNos: proxyCtx.reqActor.supervisedDeptNos,
            };
            const report = await hkRepo.flagRoomDiscrepancy(
              tenantId,
              {
                unitId: body['unitId'] ? String(body['unitId']) : undefined,
                unitNumber: body['unitNumber'] || body['roomNumber'] ? String(body['unitNumber'] || body['roomNumber']) : undefined,
                hkTaskId: body['hkTaskId'] ? String(body['hkTaskId']) : undefined,
                discrepancyType: body['discrepancyType']
                  ? (String(body['discrepancyType']).trim().toUpperCase() as 'NONE' | 'DND' | 'SLEEP_OUT' | 'SLEEP' | 'SKIP')
                  : undefined,
                maidPhysicalOccupancy: body['maidPhysicalOccupancy']
                  ? (String(body['maidPhysicalOccupancy']).trim().toUpperCase() as 'OCCUPIED' | 'VACANT' | 'DND')
                  : undefined,
                notes: body['notes'] ? String(body['notes']) : null,
                dndDoorPhotoUri: body['dndDoorPhotoUri'] ? String(body['dndDoorPhotoUri']) : null,
              },
              hkActor,
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...report }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('hk/discrepancies/') && subpath.endsWith('/resolve')) {
            const hkRepo = getCoreHkCmmsRepo();
            const taskId = decodeURIComponent(subpath.slice('hk/discrepancies/'.length, -'/resolve'.length));
            const task = await hkRepo.resolveDiscrepancy(
              tenantId,
              taskId,
              body['resolutionNotes'] ? String(body['resolutionNotes']) : null,
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, task }));
            return;
          }
          if (req.method === 'POST' && subpath === 'cmms/work-orders') {
            const hkRepo = getCoreHkCmmsRepo();
            const workOrder = await hkRepo.createWorkOrder(tenantId, {
              unitId: body['unitId'] ? String(body['unitId']) : null,
              assetQrCode: body['assetQrCode'] ? String(body['assetQrCode']) : null,
              woPriority: String(body['woPriority'] ?? 'HIGH'),
              holdClassification: String(body['holdClassification'] ?? 'OOO').toUpperCase() as
                | 'NONE'
                | 'OOS'
                | 'OOO'
                | 'OUT_OF_SERVICE'
                | 'OUT_OF_ORDER',
              issueDescription: body['issueDescription'] ? String(body['issueDescription']) : null,
              assignedTechUserId: body['assignedTechUserId'] ? String(body['assignedTechUserId']) : null,
              forceOccupiedOverride:
                body['forceOccupiedOverride'] === true || body['forceOccupiedOverride'] === 'true',
              overrideReason: body['overrideReason'] ? String(body['overrideReason']) : null,
              actorUserId: proxyCtx.reqActor.id,
              oooStartDate: body['oooStartDate'] ? String(body['oooStartDate']) : body['ooo_start_date'] ? String(body['ooo_start_date']) : null,
              oooEndDate: body['oooEndDate'] ? String(body['oooEndDate']) : body['ooo_end_date'] ? String(body['ooo_end_date']) : null,
            });
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, workOrder }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('cmms/work-orders/') && subpath.endsWith('/transition')) {
            const hkRepo = getCoreHkCmmsRepo();
            const woId = decodeURIComponent(subpath.slice('cmms/work-orders/'.length, -'/transition'.length));
            const nextStatus = String(body['nextStatus'] ?? 'IN_PROGRESS').trim().toUpperCase() as
              | 'ASSIGNED'
              | 'IN_PROGRESS'
              | 'RESOLVED'
              | 'VERIFIED'
              | 'COMPLETED';
            const workOrder = await hkRepo.transitionWorkOrderStatus(
              tenantId,
              woId,
              {
                nextStatus,
                assignedTechUserId: body['assignedTechUserId'] ? String(body['assignedTechUserId']) : null,
                resolutionNotes: body['resolutionNotes'] ? String(body['resolutionNotes']) : null,
              },
              {
                userId: proxyCtx.reqActor.id,
                roleCode: proxyCtx.reqActor.roleCode,
                privilegeTier: resolveRolePrivilegeTier(proxyCtx.reqActor.roleCode),
              },
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, workOrder }));
            return;
          }
          if (req.method === 'POST' && subpath.startsWith('cmms/work-orders/') && subpath.endsWith('/complete')) {
            const hkRepo = getCoreHkCmmsRepo();
            const woId = decodeURIComponent(subpath.slice('cmms/work-orders/'.length, -'/complete'.length));
            const workOrder = await hkRepo.completeWorkOrder(
              tenantId,
              woId,
              body['resolutionNotes'] ? String(body['resolutionNotes']) : null,
            );
            await refreshLivePgSnapshot(tenantId, true, 'hk-cmms');
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, workOrder }));
            return;
          }
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'UNKNOWN_CORE_PMS_ROUTE' }));
          return;
        } catch (err) {
          if (err instanceof StaffIamPolicyError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof SsrfBlockedError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof HkAuthorizationError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof HkInterlockError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: false,
                error: err.code,
                message: safe.message,
                blockingWorkOrderId: err.blockingWorkOrderId,
              }),
            );
            return;
          }
          if (err instanceof KbsIncompleteIdentityError) {
            const safe = toClientSafeError(err, 'KBS_INCOMPLETE_IDENTITY_DATA');
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'KBS_INCOMPLETE_IDENTITY_DATA', message: safe.message, issues: err.issues }));
            return;
          }
          if (err instanceof ReservationConflictError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof RateRestrictionViolationError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message, stayDate: err.stayDate }));
            return;
          }
          if (err instanceof RmsPaceForecastError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          const tenantCtxStatus = resolveTenantContextErrorHttpStatus(err);
          if (tenantCtxStatus !== null) {
            const safe = toClientSafeError(err, 'TENANT_CONTEXT_ERROR');
            res.writeHead(tenantCtxStatus, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            return;
          }
          if (err instanceof NightAuditPrecheckError) {
            const safe = toClientSafeError(err, 'NIGHT_AUDIT_PRECHECK_BLOCKED');
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'NIGHT_AUDIT_PRECHECK_BLOCKED', message: safe.message, preCheck: err.preCheck }));
            return;
          }
          if (err instanceof NightAuditAuthorizationError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message }));
            return;
          }
          if (err instanceof TimeshareConflictError) {
            const safe = toClientSafeError(err, err.code);
            res.writeHead(err.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err.code, message: safe.message, details: err.details }));
            return;
          }
          if ((err as { code?: string }).code === '23505') {
            const pgConstraint = (err as { constraint?: string }).constraint ?? '';
            const pgMsg = err instanceof Error ? err.message : String(err ?? '');
            if (
              pgConstraint === 'uq_cashier_shift_one_open_per_cashier' ||
              pgMsg.includes('uq_cashier_shift_one_open_per_cashier')
            ) {
              const safe = toClientSafeError(err, 'CASHIER_SHIFT_ALREADY_OPEN');
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'CASHIER_SHIFT_ALREADY_OPEN',
                  message: safe.internal
                    ? 'An open cashier shift already exists for this cashier.'
                    : safe.message,
                }),
              );
              return;
            }
          }
          if ((err as { code?: string }).code === '23P01' || (err as { code?: string }).code === '23505') {
            const safe = toClientSafeError(err, 'RESERVATION_CONFLICT');
            if (safe.internal) console.error('[/api/core-pms/*:conflict]', err);
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'RESERVATION_CONFLICT', message: safe.message }));
            return;
          }
          const rawErrMsg = err instanceof Error ? err.message : String(err);
          if (rawErrMsg.includes('CASHIER_SHIFT_NOT_FOUND')) {
            const safe = toClientSafeError(err, 'CASHIER_SHIFT_NOT_FOUND');
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            return;
          }
          if (
            rawErrMsg.includes('FOLIO_BUSINESS_DATE_CLOSED') ||
            rawErrMsg.includes('FOLIO_LEDGER_APPEND_ONLY') ||
            rawErrMsg.includes('CASHIER_SHIFT_NOT_OPEN') ||
            rawErrMsg.includes('CASHIER_SHIFT_ALREADY_CLOSED') ||
            rawErrMsg.includes('NO_AVAILABLE_ADVANCE_DEPOSIT_BALANCE') ||
            rawErrMsg.includes('INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE')
          ) {
            const fallbackConflictCode = rawErrMsg.includes('CASHIER_SHIFT_ALREADY_CLOSED')
              ? 'CASHIER_SHIFT_ALREADY_CLOSED'
              : rawErrMsg.includes('NO_AVAILABLE_ADVANCE_DEPOSIT_BALANCE')
                ? 'NO_AVAILABLE_ADVANCE_DEPOSIT_BALANCE'
                : rawErrMsg.includes('INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE')
                  ? 'INSUFFICIENT_ADVANCE_DEPOSIT_BALANCE'
                  : 'FOLIO_CONFLICT';
            const safe = toClientSafeError(err, fallbackConflictCode);
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            return;
          }
          if (
            rawErrMsg.includes('FOLIO_TENDER_GL_NOT_MAPPED') ||
            rawErrMsg.includes('CASH_TENDER_REQUIRES_STAFF_ACTOR') ||
            rawErrMsg.includes('PAYMENT_TENDER_REQUIRED') ||
            rawErrMsg.includes('DEPOSIT_TENDER_REQUIRED') ||
            rawErrMsg.includes('DEPOSIT_REFUND_REASON_REQUIRED') ||
            rawErrMsg.includes('RESERVATION_ID_REQUIRED') ||
            rawErrMsg.includes('ADVANCE_DEPOSIT_AMOUNT_MUST_BE_POSITIVE') ||
            rawErrMsg.includes('DEPOSIT_APPLICATION_AMOUNT_MUST_BE_POSITIVE') ||
            rawErrMsg.includes('DEPOSIT_REFUND_AMOUNT_MUST_BE_POSITIVE') ||
            rawErrMsg.includes('OPENING_FLOAT_CANNOT_BE_NEGATIVE') ||
            rawErrMsg.includes('BLIND_DECLARED_CASH_CANNOT_BE_NEGATIVE')
          ) {
            const fallbackValCode = rawErrMsg.includes('DEPOSIT_TENDER_REQUIRED')
              ? 'DEPOSIT_TENDER_REQUIRED'
              : rawErrMsg.includes('DEPOSIT_REFUND_REASON_REQUIRED')
                ? 'DEPOSIT_REFUND_REASON_REQUIRED'
                : rawErrMsg.includes('RESERVATION_ID_REQUIRED')
                  ? 'RESERVATION_ID_REQUIRED'
                  : 'FOLIO_VALIDATION_ERROR';
            const safe = toClientSafeError(err, fallbackValCode);
            res.writeHead(422, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safe.code, message: safe.message }));
            return;
          }
          const safe = toClientSafeError(err, 'CORE_PMS_ERROR');
          if (safe.internal) console.error('[/api/core-pms/*]', err);
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: safe.internal ? 'CORE_PMS_ERROR' : safe.code, message: safe.message }));
          return;
        }
      }

      // 9. Interactive HTML Portal (/ or /portal) — Redirect unauthenticated browser requests to /login
      if (pathname === '/' || pathname === '/portal') {
        const resolved = await resolveRequestActorAsync(req);
        if (!resolved.isAuthenticatedSession) {
          const targetNext = encodeURIComponent(req.url ?? '/?screen=PMS-01');
          res.writeHead(302, {
            Location: `/login?next=${targetNext}`,
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        const reqActor = resolved.actor;
        const rawScreenParam = searchParams.get('screen') ?? undefined;
        const SCREEN_ALIAS_MAP: Record<string, string> = {
          'HK-01': 'OPS-01',
          'POS-01': 'FNB-01',
          'CLN-01': 'SPA-02',
          'EXEC-01': 'EXEC-01A',
        };
        const screenParam =
          rawScreenParam && SCREEN_ALIAS_MAP[rawScreenParam.toUpperCase()]
            ? SCREEN_ALIAS_MAP[rawScreenParam.toUpperCase()]
            : rawScreenParam;
        const queryParam = searchParams.get('q') ?? undefined;
        const drawerParam = searchParams.get('drawer') ?? searchParams.get('drawerId') ?? undefined;
        const entityIdParam = searchParams.get('entityId') ?? searchParams.get('entity') ?? undefined;
        const reqCookies = parseCookies(req.headers.cookie);
        const cookieLangRaw = (reqCookies['panoptesh_lang'] ?? '').trim().toLowerCase();
        const resolvedLang: 'tr' | 'en' = cookieLangRaw === 'tr' ? 'tr' : 'en';
        const tenantParam = resolvePortalSessionTenant(
          res,
          reqActor,
          req.headers['x-tenant-id'],
          searchParams.get('tenantId'),
        );
        if (!tenantParam) return;
        const ssrStartDate = searchParams.get('startDate')?.trim() || undefined;
        const ssrEndDate = searchParams.get('endDate')?.trim() || undefined;
        const ssrPage = searchParams.get('page') ? Math.max(1, Number(searchParams.get('page')) || 1) : undefined;
        const ssrPageSize = searchParams.get('pageSize')
          ? Math.min(1000, Math.max(1, Number(searchParams.get('pageSize')) || 500))
          : undefined;
        const hasWindowParams = Boolean(ssrStartDate || ssrEndDate || ssrPage || ssrPageSize);
        await refreshLivePgSnapshot(
          tenantParam,
          false,
          'full',
          hasWindowParams
            ? {
                ...(ssrStartDate ? { startDate: ssrStartDate } : {}),
                ...(ssrEndDate ? { endDate: ssrEndDate } : {}),
                ...(ssrPage ? { page: ssrPage } : {}),
                ...(ssrPageSize ? { pageSize: ssrPageSize } : {}),
              }
            : undefined,
        );
        const effectiveWanPartition =
          isWanPartitioned ||
          searchParams.get('wanPartition') === 'true' ||
          searchParams.get('isWanPartitioned') === 'true';

        const partitionMinutes =
          effectiveWanPartition && wanPartitionStartedAtMs !== null
            ? Math.max(0, Math.floor((Date.now() - wanPartitionStartedAtMs) / 60000))
            : 0;

        await refreshPortalSchemaParityAsync().catch(() => undefined);

        const html = renderPortalDocumentHtml({
          screenId: screenParam,
          query: queryParam,
          actor: reqActor,
          isWanPartitioned: effectiveWanPartition,
          partitionDurationMinutes: partitionMinutes,
          pendingOutboxTxCount: offlineQueue.length,
          drawerId: drawerParam,
          entityId: entityIdParam,
          tenantId: tenantParam,
          lang: resolvedLang,
        });

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }

      // 10. Not Found Fallback
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: 'NOT_FOUND',
          message: `Endpoint '${pathname}' not recognized on Panoptesh Portal Server`,
        }),
      );
    } catch (err) {
      const safe = toClientSafeError(err, 'INTERNAL_SERVER_ERROR');
      if (safe.internal) console.error('[portal-server]', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            error: safe.internal ? 'INTERNAL_SERVER_ERROR' : safe.code,
            message: safe.message,
          }),
        );
      }
    }
  }) as PanopteshPortalServer;

  // Attach gateway and active actor getter to server instance
  Object.defineProperty(server, 'gateway', {
    value: gateway,
    writable: false,
    enumerable: true,
  });

  Object.defineProperty(server, 'getActiveActor', {
    value: () => defaultActor,
    writable: false,
    enumerable: true,
  });

  Object.defineProperty(server, 'getCrossAppEventJournal', {
    value: () => crossAppEventJournal,
    writable: false,
    enumerable: true,
  });

  // Background ServiceTicketSlaWorker: evaluates active tickets L0->L1->L2->L3 every 30s
  // Disabled on Vercel serverless (VERCEL=1), where /api/cron/sla-escalations runs via Vercel Cron.
  if (process.env['VERCEL'] !== '1') {
    const slaWorkerInterval = setInterval(() => {
      void (async () => {
        try {
          const pgDriver = getSharedPostgresPoolDriver();
          const tenantRes = await pgDriver.query<{ tenant_id: string }>(
            'SELECT tenant_id::text FROM public.resort_tenant_campus',
          );
          const ticketRepo = new ServiceTicketRepository(pgDriver);
          for (const row of tenantRes.rows) {
            if (row.tenant_id) {
              await ticketRepo.evaluateSlaEscalations(row.tenant_id).catch(() => undefined);
            }
          }
        } catch {
          // Ignore if DB pool is closed during shutdown
        }
      })();
    }, 30_000);
    slaWorkerInterval.unref?.();
    server.on('close', () => clearInterval(slaWorkerInterval));
  }

  server.on('close', () => {
    for (const t of activeStreamTimers) {
      clearInterval(t);
    }
    activeStreamTimers.clear();
    sseClients.clear();
  });

  return server;
}

/**
 * Reads the exact UTF-8 request body string for HMAC signature verification.
 */
async function readRequestRawText(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length === 0 ? '' : Buffer.concat(chunks).toString('utf-8');
}

/**
 * Safely parses JSON request body or returns raw string / empty object.
 */
async function readRawRequestBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

async function parseRequestBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) {
    return {};
  }
  const text = Buffer.concat(chunks).toString('utf-8').trim();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
