/**
 * @panoptesh/web-enterprise — Live PostgreSQL Snapshot Cache & Topology Synchronizer
 *
 * Bridges async PostgreSQL 17.11 OLTP queries (`FacilityTopologyRepository` &
 * `DynamicDomainTableRepository`) into synchronous SSR screen rendering and keeps
 * `StatefulRouterSynchronizer` unit inventory synchronized with `public.physical_unit`.
 */

import {
  getSharedPostgresPoolDriver,
  FacilityTopologyRepository,
  DynamicDomainTableRepository,
  OtaChannelManagerRepository,
  RmsRateCalendarRepository,
  RmsPaceForecastRepository,
  ReservationLifecycleRepository,
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CoreStaffIamRepository,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
  CanonicalFnbSpaRepository,
  type FacilityTopologySnapshot,
  type PropertyProfileRow,
  type AuditEventRow,
  type FolioInvoiceRow,
  type OutboundMessageRow,
  type OtaConnectionRow,
  type OtaSkuMappingRow,
  type DailyRateGridRow,
  type GuestProfile360Row,
  type ReservationLifecycleRow,
  type FolioSummaryRow,
  type CoreFolioLedgerEntryRow,
  type CoreNightAuditRunRow,
  type NightAuditPreCheckReport,
  type LiveManagementFlashReport,
  type CityLedgerAgingReport,
  type CashierShiftListRow,
  type ProfitCenterOption,
  type AdvanceDepositBalanceRow,
  type ResolvedTenderGlAccount,
  type RmsPaceReport,
  type RmsBarThresholdRuleRow,
  type RmsBarRecommendationRow,
  type B2bAllotmentBlockSummaryRow,
  type SpaWorkbenchSnapshot,
  type CoreHkCleaningTaskRow,
  type CoreCmmsWorkOrderRow,
  type StaffIamUserRow,
} from '@panoptesh/db';

export interface LivePgPaginationMeta {
  readonly totalCount: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly hasMore: boolean;
  readonly startDate?: string | null;
  readonly endDate?: string | null;
}

export interface LivePgRefreshWindowOptions {
  readonly startDate?: string | undefined;
  readonly endDate?: string | undefined;
  readonly page?: number | undefined;
  readonly pageSize?: number | undefined;
}

export interface LivePgTenantSnapshot {
  readonly tenantId: string;
  readonly refreshedAtIso: string;
  readonly facilityTopology: FacilityTopologySnapshot;
  readonly propertyProfile: PropertyProfileRow | null;
  readonly pgTables: Readonly<Record<string, readonly Record<string, unknown>[]>>;
  readonly otaConnections: readonly OtaConnectionRow[];
  readonly otaSkuMappings: readonly OtaSkuMappingRow[];
  readonly dailyRates: readonly DailyRateGridRow[];
  readonly guestProfiles: readonly GuestProfile360Row[];
  readonly pgReservations: readonly ReservationLifecycleRow[];
  readonly reservationPagination?: LivePgPaginationMeta;
  readonly folioSummaries: readonly FolioSummaryRow[];
  readonly folioEntries: readonly CoreFolioLedgerEntryRow[];
  readonly folioEntryPagination?: LivePgPaginationMeta;
  readonly nightAuditState: { readonly currentBusinessDate: string; readonly runs: readonly CoreNightAuditRunRow[] };
  readonly nightAuditPreCheck: NightAuditPreCheckReport | null;
  readonly managementFlash: LiveManagementFlashReport | null;
  readonly hkTasks: readonly CoreHkCleaningTaskRow[];
  readonly cmmsWorkOrders: readonly CoreCmmsWorkOrderRow[];
  readonly staffUsers: readonly StaffIamUserRow[];
  readonly auditEvents: readonly AuditEventRow[];
  readonly folioInvoices: readonly FolioInvoiceRow[];
  readonly outboundMessages: readonly OutboundMessageRow[];
  readonly spaWorkbenchSnapshot?: SpaWorkbenchSnapshot;
  readonly cityLedgerAging?: CityLedgerAgingReport | null;
  readonly cashierWorkbench?: {
    readonly shifts: readonly CashierShiftListRow[];
    readonly profitCenters: readonly ProfitCenterOption[];
    readonly activeTenders: readonly ResolvedTenderGlAccount[];
  } | null;
  readonly depositQueue?: readonly AdvanceDepositBalanceRow[] | null;
  readonly rmsPaceReport?: RmsPaceReport | null;
  readonly rmsBarRules?: readonly RmsBarThresholdRuleRow[];
  readonly rmsBarRecommendations?: readonly RmsBarRecommendationRow[];
  readonly b2bAllotments?: readonly B2bAllotmentBlockSummaryRow[];
  readonly viewUnits?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly viewReservations?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly snapshotError?: string | null;
  readonly stayOccupants: readonly {
    readonly stay_id: string;
    readonly reservation_id: string;
    readonly pnr_code: string;
    readonly unit_number: string;
    readonly guest_name: string;
    readonly citizenship_country: string;
    readonly tckn_or_passport: string | null;
    readonly kbs_arrival_status: string;
    readonly occupant_status: string;
  }[];
}

