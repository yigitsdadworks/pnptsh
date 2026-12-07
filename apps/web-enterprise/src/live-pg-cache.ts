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

const LIVE_PG_SNAPSHOT_TTL_MS = 15000;
const tenantPgCacheFetchedAtMs = new Map<string, number>();
const tenantPgInFlight = new Map<string, Promise<LivePgTenantSnapshot | null>>();

export function getCachedLivePgSnapshot(tenantId = 'default-tenant'): LivePgTenantSnapshot | null {
  return tenantPgCache.get(tenantId) ?? null;
}

/**
 * Invalidates the cached snapshot timestamp so the next refresh queries PostgreSQL immediately.
 */
export function invalidateLivePgSnapshotCache(tenantId = 'default-tenant'): void {
  tenantPgCacheFetchedAtMs.delete(tenantId);
}

/**
 * Refreshes the live PostgreSQL snapshot for `tenantId` (3000ms TTL cache unless `force = true`)
 * and synchronizes `public.physical_unit` rows into `StatefulRouterSynchronizer.state.units`.
 */
export async function refreshLivePgSnapshot(
  tenantId = 'default-tenant',
  force = false,
): Promise<LivePgTenantSnapshot | null> {
  if (!force) {
    const cached = tenantPgCache.get(tenantId);
    const fetchedAtMs = tenantPgCacheFetchedAtMs.get(tenantId) ?? 0;
    if (cached && Date.now() - fetchedAtMs < LIVE_PG_SNAPSHOT_TTL_MS) {
      return cached;
    }
    const existingInFlight = tenantPgInFlight.get(tenantId);
    if (existingInFlight) {
      return existingInFlight;
    }
  } else {
    tenantPgCacheFetchedAtMs.delete(tenantId);
  }

  let activePromise: Promise<LivePgTenantSnapshot | null> | undefined;
  const createdPromise = (async (): Promise<LivePgTenantSnapshot | null> => {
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
      ] = await Promise.all([
        facilityRepo.getFullTopologySnapshot(tenantId),
        facilityRepo.getPropertyProfile(tenantId),
        dynamicRepo.queryAllDomainTablesSnapshot(tenantId, 100),
        otaRepo.listConnections(tenantId),
        otaRepo.listSkuMappings(tenantId),
        rateRepo.listDailyRates(tenantId, { limit: 120 }),
        resRepo.listProfiles(tenantId, undefined, 100),
        resRepo.listReservations(tenantId, 100),
        folioRepo.listFolioSummaries(tenantId, 100),
        folioRepo.listFolioEntries(tenantId, undefined, 120),
        folioRepo.listNightAuditRuns(tenantId),
        folioRepo.getNightAuditPreCheck(tenantId),
        folioRepo.getLiveManagementFlash(tenantId),
        hkCmmsRepo.listHkTasks(tenantId, 100),
        hkCmmsRepo.listWorkOrders(tenantId, 100),
        staffRepo.listStaffUsers(tenantId, 100),
        resRepo.listStayOccupants(tenantId, undefined, 100),
        opsRepo.listAuditEvents(tenantId, 50),
        opsRepo.listFolioInvoices(tenantId, 50),
        opsRepo.listOutboundMessages(tenantId, 50),
      ]);

      const snapshot: LivePgTenantSnapshot = {
        tenantId,
        refreshedAtIso: new Date().toISOString(),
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
      tenantPgCache.set(tenantId, snapshot);
      tenantPgCacheFetchedAtMs.set(tenantId, Date.now());

    const synchronizer = getRouterStateSynchronizer(tenantId);
    if (nightAuditState?.currentBusinessDate) {
      synchronizer.state.businessDate = nightAuditState.currentBusinessDate;
    }

    // Sync real PostgreSQL physical units EXCLUSIVELY into StatefulRouterSynchronizer
    // Always clear in-memory units so an empty PostgreSQL tenant renders empty (never stale demo rooms)
    const unitsMap = synchronizer.state.units;
    unitsMap.clear();
    const parentEdgeMap = new Map<string, string[]>();
    const childParentMap = new Map<string, string>();
    for (const edge of facilityTopology.lockOffEdges) {
      const list = parentEdgeMap.get(edge.parent_unit_id) ?? [];
      list.push(edge.child_unit_id);
      parentEdgeMap.set(edge.parent_unit_id, list);
      childParentMap.set(edge.child_unit_id, edge.parent_unit_id);
    }

    for (const u of facilityTopology.units) {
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
    for (const r of pgReservations) {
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

      return snapshot;
    } catch (err) {
      console.warn(`[live-pg-cache] refreshLivePgSnapshot(${tenantId}) skipped:`, err instanceof Error ? err.message : String(err));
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
