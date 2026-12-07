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
  ReservationLifecycleRepository,
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CoreStaffIamRepository,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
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
  type CoreHkCleaningTaskRow,
  type CoreCmmsWorkOrderRow,
  type StaffIamUserRow,
} from '@panoptesh/db';
import { getRouterStateSynchronizer } from '@panoptesh/edge-api-server';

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
  readonly folioSummaries: readonly FolioSummaryRow[];
  readonly folioEntries: readonly CoreFolioLedgerEntryRow[];
  readonly nightAuditState: { readonly currentBusinessDate: string; readonly runs: readonly CoreNightAuditRunRow[] };
  readonly nightAuditPreCheck: NightAuditPreCheckReport | null;
  readonly managementFlash: LiveManagementFlashReport | null;
  readonly hkTasks: readonly CoreHkCleaningTaskRow[];
  readonly cmmsWorkOrders: readonly CoreCmmsWorkOrderRow[];
  readonly staffUsers: readonly StaffIamUserRow[];
  readonly auditEvents: readonly AuditEventRow[];
  readonly folioInvoices: readonly FolioInvoiceRow[];
  readonly outboundMessages: readonly OutboundMessageRow[];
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
let cachedResRepo: ReservationLifecycleRepository | null = null;
let cachedFolioRepo: CoreFolioAndNightAuditRepository | null = null;
let cachedHkCmmsRepo: CoreHkAndCmmsRepository | null = null;
let cachedStaffRepo: CoreStaffIamRepository | null = null;
let cachedOpsRepo: CorePmsOperationsRepository | null = null;
let cachedExtHubRepo: ExternalIntegrationHubRepository | null = null;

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
const PG_TABLES_FRESHNESS_TTL_MS = 15000;
const MAX_CONCURRENT_PG_QUERIES = 4;

const tenantPgCacheFetchedAtMs = new Map<string, number>();
const tenantPgTablesFetchedAtMs = new Map<string, number>();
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

function syncRouterStateFromSnapshot(tenantId: string, snapshot: LivePgTenantSnapshot): void {
  const synchronizer = getRouterStateSynchronizer(tenantId);
  if (snapshot.nightAuditState?.currentBusinessDate) {
    synchronizer.state.businessDate = snapshot.nightAuditState.currentBusinessDate;
  }

  // Sync real PostgreSQL physical units EXCLUSIVELY into StatefulRouterSynchronizer.
  // Always clear in-memory units so an empty PostgreSQL tenant renders empty (never stale demo rooms).
  const unitsMap = synchronizer.state.units;
  unitsMap.clear();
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

    const liveRec = {
      unitId: u.unit_id,
      unitNumber: u.unit_number,
      categoryCode: `${u.block_code} · ${u.category_code}`,
      role,
      ...(children && children.length > 0 ? { childUnitIds: children } : {}),
      ...(parentId ? { parentUnitId: parentId } : {}),
      foOccupancyStatus: (u.fo_occupancy_status || 'VACANT') as 'VACANT' | 'OCCUPIED' | 'RESERVED',
      hkConditionStatus: (u.hk_condition_status || 'INSPECTED') as 'INSPECTED' | 'CLEAN' | 'DIRTY' | 'OOO',
      lockOffCoupled: Boolean(children?.length || parentId),
      isOutOfOrder: u.hk_condition_status === 'OUT_OF_ORDER' || u.hk_condition_status === 'OOO',
    };
    unitsMap.set(u.unit_number, liveRec as never);
  }

  // Sync real PostgreSQL reservations directly into Tape Chart liveReservations (always clear first)
  synchronizer.state.liveReservations.clear();
  for (const r of snapshot.pgReservations) {
    if (r.reservation_status === 'CANCELLED' || r.reservation_status === 'NO_SHOW' || r.reservation_status === 'CHECKED_OUT') {
      continue;
    }
    synchronizer.state.liveReservations.set(r.pnr_code, {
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
    });
  }

  // Never leave stale demo folios, outbox items, or WMS lots in synchronizer memory
  synchronizer.state.liveFolios.clear();
  synchronizer.state.liveOutboxItems.length = 0;
  synchronizer.state.liveLots.length = 0;
}