const tenantPgCache = new Map<string, LivePgTenantSnapshot>();

let cachedFacilityRepo: FacilityTopologyRepository | null = null;
let cachedDynamicRepo: DynamicDomainTableRepository | null = null;
let cachedOtaRepo: OtaChannelManagerRepository | null = null;
let cachedRateRepo: RmsRateCalendarRepository | null = null;
let cachedRmsPaceRepo: RmsPaceForecastRepository | null = null;
let cachedResRepo: ReservationLifecycleRepository | null = null;
let cachedFolioRepo: CoreFolioAndNightAuditRepository | null = null;
let cachedHkCmmsRepo: CoreHkAndCmmsRepository | null = null;
let cachedStaffRepo: CoreStaffIamRepository | null = null;
let cachedOpsRepo: CorePmsOperationsRepository | null = null;
let cachedExtHubRepo: ExternalIntegrationHubRepository | null = null;
let cachedFnbSpaRepo: CanonicalFnbSpaRepository | null = null;

export function getFacilityTopologyRepo(): FacilityTopologyRepository {
  if (!cachedFacilityRepo) {
    cachedFacilityRepo = new FacilityTopologyRepository(getSharedPostgresPoolDriver());
  }
  return cachedFacilityRepo;
}

export function getDynamicDomainTableRepo(): DynamicDomainTableRepository {
  if (!cachedDynamicRepo) {
    cachedDynamicRepo = new DynamicDomainTableRepository(getSharedPostgresPoolDriver());
  }
  return cachedDynamicRepo;
}

export function getOtaChannelManagerRepo(): OtaChannelManagerRepository {
  if (!cachedOtaRepo) {
    cachedOtaRepo = new OtaChannelManagerRepository(getSharedPostgresPoolDriver());
  }
  return cachedOtaRepo;
}

export function getRmsRateCalendarRepo(): RmsRateCalendarRepository {
  if (!cachedRateRepo) {
    cachedRateRepo = new RmsRateCalendarRepository(getSharedPostgresPoolDriver());
  }
  return cachedRateRepo;
}

export function getRmsPaceForecastRepo(): RmsPaceForecastRepository {
  if (!cachedRmsPaceRepo) {
    cachedRmsPaceRepo = new RmsPaceForecastRepository(getSharedPostgresPoolDriver());
  }
  return cachedRmsPaceRepo;
}

export function getReservationLifecycleRepo(): ReservationLifecycleRepository {
  if (!cachedResRepo) {
    cachedResRepo = new ReservationLifecycleRepository(getSharedPostgresPoolDriver());
  }
  return cachedResRepo;
}

export function getCoreFolioNightAuditRepo(): CoreFolioAndNightAuditRepository {
  if (!cachedFolioRepo) {
    cachedFolioRepo = new CoreFolioAndNightAuditRepository(getSharedPostgresPoolDriver());
  }
  return cachedFolioRepo;
}

export function getCoreHkCmmsRepo(): CoreHkAndCmmsRepository {
  if (!cachedHkCmmsRepo) {
    cachedHkCmmsRepo = new CoreHkAndCmmsRepository(getSharedPostgresPoolDriver());
  }
  return cachedHkCmmsRepo;
}

export function getCoreStaffIamRepo(): CoreStaffIamRepository {
  if (!cachedStaffRepo) {
    cachedStaffRepo = new CoreStaffIamRepository(getSharedPostgresPoolDriver());
  }
  return cachedStaffRepo;
}

export function getCorePmsOpsRepo(): CorePmsOperationsRepository {
  if (!cachedOpsRepo) {
    cachedOpsRepo = new CorePmsOperationsRepository(getSharedPostgresPoolDriver());
  }
  return cachedOpsRepo;
}

export function getExternalIntegrationHubRepo(): ExternalIntegrationHubRepository {
  if (!cachedExtHubRepo) {
    cachedExtHubRepo = new ExternalIntegrationHubRepository(getSharedPostgresPoolDriver());
  }
  return cachedExtHubRepo;
}

export function getCanonicalFnbSpaRepo(): CanonicalFnbSpaRepository {
  if (!cachedFnbSpaRepo) {
    cachedFnbSpaRepo = new CanonicalFnbSpaRepository(getSharedPostgresPoolDriver());
  }
  return cachedFnbSpaRepo;
}

export type LivePgRefreshScope =
  | 'core-pms'
  | 'hk-cmms'
  | 'ota-rates'
  | 'full'
  | { readonly dynamicTableKeys: readonly string[] };

export interface LivePgCacheTelemetry {
  readonly tenantId: string;
  readonly lastRefreshedAtIso: string | null;
  readonly lastRefreshScope: string | null;
  readonly lastRefreshDurationMs: number | null;
  readonly lastRefreshError: string | null;
  readonly lastRefreshErrorAtIso: string | null;
  readonly lastRevisionToken: string | null;
  readonly revisionCheckHits: number;
  readonly revisionCheckMisses: number;
  readonly fullRefreshCount: number;
  readonly scopedRefreshCount: number;
  readonly dynamicSnapshotCallCount: number;
}

interface MutableLivePgCacheTelemetry {
  tenantId: string;
  lastRefreshedAtIso: string | null;
  lastRefreshScope: string | null;
  lastRefreshDurationMs: number | null;
  lastRefreshError: string | null;
  lastRefreshErrorAtIso: string | null;
  lastRevisionToken: string | null;
  revisionCheckHits: number;
  revisionCheckMisses: number;
  fullRefreshCount: number;
  scopedRefreshCount: number;
  dynamicSnapshotCallCount: number;
}

export const LIVE_PG_SNAPSHOT_TTL_MS = 2000;
const DEFAULT_PAGINATED_WINDOW_SIZE = 500;
const MAX_CONCURRENT_PG_QUERIES = 4;

const tenantPgCacheFetchedAtMs = new Map<string, number>();
const tenantPgRevisionTokens = new Map<string, string>();
const tenantPgInFlight = new Map<string, Promise<LivePgTenantSnapshot | null>>();
const tenantPgTelemetry = new Map<string, MutableLivePgCacheTelemetry>();

function getOrInitTelemetry(tenantId: string): MutableLivePgCacheTelemetry {
  let rec = tenantPgTelemetry.get(tenantId);
  if (!rec) {
    rec = {
      tenantId,
      lastRefreshedAtIso: null,
      lastRefreshScope: null,
      lastRefreshDurationMs: null,
      lastRefreshError: null,
      lastRefreshErrorAtIso: null,
      lastRevisionToken: null,
      revisionCheckHits: 0,
      revisionCheckMisses: 0,
      fullRefreshCount: 0,
      scopedRefreshCount: 0,
      dynamicSnapshotCallCount: 0,
    };
    tenantPgTelemetry.set(tenantId, rec);
  }
  return rec;
}

export function getLivePgCacheTelemetry(tenantId = 'default-tenant'): LivePgCacheTelemetry {
  return { ...getOrInitTelemetry(tenantId) };
}

export function getCachedLivePgSnapshot(tenantId = 'default-tenant'): LivePgTenantSnapshot | null {
  return tenantPgCache.get(tenantId) ?? null;
}

/**
 * Invalidates the cached snapshot timestamp and revision token so the next refresh
 * queries PostgreSQL immediately.
 */
export function invalidateLivePgSnapshotCache(tenantId = 'default-tenant'): void {
  tenantPgCacheFetchedAtMs.delete(tenantId);
  tenantPgRevisionTokens.delete(tenantId);
}

/**
 * Executes async DB tasks with bounded concurrency (default <= 4) so a single
 * refresh never saturates the shared PostgreSQL pool (`max: 6`).
 */
async function runWithBoundedConcurrency<T>(
  tasks: readonly (() => Promise<T>)[],
  maxConcurrency = MAX_CONCURRENT_PG_QUERIES,
): Promise<T[]> {
  if (tasks.length === 0) {
    return [];
  }
  const results = new Array<T>(tasks.length);
  let nextIndex = 0;
  const workerCount = Math.min(maxConcurrency, tasks.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < tasks.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await tasks[currentIndex]!();
    }
  });
  await Promise.all(workers);
  return results;
}

function formatScopeLabel(scope: LivePgRefreshScope): string {
  if (typeof scope === 'string') {
    return scope;
  }
  return `dynamicTableKeys(${scope.dynamicTableKeys.length})`;
}