/**
 * Refreshes the live PostgreSQL snapshot for `tenantId` using a bounded `2000ms` TTL
 * paired with a 1-query cross-lambda PostgreSQL revision check (unless `force = true`),
 * supports narrow domain scopes (`'core-pms' | 'hk-cmms' | 'ota-rates' | 'full' | { dynamicTableKeys }`),
 * caps concurrent pool queries at `<= 4`, and synchronizes `public.physical_unit` rows
 * into `StatefulRouterSynchronizer.state.units`.
 */
export async function refreshLivePgSnapshot(
  tenantId = 'default-tenant',
  force = false,
  scope: LivePgRefreshScope = 'full',
): Promise<LivePgTenantSnapshot | null> {
  const telemetry = getOrInitTelemetry(tenantId);
  let observedRevisionToken: string | null = null;

  if (!force) {
    const existingInFlight = tenantPgInFlight.get(tenantId);
    if (existingInFlight) {
      return existingInFlight;
    }
    const cached = tenantPgCache.get(tenantId);
    const fetchedAtMs = tenantPgCacheFetchedAtMs.get(tenantId) ?? 0;
    if (cached && Date.now() - fetchedAtMs < LIVE_PG_SNAPSHOT_TTL_MS) {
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
          return cached;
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
      const resRepo = getReservationLifecycleRepo();
      const folioRepo = getCoreFolioNightAuditRepo();
      const hkCmmsRepo = getCoreHkCmmsRepo();
      const staffRepo = getCoreStaffIamRepo();
      const opsRepo = getCorePmsOpsRepo();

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
          pgReservations,
          folioSummaries,
          folioEntries,
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          stayOccupants,
          auditEvents,
          folioInvoices,
          revToken,
        ] = (await runWithBoundedConcurrency<unknown>([
          () => facilityRepo.getFullTopologySnapshot(tenantId),
          () => facilityRepo.getPropertyProfile(tenantId),
          () => resRepo.listProfiles(tenantId, undefined, 100),
          () => resRepo.listReservations(tenantId, 100),
          () => folioRepo.listFolioSummaries(tenantId, 100),
          () => folioRepo.listFolioEntries(tenantId, undefined, 120),
          () => folioRepo.listNightAuditRuns(tenantId),
          () => folioRepo.getNightAuditPreCheck(tenantId),
          () => folioRepo.getLiveManagementFlash(tenantId),
          () => resRepo.listStayOccupants(tenantId, undefined, 100),
          () => opsRepo.listAuditEvents(tenantId, 50),
          () => opsRepo.listFolioInvoices(tenantId, 50),
          () => dynamicRepo.queryTenantRevisionToken(tenantId),
        ])) as [
          FacilityTopologySnapshot,
          PropertyProfileRow | null,
          GuestProfile360Row[],
          ReservationLifecycleRow[],
          FolioSummaryRow[],
          CoreFolioLedgerEntryRow[],
          { currentBusinessDate: string; runs: CoreNightAuditRunRow[] },
          NightAuditPreCheckReport | null,
          LiveManagementFlashReport | null,
          LivePgTenantSnapshot['stayOccupants'],
          AuditEventRow[],
          FolioInvoiceRow[],
          string,
        ];

        nextRevisionToken = revToken;
        snapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          facilityTopology,
          propertyProfile,
          guestProfiles,
          pgReservations,
          folioSummaries,
          folioEntries,
          nightAuditState,
          nightAuditPreCheck,
          managementFlash,
          stayOccupants,
          auditEvents,
          folioInvoices,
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
        snapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          facilityTopology,
          hkTasks,
          cmmsWorkOrders,
          auditEvents,
        };
        telemetry.scopedRefreshCount += 1;
      } else if (existingCached && effectiveScope === 'ota-rates') {
        const [otaConnections, otaSkuMappings, dailyRates, revToken] =
          (await runWithBoundedConcurrency<unknown>([
            () => otaRepo.listConnections(tenantId),
            () => otaRepo.listSkuMappings(tenantId),
            () => rateRepo.listDailyRates(tenantId, { limit: 120 }),
            () => dynamicRepo.queryTenantRevisionToken(tenantId),
          ])) as [OtaConnectionRow[], OtaSkuMappingRow[], DailyRateGridRow[], string];

        nextRevisionToken = revToken;
        snapshot = {
          ...existingCached,
          refreshedAtIso: nowIso,
          otaConnections,
          otaSkuMappings,
          dailyRates,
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
        };
        telemetry.scopedRefreshCount += 1;
      } else {
        const pgTablesFetchedAtMs = tenantPgTablesFetchedAtMs.get(tenantId) ?? 0;
        const shouldRefreshDynamicTables =
          !existingCached ||
          force ||
          Date.now() - pgTablesFetchedAtMs >= PG_TABLES_FRESHNESS_TTL_MS;

        const [
          facilityTopology,
          propertyProfile,
          pgTables,
          otaConnections,
          otaSkuMappings,
          dailyRates,
          guestProfiles,
          pgReservations,
          folioSummaries,
          folioEntries,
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
          revToken,
        ] = (await runWithBoundedConcurrency<unknown>([
          () => facilityRepo.getFullTopologySnapshot(tenantId),
          () => facilityRepo.getPropertyProfile(tenantId),
          () => {
            if (shouldRefreshDynamicTables) {
              telemetry.dynamicSnapshotCallCount += 1;
              return dynamicRepo.queryAllDomainTablesSnapshot(tenantId, 100);
            }
            return Promise.resolve(existingCached!.pgTables);
          },
          () => otaRepo.listConnections(tenantId),
          () => otaRepo.listSkuMappings(tenantId),
          () => rateRepo.listDailyRates(tenantId, { limit: 120 }),
          () => resRepo.listProfiles(tenantId, undefined, 100),
          () => resRepo.listReservations(tenantId, 100),
          () => folioRepo.listFolioSummaries(tenantId, 100),
          () => folioRepo.listFolioEntries(tenantId, undefined, 120),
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
          () => dynamicRepo.queryTenantRevisionToken(tenantId),
        ])) as [
          FacilityTopologySnapshot,
          PropertyProfileRow | null,
          Readonly<Record<string, readonly Record<string, unknown>[]>>,
          OtaConnectionRow[],
          OtaSkuMappingRow[],
          DailyRateGridRow[],
          GuestProfile360Row[],
          ReservationLifecycleRow[],
          FolioSummaryRow[],
          CoreFolioLedgerEntryRow[],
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
          string,
        ];

        if (shouldRefreshDynamicTables) {
          tenantPgTablesFetchedAtMs.set(tenantId, Date.now());
        }
        nextRevisionToken = revToken;
        snapshot = {
          tenantId,
          refreshedAtIso: nowIso,
          facilityTopology,
          propertyProfile,
          pgTables,
          otaConnections,
          otaSkuMappings,
          dailyRates,
          guestProfiles,
          pgReservations,
          folioSummaries,
          folioEntries,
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
        };
        telemetry.fullRefreshCount += 1;
      }

      tenantPgCache.set(tenantId, snapshot);
      tenantPgCacheFetchedAtMs.set(tenantId, Date.now());
      if (nextRevisionToken) {
        tenantPgRevisionTokens.set(tenantId, nextRevisionToken);
      }

      if (
        effectiveScope === 'full' ||
        effectiveScope === 'core-pms' ||
        effectiveScope === 'hk-cmms'
      ) {
        syncRouterStateFromSnapshot(tenantId, snapshot);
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
      console.warn(`[live-pg-cache] refreshLivePgSnapshot(${tenantId}) skipped:`, errMsg);
      return tenantPgCache.get(tenantId) ?? null;
    } finally {
      if (activePromise && tenantPgInFlight.get(tenantId) === activePromise) {
        tenantPgInFlight.delete(tenantId);
      }
    }
  })();
  activePromise = createdPromise;

  if (!force) {
    tenantPgInFlight.set(tenantId, createdPromise);
  }
  return createdPromise;
}