function buildImmutableRouterViewSnapshot(
  snapshot: Omit<LivePgTenantSnapshot, 'viewUnits' | 'viewReservations'>,
): Pick<LivePgTenantSnapshot, 'viewUnits' | 'viewReservations'> {
  const viewUnits: Record<string, Record<string, unknown>> = {};
  const parentEdgeMap = new Map<string, string[]>();
  const childParentMap = new Map<string, string>();
  for (const edge of snapshot.facilityTopology.lockOffEdges) {
    const list = parentEdgeMap.get(edge.parent_unit_id) ?? [];
    list.push(edge.child_unit_id);
    parentEdgeMap.set(edge.parent_unit_id, list);
    childParentMap.set(edge.child_unit_id, edge.parent_unit_id);
  }

  for (const u of snapshot.facilityTopology.units) {
    const children = parentEdgeMap.get(u.unit_id);
    const parentId = childParentMap.get(u.unit_id);
    const role = children && children.length > 0
      ? 'PARENT_COMPOSITE'
      : parentId
        ? 'CHILD_LEAF'
        : 'STANDALONE_UNIT';

    viewUnits[u.unit_number] = {
      unitId: u.unit_id,
      unitNumber: u.unit_number,
      categoryCode: `${u.block_code} · ${u.category_code}`,
      role,
      ...(children && children.length > 0 ? { childUnitIds: [...children] } : {}),
      ...(parentId ? { parentUnitId: parentId } : {}),
      foOccupancyStatus: (u.fo_occupancy_status || 'VACANT') as 'VACANT' | 'OCCUPIED' | 'RESERVED',
      hkConditionStatus: (u.hk_condition_status || 'INSPECTED') as 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'OOO',
      lockOffCoupled: Boolean(children?.length || parentId),
      isOutOfOrder: u.hk_condition_status === 'OUT_OF_ORDER' || u.hk_condition_status === 'OOO',
    };
  }

  const viewReservations: Record<string, Record<string, unknown>> = {};
  for (const r of snapshot.pgReservations) {
    if (r.reservation_status === 'CANCELLED' || r.reservation_status === 'NO_SHOW' || r.reservation_status === 'CHECKED_OUT') {
      continue;
    }
    viewReservations[r.pnr_code] = {
      reservationId: r.pnr_code,
      pgReservationUuid: r.reservation_id,
      pnr: r.pnr_code,
      guestName: `${r.guest_first_name} ${r.guest_last_name}`.trim(),
      guestFullName: `${r.guest_first_name} ${r.guest_last_name}`.trim(),
      unitNumber: r.unit_number ?? '',
      roomNumber: r.unit_number ?? '',
      assignedUnitId: r.assigned_unit_id ?? '',
      categoryCode: r.category_code ?? '',
      ratePlanCode: r.rate_plan_code ?? '',
      checkInDate: r.arrival_date,
      checkOutDate: r.departure_date,
      arrivalDate: r.arrival_date,
      departureDate: r.departure_date,
      status: r.reservation_status,
      reservationStatus: r.reservation_status,
    };
  }

  return { viewUnits, viewReservations };
}

function windowMatchesCachedPagination(
  cached: LivePgTenantSnapshot,
  windowOptions?: LivePgRefreshWindowOptions,
): boolean {
  const reqPage = windowOptions?.page ?? 1;
  const reqPageSize = windowOptions?.pageSize ?? DEFAULT_PAGINATED_WINDOW_SIZE;
  const reqStart = windowOptions?.startDate ?? null;
  const reqEnd = windowOptions?.endDate ?? null;
  const cur = cached.reservationPagination;
  if (!cur) {
    return reqPage === 1 && reqPageSize === DEFAULT_PAGINATED_WINDOW_SIZE && !reqStart && !reqEnd;
  }
  return (
    cur.page === reqPage &&
    cur.pageSize === reqPageSize &&
    (cur.startDate ?? null) === reqStart &&
    (cur.endDate ?? null) === reqEnd
  );
}

/**
 * Refreshes the live PostgreSQL snapshot for `tenantId` using a bounded `2000ms` TTL
 * paired with an O(1) cross-lambda PostgreSQL `tenant_revision_event` check (unless `force = true`),
 * supports narrow domain scopes (`'core-pms' | 'hk-cmms' | 'ota-rates' | 'full' | { dynamicTableKeys }`),
 * supports date-window & page-number pagination for Tape Chart & Folio ledger slices,
 * caps concurrent pool queries at `<= 4`, and builds immutable snapshot views without mutating
 * shared `StatefulRouterSynchronizer` state across concurrent requests.
 */
export async function refreshLivePgSnapshot(
  tenantId = 'default-tenant',
  force = false,
  scope: LivePgRefreshScope = 'full',
  windowOptions?: LivePgRefreshWindowOptions,
): Promise<LivePgTenantSnapshot | null> {
  const telemetry = getOrInitTelemetry(tenantId);
  let observedRevisionToken: string | null = null;
  const requestedWindow = {
    page: Math.max(1, Math.trunc(windowOptions?.page ?? 1)),
    pageSize: Math.min(1000, Math.max(1, Math.trunc(windowOptions?.pageSize ?? DEFAULT_PAGINATED_WINDOW_SIZE))),
    ...(windowOptions?.startDate ? { startDate: windowOptions.startDate } : {}),
    ...(windowOptions?.endDate ? { endDate: windowOptions.endDate } : {}),
  };

  if (!force) {
    const existingInFlight = tenantPgInFlight.get(tenantId);
    if (existingInFlight && !windowOptions) {
      return existingInFlight;
    }
    const cached = tenantPgCache.get(tenantId);
    const fetchedAtMs = tenantPgCacheFetchedAtMs.get(tenantId) ?? 0;
    if (
      cached &&
      windowMatchesCachedPagination(cached, requestedWindow) &&
      Date.now() - fetchedAtMs < LIVE_PG_SNAPSHOT_TTL_MS
    ) {
      const cachedRevision = tenantPgRevisionTokens.get(tenantId);
      if (cachedRevision) {
        try {
          const currentRevision = await getDynamicDomainTableRepo().queryTenantRevisionToken(tenantId);
          observedRevisionToken = currentRevision;
          if (currentRevision === cachedRevision) {
            telemetry.revisionCheckHits += 1;
            return cached;
          }
          telemetry.revisionCheckMisses += 1;
        } catch (revErr) {
          const revMsg = revErr instanceof Error ? revErr.message : String(revErr);
          telemetry.lastRefreshError = `revision-check: ${revMsg}`;
          telemetry.lastRefreshErrorAtIso = new Date().toISOString();
          const degraded = { ...cached, snapshotError: telemetry.lastRefreshError };
          tenantPgCache.set(tenantId, degraded);
          return degraded;
        }
      } else {
        return cached;
      }
    }
  } else {
    tenantPgCacheFetchedAtMs.delete(tenantId);
    tenantPgRevisionTokens.delete(tenantId);
  }

  let activePromise: Promise<LivePgTenantSnapshot | null> | undefined;
  const createdPromise = (async (): Promise<LivePgTenantSnapshot | null> => {
    const startedAtMs = Date.now();
    try {
      const facilityRepo = getFacilityTopologyRepo();
      const dynamicRepo = getDynamicDomainTableRepo();
      const otaRepo = getOtaChannelManagerRepo();
      const rateRepo = getRmsRateCalendarRepo();
      const rmsPaceRepo = getRmsPaceForecastRepo();
      const resRepo = getReservationLifecycleRepo();
      const folioRepo = getCoreFolioNightAuditRepo();
      const hkCmmsRepo = getCoreHkCmmsRepo();
      const staffRepo = getCoreStaffIamRepo();
      const opsRepo = getCorePmsOpsRepo();
      const fnbSpaRepo = getCanonicalFnbSpaRepo();

      const existingCached = tenantPgCache.get(tenantId) ?? null;
      const effectiveScope: LivePgRefreshScope = existingCached ? scope : 'full';
      const nowIso = new Date().toISOString();

      let snapshot: LivePgTenantSnapshot;
      let nextRevisionToken = observedRevisionToken;

      if (existingCached && effectiveScope === 'core-pms') {
        const [
          facilityTopology,
          propertyProfile,
          guestProfiles,
          pgReservationPage,
          folioSummaries,
          folioEntryPage,
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          stayOccupants,
          auditEvents,
          folioInvoices,
          spaWorkbenchSnapshot,
          cityLedgerAging,
          cashierShifts,
          activeProfitCenters,
          activeTenders,
          advanceDepositBalances,
          rmsPaceReport,
          rmsBarRules,
          rmsBarRecommendationsResult,
          b2bAllotments,
          revToken,
        ] = (await runWithBoundedConcurrency<unknown>([
          () => facilityRepo.getFullTopologySnapshot(tenantId),
          () => facilityRepo.getPropertyProfile(tenantId),
          () => resRepo.listProfiles(tenantId, undefined, 100),
          () => resRepo.listReservationsPaginated(tenantId, requestedWindow),
          () => folioRepo.listFolioSummaries(tenantId, 100),
          () => folioRepo.listFolioEntriesPaginated(tenantId, requestedWindow),
          () => folioRepo.listNightAuditRuns(tenantId),
          () => folioRepo.getNightAuditPreCheck(tenantId),
          () => folioRepo.getLiveManagementFlash(tenantId),
          () => resRepo.listStayOccupants(tenantId, undefined, 100),
          () => opsRepo.listAuditEvents(tenantId, 50),
          () => opsRepo.listFolioInvoices(tenantId, 50),
          () => fnbSpaRepo.listSpaWorkbenchSnapshot(tenantId),
          () => folioRepo.getCityLedgerAging(tenantId),
          () => folioRepo.listCashierShifts(tenantId, { limit: 50 }),
          () => folioRepo.listActiveProfitCenters(tenantId),
          () => folioRepo.listActiveTenders(tenantId),
          () => folioRepo.listAdvanceDepositBalances(tenantId, { limit: 100 }),
          () => rmsPaceRepo.getPaceReport(tenantId, { horizonDays: 30 }),
          () => rmsPaceRepo.listBarRules(tenantId),
          () => rmsPaceRepo.getBarRecommendations(tenantId, { horizonDays: 30 }),
          () => resRepo.listB2bAllotments(tenantId),
          () => dynamicRepo.queryTenantRevisionToken(tenantId),
        ])) as [
          FacilityTopologySnapshot,
          PropertyProfileRow | null,
          GuestProfile360Row[],
          Awaited<ReturnType<ReservationLifecycleRepository['listReservationsPaginated']>>,
          FolioSummaryRow[],
          Awaited<ReturnType<CoreFolioAndNightAuditRepository['listFolioEntriesPaginated']>>,
          { currentBusinessDate: string; runs: CoreNightAuditRunRow[] },
          NightAuditPreCheckReport | null,
          LiveManagementFlashReport | null,
          LivePgTenantSnapshot['stayOccupants'],
          AuditEventRow[],
          FolioInvoiceRow[],
          SpaWorkbenchSnapshot,
          CityLedgerAgingReport,
          readonly CashierShiftListRow[],
          readonly ProfitCenterOption[],
          readonly ResolvedTenderGlAccount[],
          readonly AdvanceDepositBalanceRow[],
          RmsPaceReport,
          readonly RmsBarThresholdRuleRow[],
          { readonly snapshotDate: string | null; readonly rows: readonly RmsBarRecommendationRow[] },
          B2bAllotmentBlockSummaryRow[],
          string,
        ];

        nextRevisionToken = revToken;
        const baseSnap: LivePgTenantSnapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          facilityTopology,
          propertyProfile,
          guestProfiles,
          pgReservations: pgReservationPage.rows,
          reservationPagination: {
            totalCount: pgReservationPage.totalCount,
            page: pgReservationPage.page,
            pageSize: pgReservationPage.pageSize,
            totalPages: pgReservationPage.totalPages,
            hasMore: pgReservationPage.hasMore,
            startDate: windowOptions?.startDate ?? null,
            endDate: windowOptions?.endDate ?? null,
          },
          folioSummaries,
          folioEntries: folioEntryPage.rows,
          folioEntryPagination: {
            totalCount: folioEntryPage.totalCount,
            page: folioEntryPage.page,
            pageSize: folioEntryPage.pageSize,
            totalPages: folioEntryPage.totalPages,
            hasMore: folioEntryPage.hasMore,
            startDate: windowOptions?.startDate ?? null,
            endDate: windowOptions?.endDate ?? null,
          },
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          stayOccupants,
          auditEvents,
          folioInvoices,
          spaWorkbenchSnapshot,
          cityLedgerAging,
          cashierWorkbench: {
            shifts: cashierShifts,
            profitCenters: activeProfitCenters,
            activeTenders,
          },
          depositQueue: advanceDepositBalances,
          rmsPaceReport,
          rmsBarRules,
          rmsBarRecommendations: rmsBarRecommendationsResult.rows,
          b2bAllotments,
          snapshotError: null,
        };
        snapshot = {
          ...baseSnap,
          ...buildImmutableRouterViewSnapshot(baseSnap),
        };
        telemetry.scopedRefreshCount += 1;
      } else if (existingCached && effectiveScope === 'hk-cmms') {
        const [facilityTopology, hkTasks, cmmsWorkOrders, auditEvents, revToken] =
          (await runWithBoundedConcurrency<unknown>([
            () => facilityRepo.getFullTopologySnapshot(tenantId),
            () => hkCmmsRepo.listHkTasks(tenantId, 100),
            () => hkCmmsRepo.listWorkOrders(tenantId, 100),
            () => opsRepo.listAuditEvents(tenantId, 50),
            () => dynamicRepo.queryTenantRevisionToken(tenantId),
          ])) as [
            FacilityTopologySnapshot,
            CoreHkCleaningTaskRow[],
            CoreCmmsWorkOrderRow[],
            AuditEventRow[],
            string,
          ];

        nextRevisionToken = revToken;
        const baseHkSnap: LivePgTenantSnapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          facilityTopology,
          hkTasks,
          cmmsWorkOrders,
          auditEvents,
          snapshotError: null,
        };
        snapshot = {
          ...baseHkSnap,
          ...buildImmutableRouterViewSnapshot(baseHkSnap),
        };
        telemetry.scopedRefreshCount += 1;
      } else if (existingCached && effectiveScope === 'ota-rates') {
        const [otaConnections, otaSkuMappings, dailyRates, rmsPaceReport, rmsBarRules, rmsBarRecommendationsResult, revToken] =
          (await runWithBoundedConcurrency<unknown>([
            () => otaRepo.listConnections(tenantId),
            () => otaRepo.listSkuMappings(tenantId),
            () => rateRepo.listDailyRates(tenantId, { limit: 120 }),
            () => rmsPaceRepo.getPaceReport(tenantId, { horizonDays: 30 }),
            () => rmsPaceRepo.listBarRules(tenantId),
            () => rmsPaceRepo.getBarRecommendations(tenantId, { horizonDays: 30 }),
            () => dynamicRepo.queryTenantRevisionToken(tenantId),
          ])) as [
            OtaConnectionRow[],
            OtaSkuMappingRow[],
            DailyRateGridRow[],
            RmsPaceReport,
            readonly RmsBarThresholdRuleRow[],
            { readonly snapshotDate: string | null; readonly rows: readonly RmsBarRecommendationRow[] },
            string,
          ];

        nextRevisionToken = revToken;
        snapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          otaConnections,
          otaSkuMappings,
          dailyRates,
          rmsPaceReport,
          rmsBarRules,
          rmsBarRecommendations: rmsBarRecommendationsResult.rows,
        };
        telemetry.scopedRefreshCount += 1;
      } else if (
        existingCached &&
        typeof effectiveScope === 'object' &&
        'dynamicTableKeys' in effectiveScope
      ) {
        const partialPgTables = await dynamicRepo.queryAllDomainTablesSnapshot(
          tenantId,
          100,
          effectiveScope.dynamicTableKeys,
        );
        telemetry.dynamicSnapshotCallCount += 1;
        snapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          pgTables: {
            ...existingCached.pgTables,
            ...partialPgTables,
          },
          snapshotError: null,
        };
        telemetry.scopedRefreshCount += 1;
      } else {
        const [
          facilityTopology,
          propertyProfile,
          pgTables,
          otaConnections,
          otaSkuMappings,
          dailyRates,
          guestProfiles,
          pgReservationPage,
          folioSummaries,
          folioEntryPage,
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          hkTasks,
          cmmsWorkOrders,
          staffUsers,
          stayOccupants,
          auditEvents,
          folioInvoices,
          outboundMessages,
          spaWorkbenchSnapshot,
          cityLedgerAging,
          cashierShifts,
          activeProfitCenters,
          activeTenders,
          advanceDepositBalances,
          rmsPaceReport,
          rmsBarRules,
          rmsBarRecommendationsResult,
          b2bAllotments,
          revToken,
        ] = (await runWithBoundedConcurrency<unknown>([
          () => facilityRepo.getFullTopologySnapshot(tenantId),
          () => facilityRepo.getPropertyProfile(tenantId),
          () => {
            telemetry.dynamicSnapshotCallCount += 1;
            return dynamicRepo.queryAllDomainTablesSnapshot(tenantId, 100);
          },
          () => otaRepo.listConnections(tenantId),
          () => otaRepo.listSkuMappings(tenantId),
          () => rateRepo.listDailyRates(tenantId, { limit: 120 }),
          () => resRepo.listProfiles(tenantId, undefined, 100),
          () => resRepo.listReservationsPaginated(tenantId, requestedWindow),
          () => folioRepo.listFolioSummaries(tenantId, 100),
          () => folioRepo.listFolioEntriesPaginated(tenantId, requestedWindow),
          () => folioRepo.listNightAuditRuns(tenantId),
          () => folioRepo.getNightAuditPreCheck(tenantId),
          () => folioRepo.getLiveManagementFlash(tenantId),
          () => hkCmmsRepo.listHkTasks(tenantId, 100),
          () => hkCmmsRepo.listWorkOrders(tenantId, 100),
          () => staffRepo.listStaffUsers(tenantId, 100),
          () => resRepo.listStayOccupants(tenantId, undefined, 100),
          () => opsRepo.listAuditEvents(tenantId, 50),
          () => opsRepo.listFolioInvoices(tenantId, 50),
          () => opsRepo.listOutboundMessages(tenantId, 50),
          () => fnbSpaRepo.listSpaWorkbenchSnapshot(tenantId),
          () => folioRepo.getCityLedgerAging(tenantId),
          () => folioRepo.listCashierShifts(tenantId, { limit: 50 }),
          () => folioRepo.listActiveProfitCenters(tenantId),
          () => folioRepo.listActiveTenders(tenantId),
          () => folioRepo.listAdvanceDepositBalances(tenantId, { limit: 100 }),
          () => rmsPaceRepo.getPaceReport(tenantId, { horizonDays: 30 }),
          () => rmsPaceRepo.listBarRules(tenantId),
          () => rmsPaceRepo.getBarRecommendations(tenantId, { horizonDays: 30 }),
          () => resRepo.listB2bAllotments(tenantId),
          () => dynamicRepo.queryTenantRevisionToken(tenantId),
        ])) as [
          FacilityTopologySnapshot,
          PropertyProfileRow | null,
          Readonly<Record<string, readonly Record<string, unknown>[]>>,
          OtaConnectionRow[],
          OtaSkuMappingRow[],
          DailyRateGridRow[],
          GuestProfile360Row[],
          Awaited<ReturnType<ReservationLifecycleRepository['listReservationsPaginated']>>,
          FolioSummaryRow[],
          Awaited<ReturnType<CoreFolioAndNightAuditRepository['listFolioEntriesPaginated']>>,
          { currentBusinessDate: string; runs: CoreNightAuditRunRow[] },
          NightAuditPreCheckReport | null,
          LiveManagementFlashReport | null,
          CoreHkCleaningTaskRow[],
          CoreCmmsWorkOrderRow[],
          StaffIamUserRow[],
          LivePgTenantSnapshot['stayOccupants'],
          AuditEventRow[],
          FolioInvoiceRow[],
          OutboundMessageRow[],
          SpaWorkbenchSnapshot,
          CityLedgerAgingReport,
          readonly CashierShiftListRow[],
          readonly ProfitCenterOption[],
          readonly ResolvedTenderGlAccount[],
          readonly AdvanceDepositBalanceRow[],
          RmsPaceReport,
          readonly RmsBarThresholdRuleRow[],
          { readonly snapshotDate: string | null; readonly rows: readonly RmsBarRecommendationRow[] },
          B2bAllotmentBlockSummaryRow[],
          string,
        ];

        nextRevisionToken = revToken;
        const baseFullSnap: LivePgTenantSnapshot = {
          tenantId,
          refreshedAtIso: nowIso,
          facilityTopology,
          propertyProfile,
          pgTables,
          otaConnections,
          otaSkuMappings,
          dailyRates,
          guestProfiles,
          pgReservations: pgReservationPage.rows,
          reservationPagination: {
            totalCount: pgReservationPage.totalCount,
            page: pgReservationPage.page,
            pageSize: pgReservationPage.pageSize,
            totalPages: pgReservationPage.totalPages,
            hasMore: pgReservationPage.hasMore,
            startDate: windowOptions?.startDate ?? null,
            endDate: windowOptions?.endDate ?? null,
          },
          folioSummaries,
          folioEntries: folioEntryPage.rows,
          folioEntryPagination: {
            totalCount: folioEntryPage.totalCount,
            page: folioEntryPage.page,
            pageSize: folioEntryPage.pageSize,
            totalPages: folioEntryPage.totalPages,
            hasMore: folioEntryPage.hasMore,
            startDate: windowOptions?.startDate ?? null,
            endDate: windowOptions?.endDate ?? null,
          },
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          hkTasks,
          cmmsWorkOrders,
          staffUsers,
          stayOccupants,
          auditEvents,
          folioInvoices,
          outboundMessages,
          spaWorkbenchSnapshot,
          cityLedgerAging,
          cashierWorkbench: {
            shifts: cashierShifts,
            profitCenters: activeProfitCenters,
            activeTenders,
          },
          depositQueue: advanceDepositBalances,
          rmsPaceReport,
          rmsBarRules,
          rmsBarRecommendations: rmsBarRecommendationsResult.rows,
          b2bAllotments,
          snapshotError: null,
        };
        snapshot = {
          ...baseFullSnap,
          ...buildImmutableRouterViewSnapshot(baseFullSnap),
        };
        telemetry.fullRefreshCount += 1;
      }

      tenantPgCache.set(tenantId, snapshot);
      tenantPgCacheFetchedAtMs.set(tenantId, Date.now());
      if (nextRevisionToken) {
        tenantPgRevisionTokens.set(tenantId, nextRevisionToken);
      }

      telemetry.lastRefreshedAtIso = snapshot.refreshedAtIso;
      telemetry.lastRefreshScope = formatScopeLabel(effectiveScope);
      telemetry.lastRefreshDurationMs = Date.now() - startedAtMs;
      telemetry.lastRefreshError = null;
      telemetry.lastRevisionToken = nextRevisionToken ?? tenantPgRevisionTokens.get(tenantId) ?? null;

      return snapshot;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      telemetry.lastRefreshError = errMsg;
      telemetry.lastRefreshErrorAtIso = new Date().toISOString();
      telemetry.lastRefreshDurationMs = Date.now() - startedAtMs;
      console.warn(`[live-pg-cache] refreshLivePgSnapshot(${tenantId}) failed:`, errMsg);
      const existingCached = tenantPgCache.get(tenantId);
      if (existingCached) {
        const degraded = { ...existingCached, snapshotError: errMsg };
        tenantPgCache.set(tenantId, degraded);
        return degraded;
      }
      return null;
    } finally {
      if (activePromise && tenantPgInFlight.get(tenantId) === activePromise) {
        tenantPgInFlight.delete(tenantId);
      }
    }
  })();
  activePromise = createdPromise;

  if (!force && !windowOptions) {
    tenantPgInFlight.set(tenantId, createdPromise);
  }
  return createdPromise;
}
