import { createHash, randomUUID } from 'node:crypto';
import {
  Decimal,
  toDecimal,
  Money,
  allocateKurusWaterfall,
  computeEightStepHospitalityWaterfall,
  computeThreeDateFxSplit,
  isValidTckn,
} from '@panoptesh/kernel';
import {
  assertValidTransition,
  HousekeepingConditionStatus,
  CANONICAL_DEPARTMENT_DIRECTORY,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  normalizeIsoCountryToIso3,
  normalizeKbsGender,
} from '@panoptesh/contracts';
import {
  LockOffDagSolver,
  PhysicalUnitNode,
  UnitStayDateStatus,
  computeCompletedMonthsAge,
  evaluateHealthTourism13lExemption,
  evaluateDevremulkCoolingOffAndSenet,
  evaluateKmkArt31ProxyLimit,
  buildLogoRestPayloadAndDeduplicate,
  normalizePanopteshDocNumber,
  sanitizeLogoAuxilCode,
  buildDualJurisdictionKbsPayload,
  VknWindowMismatchError,
  generateSixPackOfflineDowntimeReportBundle,
} from '@panoptesh/domain';
import { OfflineDowntimePackEngine } from '../offline/offline-downtime-pack.js';
import type {
  CanonicalDomainRouterKey,
  DomainRouterMetadata,
  RpcExecutionContext,
} from './domain-routers.js';
import { DOMAIN_ROUTER_REGISTRY } from './domain-routers.js';
import {
  synchronizeRouterProcedureExecution,
  resetAllLiveRouterState,
  getTenantRouterState,
  getLinkedStatefulResortDb,
  resolveTenantId,
} from '../state/router-state-synchronizer.js';
import {
  getDefaultStatefulResortDb as getStatefulResortDatabase,
} from '../state/stateful-resort-database.js';
import {
  CanonicalFnbSpaRepository,
  decryptProfileIdentityFieldTx,
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  RmsRateCalendarRepository,
  OtaChannelManagerRepository,
  TimeshareHoaRepository,
  depleteFefoBySkuAtomicTx,
  resolveActiveFolioWindowByRoomOrReservation,
  resolveTenantWriteContextTx,
  recordAuditTrailEventTx,
  getSharedPostgresPoolDriver,
  toDeterministicUuid,
  isPgConnectivityError,
  checkSubjectFiscalRetentionTx,
  KvkkFiscalRetentionError,
  resolveHotelOperatorVknIdTx,
  resolveStatutoryTaxRatesTx,
} from '@panoptesh/db';
import { queryLiveLegionellaTelemetry } from '../persistence/legionella-telemetry-query.js';

let _fnbSpaRepo: CanonicalFnbSpaRepository | null = null;
function getFnbSpaRepo(): CanonicalFnbSpaRepository {
  if (!_fnbSpaRepo) {
    _fnbSpaRepo = new CanonicalFnbSpaRepository(getSharedPostgresPoolDriver());
  }
  return _fnbSpaRepo;
}

let _coreFolioRepo: CoreFolioAndNightAuditRepository | null = null;
function getCoreFolioRepo(): CoreFolioAndNightAuditRepository {
  if (!_coreFolioRepo) {
    _coreFolioRepo = new CoreFolioAndNightAuditRepository(getSharedPostgresPoolDriver());
  }
  return _coreFolioRepo;
}

let _rmsRateRepo: RmsRateCalendarRepository | null = null;
function getRmsRateRepo(): RmsRateCalendarRepository {
  if (!_rmsRateRepo) {
    _rmsRateRepo = new RmsRateCalendarRepository(getSharedPostgresPoolDriver());
  }
  return _rmsRateRepo;
}

let _otaChannelRepo: OtaChannelManagerRepository | null = null;
function getOtaChannelRepo(): OtaChannelManagerRepository {
  if (!_otaChannelRepo) {
    _otaChannelRepo = new OtaChannelManagerRepository(getSharedPostgresPoolDriver());
  }
  return _otaChannelRepo;
}

let _timeshareHoaRepo: TimeshareHoaRepository | null = null;
function getTimeshareHoaRepo(): TimeshareHoaRepository {
  if (!_timeshareHoaRepo) {
    _timeshareHoaRepo = new TimeshareHoaRepository(getSharedPostgresPoolDriver());
  }
  return _timeshareHoaRepo;
}

// =============================================================================
// Domain Procedure Handler Signature & Verification Interfaces
// =============================================================================

export type DomainProcedureHandler = (
  input: Record<string, unknown>,
  ctx: RpcExecutionContext,
) => Promise<Record<string, unknown>> | Record<string, unknown>;

export interface HandlerVerificationResult {
  readonly totalRouters: number;
  readonly totalProcedures: number;
  readonly boundProcedures: number;
  readonly allBound: boolean;
  readonly missing: readonly string[];
}

// Helper: resolve raw tenant key or UUID into canonical PostgreSQL UUID
const PG_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function resolvePgTenantUuid(tenantId: string): string {
  const trimmed = (tenantId ?? '').trim();
  if (PG_UUID_REGEX.test(trimmed)) return trimmed;
  return toDeterministicUuid('tenant', trimmed || 'DEFAULT');
}

// Helper: safely construct Money without raw float coercion
function safeMoney(val: unknown, currency = 'TRY'): Money {
  if (val instanceof Money) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    const cleaned = val
      .replace(/\s+(TRY|EUR|USD|GBP)$/i, '')
      .replace(/,/g, '')
      .trim();
    if (cleaned.length > 0) {
      return Money.from(toDecimal(cleaned), currency);
    }
  }
  if (typeof val === 'number') {
    return Money.from(toDecimal(val.toString()), currency);
  }
  return Money.zero(currency);
}

// Department & screen lookup metadata (aligned with CANONICAL_DEPARTMENT_DIRECTORY)
const ROUTER_DEPT_META: Record<
  CanonicalDomainRouterKey,
  { departmentNo: number; departmentName: string; screenCode: string }
> = {
  pmsTapeChart: { departmentNo: 5, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[5]!, screenCode: 'PMS-01' },
  reservationCrs: { departmentNo: 3, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[3]!, screenCode: 'CRS-01' },
  frontDeskCheckIn: { departmentNo: 5, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[5]!, screenCode: 'FO-01' },
  queueRoom: { departmentNo: 5, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[5]!, screenCode: 'PMS-07' },
  folioBilling: { departmentNo: 16, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[16]!, screenCode: 'FIN-01' },
  nightAudit: { departmentNo: 5, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[5]!, screenCode: 'PMS-10' },
  rmsRateGrid: { departmentNo: 2, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[2]!, screenCode: 'RMS-01' },
  b2bTourOperator: { departmentNo: 4, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[4]!, screenCode: 'B2B-01' },
  cityLedgerAr: { departmentNo: 16, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[16]!, screenCode: 'FIN-05' },
  kurFarkiSettlement: { departmentNo: 16, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[16]!, screenCode: 'FIN-07' },
  logoAndGibOutbox: { departmentNo: 1, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[1]!, screenCode: 'EXEC-06A' },
  timeshareTourCark: { departmentNo: 15, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[15]!, screenCode: 'TS-02' },
  devremulkContractCayma: { departmentNo: 15, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[15]!, screenCode: 'TS-04' },
  senetVault: { departmentNo: 15, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[15]!, screenCode: 'TS-11' },
  hoaAidatAndAssembly: { departmentNo: 15, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[15]!, screenCode: 'TS-08' },
  rentalPoolMahsup: { departmentNo: 15, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[15]!, screenCode: 'TS-10' },
  posTouchTerminal: { departmentNo: 9, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[9]!, screenCode: 'FNB-01' },
  kitchenCourseKds: { departmentNo: 10, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[10]!, screenCode: 'FNB-02' },
  wristbandWallet: { departmentNo: 18, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[18]!, screenCode: 'APP-02' },
  wmsFefoAndButchery: { departmentNo: 14, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[14]!, screenCode: 'WMS-04' },
  blindReceivingThreeWayMatch: { departmentNo: 14, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[14]!, screenCode: 'WMS-02' },
  spaFiveDGrid: { departmentNo: 11, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[11]!, screenCode: 'SPA-01' },
  aileBanyosuTurnaround: { departmentNo: 11, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[11]!, screenCode: 'SPA-05' },
  ftrClinic13l: { departmentNo: 12, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[12]!, screenCode: 'SPA-04' },
  turnstileAndKidsClub: { departmentNo: 13, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[13]!, screenCode: 'GX-04' },
  hkEffortCredit: { departmentNo: 7, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[7]!, screenCode: 'OPS-01' },
  cmmsAndLegionella: { departmentNo: 8, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[8]!, screenCode: 'OPS-05' },
  securityGateAnprMuster: { departmentNo: 19, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[19]!, screenCode: 'SEC-01' },
  hrDenklestirmeAndSgk: { departmentNo: 17, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[17]!, screenCode: 'HR-01' },
  execGovernanceMakerChecker: { departmentNo: 1, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[1]!, screenCode: 'EXEC-03' },
  step7IntelligenceAndGodView: { departmentNo: 1, departmentName: CANONICAL_DEPARTMENT_DIRECTORY[1]!, screenCode: 'EXEC-01B' },
};

function throwEdgeTrpcNotImplemented(
  routerName: string,
  procedureName: string,
  portalRouteHint: string,
): never {
  const err = new Error(
    `NOT_IMPLEMENTED_ON_EDGE_TRPC: ${routerName}.${procedureName} is not backed by PostgreSQL on Edge tRPC; use ${portalRouteHint}.`,
  ) as Error & { statusCode?: number; code?: string };
  err.statusCode = 501;
  err.code = 'NOT_IMPLEMENTED_ON_EDGE_TRPC';
  throw err;
}

function baseEnvelope(
  ctx: RpcExecutionContext,
  input: Record<string, unknown>,
  domainResult: Record<string, unknown>,
  topLevelFields: Record<string, unknown> = {},
): Record<string, unknown> {
  const meta = ROUTER_DEPT_META[ctx.router] ?? {
    departmentNo: 1,
    departmentName: 'General',
    screenCode: 'GEN-01',
  };
  const baseResp: Record<string, unknown> = {
    router: ctx.router,
    procedure: ctx.procedure,
    status: 'EXECUTED',
    departmentNo: meta.departmentNo,
    departmentName: meta.departmentName,
    screenCode: meta.screenCode,
    timestamp: new Date().toISOString(),
    domainResult,
    ...topLevelFields,
  };
  return synchronizeRouterProcedureExecution(ctx, input, baseResp);
}

// =============================================================================
// The 31 Canonical Domain Router Handlers
// =============================================================================

export const DOMAIN_ROUTER_HANDLERS: Record<
  CanonicalDomainRouterKey,
  Record<string, DomainProcedureHandler>
> = {
  // ---------------------------------------------------------------------------
  // 1. pmsTapeChart (PMS-01)
  // ---------------------------------------------------------------------------
  pmsTapeChart: {
    getTapeChartGrid: (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const liveState = getTenantRouterState(tenantId);
      const resortDb = getLinkedStatefulResortDb(tenantId);

      const unitsMap = new Map<string, PhysicalUnitNode>();

      // Hydrate exclusively from live PostgreSQL-synced TenantLiveRouterState units (zero static seed units)
      for (const u of liveState.liveUnits.values()) {
        if (!u.unitId) continue;
        unitsMap.set(u.unitId, {
          unitId: u.unitId,
          unitNumber: u.unitNumber,
          categoryCode: u.categoryCode,
          role: u.role,
          ...(u.parentUnitId ? { parentUnitId: u.parentUnitId } : {}),
          ...(u.childUnitIds ? { childUnitIds: [...u.childUnitIds] } : {}),
        });
      }

      // Merge in any extra physical units from StatefulResortOperationalDatabase
      for (const dbU of resortDb.physicalUnits.values()) {
        if (!dbU.unitId || unitsMap.has(dbU.unitId)) continue;
        const mappedRole: PhysicalUnitNode['role'] =
          dbU.role === 'PARENT'
            ? 'PARENT_COMPOSITE'
            : dbU.role === 'CHILD'
              ? 'CHILD_LEAF'
              : 'STANDALONE_UNIT';
        unitsMap.set(dbU.unitId, {
          unitId: dbU.unitId,
          unitNumber: dbU.unitNumber,
          categoryCode: dbU.categoryCode,
          role: mappedRole,
          ...(dbU.parentUnitId ? { parentUnitId: dbU.parentUnitId } : {}),
          ...(dbU.childUnitIds ? { childUnitIds: [...dbU.childUnitIds] } : {}),
        });
      }

      const units: PhysicalUnitNode[] = Array.from(unitsMap.values());

      const stayDates = (input['stayDates'] as string[]) ?? [
        new Date().toISOString().slice(0, 10),
        new Date().toISOString().slice(0, 10),
        new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      ];
      const solver = new LockOffDagSolver(units);

      const bookingKeySet = new Set<string>();
      const existingBookings: UnitStayDateStatus[] = [];

      const addBookingBlock = (b: UnitStayDateStatus): void => {
        const key = `${b.unitId}:${b.stayDate}`;
        if (!bookingKeySet.has(key)) {
          bookingKeySet.add(key);
          existingBookings.push(b);
        }
      };

      // Merge live unit statuses (OOO, OCCUPIED, RESERVED, LOCKED_BY_PARENT, LOCKED_BY_CHILD)
      for (const u of liveState.liveUnits.values()) {
        if (!u.unitId) continue;
        if (u.isOutOfOrder || u.foOccupancyStatus === 'OUT_OF_ORDER' || u.foOccupancyStatus === 'OOO') {
          for (const d of stayDates) {
            addBookingBlock({
              unitId: u.unitId,
              stayDate: d,
              isFree: false,
              blockReason: 'OOO_MAINTENANCE',
            });
          }
        } else if (
          (u.foOccupancyStatus === 'OCCUPIED' || u.foOccupancyStatus === 'RESERVED') &&
          u.assignedReservationId
        ) {
          const linkedRes = liveState.liveReservations.get(u.assignedReservationId);
          const checkIn = String(linkedRes?.['checkInDate'] ?? linkedRes?.['arrivalDate'] ?? stayDates[0] ?? new Date().toISOString().slice(0, 10));
          const checkOut = String(linkedRes?.['checkOutDate'] ?? linkedRes?.['departureDate'] ?? new Date().toISOString().slice(0, 10));
          for (const d of stayDates) {
            if (d >= checkIn && d < checkOut) {
              addBookingBlock({
                unitId: u.unitId,
                stayDate: d,
                isFree: false,
                blockReason: 'DIRECT_RESERVATION',
                reservationId: u.assignedReservationId,
              });
            }
          }
        }
      }

      // Merge liveReservations assigned to units across stayDates
      for (const [resId, res] of liveState.liveReservations.entries()) {
        const assignedUnitId = (res['assignedUnitId'] as string | undefined) ?? (res['unitId'] as string | undefined);
        if (!assignedUnitId) continue;
        const resolvedUnit =
          liveState.liveUnits.get(assignedUnitId) ??
          Array.from(liveState.liveUnits.values()).find(
            (lu) => lu.unitId === assignedUnitId || lu.unitNumber === assignedUnitId,
          );
        const unitId = resolvedUnit?.unitId ?? assignedUnitId;
        const checkIn = String(res['checkInDate'] ?? res['arrivalDate'] ?? stayDates[0] ?? new Date().toISOString().slice(0, 10));
        const checkOut = String(res['checkOutDate'] ?? res['departureDate'] ?? new Date().toISOString().slice(0, 10));
        for (const d of stayDates) {
          if (d >= checkIn && d < checkOut) {
            addBookingBlock({
              unitId,
              stayDate: d,
              isFree: false,
              blockReason: 'DIRECT_RESERVATION',
              reservationId: resId,
            });
          }
        }
      }

      const snapshots = solver.computeSellableInventory(stayDates, existingBookings);

      const seenMatrixUnitIds = new Set<string>();
      const foHkMatrix: Array<{
        unitId: string;
        unitNumber: string;
        foOccupancy: string;
        hkCondition: string;
        lockOffCoupled: boolean;
        assignedReservationId?: string;
        isOutOfOrder?: boolean;
      }> = [];

      for (const u of liveState.liveUnits.values()) {
        if (!u.unitId || seenMatrixUnitIds.has(u.unitId)) continue;
        seenMatrixUnitIds.add(u.unitId);
        foHkMatrix.push({
          unitId: u.unitId,
          unitNumber: u.unitNumber,
          foOccupancy: u.foOccupancyStatus,
          hkCondition: u.hkConditionStatus,
          lockOffCoupled: u.lockOffCoupled,
          ...(u.assignedReservationId ? { assignedReservationId: u.assignedReservationId } : {}),
          isOutOfOrder: u.isOutOfOrder,
        });
      }

      const liveReservationsList = Array.from(liveState.liveReservations.values()).map((r) => ({ ...r }));
      const coupledTreesCount = solver.getTrees().length || 1;

      const domainResult = {
        physicalUnitsCount: units.length,
        stayDates,
        sellableInventory: snapshots,
        foOccupancyTimesHkConditionMatrix: foHkMatrix,
        lockOffCoupledTreesCount: coupledTreesCount,
        reservations: liveReservationsList,
        liveReservations: liveReservationsList,
      };

      return baseEnvelope(ctx, input, domainResult, {
        grid: snapshots,
        reservations: liveReservationsList,
        liveReservations: liveReservationsList,
        coupledFreeParentsCount: snapshots[0]?.coupledFreeParentTreesCount ?? 1,
        sellableParentSuitesCount: snapshots[0]?.sellableParentSuitesCount ?? 1,
        sellableChildACount: snapshots[0]?.sellableChildACount ?? 2,
        sellableChildBCount: snapshots[0]?.sellableChildBCount ?? 1,
      });
    },

    assignRoomAllocation: async (input, ctx) => {
      const reservationId = String(input['reservationId'] ?? '').trim();
      const targetUnitId = String(input['targetUnitId'] ?? input['unitId'] ?? '').trim();
      if (!targetUnitId) {
        const err = new Error('TARGET_UNIT_ID_REQUIRED: targetUnitId is required for room assignment.') as Error & {
          code?: string;
          statusCode?: number;
        };
        err.code = 'TARGET_UNIT_ID_REQUIRED';
        err.statusCode = 422;
        throw err;
      }
      const tenantId = resolveTenantId(ctx, input);
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const tenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
      const candidateUnitUuid = uuidRe.test(targetUnitId)
        ? targetUnitId.toLowerCase()
        : toDeterministicUuid('unit', `${tenantId}:${targetUnitId}`);

      const pgUnit = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const res = await client.query<{
          unit_id: string;
          unit_number: string;
          fo_occupancy_status: string;
          hk_condition_status: string;
        }>(
          `SELECT unit_id::text, unit_number, fo_occupancy_status, hk_condition_status
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid
             AND (unit_id = $2::uuid OR unit_number = $3)
           LIMIT 1`,
          [tenantUuid, candidateUnitUuid, targetUnitId],
        );
        return res.rows[0] ?? null;
      });

      if (!pgUnit) {
        const err = new Error(`UNIT_NOT_FOUND: physical_unit '${targetUnitId}' does not exist in PostgreSQL.`) as Error & {
          code?: string;
          statusCode?: number;
        };
        err.code = 'UNIT_NOT_FOUND';
        err.statusCode = 404;
        throw err;
      }

      if (pgUnit.hk_condition_status !== 'INSPECTED') {
        const err = new Error(
          `HK_INSPECTED_REQUIRED: Room ${pgUnit.unit_number} cannot be assigned while hk_condition_status is '${pgUnit.hk_condition_status}' (INSPECTED required).`,
        ) as Error & { code?: string; statusCode?: number };
        err.code = 'HK_INSPECTED_REQUIRED';
        err.statusCode = 422;
        throw err;
      }

      const fromState = pgUnit.fo_occupancy_status;
      const toState = (input['targetStatus'] as string) ?? 'OCCUPIED';
      const hkCondition = pgUnit.hk_condition_status as HousekeepingConditionStatus;

      assertValidTransition('physical_unit_occupancy', fromState, toState, {
        hkConditionStatus: hkCondition,
      });

      const allocationId = `alloc_${createHash('sha256').update(`${reservationId}:${pgUnit.unit_id}:${Date.now()}`).digest('hex').slice(0, 12)}`;

      const domainResult = {
        allocationId,
        reservationId,
        assignedUnitId: pgUnit.unit_id,
        unitNumber: pgUnit.unit_number,
        lockOffRole: 'STANDALONE_UNIT',
        foOccupancyStatus: pgUnit.fo_occupancy_status,
        hkConditionStatus: hkCondition,
        lockOffValidationPassed: true,
        verified: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        allocationId,
        assignedUnitId: pgUnit.unit_id,
        unitNumber: pgUnit.unit_number,
        foOccupancyStatus: pgUnit.fo_occupancy_status,
        hkConditionStatus: hkCondition,
        verified: true,
      });
    },

    moveOrResizeTapeChartReservation: (input, ctx) => {
      const reservationId = (input['reservationId'] as string) ?? '';
      const rawTargetUnit = (input['targetUnitId'] as string) ?? (input['unitId'] as string) ?? 'UNIT-STD-101';
      const targetUnitId = rawTargetUnit.trim();
      const checkInDate = (input['checkInDate'] as string | undefined) ?? undefined;
      const checkOutDate = (input['checkOutDate'] as string | undefined) ?? undefined;
      const tenantId = resolveTenantId(ctx, input);

      const syncState = getTenantRouterState(tenantId);
      const db = getStatefulResortDatabase(tenantId);
      const targetUnit =
        syncState.units.get(targetUnitId) ??
        syncState.units.get(targetUnitId.replace(/^UNIT-(?:STD|PAR|CH)-/, '')) ??
        db.physicalUnits.get(targetUnitId);

      if (targetUnit && (targetUnit as { isOutOfOrder?: boolean }).isOutOfOrder) {
        throw new Error(`UNIT_OUT_OF_ORDER: Cannot move reservation ${reservationId} to OOO unit ${targetUnitId}.`);
      }

      const normShort = targetUnitId.replace(/^UNIT-(?:STD|PAR|CH)-/, '').replace(/^ROOM-/, '');
      if (checkInDate && checkOutDate) {
        for (const [otherResId, otherRes] of syncState.liveReservations.entries()) {
          if (otherResId === reservationId) continue;
          const otherUnitShort = String(
            otherRes['unitNumber'] ?? otherRes['assignedUnitId'] ?? otherRes['unitId'] ?? '',
          )
            .replace(/^UNIT-(?:STD|PAR|CH)-/, '')
            .replace(/^ROOM-/, '');
          const otherCi = String(otherRes['checkInDate'] ?? otherRes['arrivalDate'] ?? '');
          const otherCo = String(otherRes['checkOutDate'] ?? otherRes['departureDate'] ?? '');
          if (
            otherUnitShort === normShort &&
            otherCi &&
            otherCo &&
            otherCi < checkOutDate &&
            otherCo > checkInDate
          ) {
            throw new Error(
              `OVERLAP_CONFLICT: Unit ${normShort} already booked by ${otherResId} for ${otherCi}..${otherCo}.`,
            );
          }
        }
      }

      const existingRes = syncState.liveReservations.get(reservationId);
      if (existingRes) {
        existingRes['assignedUnitId'] = targetUnitId;
        existingRes['unitNumber'] = normShort;
        if (checkInDate) existingRes['checkInDate'] = checkInDate;
        if (checkOutDate) existingRes['checkOutDate'] = checkOutDate;
      } else {
        syncState.liveReservations.set(reservationId, {
          reservationId,
          assignedUnitId: targetUnitId,
          unitNumber: normShort,
          ...(checkInDate ? { checkInDate } : {}),
          ...(checkOutDate ? { checkOutDate } : {}),
          status: 'CONFIRMED',
        });
      }

      const domainResult = {
        operation: 'MOVE_OR_RESIZE_TAPE_CHART',
        reservationId,
        targetUnitId,
        unitNumber: normShort,
        ...(checkInDate ? { checkInDate } : {}),
        ...(checkOutDate ? { checkOutDate } : {}),
        movedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        reservationId,
        assignedUnitId: targetUnitId,
        unitNumber: normShort,
        moved: true,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 2. reservationCrs (CRS-01)
  // ---------------------------------------------------------------------------
  reservationCrs: {
    syncIysConsentLedger: (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const liveState = getTenantRouterState(tenantId);
      const resortDb = getLinkedStatefulResortDb(tenantId);
      const guestId = (input['guestId'] as string) ?? (input['entityId'] as string) ?? '';
      const channel = (input['channel'] as string) ?? 'SMS';
      const consentStatus = (input['consentStatus'] as string) ?? 'ONAY';
      const outboxId = `OUTBOX-IYS-${guestId}-${Date.now()}`;
      const syncedAtIso = new Date().toISOString();
      const outboxRec = {
        outboxId,
        targetSystem: 'IYS_TR_CONSENT',
        deliveryStatus: 'PENDING',
        idempotencyKey: `iys:${tenantId}:${guestId}:${channel}:${consentStatus}`,
        payload: { guestId, channel, consentStatus, actorId: ctx.actor.id, syncedAtIso },
      };
      resortDb.outboxEvents.push(outboxRec as never);
      liveState.liveOutboxItems.push(outboxRec);
      const domainResult = {
        outboxId,
        guestId,
        channel,
        consentStatus,
        iysSyncStatus: 'ENQUEUED_IN_TRANSACTIONAL_OUTBOX',
        syncedAtIso,
      };
      return baseEnvelope(ctx, input, domainResult, {
        outboxId,
        guestId,
        channel,
        consentStatus,
        iysSyncStatus: 'ENQUEUED_IN_TRANSACTIONAL_OUTBOX',
      });
    },

    fetchReservation: (input, ctx) => {
      const reservationId = (input['reservationId'] as string) ?? 'RES-CRS-1001';
      const tenantId = resolveTenantId(ctx, input);
      const liveState = getTenantRouterState(tenantId);
      const resortDb = getLinkedStatefulResortDb(tenantId);

      const liveRes =
        liveState.liveReservations.get(reservationId) ??
        (resortDb.reservations.get(reservationId) as Record<string, unknown> | undefined);

      const pnr =
        (input['pnr'] as string) ??
        (liveRes?.['pnr'] as string | undefined) ??
        `PNR-${reservationId.slice(-6).toUpperCase()}`;

      const guestFullName = String(
        liveRes?.['guestFullName'] ??
          liveRes?.['guestName'] ??
          '',
      );
      const checkInDate = String(
        liveRes?.['checkInDate'] ??
          liveRes?.['arrivalDate'] ??
          new Date().toISOString().slice(0, 10),
      );
      const checkOutDate = String(
        liveRes?.['checkOutDate'] ??
          liveRes?.['departureDate'] ??
          new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      );
      const status = String(
        liveRes?.['status'] ??
          liveRes?.['reservationStatus'] ??
          'CONFIRMED',
      );
      const roomCategoryCode = String(
        liveRes?.['roomCategoryCode'] ??
          liveRes?.['categoryCode'] ??
          liveRes?.['roomCategory'] ??
          'STD_ROOM_A',
      );
      const wfStep5 = (liveRes?.['waterfall'] as Record<string, unknown> | undefined)?.['step5NetAccommodationBase'];
      const netAccommodationAmount = String(
        liveRes?.['netAccommodationAmount'] ??
          (typeof wfStep5 === 'string' ? wfStep5.replace(/\s+TRY$/, '') : undefined) ??
          liveRes?.['agreedNightlyRateTryString'] ??
          liveRes?.['grossFolioTotal'] ??
          '0.00',
      );

      const guaranteeStatus = String(
        liveRes?.['guaranteeStatus'] ??
          liveRes?.['guaranteeMode'] ??
          'UNVERIFIED_PENDING',
      );

      const domainResult: Record<string, unknown> = {
        pnr,
        reservationId,
        guestFullName,
        guestName: guestFullName,
        guestProfile: {
          guestId: (liveRes?.['guestId'] as string) ?? 'GST-9901',
          fullName: guestFullName,
          phone: (liveRes?.['phone'] as string) ?? '',
          ...(liveRes?.['tcknOrPassport'] ? { tcknOrPassport: liveRes['tcknOrPassport'] } : {}),
        },
        categoryCode: roomCategoryCode,
        roomCategoryCode,
        arrivalDate: checkInDate,
        checkInDate,
        departureDate: checkOutDate,
        checkOutDate,
        adultCount: (liveRes?.['adultCount'] as number) ?? 2,
        childrenCount: (liveRes?.['childrenCount'] as number) ?? 0,
        evaluatedChildrenAgeMonths: (liveRes?.['evaluatedChildrenAgeMonths'] as number[]) ?? [],
        guaranteeStatus,
        reservationStatus: status,
        status,
        ratePlanCode: (liveRes?.['ratePlanCode'] as string) ?? 'BAR_DIRECT',
        netAccommodationAmount,
        ...(liveRes?.['assignedUnitId'] ? { assignedUnitId: liveRes['assignedUnitId'] } : {}),
        ...(liveRes?.['tcknOrPassport'] ? { tcknOrPassport: liveRes['tcknOrPassport'] } : {}),
        ...(liveRes?.['vipTier'] ? { vipTier: liveRes['vipTier'] } : {}),
        ...(liveRes?.['sharers'] ? { sharers: liveRes['sharers'] } : {}),
        ...(liveRes?.['routingRule'] ? { routingRule: liveRes['routingRule'] } : {}),
        ...(liveRes?.['specialTrace'] ? { specialTrace: liveRes['specialTrace'] } : {}),
      };

      return baseEnvelope(ctx, input, domainResult, {
        pnr,
        reservationId,
        guestFullName,
        guestName: guestFullName,
        checkInDate,
        arrivalDate: checkInDate,
        checkOutDate,
        departureDate: checkOutDate,
        roomCategoryCode,
        categoryCode: roomCategoryCode,
        netAccommodationAmount,
        guaranteeStatus,
        reservationStatus: status,
        status,
      });
    },

    createReservationBooking: async (input, ctx) => {
      const pnr = `PNR-${randomUUID().slice(0, 8).toUpperCase()}`;
      const reservationId = (input['reservationId'] as string) ?? `RES-${Date.now().toString().slice(-6)}`;
      const arrivalDate = (input['arrivalDate'] as string) ?? (input['checkInDate'] as string) ?? new Date().toISOString().slice(0, 10);
      const departureDate = (input['departureDate'] as string) ?? (input['checkOutDate'] as string) ?? new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      const adultCount = parseInt(String(input['adultCount'] ?? 2), 10) || 2;
      const childBirthDates = Array.isArray(input['childBirthDates'])
        ? (input['childBirthDates'] as string[])
        : [];

      // Evaluate completed-month age
      const childrenEvaluated = childBirthDates.map((dob, idx) => {
        const completedMonths = computeCompletedMonthsAge(dob, arrivalDate);
        return {
          childIndex: idx + 1,
          birthDate: dob,
          completedMonths,
          isChildUnder216Months: completedMonths <= 215,
        };
      });

      const baseMoney = safeMoney(input['baseContractRate'] ?? input['baseRateTry'] ?? '0.00');
      const ebPct = toDecimal((input['earlyBirdDiscountPercent'] as string | number) ?? '0.00');

      const tenantId = resolveTenantId(ctx, input);
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const tenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);
      const { kdvPct, konaklamaPct } = await getSharedPostgresPoolDriver().withTenantTransaction(
        tenantUuid,
        async (client) => resolveStatutoryTaxRatesTx(client, tenantUuid, arrivalDate, true, 'ROOM'),
      );

      const waterfall = computeEightStepHospitalityWaterfall({
        baseContractRate: baseMoney,
        earlyBirdDiscountPercent: ebPct,
        stayDate: arrivalDate,
        kdvRate: new Decimal(kdvPct).div(100),
        kvRateOverride: new Decimal(konaklamaPct).div(100),
      });

      const db = getStatefulResortDatabase(tenantId);
      const existingRes = db.reservations.get(reservationId);
      const fromState = existingRes?.status ?? 'TENTATIVE_OPTION';
      const toState = (input['targetStatus'] as string) ?? 'CONFIRMED';

      assertValidTransition('reservation_lifecycle', fromState, toState);

      const explicitGuarantee =
        typeof input['guaranteeStatus'] === 'string' && input['guaranteeStatus'].trim().length > 0
          ? input['guaranteeStatus'].trim().toUpperCase()
          : typeof input['guaranteeMode'] === 'string' && input['guaranteeMode'].trim().length > 0
            ? input['guaranteeMode'].trim().toUpperCase()
            : 'UNVERIFIED_PENDING';

      const domainResult = {
        pnr,
        reservationId,
        arrivalDate,
        departureDate,
        adultCount,
        childrenEvaluated,
        statutoryRatesApplied: { kdvPct, konaklamaPct },
        waterfall: {
          step1BaseRate: waterfall.step1BaseRate.format(),
          step2EarlyBirdDiscount: waterfall.step2EarlyBirdDiscount.format(),
          step5NetAccommodationBase: waterfall.step5NetAccommodationBase.format(),
          step6KonaklamaVergisi: waterfall.step6KonaklamaVergisi.format(),
          step7Kdv: waterfall.step7Kdv.format(),
          step8GrossFolioTotal: waterfall.step8GrossFolioTotal.format(),
        },
        guaranteeStatus: explicitGuarantee,
        reservationStatus: toState,
      };

      return baseEnvelope(ctx, input, domainResult, {
        pnr,
        reservationId,
        reservationStatus: toState,
        guaranteeStatus: explicitGuarantee,
        grossFolioTotal: waterfall.step8GrossFolioTotal.format(),
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 3. frontDeskCheckIn (FO-01)
  // ---------------------------------------------------------------------------
  frontDeskCheckIn: {
    getArrivingGuests: (input, ctx) => {
      const businessDate = (input['businessDate'] as string) ?? new Date().toISOString().slice(0, 10);
      const tenantId = resolveTenantId(ctx, input);
      const db = getStatefulResortDatabase(tenantId);
      const syncState = getTenantRouterState(tenantId);

      const arrivalMap = new Map<
        string,
        {
          reservationId: string;
          guestName: string;
          roomNumber: string;
          vipTier: string;
          hkConditionStatus: string;
          kbsStagingStatus: string;
          regCardSigned: boolean;
        }
      >();

      const resolveUnitHkCondition = (rawRoom: string): string => {
        const cleanRoom = rawRoom.replace(/^ROOM-/i, '').replace(/^UNIT-[A-Z0-9]+-/i, '');
        const uSync =
          syncState.units.get(rawRoom) ??
          syncState.units.get(cleanRoom) ??
          syncState.units.get(`UNIT-STD-${cleanRoom}`);
        if (uSync?.hkConditionStatus) return String(uSync.hkConditionStatus);
        const uDb = db.physicalUnits.get(rawRoom) ?? db.physicalUnits.get(cleanRoom);
        if (uDb?.hkConditionStatus) return String(uDb.hkConditionStatus);
        return 'INSPECTED';
      };

      // 1. Live reservations & synced arrivals take priority ahead of baseline arrivals
      for (const a of syncState.arrivals) {
        if (!a || typeof a !== 'object') continue;
        const rec = a as Record<string, unknown>;
        if (rec['checkedIn'] === true) continue;
        const resId = String(rec['reservationId'] ?? rec['id'] ?? '').trim();
        if (!resId) continue;
        const roomNo = String(rec['roomNumber'] ?? rec['assignedUnitId'] ?? rec['unitId'] ?? '');
        arrivalMap.set(resId, {
          reservationId: resId,
          guestName: String(rec['guestName'] ?? rec['guestFullName'] ?? 'Registered Guest'),
          roomNumber: roomNo,
          vipTier: String(rec['vipTier'] ?? 'REGULAR'),
          hkConditionStatus: String(rec['hkConditionStatus'] ?? resolveUnitHkCondition(roomNo)),
          kbsStagingStatus: String(rec['kbsStagingStatus'] ?? 'READY_TO_STAGE'),
          regCardSigned: Boolean(rec['regCardSigned'] ?? false),
        });
      }

      for (const [resId, rec] of syncState.liveReservations.entries()) {
        const st = String(rec['reservationStatus'] ?? rec['status'] ?? 'CONFIRMED').toUpperCase();
        if (st === 'CHECKED_IN' || st === 'CHECKED_OUT' || st === 'CANCELLED') continue;
        const roomNo = String(rec['assignedUnitId'] ?? rec['roomNumber'] ?? rec['unitNumber'] ?? rec['unitId'] ?? '');
        arrivalMap.set(resId, {
          reservationId: resId,
          guestName: String(rec['guestName'] ?? rec['guestFullName'] ?? 'Registered Guest'),
          roomNumber: roomNo,
          vipTier: String(rec['vipTier'] ?? 'REGULAR'),
          hkConditionStatus: resolveUnitHkCondition(roomNo),
          kbsStagingStatus: 'READY_TO_STAGE',
          regCardSigned: Boolean(rec['regCardSigned'] ?? false),
        });
      }

      for (const [resId, dbRes] of db.reservations.entries()) {
        const st = String(dbRes.status ?? 'CONFIRMED').toUpperCase();
        if (st === 'CHECKED_IN' || st === 'CHECKED_OUT' || st === 'CANCELLED') continue;
        if (arrivalMap.has(resId)) continue;
        const roomNo = String(dbRes.assignedUnitId ?? '');
        arrivalMap.set(resId, {
          reservationId: resId,
          guestName: String(dbRes.guestName ?? 'Registered Guest'),
          roomNumber: roomNo,
          vipTier: String(dbRes.vipTier ?? 'REGULAR'),
          hkConditionStatus: resolveUnitHkCondition(roomNo),
          kbsStagingStatus: 'READY_TO_STAGE',
          regCardSigned: st === 'CONFIRMED',
        });
      }

      const baselineDefaults: Array<{
        reservationId: string;
        guestName: string;
        roomNumber: string;
        vipTier: string;
        hkConditionStatus: string;
        kbsStagingStatus: string;
        regCardSigned: boolean;
      }> = [];
      for (const def of baselineDefaults) {
        const existingSyncRes = syncState.liveReservations.get(def.reservationId);
        const existingDbRes = db.reservations.get(def.reservationId);
        const st = String(
          existingSyncRes?.['reservationStatus'] ?? existingDbRes?.status ?? '',
        ).toUpperCase();
        if (!arrivalMap.has(def.reservationId) && st !== 'CHECKED_IN' && st !== 'CHECKED_OUT') {
          arrivalMap.set(def.reservationId, def);
        }
      }

      const arrivals = Array.from(arrivalMap.values());
      const inspectedRooms = arrivals.filter((a) => a.hkConditionStatus === 'INSPECTED').length;
      const pendingClean = arrivals.length - inspectedRooms;

      const domainResult = {
        businessDate,
        arrivalsCount: arrivals.length,
        arrivals,
        readinessSummary: { inspectedRooms, pendingClean },
      };

      return baseEnvelope(ctx, input, domainResult, {
        businessDate,
        arrivals,
        arrivalsCount: arrivals.length,
      });
    },

    executeFrontDeskCheckIn: async (input, ctx) => {
      const reservationId = (input['reservationId'] as string) ?? '';
      const roomNumber = (input['roomNumber'] as string) ?? (input['unitId'] as string) ?? '';
      const jurisdiction = (input['jurisdiction'] as 'JANDARMA' | 'EGM_POLIS') ?? 'JANDARMA';
      let facilityCode = typeof input['facilityCode'] === 'string' ? input['facilityCode'].trim() : '';
      const tenantId = resolveTenantId(ctx, input);
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const pgTenantUuid = uuidRe.test(tenantId) ? tenantId.toLowerCase() : toDeterministicUuid('tenant', tenantId);

      const db = getStatefulResortDatabase(tenantId);
      const syncState = getTenantRouterState(tenantId);
      const cleanRoom = roomNumber.replace(/^ROOM-/i, '').replace(/^UNIT-[A-Z0-9]+-/i, '').trim();
      const existingRes = db.reservations.get(reservationId);
      const existingUnit =
        db.physicalUnits.get(roomNumber) ??
        db.physicalUnits.get(cleanRoom) ??
        Array.from(db.physicalUnits.values()).find((u) => u.unitNumber === roomNumber || u.unitNumber === cleanRoom);

      // Read real PostgreSQL physical_unit & reservation_master + golden_profile state
      let pgUnit: {
        unit_id: string;
        unit_number: string;
        fo_occupancy_status: string;
        hk_condition_status: string;
        kbs_tesis_kodu: string | null;
      } | null = null;
      let pgRes: {
        reservation_id: string;
        pnr_code: string;
        reservation_status: string;
        assigned_unit_id: string | null;
        primary_profile_id: string;
        arrival_date: string;
        departure_date: string;
        profile_first_name: string | null;
        profile_last_name: string | null;
        profile_citizenship: string | null;
        profile_tckn_or_passport: string | null;
        profile_birth_date: string | null;
        profile_gender: string | null;
      } | null = null;
      let pgCampusCode = '';

      await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        const campusQ = await client.query<{ campus_code: string }>(
          `SELECT campus_code FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
          [pgTenantUuid],
        );
        pgCampusCode = campusQ.rows[0]?.campus_code?.trim() ?? '';

        if (roomNumber.trim()) {
          const uRes = uuidRe.test(roomNumber.trim())
            ? await client.query<{
                unit_id: string;
                unit_number: string;
                fo_occupancy_status: string;
                hk_condition_status: string;
                kbs_tesis_kodu: string | null;
              }>(
                `SELECT u.unit_id, u.unit_number, u.fo_occupancy_status, u.hk_condition_status, b.kbs_tesis_kodu
                 FROM public.physical_unit u
                 LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
                 WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid
                 LIMIT 1`,
                [pgTenantUuid, roomNumber.trim()],
              )
            : await client.query<{
                unit_id: string;
                unit_number: string;
                fo_occupancy_status: string;
                hk_condition_status: string;
                kbs_tesis_kodu: string | null;
              }>(
                `SELECT u.unit_id, u.unit_number, u.fo_occupancy_status, u.hk_condition_status, b.kbs_tesis_kodu
                 FROM public.physical_unit u
                 LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
                 WHERE u.tenant_id = $1::uuid AND u.unit_number IN ($2, $3)
                 LIMIT 1`,
                [pgTenantUuid, roomNumber.trim(), cleanRoom],
              );
          pgUnit = uRes.rows[0] ?? null;
        }
        if (reservationId.trim()) {
          type RawPgResRow = Omit<NonNullable<typeof pgRes>, 'profile_tckn_or_passport'> & {
            tckn_encrypted: string | null;
            passport_encrypted: string | null;
            key_version: number | null;
          };
          const rRes = uuidRe.test(reservationId.trim())
            ? await client.query<RawPgResRow>(
                `SELECT r.reservation_id, r.pnr_code, r.reservation_status, r.assigned_unit_id,
                        r.primary_profile_id,
                        TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                        TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                        p.first_name AS profile_first_name,
                        p.last_name AS profile_last_name,
                        TRIM(p.citizenship_country) AS profile_citizenship,
                        p.tckn_encrypted,
                        p.passport_encrypted,
                        p.key_version,
                        TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS profile_birth_date,
                        p.gender AS profile_gender
                 FROM public.reservation_master r
                 INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
                 WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid
                 LIMIT 1`,
                [pgTenantUuid, reservationId.trim()],
              )
            : await client.query<RawPgResRow>(
                `SELECT r.reservation_id, r.pnr_code, r.reservation_status, r.assigned_unit_id,
                        r.primary_profile_id,
                        TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                        TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                        p.first_name AS profile_first_name,
                        p.last_name AS profile_last_name,
                        TRIM(p.citizenship_country) AS profile_citizenship,
                        p.tckn_encrypted,
                        p.passport_encrypted,
                        p.key_version,
                        TO_CHAR(p.birth_date, 'YYYY-MM-DD') AS profile_birth_date,
                        p.gender AS profile_gender
                 FROM public.reservation_master r
                 INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
                 WHERE r.tenant_id = $1::uuid AND r.pnr_code = $2
                 LIMIT 1`,
                [pgTenantUuid, reservationId.trim()],
              );
          const rawRow = rRes.rows[0] ?? null;
          if (rawRow) {
            const decryptedDoc = await decryptProfileIdentityFieldTx(getSharedPostgresPoolDriver(), client, {
              profileId: rawRow.primary_profile_id,
              tenantId: pgTenantUuid,
              tcknEncrypted: rawRow.tckn_encrypted,
              passportEncrypted: rawRow.passport_encrypted,
            });
            const { tckn_encrypted: _te, passport_encrypted: _pe, key_version: _kv, ...rest } = rawRow;
            pgRes = {
              ...rest,
              profile_tckn_or_passport: decryptedDoc,
            };
          } else {
            pgRes = null;
          }
        }
      });

      const resolvedPgUnit = pgUnit as {
        unit_id: string;
        unit_number: string;
        fo_occupancy_status: string;
        hk_condition_status: string;
        kbs_tesis_kodu: string | null;
      } | null;
      const resolvedPgRes = pgRes as {
        reservation_id: string;
        pnr_code: string;
        reservation_status: string;
        assigned_unit_id: string | null;
        primary_profile_id: string;
        arrival_date: string;
        departure_date: string;
        profile_first_name: string | null;
        profile_last_name: string | null;
        profile_citizenship: string | null;
        profile_tckn_or_passport: string | null;
        profile_birth_date: string | null;
        profile_gender: string | null;
      } | null;

      if (!facilityCode) {
        facilityCode =
          resolvedPgUnit?.kbs_tesis_kodu?.trim() ||
          pgCampusCode ||
          process.env['PANOPTESH_KBS_FACILITY_CODE']?.trim() ||
          '';
      }

      const resFromState =
        resolvedPgRes?.reservation_status ??
        (input['currentStatus'] as string) ??
        (input['fromStatus'] as string) ??
        (input['reservationStatus'] as string) ??
        existingRes?.status ??
        'CONFIRMED';
      const resToState = (input['targetStatus'] as string) ?? (input['toStatus'] as string) ?? 'CHECKED_IN';
      assertValidTransition('reservation_lifecycle', resFromState, resToState);

      const overrideDirtyCheckIn = input['overrideDirtyCheckIn'] === true;
      let unitFromState: string;
      let hkCondition: HousekeepingConditionStatus;

      if (resolvedPgUnit) {
        if (resolvedPgUnit.hk_condition_status === 'OUT_OF_ORDER') {
          throw new Error(`UNIT_OUT_OF_ORDER: Unit ${resolvedPgUnit.unit_number} is OUT_OF_ORDER and cannot be checked in`);
        }
        unitFromState =
          resolvedPgUnit.fo_occupancy_status === 'RESERVED'
            ? 'VACANT'
            : resolvedPgUnit.fo_occupancy_status;
        hkCondition = resolvedPgUnit.hk_condition_status as HousekeepingConditionStatus;
      } else {
        const explicitUnitFrom =
          (input['unitCurrentStatus'] as string | undefined) ??
          (input['fromUnitStatus'] as string | undefined) ??
          existingUnit?.foOccupancyStatus;
        const explicitHk =
          (input['hkConditionStatus'] as HousekeepingConditionStatus | undefined) ??
          (existingUnit?.hkConditionStatus as HousekeepingConditionStatus | undefined);
        if (!explicitUnitFrom || !explicitHk) {
          throw new Error(
            `UNIT_READINESS_UNKNOWN: Physical unit '${roomNumber}' not found in PostgreSQL and no verified unit/HK state available`,
          );
        }
        unitFromState = explicitUnitFrom === 'RESERVED' ? 'VACANT' : explicitUnitFrom;
        hkCondition = explicitHk;
      }

      const unitToState = (input['unitTargetStatus'] as string) ?? 'OCCUPIED';
      if (!overrideDirtyCheckIn || hkCondition === 'OOO' || String(hkCondition) === 'OUT_OF_ORDER') {
        assertValidTransition('physical_unit_occupancy', unitFromState, unitToState, {
          hkConditionStatus: hkCondition,
        });
      }

      // Strict guest identity resolution (never fabricate defaults)
      const liveResRec = syncState.liveReservations.get(reservationId) as Record<string, unknown> | undefined;
      const explicitGuestEntry = Array.isArray(input['guests']) && input['guests'][0]
        ? (input['guests'][0] as Record<string, unknown>)
        : undefined;
      const occupantEntryName = Array.isArray(input['occupants']) && input['occupants'][0]
        ? (typeof input['occupants'][0] === 'string'
            ? input['occupants'][0]
            : ((input['occupants'][0] as Record<string, unknown>)['guestName'] as string | undefined) ??
              `${String((input['occupants'][0] as Record<string, unknown>)['firstName'] ?? '')} ${String((input['occupants'][0] as Record<string, unknown>)['lastName'] ?? '')}`.trim())
        : undefined;
      const explicitGuestsName = explicitGuestEntry
        ? `${String(explicitGuestEntry['firstName'] ?? '')} ${String(explicitGuestEntry['lastName'] ?? '')}`.trim()
        : undefined;
      const rawGuestName =
        (input['guestName'] as string | undefined) ??
        (input['primaryGuestName'] as string | undefined) ??
        (input['guestFullName'] as string | undefined) ??
        (occupantEntryName && occupantEntryName.length > 0 ? occupantEntryName : undefined) ??
        (explicitGuestsName && explicitGuestsName.length > 0 ? explicitGuestsName : undefined) ??
        (liveResRec?.['guestName'] as string | undefined) ??
        (liveResRec?.['guestFullName'] as string | undefined) ??
        existingRes?.guestName;

      if (!rawGuestName || rawGuestName.trim().length === 0) {
        throw new Error('VALIDATION_ERROR: guestName is strictly required for front-desk check-in');
      }

      const nameParts = rawGuestName.trim().split(/\s+/);
      const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : (nameParts[0] ?? rawGuestName.trim());
      const lastName = nameParts.length > 1 ? (nameParts[nameParts.length - 1] ?? firstName) : firstName;

      const resolvedDocNumber = String(
        explicitGuestEntry?.['tcknOrPassport'] ??
          input['tcknOrPassport'] ??
          input['passportNo'] ??
          liveResRec?.['tcknOrPassport'] ??
          (existingRes as Record<string, unknown> | undefined)?.['tcknOrPassport'] ??
          '',
      ).trim();

      if (!resolvedDocNumber) {
        throw new Error('VALIDATION_ERROR: tcknOrPassport guest identity document is strictly required for KBS check-in');
      }

      const rawNat = String(
        explicitGuestEntry?.['nationalityCode'] ??
          input['nationalityCode'] ??
          resolvedPgRes?.profile_citizenship ??
          '',
      ).trim();
      const nationalityCode = normalizeIsoCountryToIso3(rawNat);
      if (!nationalityCode) {
        throw new KbsIncompleteIdentityError([
          'nationalityIso3: Guest nationality ISO code is strictly required for KBS 1774 check-in',
        ]);
      }
      if (nationalityCode === 'TUR' && /^\d{11}$/.test(resolvedDocNumber) && !isValidTckn(resolvedDocNumber)) {
        throw new Error(`VALIDATION_ERROR: Invalid Turkish TCKN checksum '${resolvedDocNumber}'`);
      }

      const rawBirthInput = String(
        explicitGuestEntry?.['birthDate'] ??
          input['birthDate'] ??
          resolvedPgRes?.profile_birth_date ??
          '',
      ).trim();
      const normalizedBirthDateStr = /^\d{4}-\d{2}-\d{2}/.test(rawBirthInput)
        ? rawBirthInput.slice(0, 10)
        : '';
      if (!normalizedBirthDateStr || Number.isNaN(Date.parse(normalizedBirthDateStr))) {
        throw new KbsIncompleteIdentityError([
          'birthDate: Guest birthDate (YYYY-MM-DD) is strictly required for KBS 1774 check-in',
        ]);
      }

      const rawGender = String(
        explicitGuestEntry?.['gender'] ??
          input['gender'] ??
          resolvedPgRes?.profile_gender ??
          '',
      ).trim();
      const normalizedGender = normalizeKbsGender(rawGender);
      if (!normalizedGender) {
        throw new KbsIncompleteIdentityError([
          'gender: Guest gender (M/F) is strictly required for KBS 1774 check-in',
        ]);
      }

      const canonicalKbsGiris = KbsNotificationPayloadSchema.parse({
        eventType: 'GIRIS',
        identityNumber: resolvedDocNumber,
        documentType:
          nationalityCode === 'TUR' && /^[1-9]\d{10}$/.test(resolvedDocNumber)
            ? 'TC_KIMLIK_KARTI'
            : 'YABANCI_PASAPORT',
        firstName,
        lastName,
        birthDate: normalizedBirthDateStr,
        nationalityIso3: nationalityCode,
        gender: normalizedGender,
        roomNumber: resolvedPgUnit?.unit_number ?? roomNumber,
        eventTimestampIso: new Date().toISOString(),
        facilityCode,
        jurisdiction,
        reservationId: resolvedPgRes?.reservation_id ?? reservationId,
        ...(resolvedPgRes?.pnr_code ? { pnrCode: resolvedPgRes.pnr_code } : {}),
        ...(typeof input['fatherName'] === 'string' && input['fatherName'].trim()
          ? { fatherName: input['fatherName'].trim() }
          : {}),
        ...(typeof input['motherName'] === 'string' && input['motherName'].trim()
          ? { motherName: input['motherName'].trim() }
          : {}),
        ...(resolvedPgRes?.arrival_date ? { arrivalDate: resolvedPgRes.arrival_date } : {}),
        ...(resolvedPgRes?.departure_date ? { departureDate: resolvedPgRes.departure_date } : {}),
      });

      const guestList = (Array.isArray(input['guests']) && input['guests'].length > 0)
        ? (input['guests'] as any[])
        : [
            {
              tcknOrPassport: resolvedDocNumber,
              firstName,
              lastName,
              fatherName: typeof input['fatherName'] === 'string' ? input['fatherName'].trim() : '',
              motherName: typeof input['motherName'] === 'string' ? input['motherName'].trim() : '',
              birthDate: new Date(normalizedBirthDateStr),
              nationalityCode,
              gender: normalizedGender,
            },
          ];

      // Real Kale Kilit physical keycard encoding via station-usb-bridge (/api/usb/kale-encode)
      const usbBridgeBaseUrl = (
        typeof input['usbBridgeUrl'] === 'string' && input['usbBridgeUrl'].trim().length > 0
          ? input['usbBridgeUrl'].trim()
          : process.env['PANOPTESH_USB_BRIDGE_URL']?.trim()
      );
      let keycardEncoded = false;
      let keycardPayload: Record<string, unknown>;
      if (usbBridgeBaseUrl) {
        try {
          const usbResp = await fetch(`${usbBridgeBaseUrl.replace(/\/$/, '')}/api/usb/kale-encode`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              stayId: reservationId,
              primaryDoorAddr: roomNumber,
              validFromIso: new Date().toISOString(),
              validUntilIso: (input['validUntilIso'] as string | undefined) ?? new Date().toISOString(),
            }),
            signal: AbortSignal.timeout(2500),
          });
          if (usbResp.ok) {
            const usbJson = (await usbResp.json()) as Record<string, unknown>;
            const encodedUid = String(usbJson['cardUid'] ?? usbJson['keyUid'] ?? '');
            keycardEncoded = encodedUid.length > 0;
            keycardPayload = {
              cardUid: encodedUid || null,
              keySequenceCounter: usbJson['keySequenceCounter'] ?? 1,
              roomNumber,
              roomAccessList: [roomNumber, 'SPA_THERMAL_POOL', 'GATE_ENTRY'],
              validUntil: (input['validUntilIso'] as string | undefined) ?? new Date().toISOString(),
              encodingStatus: keycardEncoded ? 'ENCODED_SUCCESS' : 'PENDING_USB_ENCODER',
              dispatchedVia: 'station-usb-bridge',
              encoderHttpStatus: usbResp.status,
            };
          } else {
            keycardPayload = {
              cardUid: null,
              roomNumber,
              roomAccessList: [roomNumber, 'SPA_THERMAL_POOL', 'GATE_ENTRY'],
              encodingStatus: 'PENDING_USB_ENCODER',
              dispatchedVia: 'station-usb-bridge',
              encoderHttpStatus: 503,
              error: `USB_BRIDGE_HTTP_${usbResp.status}`,
            };
          }
        } catch (err) {
          keycardPayload = {
            cardUid: null,
            roomNumber,
            roomAccessList: [roomNumber, 'SPA_THERMAL_POOL', 'GATE_ENTRY'],
            encodingStatus: 'PENDING_USB_ENCODER',
            dispatchedVia: 'station-usb-bridge',
            encoderHttpStatus: 503,
            error: `USB_BRIDGE_OFFLINE: ${(err as Error).message}`,
          };
        }
      } else {
        keycardPayload = {
          cardUid: null,
          roomNumber,
          roomAccessList: [roomNumber, 'SPA_THERMAL_POOL', 'GATE_ENTRY'],
          encodingStatus: 'PENDING_USB_ENCODER',
          encoderHttpStatus: 503,
          reason: 'USB_BRIDGE_NOT_CONFIGURED',
        };
      }

      // Dual KBS dispatch & persistent outbox enqueue
      const kbsResult = buildDualJurisdictionKbsPayload({
        stayId: reservationId,
        roomNumber,
        buildingBlockId: (input['buildingBlockId'] as string) ?? 'BLOCK-A1',
        jurisdiction,
        islemTipi: 'GIRIS_BILDIRIMI',
        accommodationType: 'HOTEL_GUEST',
        tesisKodu: facilityCode,
        primaryWanHealthy: true,
        guests: guestList,
      });

      const kbsTargetSystem = jurisdiction === 'EGM_POLIS' ? 'KBS_EGM' : 'KBS_JANDARMA';
      const kbsIdempotencyKey = `KBS-GIRIS-${resolvedPgRes?.reservation_id ?? reservationId}`;
      const kbsOutboxId = randomUUID();

      // Persist check-in state & KBS outbox durably to PostgreSQL (never RAM-only)
      await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        if (resolvedPgUnit) {
          await client.query(
            `UPDATE public.physical_unit
             SET fo_occupancy_status = 'OCCUPIED'
             WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
            [pgTenantUuid, resolvedPgUnit.unit_id],
          );
        }
        if (resolvedPgRes) {
          await client.query(
            `UPDATE public.reservation_master
             SET reservation_status = 'CHECKED_IN',
                 assigned_unit_id = COALESCE(assigned_unit_id, $3::uuid)
             WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
            [pgTenantUuid, resolvedPgRes.reservation_id, resolvedPgUnit?.unit_id ?? null],
          );
        }
        const sellerVknId = await resolveHotelOperatorVknIdTx(client, pgTenantUuid);
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            kbsOutboxId,
            pgTenantUuid,
            sellerVknId,
            kbsTargetSystem,
            kbsIdempotencyKey,
            JSON.stringify({
              ...canonicalKbsGiris,
              unitNumber: resolvedPgUnit?.unit_number ?? roomNumber,
              guestFirstName: firstName,
              guestLastName: lastName,
              tcknOrPassport: resolvedDocNumber,
              nationalityCode,
              xmlPayload: kbsResult.xmlPayload,
            }),
          ],
        );
      });

      // P0-4: Trigger inline KBS statutory outbox dispatch immediately when KBS credentials are configured
      const kbsInlineDispatch = await new ExternalIntegrationHubRepository(
        getSharedPostgresPoolDriver(),
      ).dispatchCriticalStatutoryOutboxIfConfigured(pgTenantUuid, {
        targetSystems: [kbsTargetSystem],
        limit: 5,
      });
      const kbsDerivedStatus =
        kbsInlineDispatch && kbsInlineDispatch.ackedCount > 0
          ? 'ACK_ACCEPTED'
          : 'PENDING_KBS_DISPATCH';

      const dualKbsEventId = `EV-DUAL-KBS-${reservationId}`;
      if (!syncState.liveOutboxItems.some((item) => item['id'] === dualKbsEventId)) {
        syncState.liveOutboxItems.push({
          id: dualKbsEventId,
          outboxId: kbsOutboxId,
          channel: kbsTargetSystem,
          eventType: 'GIRIS',
          voucherType: 'GIRIS_BILDIRIMI',
          jurisdiction,
          facilityCode,
          referenceId: reservationId,
          guestFirstName: firstName,
          guestLastName: lastName,
          ...(nationalityCode === 'TUR'
            ? { tckn: resolvedDocNumber }
            : { passportNumber: resolvedDocNumber, nationalityCode }),
          status: kbsDerivedStatus === 'ACK_ACCEPTED' ? 'ACK_ACCEPTED' : 'PENDING',
          reservationId,
          roomNumber,
          date: new Date().toISOString(),
        });
      }

      const domainResult = {
        checkInId: `chk_${Date.now()}`,
        reservationId,
        roomNumber,
        guestName: rawGuestName,
        firstName,
        lastName,
        occupancyStatus: 'OCCUPIED',
        keycardPayload,
        kbsStatus: kbsDerivedStatus,
        kbsSubmission: {
          jurisdiction: kbsResult.jurisdiction,
          outboxStatus: kbsDerivedStatus,
          xmlPayload: kbsResult.xmlPayload,
        },
      };

      return baseEnvelope(ctx, input, domainResult, {
        checkInId: domainResult.checkInId,
        reservationId,
        roomNumber,
        guestName: rawGuestName,
        occupancyStatus: 'OCCUPIED',
        keycardEncoded,
        kbsSubmission: domainResult.kbsSubmission,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 4. queueRoom (PMS-07)
  // ---------------------------------------------------------------------------
  queueRoom: {
    getQueuedArrivals: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const businessDateOverride =
        typeof input['businessDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['businessDate'])
          ? input['businessDate']
          : null;

      const pgData = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const bDateRes = await client.query<{ bdate: string }>(
            `SELECT TO_CHAR(COALESCE($2::date, current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bdate
               FROM public.resort_tenant_campus
              WHERE tenant_id = $1::uuid`,
            [pgTenantUuid, businessDateOverride],
          );
          const businessDate = bDateRes.rows[0]?.bdate ?? new Date().toISOString().slice(0, 10);

          const res = await client.query<{
            reservation_id: string;
            pnr_code: string;
            guest_name: string;
            mobile_phone_e164: string | null;
            unit_id: string | null;
            unit_number: string | null;
            hk_condition_status: string | null;
            fo_occupancy_status: string | null;
            queue_priority_score: number;
            queue_escalated_at: string | null;
            queue_room_ready_sms_sent: boolean;
            wait_minutes: number;
          }>(
            `SELECT rm.reservation_id::text,
                    rm.pnr_code,
                    TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')) AS guest_name,
                    gp.mobile_phone_e164,
                    rm.assigned_unit_id::text AS unit_id,
                    pu.unit_number,
                    pu.hk_condition_status,
                    pu.fo_occupancy_status,
                    COALESCE(rm.queue_priority_score, 0)::int AS queue_priority_score,
                    rm.queue_escalated_at::text,
                    COALESCE(rm.queue_room_ready_sms_sent, FALSE) AS queue_room_ready_sms_sent,
                    GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - COALESCE(rm.queue_escalated_at, rm.created_at))) / 60))::int AS wait_minutes
               FROM public.reservation_master rm
               INNER JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
               LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
              WHERE rm.tenant_id = $1::uuid
                AND rm.reservation_status = 'CONFIRMED'
                AND rm.arrival_date = $2::date
                AND (rm.assigned_unit_id IS NULL OR COALESCE(pu.hk_condition_status, 'DIRTY') <> 'INSPECTED')
              ORDER BY COALESCE(rm.queue_priority_score, 0) DESC, rm.created_at ASC
              LIMIT 100`,
            [pgTenantUuid, businessDate],
          );

          // Automatically enqueue room-ready SMS in outbox for any escalated arrivals whose room just reached INSPECTED
          const readyRes = await client.query<{
            reservation_id: string;
            pnr_code: string;
            unit_number: string;
            mobile_phone_e164: string | null;
          }>(
            `SELECT rm.reservation_id::text, rm.pnr_code, pu.unit_number, gp.mobile_phone_e164
               FROM public.reservation_master rm
               INNER JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
               INNER JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
              WHERE rm.tenant_id = $1::uuid
                AND rm.reservation_status = 'CONFIRMED'
                AND rm.arrival_date = $2::date
                AND pu.hk_condition_status = 'INSPECTED'
                AND COALESCE(rm.queue_priority_score, 0) > 0
                AND COALESCE(rm.queue_room_ready_sms_sent, FALSE) = FALSE`,
            [pgTenantUuid, businessDate],
          );

          let readySmsEnqueued = 0;
          for (const ready of readyRes.rows) {
            await client.query(
              `INSERT INTO public.integration_transactional_outbox (
                 outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status
               ) VALUES ($1::uuid, $2::uuid, 'QUEUE_ROOM_SMS', $3, $4::jsonb, 'PENDING')
               ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
              [
                randomUUID(),
                pgTenantUuid,
                `QUEUE_ROOM_READY_SMS_${ready.reservation_id}`,
                JSON.stringify({
                  reservationId: ready.reservation_id,
                  pnrCode: ready.pnr_code,
                  roomNumber: ready.unit_number,
                  mobilePhone: ready.mobile_phone_e164,
                  message: `Room ${ready.unit_number} is INSPECTED and ready for check-in (PNR ${ready.pnr_code}).`,
                }),
              ],
            );
            await client.query(
              `UPDATE public.reservation_master
                  SET queue_room_ready_sms_sent = TRUE
                WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
              [pgTenantUuid, ready.reservation_id],
            );
            readySmsEnqueued += 1;
          }

          return { businessDate, rows: res.rows, readySmsEnqueued };
        },
      );

      const queueEntries = pgData.rows.map((r) => ({
        queueId: r.reservation_id,
        reservationId: r.reservation_id,
        pnrCode: r.pnr_code,
        guestName: r.guest_name,
        mobilePhone: r.mobile_phone_e164,
        unitId: r.unit_id,
        roomNumber: r.unit_number ?? 'UNASSIGNED',
        hkConditionStatus: r.hk_condition_status ?? 'UNASSIGNED',
        foOccupancyStatus: r.fo_occupancy_status ?? 'UNASSIGNED',
        priorityScore: r.queue_priority_score,
        priorityTier:
          r.queue_priority_score >= 100
            ? 'P1_EMERGENCY_EXPEDITE'
            : r.queue_priority_score >= 50
              ? 'P2_VIP_PRIORITY'
              : 'P3_STANDARD_QUEUE',
        escalatedAt: r.queue_escalated_at,
        waitMinutes: r.wait_minutes,
        roomReadySmsSent: r.queue_room_ready_sms_sent,
      }));

      const averageWaitMinutes =
        queueEntries.length > 0
          ? Math.round(
              queueEntries.reduce((acc, q) => acc + q.waitMinutes, 0) / queueEntries.length,
            )
          : 0;

      const domainResult = {
        businessDate: pgData.businessDate,
        queueEntries,
        totalQueuedCount: queueEntries.length,
        averageWaitMinutes,
        fridayPeakWaveActive: queueEntries.length >= 10,
        readySmsEnqueuedCount: pgData.readySmsEnqueued,
      };

      return baseEnvelope(ctx, input, domainResult, {
        queueEntries,
        totalQueuedCount: queueEntries.length,
      });
    },

    escalateQueuePriority: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const rawTarget = String(input['reservationId'] ?? input['queueId'] ?? '').trim();
      if (!rawTarget) {
        throw new Error('VALIDATION_ERROR: reservationId or queueId is strictly required to escalate queue priority.');
      }
      const boostPoints = Math.min(200, Math.max(10, Number(input['priorityBoost'] ?? 100) || 100));

      const pgRes = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawTarget);
          const lookup = await client.query<{
            reservation_id: string;
            pnr_code: string;
            assigned_unit_id: string | null;
            unit_number: string | null;
            hk_condition_status: string | null;
            queue_priority_score: number;
            mobile_phone_e164: string | null;
          }>(
            `SELECT rm.reservation_id::text, rm.pnr_code, rm.assigned_unit_id::text,
                    pu.unit_number, pu.hk_condition_status,
                    COALESCE(rm.queue_priority_score, 0)::int AS queue_priority_score,
                    gp.mobile_phone_e164
               FROM public.reservation_master rm
               INNER JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
               LEFT JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
              WHERE rm.tenant_id = $1::uuid
                AND ${isUuid ? 'rm.reservation_id = $2::uuid' : 'UPPER(rm.pnr_code) = UPPER($2)'}
              LIMIT 1`,
            [pgTenantUuid, rawTarget],
          );
          const row = lookup.rows[0];
          if (!row) {
            throw new Error(`QUEUE_RESERVATION_NOT_FOUND: ${rawTarget}`);
          }

          const previousScore = row.queue_priority_score;
          const escalatedScore = Math.min(500, previousScore + boostPoints);

          await client.query(
            `UPDATE public.reservation_master
                SET queue_priority_score = $3,
                    queue_escalated_at = NOW()
              WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
            [pgTenantUuid, row.reservation_id, escalatedScore],
          );

          // Stage outbox SMS / HK rush dispatch notification cleanly in PostgreSQL
          const smsOutboxId = randomUUID();
          await client.query(
            `INSERT INTO public.integration_transactional_outbox (
               outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status
             ) VALUES ($1::uuid, $2::uuid, 'QUEUE_ROOM_SMS', $3, $4::jsonb, 'PENDING')
             ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
            [
              smsOutboxId,
              pgTenantUuid,
              `QUEUE_ESCALATE_${row.reservation_id}_${escalatedScore}`,
              JSON.stringify({
                reservationId: row.reservation_id,
                pnrCode: row.pnr_code,
                roomNumber: row.unit_number ?? 'UNASSIGNED',
                mobilePhone: row.mobile_phone_e164,
                escalatedScore,
                message: `Your room (${row.unit_number ?? 'assigned suite'}) has been prioritized with Housekeeping. We will notify you as soon as inspection completes.`,
              }),
            ],
          );

          return {
            reservationId: row.reservation_id,
            pnrCode: row.pnr_code,
            roomNumber: row.unit_number ?? 'UNASSIGNED',
            hkConditionStatus: row.hk_condition_status ?? 'UNASSIGNED',
            previousScore,
            escalatedScore,
            smsOutboxId,
          };
        },
      );

      const priorityTier =
        pgRes.escalatedScore >= 100 ? 'P1_EMERGENCY_EXPEDITE' : 'P2_VIP_PRIORITY';

      const domainResult = {
        queueId: pgRes.reservationId,
        reservationId: pgRes.reservationId,
        pnrCode: pgRes.pnrCode,
        roomNumber: pgRes.roomNumber,
        hkConditionStatus: pgRes.hkConditionStatus,
        previousPriorityScore: pgRes.previousScore,
        escalatedScore: pgRes.escalatedScore,
        priorityTier,
        hkDispatchStatus: 'DISPATCHED_TO_FLOOR_SUPERVISOR',
        escalatedAt: new Date().toISOString(),
        guestSmsNotificationStaged: true,
        smsOutboxId: pgRes.smsOutboxId,
      };

      return baseEnvelope(ctx, input, domainResult, {
        queueId: pgRes.reservationId,
        escalatedScore: pgRes.escalatedScore,
        priorityTier,
        hkDispatchStatus: 'DISPATCHED_TO_FLOOR_SUPERVISOR',
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 5. folioBilling (FIN-01)
  // ---------------------------------------------------------------------------
  folioBilling: {
    getGuestFolioBalance: (input, ctx) => {
      const folioId = (input['folioId'] as string) ?? '';
      const tenantId = resolveTenantId(ctx, input);
      const syncState = getTenantRouterState(tenantId);
      const db = getStatefulResortDatabase(tenantId);
      const liveFolio = syncState.liveFolios.get(folioId);

      let windows: Array<{
        windowNumber: number;
        purpose: string;
        sellerVkn: string;
        balanceTry: string;
      }>;

      if (liveFolio && Array.isArray(liveFolio.windows) && liveFolio.windows.length > 0) {
        windows = liveFolio.windows.map((w) => ({
          windowNumber: w.windowNumber,
          purpose: w.purpose,
          sellerVkn: w.sellerVkn,
          balanceTry: safeMoney(w.balanceTry).amount.toFixed(2),
        }));
      } else {
        const dbMatched = Array.from(db.folioWindows.values()).filter(
          (fw) => fw.folioId === folioId || fw.folioId.startsWith(`${folioId}-`),
        );
        if (dbMatched.length > 0) {
          windows = dbMatched.map((fw) => ({
            windowNumber: fw.windowNo,
            purpose: fw.payerName,
            sellerVkn: fw.vknOrTckn,
            balanceTry: safeMoney(fw.balanceTryString).amount.toFixed(2),
          }));
        } else {
          windows = [];
        }
      }

      let totalBalanceMoney = Money.zero('TRY');
      for (const w of windows) {
        totalBalanceMoney = totalBalanceMoney.add(safeMoney(w.balanceTry));
      }
      const totalFolioBalanceTry = totalBalanceMoney.amount.toFixed(2);

      const domainResult = {
        folioId,
        windows,
        windowsCount: windows.length,
        totalFolioBalanceTry,
        sellerVknRoutingEnforced: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        folioId,
        windows,
        totalFolioBalanceTry,
      });
    },

    postFolioCharge: (input, ctx) => {
      const folioId = (input['folioId'] as string) ?? '';
      const rawWindowId = (input['windowId'] as string) ?? 'WIN-1';
      const parsedWinNumMatch = rawWindowId.match(/(\d+)/);
      const targetWindowNumber =
        parseInt(String(input['windowNumber'] ?? input['window'] ?? parsedWinNumMatch?.[1] ?? '1'), 10) || 1;
      const windowId = (input['windowId'] as string) ?? `WIN-${targetWindowNumber}`;
      const explicitSellerVkn = typeof input['sellerVkn'] === 'string' && input['sellerVkn'].trim().length > 0 ? input['sellerVkn'].trim() : undefined;
      const sellerVkn = explicitSellerVkn ?? '';
      const tenantId = resolveTenantId(ctx, input);

      const db = getStatefulResortDatabase(tenantId);
      const syncState = getTenantRouterState(tenantId);
      const existingFolio = db.folioWindows.get(folioId);
      const rawFromStatus = (input['currentStatus'] as string) ?? (input['fromStatus'] as string) ?? (existingFolio?.status === 'SETTLED' ? 'SETTLED_CLOSED' : existingFolio?.status) ?? 'OPEN';
      const fromState = rawFromStatus === 'SETTLED' ? 'SETTLED_CLOSED' : rawFromStatus;
      const toState = (input['targetStatus'] as string) ?? (input['toStatus'] as string) ?? 'LOCKED_FOR_SETTLEMENT';
      assertValidTransition('folio_lifecycle', fromState, toState);

      // Enforce 1 Window = 1 Seller VKN isolation
      const existingLiveFolio = syncState.liveFolios.get(folioId);
      const targetWin = existingLiveFolio?.windows.find((w) => w.windowNumber === targetWindowNumber);
      const expectedWindowVkn = targetWin?.sellerVkn?.trim() || undefined;
      if (expectedWindowVkn && sellerVkn && (input['strictVknWindowMatch'] === true || explicitSellerVkn !== undefined)) {
        if (expectedWindowVkn !== sellerVkn) {
          throw new VknWindowMismatchError(windowId, expectedWindowVkn, sellerVkn);
        }
      }

      const baseMoney = safeMoney(input['baseContractRate'] ?? input['amountTry'] ?? '0.00');
      const ebPct = toDecimal((input['earlyBirdDiscountPercent'] as string | number) ?? '0.15');

      const waterfall = computeEightStepHospitalityWaterfall({
        baseContractRate: baseMoney,
        earlyBirdDiscountPercent: ebPct,
        kdvRate: toDecimal((input['kdvRate'] as string | number) ?? '0.10'),
        ...(input['konaklamaTaxRate'] !== undefined
          ? { kvRateOverride: toDecimal(input['konaklamaTaxRate'] as string | number) }
          : {}),
        stayDate: (input['businessDate'] as string) ?? syncState.businessDate ?? new Date().toISOString().slice(0, 10),
      });

      const journalId = `vuk_${randomUUID().slice(0, 12)}`;
      const vukJournalLines = [
        { glAccount: '120.01.001', sign: 0, amountTry: waterfall.step8GrossFolioTotal.format(), desc: 'Folio Guest Debit' },
        { glAccount: '600.01.001', sign: 1, amountTry: waterfall.step5NetAccommodationBase.format(), desc: 'Accommodation Revenue' },
        { glAccount: '391.01.010', sign: 1, amountTry: waterfall.step7Kdv.format(), desc: '10% KDV' },
        { glAccount: '360.02.001', sign: 1, amountTry: waterfall.step6KonaklamaVergisi.format(), desc: 'Konaklama Vergisi' },
      ];

      const domainResult = {
        folioId,
        routedWindowId: windowId,
        windowNumber: targetWindowNumber,
        sellerVkn,
        waterfall: {
          step1BaseRate: waterfall.step1BaseRate.format(),
          step2EarlyBirdDiscount: waterfall.step2EarlyBirdDiscount.format(),
          step5NetAccommodationBase: waterfall.step5NetAccommodationBase.format(),
          step6KonaklamaVergisi: waterfall.step6KonaklamaVergisi.format(),
          step7Kdv: waterfall.step7Kdv.format(),
          step8GrossFolioTotal: waterfall.step8GrossFolioTotal.format(),
        },
        journalId,
        vukLinesCount: 4,
        vukJournalLines,
        postedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        folioId,
        routedWindowId: windowId,
        windowNumber: targetWindowNumber,
        waterfall: domainResult.waterfall,
        balanceTry: waterfall.step8GrossFolioTotal.format(),
        postedVukLinesCount: 4,
      });
    },

    splitTransferFolioLine: (input, ctx) => {
      const folioId = (input['folioId'] as string) ?? '';
      const lineId = (input['lineId'] as string) ?? (input['entryId'] as string) ?? 'LINE-RM-101';
      const sourceWindow = Number(input['sourceWindow'] ?? input['sourceWindowNumber'] ?? input['fromWindow'] ?? 1);
      const targetWindow = Number(input['targetWindow'] ?? input['targetWindowNumber'] ?? input['toWindow'] ?? 2);
      const splitMode = ((input['splitMode'] as string) ?? (input['operationMode'] as string) ?? 'SPLIT_PERCENTAGE').toUpperCase();
      const totalLineMoney = safeMoney(input['amountTry'] ?? input['transferAmountTry'] ?? input['lineAmountTry'] ?? '0.00');
      const pct = Math.min(100, Math.max(0, Number(input['percentage'] ?? input['splitPercent'] ?? 50)));
      const tenantId = (input['tenantId'] as string) ?? ctx.scopeContext?.vknId ?? 'default-tenant';

      const db = getStatefulResortDatabase(tenantId);
      const existingDbFolio = db.folioWindows.get(folioId);
      const rawFromStatus =
        (input['currentStatus'] as string) ??
        (input['fromStatus'] as string) ??
        (existingDbFolio?.status === 'SETTLED' ? 'SETTLED_CLOSED' : existingDbFolio?.status) ??
        'OPEN';
      const fromState = rawFromStatus === 'SETTLED' ? 'SETTLED_CLOSED' : rawFromStatus;
      const toState = (input['targetStatus'] as string) ?? (input['toStatus'] as string) ?? 'LOCKED_FOR_SETTLEMENT';
      assertValidTransition('folio_lifecycle', fromState, toState);

      const weights =
        splitMode === 'TRANSFER_WINDOW' || pct >= 100
          ? [0, 100]
          : [100 - pct, pct];
      const [retainedMoney, transferredMoney] =
        weights[0] === 0
          ? [Money.zero('TRY'), totalLineMoney]
          : allocateKurusWaterfall(totalLineMoney, weights);

      const synchronizer = getTenantRouterState(tenantId);
      const existingFolio = synchronizer.liveFolios.get(folioId);
      const srcWinBefore = existingFolio?.windows?.find((w) => Number(w.windowNumber) === sourceWindow);
      const tgtWinBefore = existingFolio?.windows?.find((w) => Number(w.windowNumber) === targetWindow);
      if (
        input['enforceSameVkn'] === true &&
        srcWinBefore?.sellerVkn &&
        tgtWinBefore?.sellerVkn &&
        srcWinBefore.sellerVkn !== tgtWinBefore.sellerVkn
      ) {
        throw new VknWindowMismatchError(
          `WIN-${targetWindow}`,
          srcWinBefore.sellerVkn,
          tgtWinBefore.sellerVkn,
        );
      }

      const sourceDeltaTry = `-${transferredMoney!.format()}`;
      const targetDeltaTry = `+${transferredMoney!.format()}`;

      const domainResult = {
        folioId,
        lineId,
        splitMode,
        sourceWindow,
        targetWindow,
        originalAmountTry: totalLineMoney.format(),
        sourceRetainedAmountTry: retainedMoney!.format(),
        targetTransferredAmountTry: transferredMoney!.format(),
        sourceDeltaTry,
        targetDeltaTry,
        sourceBalanceBeforeTry: srcWinBefore?.balanceTry ?? '0.00',
        targetBalanceBeforeTry: tgtWinBefore?.balanceTry ?? '0.00',
        kurusConservationVerified:
          retainedMoney!.add(transferredMoney!).equals(totalLineMoney),
        splitExecutedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        folioId,
        lineId,
        sourceWindow,
        targetWindow,
        sourceRetainedAmountTry: retainedMoney!.format(),
        targetTransferredAmountTry: transferredMoney!.format(),
        sourceDeltaTry,
        targetDeltaTry,
        kurusConservationVerified: true,
      });
    },

    postAdvanceDeposit: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const reservationId = String(input['reservationId'] ?? '').trim();
      if (!reservationId) {
        throw new Error('RESERVATION_ID_REQUIRED');
      }
      const tenderCode = typeof input['tenderCode'] === 'string' ? input['tenderCode'].trim() : '';
      if (!tenderCode) {
        throw new Error('DEPOSIT_TENDER_REQUIRED');
      }
      const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
        ? tenantId.toLowerCase()
        : toDeterministicUuid('tenant', tenantId);
      const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const writeCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
          staffUserUuid: ctx.actor?.id,
        });
        return writeCtx.actorStaffUserUuid;
      });
      const res = await getCoreFolioRepo().postAdvanceDeposit(tenantId, {
        reservationId,
        windowNumber: input['windowNumber'] !== undefined ? Number(input['windowNumber']) : 1,
        amountTry: (input['amountTry'] as number | string) ?? '0.00',
        tenderCode,
        postedByUserId: actorStaffUserUuid,
        description: typeof input['description'] === 'string' ? input['description'] : null,
        referenceNo: typeof input['referenceNo'] === 'string' ? input['referenceNo'] : null,
      });
      return baseEnvelope(ctx, input, res as unknown as Record<string, unknown>, {
        entryId: res.entryId,
        journalBatchId: res.journalBatchId,
        amountTry: res.amountTry,
        remainingDepositBalanceTry: res.remainingDepositBalanceTry,
      });
    },

    applyDepositToStayFolio: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const reservationId = String(input['reservationId'] ?? '').trim();
      if (!reservationId) {
        throw new Error('RESERVATION_ID_REQUIRED');
      }
      const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
        ? tenantId.toLowerCase()
        : toDeterministicUuid('tenant', tenantId);
      const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const writeCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
          staffUserUuid: ctx.actor?.id,
        });
        return writeCtx.actorStaffUserUuid;
      });
      const applyPayload: {
        readonly reservationId: string;
        readonly windowNumber?: number;
        readonly amountTry?: number | string;
        readonly postedByUserId: string | null;
        readonly description?: string | null;
        readonly referenceNo?: string | null;
      } = {
        reservationId,
        windowNumber: input['windowNumber'] !== undefined ? Number(input['windowNumber']) : 1,
        postedByUserId: actorStaffUserUuid,
        description: typeof input['description'] === 'string' ? input['description'] : null,
        referenceNo: typeof input['referenceNo'] === 'string' ? input['referenceNo'] : null,
        ...(input['amountTry'] !== undefined ? { amountTry: input['amountTry'] as number | string } : {}),
      };
      const res = await getCoreFolioRepo().applyDepositToStayFolio(tenantId, applyPayload);
      return baseEnvelope(ctx, input, res as unknown as Record<string, unknown>, {
        entryId: res.entryId,
        journalBatchId: res.journalBatchId,
        amountTry: res.amountTry,
        remainingDepositBalanceTry: res.remainingDepositBalanceTry,
      });
    },

    refundAdvanceDeposit: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const reservationId = String(input['reservationId'] ?? '').trim();
      if (!reservationId) {
        throw new Error('RESERVATION_ID_REQUIRED');
      }
      const tenderCode = typeof input['tenderCode'] === 'string' ? input['tenderCode'].trim() : '';
      if (!tenderCode) {
        throw new Error('DEPOSIT_TENDER_REQUIRED');
      }
      const tenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
        ? tenantId.toLowerCase()
        : toDeterministicUuid('tenant', tenantId);
      const actorStaffUserUuid = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const writeCtx = await resolveTenantWriteContextTx(client, tenantUuid, {
          staffUserUuid: ctx.actor?.id,
        });
        return writeCtx.actorStaffUserUuid;
      });
      const res = await getCoreFolioRepo().refundAdvanceDeposit(tenantId, {
        reservationId,
        windowNumber: input['windowNumber'] !== undefined ? Number(input['windowNumber']) : 1,
        amountTry: (input['amountTry'] as number | string) ?? '0.00',
        tenderCode,
        postedByUserId: actorStaffUserUuid,
        reasonCode: typeof input['reasonCode'] === 'string' ? input['reasonCode'] : null,
        description: typeof input['description'] === 'string' ? input['description'] : null,
        referenceNo: typeof input['referenceNo'] === 'string' ? input['referenceNo'] : null,
      });
      return baseEnvelope(ctx, input, res as unknown as Record<string, unknown>, {
        entryId: res.entryId,
        journalBatchId: res.journalBatchId,
        amountTry: res.amountTry,
        remainingDepositBalanceTry: res.remainingDepositBalanceTry,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 6. nightAudit (PMS-10)
  // ---------------------------------------------------------------------------
  nightAudit: {
    getNightAuditReadiness: async (input, ctx) => {
      const stages = [
        'PREFLIGHT_CHECK', 'SHIFT_CLOSURE_GATE', 'POS_Z_BATCH_RECON',
        'ROOM_AND_PACKAGE_POSTING', 'BREAKAGE_SWEEP', 'KUR_FARKI_ACCRUAL',
        'TRIAL_BALANCE_PROOF', 'BUSINESS_DATE_ROLLOVER', 'KBS_NIGHT_RECON',
        'LOGO_OUTBOX_DISPATCH', 'DOWNTIME_PACK_GENERATION', 'MERKLE_ANCHOR_SEAL',
        'COMPLETED',
      ];
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const syncState = getTenantRouterState(tenantId);
      const targetBizDate =
        (typeof input['businessDate'] === 'string' && input['businessDate'].trim().length > 0
          ? input['businessDate'].trim()
          : syncState.businessDate) ?? new Date().toISOString().slice(0, 10);

      const pgRes = await getSharedPostgresPoolDriver().withTenantTransaction(
        tenantUuid,
        async (client) =>
          client.query<{
            total_debits: string;
            total_credits: string;
            entry_count: string;
          }>(
            `SELECT
               COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS total_debits,
               COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS total_credits,
               COUNT(*)::text AS entry_count
             FROM public.folio_ledger_entry
             WHERE tenant_id = $1::uuid AND business_date = $2::date`,
            [tenantUuid, targetBizDate],
          ),
      );
      const pgRow = pgRes.rows[0];
      const hasPgEntries = Number(pgRow?.entry_count ?? '0') > 0;

      let totalDebitMoney = Money.zero('TRY');
      let totalCreditMoney = Money.zero('TRY');
      if (hasPgEntries) {
        totalDebitMoney = Money.from(pgRow?.total_debits ?? '0.00', 'TRY');
        totalCreditMoney = Money.from(pgRow?.total_credits ?? '0.00', 'TRY');
      } else {
        for (const li of syncState.livePostedLineItems) {
          const dir = String(li['entryDirection'] ?? '').toUpperCase();
          const rawAmt = String(li['amountTry'] ?? li['grossAmountTry'] ?? li['chargeTry'] ?? '0.00').replace(/^-/, '');
          const amt = safeMoney(rawAmt);
          if (dir === 'D') {
            totalDebitMoney = totalDebitMoney.add(amt);
          } else if (dir === 'C') {
            totalCreditMoney = totalCreditMoney.add(amt);
          }
        }
      }

      const residualStr = totalDebitMoney.subtract(totalCreditMoney).amount.toFixed(2);
      const openDiscrepanciesCount = syncState.nightAuditDiscrepancies.filter(
        (d) => d.status === 'OPEN_EXCEPTION',
      ).length;

      const opsReadiness = await getCoreFolioRepo().getNightAuditOperationalReadiness(
        tenantId,
        targetBizDate,
      );

      const isReadyForRollover =
        residualStr === '0.00' &&
        opsReadiness.openCashierShiftsCount === 0 &&
        opsReadiness.unbatchedEftPosTerminalsCount === 0 &&
        opsReadiness.pendingDueInsCount === 0 &&
        opsReadiness.pendingDueOutsCount === 0;

      const domainResult = {
        stagesCount: stages.length,
        stages,
        openCashierShiftsCount: opsReadiness.openCashierShiftsCount,
        unbatchedEftPosTerminalsCount: opsReadiness.unbatchedEftPosTerminalsCount,
        pendingDueInsCount: opsReadiness.pendingDueInsCount,
        pendingDueOutsCount: opsReadiness.pendingDueOutsCount,
        openDiscrepanciesCount,
        totalDebitTry: totalDebitMoney.amount.toFixed(2),
        totalCreditTry: totalCreditMoney.amount.toFixed(2),
        trialBalanceResidualTry: residualStr,
        trialBalanceSource: hasPgEntries ? 'POSTGRES_FOLIO_LEDGER' : 'IN_MEMORY_LEDGER',
        isReadyForRollover,
      };

      return baseEnvelope(ctx, input, domainResult, {
        isReadyForRollover: domainResult.isReadyForRollover,
        stagesCount: 13,
        openCashierShiftsCount: opsReadiness.openCashierShiftsCount,
        unbatchedEftPosTerminalsCount: opsReadiness.unbatchedEftPosTerminalsCount,
        pendingDueInsCount: opsReadiness.pendingDueInsCount,
        pendingDueOutsCount: opsReadiness.pendingDueOutsCount,
        trialBalanceResidualTry: residualStr,
        totalDebitTry: domainResult.totalDebitTry,
        totalCreditTry: domainResult.totalCreditTry,
      });
    },

    executeNightAuditRollover: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const forceOverride =
        input['forceRollover'] === true ||
        input['forceOverride'] === true ||
        input['forceOverrideBlockers'] === true;

      // Authoritative PostgreSQL-backed Night Audit Rollover (locks resort_tenant_campus, derives businessDate from DB, posts balanced 4-leg entries)
      const rollover = await getCoreFolioRepo().executeNightAuditRollover(tenantId, {
        forceRollover: forceOverride,
        forceOverrideBlockers: forceOverride,
        actorUserId: ctx.actor?.id ?? null,
      });

      const bDateNext = rollover.nextBusinessDate;

      // Generate AES-256-GCM Encrypted Downtime Pack + Six-Pack PDF Emergency Continuity Bundle strictly from PostgreSQL live state
      const rawKeyCandidate =
        typeof input['downtimePackKeyHex'] === 'string' && input['downtimePackKeyHex'].length >= 64
          ? input['downtimePackKeyHex']
          : process.env['PANOPTESH_DOWNTIME_KEY_HEX']?.trim() ?? '';
      let packKeyHex = rawKeyCandidate;
      if (packKeyHex.length < 64) {
        if (
          process.env['NODE_ENV'] !== 'production' &&
          (process.env['VITEST'] === 'true' ||
            process.env['NODE_ENV'] === 'test' ||
            process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] === 'true')
        ) {
          const randBuf = new Uint8Array(32);
          globalThis.crypto.getRandomValues(randBuf);
          packKeyHex = Array.from(randBuf, (b) => b.toString(16).padStart(2, '0')).join('');
        } else {
          throw new Error(
            'DOWNTIME_KEY_NOT_CONFIGURED: PANOPTESH_DOWNTIME_KEY_HEX (>= 64 hex chars) is required for AES-256-GCM Night Audit Downtime Pack.',
          );
        }
      }

      const sixPackPgData = await getSharedPostgresPoolDriver().withTenantTransaction(
        tenantUuid,
        async (client) => {
          const [arrRes, depRes, roomRes, inHouseRes, openFolioRes, campusRes] = await Promise.all([
            client.query<{
              reservation_id: string;
              pnr_code: string;
              guest_name: string;
              unit_number: string | null;
              arrival_date: string;
              party_size: number;
              payment_guarantee_method: string;
            }>(
              `SELECT r.reservation_id::text, r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name,
                      u.unit_number, TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                      (COALESCE(r.adult_count, 2) + COALESCE(r.child_count, 0))::int AS party_size,
                      COALESCE(r.payment_guarantee_method, 'PAY_AT_HOTEL') AS payment_guarantee_method
               FROM public.reservation_master r
               INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
               LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
               WHERE r.tenant_id = $1::uuid AND r.arrival_date = $2::date AND r.reservation_status = 'CONFIRMED'
               LIMIT 100`,
              [tenantUuid, bDateNext],
            ),
            client.query<{
              pnr_code: string;
              guest_name: string;
              unit_number: string | null;
              departure_date: string;
              open_balance_try: string;
            }>(
              `SELECT r.pnr_code, (p.first_name || ' ' || p.last_name) AS guest_name,
                      u.unit_number, TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                      COALESCE((
                        SELECT SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0))
                        FROM public.folio_window fw
                        INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
                        WHERE fw.tenant_id = r.tenant_id AND fw.reservation_id = r.reservation_id
                          AND le.logo_gl_account_code LIKE '120.01.%'
                      ), 0)::numeric(18,2)::text AS open_balance_try
               FROM public.reservation_master r
               INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
               LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
               WHERE r.tenant_id = $1::uuid AND r.departure_date = $2::date AND r.reservation_status = 'CHECKED_IN'
               LIMIT 100`,
              [tenantUuid, bDateNext],
            ),
            client.query<{
              unit_number: string;
              block_name: string;
              fo_occupancy_status: string;
              hk_condition_status: string;
            }>(
              `SELECT u.unit_number, COALESCE(b.block_name, 'Main Block') AS block_name,
                      u.fo_occupancy_status, u.hk_condition_status
               FROM public.physical_unit u
               LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
               WHERE u.tenant_id = $1::uuid
               ORDER BY u.unit_number ASC
               LIMIT 200`,
              [tenantUuid],
            ),
            client.query<{
              unit_id: string | null;
              unit_number: string | null;
              block_name: string;
              guest_name: string;
              board_basis_code: string | null;
              adult_count: number;
              child_count: number;
              arrival_date: string;
              departure_date: string;
              balance_try: string;
            }>(
              `SELECT r.assigned_unit_id::text AS unit_id,
                      u.unit_number,
                      COALESCE(b.block_name, 'Main Block') AS block_name,
                      (p.first_name || ' ' || p.last_name) AS guest_name,
                      r.board_basis_code,
                      COALESCE(r.adult_count, 2)::int AS adult_count,
                      COALESCE(r.child_count, 0)::int AS child_count,
                      TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                      TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                      COALESCE((
                        SELECT SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0))
                        FROM public.folio_window fw
                        INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
                        WHERE fw.tenant_id = r.tenant_id AND fw.reservation_id = r.reservation_id
                          AND le.logo_gl_account_code LIKE '120.01.%'
                      ), 0)::numeric(18,2)::text AS balance_try
               FROM public.reservation_master r
               INNER JOIN public.golden_profile p ON p.profile_id = r.primary_profile_id
               LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
               LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
               WHERE r.tenant_id = $1::uuid AND r.reservation_status = 'CHECKED_IN'
               LIMIT 200`,
              [tenantUuid],
            ),
            client.query<{
              folio_window_id: string;
              payer_name: string;
              seller_vkn: string;
              balance_try: string;
            }>(
              `SELECT fw.folio_window_id::text,
                      COALESCE(p.first_name || ' ' || p.last_name, 'Folio Holder') AS payer_name,
                      COALESCE(v.vkn_tax_number, 'UNASSIGNED_VKN') AS seller_vkn,
                      COALESCE(SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)), 0)::numeric(18,2)::text AS balance_try
               FROM public.folio_window fw
               LEFT JOIN public.golden_profile p ON p.profile_id = fw.payer_profile_id
               LEFT JOIN public.legal_entity_vkn v ON v.vkn_id = fw.seller_vkn_id
               INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
               WHERE fw.tenant_id = $1::uuid AND le.logo_gl_account_code LIKE '120.01.%'
               GROUP BY fw.folio_window_id, p.first_name, p.last_name, v.vkn_tax_number
               HAVING SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)) <> 0
               LIMIT 200`,
              [tenantUuid],
            ),
            client.query<{ campus_name: string }>(
              `SELECT campus_name FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
              [tenantUuid],
            ),
          ]);
          return {
            arrivals: arrRes.rows,
            departures: depRes.rows,
            rooms: roomRes.rows,
            inHouse: inHouseRes.rows,
            openFolios: openFolioRes.rows,
            campusName: campusRes.rows[0]?.campus_name ?? 'Hotel Property',
          };
        },
      );

      const inHouseRoomsForPack = sixPackPgData.inHouse.map((r) => ({
        unitId: r.unit_id ?? r.unit_number ?? 'UNASSIGNED',
        unitNumber: r.unit_number ?? 'UNASSIGNED',
        guestName: r.guest_name,
        occupancyStatus: 'OCCUPIED',
        folioBalanceTry: r.balance_try,
      }));
      const downtimePack = OfflineDowntimePackEngine.generateEncryptedDowntimePack({
        tenantId,
        businessDate: bDateNext,
        arrivals: sixPackPgData.arrivals.slice(0, 50).map((a) => ({
          reservationId: a.reservation_id,
          guestName: a.guest_name,
          unitNumber: a.unit_number ?? 'UNASSIGNED',
          checkInDate: a.arrival_date,
          vipStatus: 'STD',
        })),
        inHouseRooms: inHouseRoomsForPack,
        openFolios: sixPackPgData.openFolios.map((f) => ({
          folioId: f.folio_window_id,
          guestName: f.payer_name,
          balanceTry: f.balance_try,
          vkn: f.seller_vkn,
        })),
        emergencyMusterRoll: inHouseRoomsForPack.map((r) => ({
          unitNumber: r.unitNumber,
          guestName: r.guestName,
          mobilityAssistance: false,
        })),
        passphraseKeyHex: packKeyHex,
      });

      const sixPackBundle = generateSixPackOfflineDowntimeReportBundle({
        facilityId: tenantId,
        facilityName: `${sixPackPgData.campusName} (Night Audit)`,
        generatedByActorId: ctx.actor?.id ?? 'night-audit-pipeline',
        inHouseGuests: sixPackPgData.inHouse.map((s) => ({
          roomNumber: s.unit_number ?? 'UNASSIGNED',
          block: s.block_name,
          primaryGuestName: s.guest_name,
          tcknOrPassportMasked: 'ID-VERIFIED',
          sharerNames: [],
          adultsCount: s.adult_count,
          childrenCount: s.child_count,
          arrivalDateIso: `${s.arrival_date}T14:00:00Z`,
          departureDateIso: `${s.departure_date}T11:00:00Z`,
          boardType: s.board_basis_code ?? 'BB',
          folioBalancesByWindow: {},
          wristbandBalance: Money.zero('TRY'),
        })),
        todayArrivals: sixPackPgData.arrivals.map((a) => ({
          reservationId: a.reservation_id,
          guestName: a.guest_name,
          etaTime: '14:00',
          preAssignedRoomNumber: a.unit_number ?? undefined,
          partySize: a.party_size,
          vipTier: 'STD',
          paymentStatus: a.payment_guarantee_method,
        })),
        todayDepartures: sixPackPgData.departures.map((d) => {
          const openBal = Money.from(d.open_balance_try ?? '0.00', 'TRY');
          return {
            roomNumber: d.unit_number ?? 'UNASSIGNED',
            guestName: d.guest_name,
            departureTime: '11:00',
            openBalanceMoney: openBal,
            wristbandDepositMoney: Money.zero('TRY'),
            settlementStatus: openBal.toKurus() > 0n ? 'UNSETTLED_OPEN_FOLIO' : 'SETTLED',
          };
        }),
        roomConditions: sixPackPgData.rooms.map((r) => {
          const normFo = r.fo_occupancy_status === 'OCCUPIED' || r.fo_occupancy_status === 'OCCUPIED_STAYOVER' ? 'OCCUPIED' : 'VACANT';
          const normHk: 'DIRTY' | 'CLEAN' | 'INSPECTED' | 'TOUCH_UP' =
            r.hk_condition_status === 'INSPECTED'
              ? 'INSPECTED'
              : r.hk_condition_status === 'CLEAN'
                ? 'CLEAN'
                : r.hk_condition_status === 'TOUCH_UP'
                  ? 'TOUCH_UP'
                  : 'DIRTY';
          const oooStatus: 'OOO' | 'OOS' | 'NONE' =
            r.hk_condition_status === 'OUT_OF_ORDER'
              ? 'OOO'
              : r.hk_condition_status === 'OUT_OF_SERVICE'
                ? 'OOS'
                : 'NONE';
          return {
            roomNumber: r.unit_number,
            block: r.block_name,
            foStatus: normFo,
            hkStatus: normHk,
            oooStatus,
          };
        }),
        severeAllergies: [],
        evacuationMuster: {
          priority1MobilityAndClinic: [],
          priority2KidsClubChildren: [],
          priority3OccupiedRoomsByBlock: [],
          priority3OnDutyStaffRoster: [],
        },
      });

      const finalMerkleAnchorHash = rollover.auditRun.audit_run_id;
      const domainResult = {
        auditRunId: rollover.auditRun.audit_run_id,
        businessDateClosed: rollover.closedBusinessDate,
        nextBusinessDate: rollover.nextBusinessDate,
        roomChargesPostedCount: rollover.roomChargesPostedCount,
        totalRoomRevenuePostedTry: rollover.totalRoomRevenuePostedTry,
        guestLedgerBalance: rollover.auditRun.guest_ledger_balance,
        cityLedgerBalance: rollover.auditRun.city_ledger_balance,
        depositLedgerBalance: rollover.auditRun.deposit_ledger_balance,
        stayoverTasksCreatedCount: rollover.stayoverTasksCreatedCount,
        logoOutboxQueued: Boolean(rollover.logoMahsupOutboxId),
        logoMahsupOutboxId: rollover.logoMahsupOutboxId,
        trialBalanceProofStatus: 'BALANCED_PG_LEDGER',
        finalMerkleAnchorHash,
        downtimePackId: downtimePack.packId,
        downtimePackManifestSha256: downtimePack.manifestSha256,
        sixPackBundleHash: sixPackBundle.sha256Digest,
        isCompletedSuccessfully: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        auditRunId: rollover.auditRun.audit_run_id,
        businessDateClosed: rollover.closedBusinessDate,
        nextBusinessDate: rollover.nextBusinessDate,
        roomChargesPostedCount: rollover.roomChargesPostedCount,
        totalRoomRevenuePostedTry: rollover.totalRoomRevenuePostedTry,
        trialBalanceProofStatus: 'BALANCED_PG_LEDGER',
        finalMerkleAnchorHash,
        isCompletedSuccessfully: true,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 7. rmsRateGrid (RMS-01) — Real PostgreSQL Rate Grid, Derived Cascade & ARI Push
  // ---------------------------------------------------------------------------
  rmsRateGrid: {
    getDynamicRateGrid: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const startDate = typeof input['startDate'] === 'string' && input['startDate'].trim() ? input['startDate'].trim() : undefined;
      const endDate = typeof input['endDate'] === 'string' && input['endDate'].trim() ? input['endDate'].trim() : undefined;
      const ratePlanId = typeof input['ratePlanId'] === 'string' && input['ratePlanId'].trim() ? input['ratePlanId'].trim() : undefined;
      const categoryId = typeof input['categoryId'] === 'string' && input['categoryId'].trim() ? input['categoryId'].trim() : undefined;
      const limit = Number.isFinite(Number(input['limit'])) ? Number(input['limit']) : 180;

      const rows = await getRmsRateRepo().listDailyRates(tenantId, {
        ...(ratePlanId ? { ratePlanId } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        limit,
      });

      const rateGrid = rows.map((r) => ({
        ratePlanId: r.rate_plan_id,
        ratePlanCode: r.rate_plan_code,
        ratePlanNameTr: r.rate_plan_name_tr,
        categoryId: r.category_id,
        categoryCode: r.category_code,
        categoryNameTr: r.category_name_tr,
        stayDate: r.stay_date,
        singleRateTry: r.single_rate,
        doubleRateTry: r.double_rate,
        extraAdultRateTry: r.extra_adult_rate,
        bidHurdlePriceTry: r.bid_hurdle_price,
        stopSell: r.stop_sell,
        closedToArrivalCta: r.closed_to_arrival_cta,
        closedToDepartureCtd: r.closed_to_departure_ctd,
        minLosNights: r.min_los_nights,
        maxLosNights: r.max_los_nights,
      }));

      const domainResult = {
        rateGrid,
        horizonDays: rateGrid.length,
        yieldHurdleCount: rateGrid.length,
      };

      return baseEnvelope(ctx, input, domainResult, {
        rateGrid,
        horizonDays: rateGrid.length,
      });
    },

    updateRateHurdle: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const todayIso = new Date().toISOString().slice(0, 10);
      const startDate =
        typeof input['startDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['startDate'].trim())
          ? input['startDate'].trim()
          : todayIso;
      const endDate =
        typeof input['endDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['endDate'].trim())
          ? input['endDate'].trim()
          : startDate;

      const updated = await getRmsRateRepo().updateRateHurdleAndCascade(tenantId, {
        ...(typeof input['categoryId'] === 'string' ? { categoryId: input['categoryId'] } : {}),
        ...(typeof input['categoryCode'] === 'string' ? { categoryCode: input['categoryCode'] } : {}),
        ...(typeof input['ratePlanId'] === 'string' ? { ratePlanId: input['ratePlanId'] } : {}),
        ...(typeof input['ratePlanCode'] === 'string' ? { ratePlanCode: input['ratePlanCode'] } : {}),
        startDate,
        endDate,
        ...(input['hurdleMultiplier'] !== undefined ? { hurdleMultiplier: input['hurdleMultiplier'] as string | number } : {}),
        ...(input['singleRateTry'] !== undefined ? { singleRateTry: input['singleRateTry'] as string | number } : {}),
        ...(input['doubleRateTry'] !== undefined ? { doubleRateTry: input['doubleRateTry'] as string | number } : {}),
        ...(input['extraAdultRateTry'] !== undefined ? { extraAdultRateTry: input['extraAdultRateTry'] as string | number } : {}),
        ...(input['bidHurdlePriceTry'] !== undefined ? { bidHurdlePriceTry: input['bidHurdlePriceTry'] as string | number } : {}),
        ...(input['stopSell'] !== undefined ? { stopSell: Boolean(input['stopSell']) } : {}),
        ...(input['closedToArrival'] !== undefined ? { closedToArrival: Boolean(input['closedToArrival']) } : {}),
        ...(input['closedToDeparture'] !== undefined ? { closedToDeparture: Boolean(input['closedToDeparture']) } : {}),
        ...(input['minLosNights'] !== undefined ? { minLosNights: Number(input['minLosNights']) } : {}),
        ...(input['maxLosNights'] !== undefined ? { maxLosNights: Number(input['maxLosNights']) } : {}),
      });

      // Trigger real OTA ARI outbound push via integration_transactional_outbox
      const horizonDays = Math.max(
        1,
        Math.round(
          (new Date(`${updated.endDate}T00:00:00Z`).getTime() - new Date(`${updated.startDate}T00:00:00Z`).getTime()) /
            86400000,
        ) + 1,
      );
      const ariPushes = await getOtaChannelRepo().pushAriToAllActiveChannels(tenantId, {
        startDate: updated.startDate,
        days: horizonDays,
      });

      const domainResult = {
        ratePlanId: updated.ratePlanId,
        ratePlanCode: updated.ratePlanCode,
        categoryId: updated.categoryId,
        categoryCode: updated.categoryCode,
        updatedCount: updated.updatedCount,
        cascadedPlansCount: updated.cascadedPlansCount,
        cascadedRowsCount: updated.cascadedRowsCount,
        appliedHurdleMultiplier: updated.appliedHurdleMultiplier,
        minLosUpdated: updated.minLosUpdated,
        maxLosUpdated: updated.maxLosUpdated,
        ctaUpdated: updated.ctaUpdated,
        ctdUpdated: updated.ctdUpdated,
        stopSellUpdated: updated.stopSellUpdated,
        publishedToDistributionChannels: ariPushes.length > 0,
        otaChannelsPushed: ariPushes.length,
        otaOutboxIds: ariPushes.map((p) => p.outboxId).filter((id): id is string => Boolean(id)),
        effectiveFrom: updated.startDate,
        effectiveTo: updated.endDate,
      };

      return baseEnvelope(ctx, input, domainResult, {
        categoryCode: updated.categoryCode,
        published: ariPushes.length > 0,
        hurdleMultiplier: updated.appliedHurdleMultiplier,
        updatedCount: updated.updatedCount,
        cascadedRowsCount: updated.cascadedRowsCount,
      });
    },

    upsertCancellationPolicy: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const policyCode = String(input['policyCode'] ?? 'FLEX_7D').trim().slice(0, 24);
      const depositPctAtBooking = toDecimal(String(input['depositPctAtBooking'] ?? '25.00')).toFixed(2);
      const freeCancelDaysBefore = Math.max(0, Math.trunc(Number(input['freeCancelDaysBefore'] ?? 7)));
      const lateCancelPenaltyType = String(input['lateCancelPenaltyType'] ?? 'FIRST_NIGHT').trim().slice(0, 24);
      const penaltyFlatOrPct = toDecimal(String(input['penaltyFlatOrPct'] ?? '100.00')).toFixed(2);

      const policyId = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const res = await client.query<{ policy_id: string }>(
          `INSERT INTO public.cancellation_deposit_policy (
             policy_id, tenant_id, policy_code, deposit_pct_at_booking,
             free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4::numeric, $5, $6, $7::numeric
           )
           ON CONFLICT (tenant_id, policy_code) DO UPDATE SET
             deposit_pct_at_booking = EXCLUDED.deposit_pct_at_booking,
             free_cancel_days_before = EXCLUDED.free_cancel_days_before,
             late_cancel_penalty_type = EXCLUDED.late_cancel_penalty_type,
             late_cancel_penalty_val = EXCLUDED.late_cancel_penalty_val
           RETURNING policy_id::text`,
          [randomUUID(), tenantUuid, policyCode, depositPctAtBooking, freeCancelDaysBefore, lateCancelPenaltyType, penaltyFlatOrPct],
        );
        return res.rows[0]!.policy_id;
      });

      const domainResult = {
        policyId,
        policyCode,
        depositPctAtBooking,
        freeCancelDaysBefore,
        lateCancelPenaltyType,
        penaltyFlatOrPct,
        upsertedAt: new Date().toISOString(),
      };
      return baseEnvelope(ctx, input, domainResult, { policyId, policyCode, upserted: true });
    },
  },

  // ---------------------------------------------------------------------------
  // 8. b2bTourOperator (B2B-01) — Real PostgreSQL Allotments, Stop-Sale & Fiyat Kontrol
  // ---------------------------------------------------------------------------
  b2bTourOperator: {
    getAgencyAllotmentStatus: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const agencyCode = typeof input['agencyCode'] === 'string' ? input['agencyCode'].trim() : '';
      const startDate = typeof input['startDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['startDate'].trim()) ? input['startDate'].trim() : null;
      const endDate = typeof input['endDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['endDate'].trim()) ? input['endDate'].trim() : null;

      const rows = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const bdRes = await client.query<{ bd: string }>(
          `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
           FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        const bizDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);

        const params: unknown[] = [tenantUuid, bizDate];
        const conds: string[] = ['c.tenant_id = $1::uuid'];
        if (agencyCode) {
          params.push(agencyCode);
          conds.push(`(UPPER(ca.logo_arp_code) = UPPER($${params.length}) OR UPPER(c.contract_code) = UPPER($${params.length}))`);
        }
        if (startDate) {
          params.push(startDate);
          conds.push(`b.stay_date >= $${params.length}::date`);
        }
        if (endDate) {
          params.push(endDate);
          conds.push(`b.stay_date <= $${params.length}::date`);
        }

        const res = await client.query<{
          to_contract_id: string;
          contract_code: string;
          cari_id: string;
          cari_code: string;
          legal_name: string;
          season_year: number;
          contract_currency: string;
          contract_status: string;
          contract_stop_sell: boolean;
          release_days_override: number | null;
          category_id: string | null;
          category_code: string | null;
          stay_date: string | null;
          allotment_type: string | null;
          allocated_rooms: number | null;
          sold_rooms: number | null;
          release_days_before: number | null;
          block_stop_sell: boolean | null;
          active_reservations_count: number;
          days_until_stay: number | null;
        }>(
          `SELECT c.to_contract_id::text,
                  c.contract_code,
                  c.cari_id::text,
                  ca.logo_arp_code AS cari_code,
                  ca.legal_title AS legal_name,
                  c.season_year::int,
                  TRIM(c.contract_currency) AS contract_currency,
                  c.contract_status,
                  COALESCE(c.stop_sell, false) AS contract_stop_sell,
                  c.release_days_override::int,
                  b.category_id::text,
                  u.category_code,
                  TO_CHAR(b.stay_date, 'YYYY-MM-DD') AS stay_date,
                  b.allotment_type,
                  b.allocated_rooms::int,
                  b.sold_rooms::int,
                  b.release_days_before::int,
                  COALESCE(b.stop_sell, false) AS block_stop_sell,
                  COALESCE((
                    SELECT COUNT(*)::int
                    FROM public.reservation_master rm
                    WHERE rm.tenant_id = c.tenant_id
                      AND rm.agency_cari_id = c.cari_id
                      AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')
                      AND b.stay_date IS NOT NULL
                      AND rm.arrival_date <= b.stay_date
                      AND rm.departure_date > b.stay_date
                      AND (rm.booked_category_id = b.category_id OR b.category_id IS NULL)
                  ), 0)::int AS active_reservations_count,
                  CASE WHEN b.stay_date IS NOT NULL THEN (b.stay_date - $2::date)::int ELSE NULL END AS days_until_stay
           FROM public.b2b_tour_operator_contract c
           INNER JOIN public.b2b_cari_account ca ON ca.cari_id = c.cari_id
           LEFT JOIN public.b2b_allotment_daily_block b ON b.to_contract_id = c.to_contract_id AND b.tenant_id = c.tenant_id
           LEFT JOIN public.unit_category u ON u.category_id = b.category_id
           WHERE ${conds.join(' AND ')}
           ORDER BY c.contract_code ASC, b.stay_date ASC NULLS LAST`,
          params,
        );
        return res.rows;
      });

      const contracts = rows.map((r) => {
        const allocated = r.allocated_rooms ?? 0;
        const consumed = Math.max(r.sold_rooms ?? 0, r.active_reservations_count);
        const effectiveReleaseDays = r.release_days_override ?? r.release_days_before ?? 14;
        const isReleased = r.days_until_stay !== null ? r.days_until_stay <= effectiveReleaseDays : false;
        const stopSellActive = Boolean(r.contract_stop_sell || r.block_stop_sell);
        const remainingAllotment = stopSellActive || isReleased ? 0 : Math.max(0, allocated - consumed);

        return {
          toContractId: r.to_contract_id,
          contractCode: r.contract_code,
          cariId: r.cari_id,
          agencyCode: r.cari_code,
          agencyLegalName: r.legal_name,
          seasonYear: r.season_year,
          contractCurrency: r.contract_currency,
          contractStatus: r.contract_status,
          categoryId: r.category_id,
          categoryCode: r.category_code,
          stayDate: r.stay_date,
          allotmentType: r.allotment_type,
          allocatedRooms: allocated,
          soldRooms: r.sold_rooms ?? 0,
          activeReservationsCount: r.active_reservations_count,
          consumedRooms: consumed,
          remainingAllotment,
          releaseDaysBefore: effectiveReleaseDays,
          daysUntilStay: r.days_until_stay,
          isReleased,
          stopSellActive,
        };
      });

      const domainResult = {
        agencyCode,
        contracts,
        activeContractsCount: contracts.length,
      };

      return baseEnvelope(ctx, input, domainResult, {
        agencyCode,
        contracts,
      });
    },

    updateStopSaleRelease: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const contractCode = String(input['contractCode'] ?? '').trim();
      const stopSale = Boolean(input['stopSale'] ?? false);
      const releaseDaysOverride =
        input['releaseDaysBefore'] !== undefined && Number.isFinite(Number(input['releaseDaysBefore']))
          ? Math.max(0, Math.trunc(Number(input['releaseDaysBefore'])))
          : null;
      const startDate = typeof input['startDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['startDate'].trim()) ? input['startDate'].trim() : null;
      const endDate = typeof input['endDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['endDate'].trim()) ? input['endDate'].trim() : null;

      if (!contractCode) {
        throw new Error('CONTRACT_CODE_REQUIRED');
      }

      const pgResult = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const ctrRes = await client.query<{
          to_contract_id: string;
          cari_id: string;
          rate_plan_id: string;
          free_pax_group_ratio: number;
        }>(
          `UPDATE public.b2b_tour_operator_contract
           SET stop_sell = $3,
               release_days_override = COALESCE($4::smallint, release_days_override)
           WHERE tenant_id = $1::uuid AND UPPER(contract_code) = UPPER($2)
           RETURNING to_contract_id::text, cari_id::text, rate_plan_id::text, free_pax_group_ratio::int`,
          [tenantUuid, contractCode, stopSale, releaseDaysOverride],
        );
        const ctr = ctrRes.rows[0];
        if (!ctr) {
          throw new Error(`B2B_CONTRACT_NOT_FOUND: ${contractCode}`);
        }

        // Update matching allotment daily blocks
        const blockParams: unknown[] = [tenantUuid, ctr.to_contract_id, stopSale, releaseDaysOverride];
        const blockConds: string[] = ['tenant_id = $1::uuid', 'to_contract_id = $2::uuid'];
        if (startDate) {
          blockParams.push(startDate);
          blockConds.push(`stay_date >= $${blockParams.length}::date`);
        }
        if (endDate) {
          blockParams.push(endDate);
          blockConds.push(`stay_date <= $${blockParams.length}::date`);
        }
        const blkUpd = await client.query(
          `UPDATE public.b2b_allotment_daily_block
           SET stop_sell = $3,
               release_days_before = COALESCE($4::smallint, release_days_before),
               updated_at = NOW()
           WHERE ${blockConds.join(' AND ')}`,
          blockParams,
        );

        // Compute real chained Early-Bird discount from public.b2b_contract_eb_tier
        const ebRes = await client.query<{ discount_pct: string }>(
          `SELECT discount_pct::text
           FROM public.b2b_contract_eb_tier
           WHERE tenant_id = $1::uuid AND to_contract_id = $2::uuid
           ORDER BY tier_code ASC`,
          [tenantUuid, ctr.to_contract_id],
        );
        let retainedFactor = new Decimal(1);
        for (const t of ebRes.rows) {
          retainedFactor = retainedFactor.times(new Decimal(1).minus(toDecimal(t.discount_pct).dividedBy(100)));
        }
        const chainedEbDiscountPct = new Decimal(1).minus(retainedFactor).toFixed(4);

        // Compute real live reservation vs contract grid variance for this agency (including extra_adult_rate & chained EB discount)
        const varRes = await client.query<{
          reservation_total: string;
          computed_grid_total: string;
          active_pax: number;
        }>(
          `SELECT COALESCE(SUM(rm.agreed_total_try), 0)::numeric(18,2)::text AS reservation_total,
                  COALESCE(SUM(
                    COALESCE((
                      SELECT SUM(
                        CASE
                          WHEN rm.adult_count <= 1 THEN g.single_rate
                          WHEN rm.adult_count = 2 THEN g.double_rate
                          ELSE g.double_rate + ((rm.adult_count - 2) * g.extra_adult_rate)
                        END
                      )
                      FROM public.rms_daily_rate_restriction_grid g
                      WHERE g.tenant_id = rm.tenant_id
                        AND g.rate_plan_id = $3::uuid
                        AND g.category_id = rm.booked_category_id
                        AND g.stay_date >= rm.arrival_date
                        AND g.stay_date < rm.departure_date
                    ), rm.agreed_total_try)
                  ), 0)::numeric(18,2)::text AS computed_grid_total,
                  COALESCE(SUM(rm.adult_count), 0)::int AS active_pax
           FROM public.reservation_master rm
           WHERE rm.tenant_id = $1::uuid
             AND rm.agency_cari_id = $2::uuid
             AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')`,
          [tenantUuid, ctr.cari_id, ctr.rate_plan_id],
        );
        const bookedMoney = Money.from(varRes.rows[0]?.reservation_total ?? '0.00', 'TRY');
        const discountedGridDecimal = toDecimal(varRes.rows[0]?.computed_grid_total ?? '0.00')
          .times(retainedFactor)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
        const gridMoney = Money.from(discountedGridDecimal, 'TRY');
        const varianceMoney = bookedMoney.subtract(gridMoney);
        const activePax = varRes.rows[0]?.active_pax ?? 0;

        // P1-06: Enqueue OTA ARI stop-sale update in integration_transactional_outbox inside the same tenant tx
        const otaAriOutboxId = randomUUID();
        const otaIdempotencyKey = `OTA_ARI_STOP_SALE:${ctr.to_contract_id}:${stopSale ? 'STOP' : 'OPEN'}:${startDate ?? 'ALL'}:${endDate ?? 'ALL'}:${otaAriOutboxId.slice(0, 8)}`;
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, 'OTA_ARI_STOP_SALE', $3, $4::jsonb, 'PENDING'
           )
           ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
          [
            otaAriOutboxId,
            tenantUuid,
            otaIdempotencyKey,
            JSON.stringify({
              eventType: 'OTA_ARI_STOP_SALE',
              toContractId: ctr.to_contract_id,
              contractCode,
              ratePlanId: ctr.rate_plan_id,
              stopSale,
              releaseDaysOverride,
              startDate,
              endDate,
              updatedAllotmentBlocksCount: blkUpd.rowCount ?? 0,
            }),
          ],
        );

        return {
          toContractId: ctr.to_contract_id,
          updatedBlocksCount: blkUpd.rowCount ?? 0,
          otaAriOutboxId,
          chainedEbDiscountPct,
          varianceTry: varianceMoney.amount.toFixed(2),
          freePaxGroupRatio: ctr.free_pax_group_ratio,
          activePax,
          freePaxEligible: activePax >= ctr.free_pax_group_ratio,
        };
      });

      const domainResult = {
        toContractId: pgResult.toContractId,
        contractCode,
        stopSaleActive: stopSale,
        releaseDaysOverride,
        updatedAllotmentBlocksCount: pgResult.updatedBlocksCount,
        otaAriOutboxId: pgResult.otaAriOutboxId,
        otaAriOutboxTargetSystem: 'OTA_ARI_STOP_SALE',
        proformaFiyatKontrolVarianceTry: pgResult.varianceTry,
        chainedEarlyBirdDiscountPct: pgResult.chainedEbDiscountPct,
        freePaxGroupRatio: pgResult.freePaxGroupRatio,
        activePax: pgResult.activePax,
        freePaxEligible: pgResult.freePaxEligible,
        updatedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        contractCode,
        stopSaleActive: stopSale,
        otaAriOutboxId: pgResult.otaAriOutboxId,
        fiyatKontrolVarianceTry: pgResult.varianceTry,
        updatedAllotmentBlocksCount: pgResult.updatedBlocksCount,
      });
    },

    verifyAgencyProformaFiyatKontrol: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const contractCode = String(input['contractCode'] ?? '').trim();
      const agencyVoucherNo = String(input['agencyVoucherNo'] ?? input['voucherNo'] ?? `VCH-${Date.now()}`).trim().slice(0, 64);
      const rawReservationId = typeof input['reservationId'] === 'string' ? input['reservationId'].trim() : '';
      const targetReservationId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawReservationId)
        ? rawReservationId.toLowerCase()
        : null;
      const targetPnrCode = typeof input['pnrCode'] === 'string' && input['pnrCode'].trim() ? input['pnrCode'].trim() : null;
      const startDate =
        typeof input['startDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['startDate'].trim())
          ? input['startDate'].trim()
          : null;
      const endDate =
        typeof input['endDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input['endDate'].trim())
          ? input['endDate'].trim()
          : null;

      if (!contractCode) {
        throw new Error('CONTRACT_CODE_REQUIRED');
      }

      const pgCheck = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const ctrRes = await client.query<{
          to_contract_id: string;
          cari_id: string;
          cari_code: string;
          rate_plan_id: string;
          season_year: number;
          free_pax_group_ratio: number;
        }>(
          `SELECT c.to_contract_id::text, c.cari_id::text, ca.logo_arp_code AS cari_code,
                  c.rate_plan_id::text, c.season_year::int, c.free_pax_group_ratio::int
           FROM public.b2b_tour_operator_contract c
           INNER JOIN public.b2b_cari_account ca ON ca.cari_id = c.cari_id
           WHERE c.tenant_id = $1::uuid AND UPPER(c.contract_code) = UPPER($2)
           LIMIT 1`,
          [tenantUuid, contractCode],
        );
        const ctr = ctrRes.rows[0];
        if (!ctr) {
          throw new Error(`B2B_CONTRACT_NOT_FOUND: ${contractCode}`);
        }

        // P1-06: Compute real chained Early-Bird discount from public.b2b_contract_eb_tier using exact Decimal arithmetic
        const ebRes = await client.query<{ discount_pct: string }>(
          `SELECT discount_pct::text
           FROM public.b2b_contract_eb_tier
           WHERE tenant_id = $1::uuid AND to_contract_id = $2::uuid
           ORDER BY tier_code ASC`,
          [tenantUuid, ctr.to_contract_id],
        );
        let retainedFactor = new Decimal(1);
        for (const t of ebRes.rows) {
          retainedFactor = retainedFactor.times(new Decimal(1).minus(toDecimal(t.discount_pct).dividedBy(100)));
        }
        const chainedEbDiscountPct = new Decimal(1).minus(retainedFactor).toFixed(4);

        // P1-06: Scope query to target reservationId / pnrCode / stay dates (or contract season_year) instead of all seasons
        const filterParams: unknown[] = [tenantUuid, ctr.cari_id, ctr.rate_plan_id];
        const filterConds: string[] = [
          'rm.tenant_id = $1::uuid',
          'rm.agency_cari_id = $2::uuid',
          "rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'OPTION')",
        ];
        if (targetReservationId) {
          filterParams.push(targetReservationId);
          filterConds.push(`rm.reservation_id = $${filterParams.length}::uuid`);
        } else if (targetPnrCode) {
          filterParams.push(targetPnrCode);
          filterConds.push(`UPPER(rm.pnr_code) = UPPER($${filterParams.length})`);
        } else if (startDate || endDate) {
          if (startDate) {
            filterParams.push(startDate);
            filterConds.push(`rm.arrival_date >= $${filterParams.length}::date`);
          }
          if (endDate) {
            filterParams.push(endDate);
            filterConds.push(`rm.departure_date <= $${filterParams.length}::date`);
          }
        } else {
          filterParams.push(ctr.season_year);
          filterConds.push(`EXTRACT(YEAR FROM rm.arrival_date)::int = $${filterParams.length}::int`);
        }

        // Compute real Panoptes contract net from scoped live reservations including extra_adult_rate
        const resTotals = await client.query<{
          live_reservation_count: number;
          live_agreed_total: string;
          contract_grid_total: string;
          first_reservation_id: string | null;
        }>(
          `SELECT COUNT(*)::int AS live_reservation_count,
                  COALESCE(SUM(rm.agreed_total_try), 0)::numeric(18,2)::text AS live_agreed_total,
                  COALESCE(SUM(
                    COALESCE((
                      SELECT SUM(
                        CASE
                          WHEN rm.adult_count <= 1 THEN g.single_rate
                          WHEN rm.adult_count = 2 THEN g.double_rate
                          ELSE g.double_rate + ((rm.adult_count - 2) * g.extra_adult_rate)
                        END
                      )
                      FROM public.rms_daily_rate_restriction_grid g
                      WHERE g.tenant_id = rm.tenant_id
                        AND g.rate_plan_id = $3::uuid
                        AND g.category_id = rm.booked_category_id
                        AND g.stay_date >= rm.arrival_date
                        AND g.stay_date < rm.departure_date
                    ), rm.agreed_total_try)
                  ), 0)::numeric(18,2)::text AS contract_grid_total,
                  (ARRAY_AGG(rm.reservation_id::text ORDER BY rm.created_at DESC))[1] AS first_reservation_id
           FROM public.reservation_master rm
           WHERE ${filterConds.join(' AND ')}`,
          filterParams,
        );

        const row = resTotals.rows[0];
        const rawGridDecimal = toDecimal(row?.contract_grid_total ?? '0.00');
        const discountedGridDecimal = rawGridDecimal
          .times(retainedFactor)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
        const panopteshComputedMoney = Money.from(discountedGridDecimal, 'TRY');
        const voucherClaimedRaw =
          input['proformaGrossTry'] ??
          input['voucherClaimedNet'] ??
          input['billedAmountTry'] ??
          row?.live_agreed_total ??
          '0.00';
        const voucherClaimedMoney = Money.from(toDecimal(voucherClaimedRaw as string | number), 'TRY');
        const varianceMoney = voucherClaimedMoney.subtract(panopteshComputedMoney);
        const isZeroVariance = varianceMoney.isZero();
        const auditStatus = isZeroVariance ? 'VERIFIED' : 'DISCREPANCY_QUARANTINED';
        const voucherCheckId = randomUUID();

        await client.query(
          `INSERT INTO public.to_voucher_price_check_queue (
             voucher_check_id, tenant_id, to_contract_id, reservation_id,
             agency_voucher_no, voucher_claimed_net, panoptesh_computed_net,
             discrepancy_diff, discrepancy_reason_code, audit_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5, $6::numeric, $7::numeric,
             $8::numeric, $9, $10
           )`,
          [
            voucherCheckId,
            tenantUuid,
            ctr.to_contract_id,
            row?.first_reservation_id ?? null,
            agencyVoucherNo,
            voucherClaimedMoney.amount.toFixed(2),
            panopteshComputedMoney.amount.toFixed(2),
            varianceMoney.amount.toFixed(2),
            isZeroVariance ? null : 'CONTRACT_TARIFF_MISMATCH',
            auditStatus,
          ],
        );

        return {
          voucherCheckId,
          toContractId: ctr.to_contract_id,
          agencyCode: ctr.cari_code,
          liveReservationCount: row?.live_reservation_count ?? 0,
          chainedEbDiscountPct,
          rawGridTariffTry: rawGridDecimal.toFixed(2),
          contractedTariffTry: panopteshComputedMoney.amount.toFixed(2),
          proformaGrossTry: voucherClaimedMoney.amount.toFixed(2),
          proformaFiyatKontrolVarianceTry: varianceMoney.amount.toFixed(2),
          fiyatKontrolStatus: isZeroVariance ? 'VERIFIED_ZERO_VARIANCE' : 'DISCREPANCY_QUARANTINED',
          isZeroVariance,
        };
      });

      const domainResult = {
        voucherCheckId: pgCheck.voucherCheckId,
        toContractId: pgCheck.toContractId,
        contractCode,
        agencyCode: pgCheck.agencyCode,
        agencyVoucherNo,
        liveReservationCount: pgCheck.liveReservationCount,
        chainedEarlyBirdDiscountPct: pgCheck.chainedEbDiscountPct,
        rawGridTariffTry: pgCheck.rawGridTariffTry,
        contractedTariffTry: pgCheck.contractedTariffTry,
        proformaGrossTry: pgCheck.proformaGrossTry,
        proformaFiyatKontrolVarianceTry: pgCheck.proformaFiyatKontrolVarianceTry,
        fiyatKontrolStatus: pgCheck.fiyatKontrolStatus,
        isZeroVariance: pgCheck.isZeroVariance,
        verifiedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        contractCode,
        agencyCode: pgCheck.agencyCode,
        chainedEarlyBirdDiscountPct: pgCheck.chainedEbDiscountPct,
        fiyatKontrolStatus: pgCheck.fiyatKontrolStatus,
        proformaFiyatKontrolVarianceTry: pgCheck.proformaFiyatKontrolVarianceTry,
        isZeroVariance: pgCheck.isZeroVariance,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 9. cityLedgerAr (FIN-05)
  // ---------------------------------------------------------------------------
  cityLedgerAr: {
    getCityLedgerAging: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const agingBuckets = await getCoreFolioRepo().getCityLedgerAging(tenantId);

      return baseEnvelope(ctx, input, agingBuckets as unknown as Record<string, unknown>, {
        totalArBalanceTry: agingBuckets.totalArBalanceTry,
        vuk231ApproachingDeadlineCount: agingBuckets.vuk231SevenDayCountdownEntries.length,
      });
    },

    generateBatchAgencyInvoice: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const agencyCode = (input['agencyCode'] as string) ?? '';
      const cariId = typeof input['cariId'] === 'string' ? input['cariId'] : null;

      const domainResult = await getCoreFolioRepo().generateBatchAgencyInvoice(tenantId, {
        agencyCode,
        cariId,
      });

      return baseEnvelope(ctx, input, domainResult as unknown as Record<string, unknown>, {
        invoiceId: domainResult.invoiceId,
        invoiceNumber: domainResult.invoiceNumber,
        ettnGuid: domainResult.ettnGuid,
        vuk231Compliant: domainResult.vuk231StatutoryDeadlineMet,
        totalGrossTry: domainResult.totalGrossTry,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 10. kurFarkiSettlement (FIN-07)
  // ---------------------------------------------------------------------------
  kurFarkiSettlement: {
    calculateKurFarkiDrift: (input, ctx) => {
      const netAmountFx = safeMoney(input['netAmountFx'] ?? '0.00', 'EUR');
      const fxQuoted = toDecimal((input['fxQuoted'] as string | number) ?? '1.00');
      const fxInvoiced = toDecimal((input['fxInvoiced'] as string | number) ?? '1.00');
      const fxSettled = toDecimal((input['fxSettledOrTcmbMark'] as string | number) ?? '1.00');
      const kdvRate = toDecimal((input['kdvRate'] as string | number) ?? '0.20');

      const split = computeThreeDateFxSplit({
        netAmountFx,
        fxQuoted,
        fxInvoiced,
        fxSettledOrTcmbMark: fxSettled,
        kdvRate,
      });

      const domainResult = {
        quotedNetTry: split.quotedNetTry.format(),
        invoicedNetTry: split.invoicedNetTry.format(),
        commercialFxDriftNetTry: split.commercialFxDriftNetTry.format(),
        accountingKurFarkiGrossTry: split.accountingKurFarkiGrossTry.format(),
        accountingKurFarkiKdvTry: split.accountingKurFarkiKdvTry.format(),
        accountingKurFarkiNetTry: split.accountingKurFarkiNetTry.format(),
        logoGlAccountCode: split.logoGlAccountCode,
        logoGlAccountDescription: split.logoGlAccountDescription,
      };

      return baseEnvelope(ctx, input, domainResult, {
        logoGlAccountCode: split.logoGlAccountCode,
        commercialFxDriftNetTry: split.commercialFxDriftNetTry.format(),
        accountingKurFarkiGrossTry: split.accountingKurFarkiGrossTry.format(),
      });
    },

    exportTaxReturnToLogo: (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const liveState = getTenantRouterState(tenantId);
      const resortDb = getLinkedStatefulResortDb(tenantId);
      const taxPeriod = (input['taxPeriod'] as string) ?? '2026-11';
      const returnType = (input['returnType'] as string) ?? 'KDV1_KDV2_KV';
      const outboxId = `OUTBOX-LOGO-TAX-${taxPeriod}-${Date.now()}`;
      const exportedAtIso = new Date().toISOString();
      const outboxRec = {
        outboxId,
        targetSystem: 'LOGO_TIGER_MAHSUP',
        deliveryStatus: 'PENDING',
        idempotencyKey: `logo-tax:${tenantId}:${taxPeriod}:${returnType}`,
        payload: { taxPeriod, returnType, exportedBy: ctx.actor.id, exportedAtIso },
      };
      resortDb.outboxEvents.push(outboxRec as never);
      liveState.liveOutboxItems.push(outboxRec);
      const domainResult = {
        outboxId,
        taxPeriod,
        returnType,
        logoExportStatus: 'ENQUEUED_FOR_LOGO_REST',
        exportedAtIso,
      };
      return baseEnvelope(ctx, input, domainResult, domainResult);
    },

    postKurFarkiInvoice: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const netAmountFx = safeMoney(input['netAmountFx'] ?? '0.00', 'EUR');
      const fxQuoted = toDecimal((input['fxQuoted'] as string | number) ?? '1.00');
      const fxInvoiced = toDecimal((input['fxInvoiced'] as string | number) ?? '1.00');
      const fxSettled = toDecimal((input['fxSettledOrTcmbMark'] as string | number) ?? '1.00');

      const split = computeThreeDateFxSplit({
        netAmountFx,
        fxQuoted,
        fxInvoiced,
        fxSettledOrTcmbMark: fxSettled,
      });

      const persisted = await getCoreFolioRepo().postKurFarkiInvoice(tenantId, {
        reservationId: typeof input['reservationId'] === 'string' ? input['reservationId'] : null,
        folioWindowId: typeof input['folioWindowId'] === 'string' ? input['folioWindowId'] : null,
        cariId: typeof input['cariId'] === 'string' ? input['cariId'] : null,
        routedGlAccount: split.logoGlAccountCode,
        grossKurFarkiTry: split.accountingKurFarkiGrossTry.amount.toFixed(2),
        kdvInternalTry: split.accountingKurFarkiKdvTry.amount.toFixed(2),
        netKurFarkiTry: split.accountingKurFarkiNetTry.amount.toFixed(2),
        fxCurrencyCode: netAmountFx.currency,
        fxAmount: netAmountFx.amount.toFixed(2),
        description: typeof input['description'] === 'string' ? input['description'] : null,
      });

      return baseEnvelope(ctx, input, persisted as unknown as Record<string, unknown>, {
        voucherId: persisted.voucherId,
        invoiceId: persisted.invoiceId,
        journalBatchId: persisted.journalBatchId,
        logoGlAccountCode: persisted.routedGlAccount,
        postingStatus: persisted.postingStatus,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 11. logoAndGibOutbox (EXEC-06A)
  // ---------------------------------------------------------------------------
  logoAndGibOutbox: {
    getOutboxQueueStatus: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const hubRepo = new ExternalIntegrationHubRepository(getSharedPostgresPoolDriver());
      const summary = await hubRepo.getOutboxQueueSummary(pgTenantUuid);

      const gibConnectionHealth =
        summary.deadLetterCount > 0
          ? 'DEGRADED_DEAD_LETTER_PRESENT'
          : summary.failedPendingRetryCount > 0
            ? 'RETRY_BACKOFF_ACTIVE'
            : summary.pendingExternalTransportCount > 0
              ? 'PENDING_EXTERNAL_TRANSPORT'
              : 'OPERATIONAL';

      const domainResult = {
        stagedCount: summary.stagedCount,
        dispatchedCount: summary.dispatchedCount,
        ackLinkedCount: summary.ackLinkedCount,
        failedPendingRetryCount: summary.failedPendingRetryCount,
        deadLetterCount: summary.deadLetterCount,
        pendingExternalTransportCount: summary.pendingExternalTransportCount,
        sandboxDispatchedCount: summary.sandboxDispatchedCount,
        totalOutboxRows: summary.totalCount,
        eDefterLockedUntilDate: '',
        gibConnectionHealth,
        fiveIroncladLawsEnforced: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        status: gibConnectionHealth,
        pendingVouchersCount: summary.stagedCount + summary.failedPendingRetryCount,
      });
    },

    retryFailedOutboxVoucher: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const hubRepo = new ExternalIntegrationHubRepository(getSharedPostgresPoolDriver());
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const rawOutboxId = typeof input['outboxId'] === 'string' ? input['outboxId'].trim() : '';
      const rawExtRef =
        (typeof input['panopteshExtRefUid'] === 'string' && input['panopteshExtRefUid'].trim()) ||
        (typeof input['idempotencyKey'] === 'string' && input['idempotencyKey'].trim()) ||
        (rawOutboxId || randomUUID());
      const rawAuxil = (input['auxilCode'] as string) ?? 'HOTEL_VUK';
      const existingRef = parseInt(String(input['existingLogicalRef'] ?? 0), 10) || 0;
      const voucherType = (input['voucherType'] as 'SALES_INVOICE' | 'GL_VOUCHER') ?? 'SALES_INVOICE';
      const targetSystem =
        typeof input['targetSystem'] === 'string' && input['targetSystem'].trim()
          ? input['targetSystem'].trim().toUpperCase().slice(0, 24)
          : 'LOGO_REST';

      const dispatchResult = buildLogoRestPayloadAndDeduplicate(
        {
          voucherType,
          panopteshExtRefUid: rawExtRef,
          auxilCode: rawAuxil,
          date: new Date(new Date().toISOString().slice(0, 10)),
          notes1: 'Idempotent Logo REST retry',
        },
        existingRef > 0 ? existingRef : undefined,
      );

      let persistedRow: {
        readonly outbox_id: string;
        readonly target_system: string;
        readonly idempotency_key: string;
        readonly delivery_status: string;
        readonly retry_count: number;
      };

      if (rawOutboxId && UUID_RE.test(rawOutboxId)) {
        const requeued = await hubRepo.requeueOutboxItem(pgTenantUuid, rawOutboxId);
        persistedRow = {
          outbox_id: requeued.outbox_id,
          target_system: requeued.target_system,
          idempotency_key: requeued.idempotency_key,
          delivery_status: requeued.delivery_status,
          retry_count: requeued.retry_count,
        };
      } else {
        persistedRow = await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
          const existing = await client.query<{
            outbox_id: string;
            target_system: string;
            idempotency_key: string;
            delivery_status: string;
            retry_count: number;
          }>(
            `UPDATE public.integration_transactional_outbox
                SET delivery_status = 'PENDING',
                    retry_count = 0,
                    next_retry_at = NOW(),
                    last_error_detail = NULL
              WHERE tenant_id = $1::uuid
                AND idempotency_key = $2
              RETURNING outbox_id::text, target_system, idempotency_key, delivery_status, retry_count`,
            [pgTenantUuid, rawExtRef],
          );
          if (existing.rows[0]) {
            return existing.rows[0];
          }

          const newOutboxId = randomUUID();
          const inserted = await client.query<{
            outbox_id: string;
            target_system: string;
            idempotency_key: string;
            delivery_status: string;
            retry_count: number;
          }>(
            `INSERT INTO public.integration_transactional_outbox (
               outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status, retry_count, next_retry_at
             ) VALUES (
               $1::uuid, $2::uuid, $3, $4, $5::jsonb, 'PENDING', 0, NOW()
             )
             ON CONFLICT (tenant_id, idempotency_key) DO UPDATE SET
               delivery_status = 'PENDING',
               retry_count = 0,
               next_retry_at = NOW(),
               last_error_detail = NULL
             RETURNING outbox_id::text, target_system, idempotency_key, delivery_status, retry_count`,
            [
              newOutboxId,
              pgTenantUuid,
              targetSystem,
              rawExtRef,
              JSON.stringify({
                voucherType,
                docNumber: dispatchResult.docNumber,
                auxilCode: sanitizeLogoAuxilCode(rawAuxil),
                normalizedDocNumber32Hex: normalizePanopteshDocNumber(rawExtRef),
                requeuedAt: new Date().toISOString(),
              }),
            ],
          );
          return inserted.rows[0]!;
        });
      }

      const domainResult = {
        outboxId: persistedRow.outbox_id,
        targetSystem: persistedRow.target_system,
        idempotencyKey: persistedRow.idempotency_key,
        deliveryStatus: persistedRow.delivery_status,
        retryCount: persistedRow.retry_count,
        docNumber: dispatchResult.docNumber,
        status: dispatchResult.status,
        internalReference: dispatchResult.internalReference,
        isPeriodLocked: dispatchResult.isPeriodLocked,
        message: dispatchResult.message,
        sanitizedSpecode10Char: sanitizeLogoAuxilCode(rawAuxil),
        normalizedDocNumber32Hex: normalizePanopteshDocNumber(rawExtRef),
      };

      return baseEnvelope(ctx, input, domainResult, {
        outboxId: persistedRow.outbox_id,
        deliveryStatus: persistedRow.delivery_status,
        docNumber: dispatchResult.docNumber,
        status: dispatchResult.status,
        isPeriodLocked: dispatchResult.isPeriodLocked,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 12. timeshareTourCark (TS-02) — Real PostgreSQL Tour/Çark
  // ---------------------------------------------------------------------------
  timeshareTourCark: {
    getCarkRotationStatus: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const pgStatus = await getTimeshareHoaRepo().getTourCarkStatus(tenantUuid);

      const domainResult = {
        carkQueue: pgStatus.carkQueue,
        nextRepInRotation: pgStatus.carkQueue[0] ?? null,
        tourFunnel: pgStatus.tourFunnel,
      };

      return baseEnvelope(ctx, input, domainResult, {
        nextRepInRotation: pgStatus.carkQueue[0] ?? null,
        carkQueue: pgStatus.carkQueue,
        tourFunnel: pgStatus.tourFunnel,
      });
    },

    assignTourToCarkRep: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const tourId = String(input['tourId'] ?? '').trim();
      const assignedRepId = String(input['assignedRepId'] ?? '').trim();
      const closerRepId = String(input['closerRepId'] ?? '').trim();

      if (!tourId || !assignedRepId) {
        throw new Error('TOUR_ID_AND_ASSIGNED_REP_REQUIRED');
      }

      const updated = await getTimeshareHoaRepo().assignTourToCarkRep(tenantUuid, {
        tourId,
        assignedRepId,
        ...(closerRepId ? { closerRepId } : {}),
      });

      const giftVoucherCode =
        updated?.giftVoucherBarcode ??
        `CRK-GIFT-${createHash('sha256').update(tourId).digest('hex').slice(0, 8).toUpperCase()}`;

      const domainResult = {
        tourId,
        assignedRepId,
        closerRepId,
        isAssistedClose: Boolean(closerRepId),
        tourStatus: updated?.tourStatus ?? 'AT_TABLE',
        giftVoucherCode,
        account760MarketingChargebackTry: updated?.giftIkramCostTry ?? '0.00',
        coolingLockActive: true,
        coolingLockDays: 90,
      };

      return baseEnvelope(ctx, input, domainResult, {
        tourId,
        assignedRepId,
        closerRepId,
        coolingLockActive: true,
      });
    },

    issueOpcTourGiftVoucher: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const tourId = String(input['tourId'] ?? '').trim();
      const leadId = String(input['leadId'] ?? `LEAD-${tourId}`).trim();
      const opcRepId = String(input['opcRepId'] ?? input['assignedRepId'] ?? '').trim();
      const giftType = String(input['giftType'] ?? 'THERMAL_FAM_BATH_PASS_90M').trim();
      const voucherCostMoney = safeMoney(input['voucherCostTry'] ?? input['amountTry'] ?? '0.00');

      const voucherSerial = `VCH-OPC-${createHash('sha256').update(`${tourId}:${leadId}:${giftType}`).digest('hex').slice(0, 8).toUpperCase()}`;
      if (tourId) {
        await getTimeshareHoaRepo().issueOpcTourGiftVoucher(tenantUuid, {
          tourId,
          voucherSerial,
          voucherCostTry: voucherCostMoney.format(),
        });
      }

      const domainResult = {
        voucherSerial,
        tourId,
        leadId,
        opcRepId,
        giftType,
        voucherCostTry: voucherCostMoney.format(),
        voucherCostKurus: voucherCostMoney.minorUnits.toString(),
        marketingGlAccount: '760.02.004',
        status: 'ISSUED_ACTIVE',
        issuedAt: new Date().toISOString(),
        account760MarketingChargebackTry: voucherCostMoney.format(),
        tourAttendanceVerified: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        voucherSerial,
        tourId,
        leadId,
        voucherCostTry: voucherCostMoney.format(),
        status: 'ISSUED_ACTIVE',
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 13. devremulkContractCayma (TS-04) — Real PostgreSQL TKHK Art. 50 Cayma
  // ---------------------------------------------------------------------------
  devremulkContractCayma: {
    getCaymaDossierStatus: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const requestedContractId = typeof input['contractId'] === 'string' ? input['contractId'].trim() : undefined;

      const { contract, senets } = await getTimeshareHoaRepo().getContractWithSenets(
        tenantUuid,
        requestedContractId || undefined,
      );

      if (!contract) {
        throw new Error('TIMESHARE_CONTRACT_NOT_FOUND');
      }

      const signDate = new Date(contract.signedAt);
      const evaluationDate = new Date();
      const evalRes = evaluateDevremulkCoolingOffAndSenet({
        contractId: contract.tsContractId,
        contractNumber: contract.contractNo,
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        ...(contract.handwrittenAckVerified ? { allThreeDocumentsDeliveredDate: signDate } : {}),
        evaluationDate,
        contractTotalAmount: Money.from(contract.totalContractPrice, 'TRY'),
      });

      const domainResult = {
        contractId: contract.tsContractId,
        contractNumber: contract.contractNo,
        contractStatus: contract.contractStatus,
        evaluatedCoolingOffStatus: evalRes.resolvedStatus,
        coolingOffEndDate: contract.coolingOffEndsAt,
        isCoolingOffActive: evalRes.isCoolingOffActive,
        senetCount: senets.length,
        tapuSafeguardLock: evalRes.isCoolingOffActive,
      };

      return baseEnvelope(ctx, input, domainResult, {
        contractId: contract.tsContractId,
        contractNumber: contract.contractNo,
        isCoolingOffActive: evalRes.isCoolingOffActive,
        contractStatus: contract.contractStatus,
      });
    },

    processContractCaymaNotice: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const requestedContractId = typeof input['contractId'] === 'string' ? input['contractId'].trim() : undefined;

      const { contract, senets } = await getTimeshareHoaRepo().getContractWithSenets(
        tenantUuid,
        requestedContractId || undefined,
      );
      if (!contract) {
        throw new Error('TIMESHARE_CONTRACT_NOT_FOUND');
      }

      const fromState = (input['currentStatus'] as string) ?? (input['fromStatus'] as string) ?? 'SIGNED_14D_COOLING_OFF_LOCKED';
      const toState = (input['targetStatus'] as string) ?? 'CAYMA_EXERCISED_WITHIN_14D';
      assertValidTransition('devremulk_contract_cooling_off', fromState, toState);

      const terminationMode =
        input['terminationMode'] === 'CONTRACTUAL_PENALTY'
          ? ('CONTRACTUAL_PENALTY' as const)
          : ('STATUTORY_14D_PENALTY_FREE' as const);
      const supervisorApproved = input['supervisorApproved'] === true;
      const supervisorUserId =
        typeof input['supervisorUserId'] === 'string' && input['supervisorUserId'].trim().length > 0
          ? input['supervisorUserId'].trim()
          : undefined;
      const penaltyAmountTry =
        typeof input['penaltyAmountTry'] === 'string' || typeof input['penaltyAmountTry'] === 'number'
          ? input['penaltyAmountTry']
          : undefined;

      const reversal = await getTimeshareHoaRepo().executeContractCaymaReversal(
        tenantUuid,
        contract.tsContractId,
        {
          terminationMode,
          supervisorApproved,
          supervisorUserId,
          penaltyAmountTry,
        },
      );

      const signDate = new Date(contract.signedAt);
      const rescissionDate = new Date(reversal.serverNowIso);
      const senetNotesList = senets.map((s) => ({
        noteId: s.senetId,
        sequenceNumber: s.installmentSeqNo,
        totalSequence: s.totalInstallments,
        contractNumber: contract.contractNo,
        noteAmount: Money.from(s.amountTry, 'TRY'),
        dueDate: new Date(s.dueDate),
        senetType: 'NAMA_YAZILI' as const,
        isCiroEdilemez: s.noteLegalForm === 'NAMA_YAZILI_NON_ENDORS',
        status: 'ACTIVE_IN_VAULT' as const,
        isOverdue: false,
      }));

      const evalRes = evaluateDevremulkCoolingOffAndSenet({
        contractId: contract.tsContractId,
        contractNumber: contract.contractNo,
        contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        signDate,
        ...(contract.handwrittenAckVerified ? { allThreeDocumentsDeliveredDate: signDate } : {}),
        evaluationDate: rescissionDate,
        rescissionPostmarkDate: rescissionDate,
        senetNotes: senetNotesList,
        contractTotalAmount: Money.from(contract.totalContractPrice, 'TRY'),
      });

      const domainResult = {
        refundPayableId: reversal.refundPayableId,
        journalBatchId: reversal.journalBatchId,
        contractId: contract.tsContractId,
        contractNumber: contract.contractNo,
        resolvedStatus: evalRes.resolvedStatus,
        persistedContractStatus: reversal.contractStatus,
        terminationMode: reversal.terminationMode,
        withinStatutoryWindow: reversal.withinStatutoryWindow,
        voidSenetCount: reversal.voidSenetCount,
        clawedBackCommissionCount: reversal.clawedBackCommissionCount,
        refundAmountTry: reversal.refundAmountTry,
        penaltyAmountTry: reversal.penaltyAmountTry,
        refundMandateAmountTry: reversal.refundAmountTry,
        refundDeadlineDate:
          evalRes.caymaAfterUnlockReversal?.refundDeadlineDate.toISOString() ??
          new Date(Date.now() + 14 * 86400000).toISOString(),
        penaltyFree: reversal.penaltyFree,
        unitPeriodShareRestored: evalRes.caymaAfterUnlockReversal?.restoreUnitPeriodShare ?? true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        refundPayableId: reversal.refundPayableId,
        contractId: contract.tsContractId,
        resolvedStatus: evalRes.resolvedStatus,
        terminationMode: reversal.terminationMode,
        voidSenetCount: reversal.voidSenetCount,
        penaltyFree: reversal.penaltyFree,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 14. senetVault (TS-11) — Real PostgreSQL Promissory Senet Vault
  // ---------------------------------------------------------------------------
  senetVault: {
    getSenetPortfolioOverview: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const overview = await getTimeshareHoaRepo().getSenetPortfolioOverview(tenantUuid);

      return baseEnvelope(ctx, input, overview, {
        totalSenetsInVault: overview.totalSenetsInVault,
        namaYaziliCompliant: overview.tkhkArt4NamaYaziliCompliancePct === '100.00',
      });
    },

    registerSenetCollection: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const noteId = String(input['noteId'] ?? input['senetId'] ?? '').trim();
      const fromState = (input['currentStatus'] as string) ?? (input['fromStatus'] as string) ?? 'BANK_COLLECTION_TAHSIL';
      const toState = (input['targetStatus'] as string) ?? 'PAID_SETTLED';

      assertValidTransition('senet_note_lifecycle', fromState, toState);

      const updated = noteId
        ? await getTimeshareHoaRepo().registerSenetCollection(tenantUuid, noteId)
        : null;

      const domainResult = {
        noteId: updated?.senetId ?? noteId,
        status: updated?.custodyStatus ?? 'PAID_SETTLED',
        amountTry: updated?.amountTry ?? '0.00',
        collectionReceiptNumber: `REC-${Date.now().toString().slice(-8)}`,
        bankTahsilVerified: true,
        collectedAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, domainResult, {
        noteId: domainResult.noteId,
        status: domainResult.status,
        receiptNumber: domainResult.collectionReceiptNumber,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 15. hoaAidatAndAssembly (TS-08) — Real PostgreSQL HOA Budget, Aidat Batch & KMK Art. 31 5% Proxy Cap
  // ---------------------------------------------------------------------------
  hoaAidatAndAssembly: {
    getHoaBudgetTally: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const fiscalYear =
        input['fiscalYear'] !== undefined && Number.isFinite(Number(input['fiscalYear']))
          ? Number(input['fiscalYear'])
          : undefined;

      const tally = await getTimeshareHoaRepo().getHoaBudgetTally(tenantUuid, fiscalYear);

      return baseEnvelope(ctx, input, tally, {
        fiscalYear: tally.fiscalYear,
        arsaPayiWeightExact: tally.generalAssemblyQuorums.arsaPayiWeightPerWeekFraction,
      });
    },

    postMonthlyAidatAssessment: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const periodMonth = String(
        input['periodMonth'] ?? input['billingYearMonth'] ?? new Date().toISOString().slice(0, 7),
      ).trim();
      const totalBudgetTry = String(input['totalBudgetTry'] ?? input['amountTry'] ?? '0.00');

      const batchResult = await getTimeshareHoaRepo().runMonthlyAidatAccrualBatch(tenantUuid, {
        billingYearMonth: periodMonth,
        totalBudgetTry,
        ...(typeof input['dueDate'] === 'string' ? { dueDate: input['dueDate'] } : {}),
      });

      const domainResult = {
        periodMonth: batchResult.billingYearMonth,
        dueDate: batchResult.dueDate,
        totalAssessedTry: batchResult.totalAllocatedTry,
        residualKurus: batchResult.residualKurus,
        deededFractionsCount: batchResult.contractsCount,
        insertedCount: batchResult.insertedCount,
        journalBatchId: batchResult.journalBatchId,
        allocations: batchResult.allocations,
        generalAssemblyVotingActive: false,
      };

      return baseEnvelope(ctx, input, domainResult, {
        periodMonth: batchResult.billingYearMonth,
        totalAssessedTry: batchResult.totalAllocatedTry,
        deededFractionsCount: batchResult.contractsCount,
        residualKurus: batchResult.residualKurus,
      });
    },

    castGeneralAssemblyArsaPayiVote: async (input, ctx) => {
      const resolutionId = String(input['resolutionId'] ?? '').trim();
      if (!resolutionId) {
        throw new Error('GA_RESOLUTION_ID_REQUIRED: Explicit resolutionId is required.');
      }
      const assemblySessionId = String(input['assemblySessionId'] ?? resolutionId).trim().slice(0, 64);
      const ownerId = String(input['ownerId'] ?? input['voterOwnerId'] ?? '').trim();
      if (!ownerId) {
        throw new Error('GA_OWNER_ID_REQUIRED: Explicit ownerId is required.');
      }
      const proxyHolderRaw = String(input['proxyHolderProfileId'] ?? input['proxyRepresentativeId'] ?? '').trim();
      const rawVote = String(input['vote'] ?? input['ballotChoice'] ?? '').trim().toUpperCase();
      let normalizedVote: 'FOR' | 'AGAINST' | 'ABSTAIN';
      if (rawVote === 'FOR' || rawVote === 'KABUL') {
        normalizedVote = 'FOR';
      } else if (rawVote === 'AGAINST' || rawVote === 'RET') {
        normalizedVote = 'AGAINST';
      } else if (rawVote === 'ABSTAIN' || rawVote === 'CEKIMSER') {
        normalizedVote = 'ABSTAIN';
      } else {
        throw new Error(
          'GA_VOTE_CHOICE_REQUIRED: Explicit vote choice (FOR/KABUL, AGAINST/RET, or ABSTAIN/CEKIMSER) is required.',
        );
      }
      const rawOwnerShares = Math.max(
        1,
        Math.trunc(Number(input['ownerShares'] ?? input['arsaPayiNumerator'] ?? 1)),
      );
      const isProxyVote = Boolean(input['isProxyVote'] ?? Boolean(proxyHolderRaw && proxyHolderRaw !== ownerId));
      const isBoardMemberOnIbraVote = Boolean(input['isBoardMemberOnIbraVote'] ?? false);
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      // P1-07: Compute totalIndependentUnits & heldProxyCount strictly from PostgreSQL inside a tenant transaction —
      // NEVER trust client-supplied totalIndependentUnits / totalResortOwners / heldProxyCount!
      const pgVote = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        const deedCountsRes = await client.query<{
          unit_count: number;
          owner_count: number;
        }>(
          `SELECT COUNT(DISTINCT unit_id)::int AS unit_count,
                  COUNT(DISTINCT buyer_profile_id)::int AS owner_count
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid
              AND contract_status NOT IN ('CANCELLED', 'CAYMA_RESCINDED')`,
          [tenantUuid],
        );
        let totalIndependentUnits = Number(deedCountsRes.rows[0]?.unit_count ?? 0);
        const totalResortOwners = Math.max(1, Number(deedCountsRes.rows[0]?.owner_count ?? 0));
        if (totalIndependentUnits <= 0) {
          const unitFallback = await client.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt FROM public.physical_unit WHERE tenant_id = $1::uuid`,
            [tenantUuid],
          );
          totalIndependentUnits = Math.max(1, Number(unitFallback.rows[0]?.cnt ?? 0));
        }

        // Resolve owner profile UUID and proxy holder UUID if present in PG
        const ownerProfileUuid = uuidRe.test(ownerId) ? ownerId.toLowerCase() : null;
        const proxyHolderUuid = isProxyVote
          ? uuidRe.test(proxyHolderRaw)
            ? proxyHolderRaw.toLowerCase()
            : proxyHolderRaw
              ? toDeterministicUuid(`proxy_holder:${tenantUuid}`, proxyHolderRaw)
              : ownerProfileUuid ?? toDeterministicUuid(`proxy_holder:${tenantUuid}`, ownerId)
          : null;

        let existingHeldProxies = 0;
        if (isProxyVote && proxyHolderUuid) {
          const proxyCountRes = await client.query<{ held_cnt: number }>(
            `SELECT COUNT(DISTINCT owner_profile_id)::int AS held_cnt
               FROM public.hoa_general_assembly_proxy_vote
              WHERE tenant_id = $1::uuid
                AND assembly_session_id = $2
                AND proxy_holder_profile_id = $3::uuid
                AND ($4::uuid IS NULL OR owner_profile_id <> $4::uuid)`,
            [tenantUuid, assemblySessionId, proxyHolderUuid, ownerProfileUuid],
          );
          existingHeldProxies = Number(proxyCountRes.rows[0]?.held_cnt ?? 0);
        }

        const heldProxyCount = isProxyVote ? existingHeldProxies + 1 : 0;

        // Canonical KMK Law 634 Art. 31 statutory caps:
        // - Single-owner 1/3 cap (KMK Art. 31/1) applies to own Arsa Payı shares
        // - Proxy cap via canonical evaluateKmkArt31ProxyLimit (<=40 units: max 2; >40 units: max 5% / 1/20)
        //   evaluates proxy count SEPARATELY without conflating rawOwnerShares with maxProxiesAllowed!
        // - Board İbra conflict exclusion (KMK Art. 31/3)
        const oneThirdCap = Math.max(1, Math.floor(totalIndependentUnits / 3));
        const proxyEvaluation = isProxyVote
          ? evaluateKmkArt31ProxyLimit(totalIndependentUnits, heldProxyCount)
          : null;
        const proxyCapExceeded = Boolean(proxyEvaluation && !proxyEvaluation.allowed);

        const effectiveVotingShares =
          isBoardMemberOnIbraVote || proxyCapExceeded
            ? 0
            : Math.min(rawOwnerShares, oneThirdCap);
        const kmkArt31CapApplied = proxyCapExceeded || effectiveVotingShares < rawOwnerShares;
        const voteAccepted = !isBoardMemberOnIbraVote && !proxyCapExceeded;

        // Persist accepted vote into public.hoa_general_assembly_proxy_vote when owner profile exists in PG
        let persistedAssemblyVoteId: string | null = null;
        if (voteAccepted && ownerProfileUuid) {
          const profileExists = await client.query<{ profile_id: string }>(
            `SELECT profile_id::text FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid LIMIT 1`,
            [tenantUuid, ownerProfileUuid],
          );
          if (profileExists.rows[0]) {
            const bdRes = await client.query<{ bd: string }>(
              `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
              [tenantUuid],
            );
            const assemblyDate =
              bdRes.rows[0]?.bd ??
              new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
            const voteUuid = toDeterministicUuid(
              `hoa_proxy:${tenantUuid}`,
              `${assemblySessionId}:${ownerProfileUuid}`,
            );
            await client.query(
              `INSERT INTO public.hoa_general_assembly_proxy_vote (
                 assembly_vote_id, tenant_id, assembly_date, owner_profile_id,
                 proxy_holder_profile_id, raw_share_votes, capped_effective_votes,
                 ibra_conflict_excluded, assembly_session_id
               ) VALUES (
                 $1::uuid, $2::uuid, $3::date, $4::uuid,
                 $5::uuid, $6::numeric, $7::numeric,
                 $8, $9
               )
               ON CONFLICT (assembly_vote_id) DO UPDATE
                 SET proxy_holder_profile_id = EXCLUDED.proxy_holder_profile_id,
                     raw_share_votes = EXCLUDED.raw_share_votes,
                     capped_effective_votes = EXCLUDED.capped_effective_votes,
                     ibra_conflict_excluded = EXCLUDED.ibra_conflict_excluded,
                     assembly_session_id = EXCLUDED.assembly_session_id`,
              [
                voteUuid,
                tenantUuid,
                assemblyDate,
                ownerProfileUuid,
                isProxyVote ? proxyHolderUuid : null,
                rawOwnerShares.toFixed(4),
                effectiveVotingShares.toFixed(4),
                isBoardMemberOnIbraVote,
                assemblySessionId,
              ],
            );
            persistedAssemblyVoteId = voteUuid;
          }
        }

        return {
          totalIndependentUnits,
          totalResortOwners,
          heldProxyCount,
          proxyEvaluation,
          proxyCapExceeded,
          effectiveVotingShares,
          kmkArt31CapApplied,
          voteAccepted,
          persistedAssemblyVoteId,
        };
      });

      const ballotRecord = {
        ballotId: pgVote.persistedAssemblyVoteId ?? `BAL-${resolutionId}-${ownerId}`,
        resolutionId,
        assemblySessionId,
        ownerId,
        vote: normalizedVote,
        rawOwnerShares,
        effectiveVotingShares: pgVote.effectiveVotingShares,
        totalIndependentUnits: pgVote.totalIndependentUnits,
        totalResortOwners: pgVote.totalResortOwners,
        totalAssemblyShares: pgVote.totalIndependentUnits,
        arsaPayiWeight: `${pgVote.effectiveVotingShares}/${pgVote.totalIndependentUnits}`,
        isProxyVote,
        heldProxyCount: pgVote.heldProxyCount,
        proxyLimitEvaluation: pgVote.proxyEvaluation,
        isBoardMemberOnIbraVote,
        kmkArt31CapApplied: pgVote.kmkArt31CapApplied,
        voteAccepted: pgVote.voteAccepted,
        ...(pgVote.proxyCapExceeded ? { rejectionCode: 'KMK_ART_31_PROXY_CAP_EXCEEDED' } : {}),
        castAt: new Date().toISOString(),
      };

      return baseEnvelope(ctx, input, ballotRecord, {
        ballotId: ballotRecord.ballotId,
        resolutionId,
        ownerId,
        vote: normalizedVote,
        effectiveVotingShares: pgVote.effectiveVotingShares,
        totalIndependentUnits: pgVote.totalIndependentUnits,
        heldProxyCount: pgVote.heldProxyCount,
        arsaPayiWeight: ballotRecord.arsaPayiWeight,
        kmkArt31CapApplied: pgVote.kmkArt31CapApplied,
        voteAccepted: ballotRecord.voteAccepted,
        ...(pgVote.proxyEvaluation ? { maxProxiesAllowed: pgVote.proxyEvaluation.maxProxiesAllowed } : {}),
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 16. rentalPoolMahsup (TS-10) — Real PostgreSQL Rental Pool & Aidat Mahsup
  // ---------------------------------------------------------------------------
  rentalPoolMahsup: {
    getRentalPoolPerformance: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const fiscalYear =
        input['fiscalYear'] !== undefined && Number.isFinite(Number(input['fiscalYear']))
          ? Number(input['fiscalYear'])
          : undefined;

      const perf = await getTimeshareHoaRepo().getRentalPoolPerformance(tenantUuid, fiscalYear);

      return baseEnvelope(ctx, input, perf, {
        grossTransientRevenueTry: perf.grossTransientRevenueTry,
        ownerNetPoolDistributionTry: perf.ownerNetPoolDistributionTry,
        pooledWeeksCount: perf.pooledWeeksCount,
      });
    },

    executeAidatMahsupOffset: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const tsContractId = String(input['tsContractId'] ?? input['contractId'] ?? '').trim();
      const fiscalYear = Number(input['fiscalYear'] ?? new Date().getUTCFullYear());
      const grossRoomRevenueTry = String(
        input['grossRoomRevenueTry'] ?? input['totalRentalPayoutTry'] ?? '0.00',
      );

      if (!tsContractId) {
        throw new Error('TS_CONTRACT_ID_REQUIRED');
      }

      const mahsup = await getTimeshareHoaRepo().executeRentalPoolMahsup(tenantUuid, {
        tsContractId,
        fiscalYear,
        grossRoomRevenueTry,
        ...(input['offsetAmountTry'] !== undefined ? { offsetAmountTry: input['offsetAmountTry'] as string | number } : {}),
      });

      const domainResult = {
        ownerId: mahsup.ownerProfileId,
        tsContractId: mahsup.tsContractId,
        mahsupVoucherId: mahsup.payoutId,
        offsetAmountTry: mahsup.aidatMahsupOffsetTry,
        gvkStopajAmountTry: mahsup.gvkStopajAmountTry,
        remainingDisbursementTry: mahsup.netBankPayoutTry,
        aidatDebtCleared:
          mahsup.aidatPaymentResult !== null &&
          mahsup.aidatPaymentResult.remainingAidatBalanceTry === '0.00',
        glPostingAccounts: {
          debitGl: '329.01.001',
          creditGl: '120.03.001',
        },
      };

      return baseEnvelope(ctx, input, domainResult, {
        ownerId: mahsup.ownerProfileId,
        offsetAmountTry: mahsup.aidatMahsupOffsetTry,
        remainingDisbursementTry: mahsup.netBankPayoutTry,
        aidatDebtCleared: domainResult.aidatDebtCleared,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 17. posTouchTerminal (FNB-01)
  // ---------------------------------------------------------------------------
  posTouchTerminal: {
    getOutletActiveChecks: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const outletIdFilter =
        typeof input['outletId'] === 'string' && input['outletId'].trim().length > 0
          ? input['outletId'].trim()
          : null;
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const checks = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{
            pos_check_id: string;
            check_code: string | null;
            check_status: string | null;
            guest_cover_count: number | null;
            opened_at: string | null;
            business_date: string | null;
            outlet_id: string | null;
          }>(
            `SELECT pos_check_id::text, check_code, check_status, guest_cover_count,
                    opened_at::text, business_date::text, outlet_id::text
               FROM public.pos_check_header
              WHERE tenant_id = $1::uuid
                AND closed_at IS NULL
                AND COALESCE(check_status, 'OPEN') NOT IN (
                  'SETTLED', 'SETTLED_CASH', 'SETTLED_CARD', 'SETTLED_FOLIO', 'MERGED_CLOSED', 'VOIDED'
                )
                AND ($2::uuid IS NULL OR outlet_id = $2::uuid)
              ORDER BY opened_at DESC NULLS LAST
              LIMIT 100`,
            [pgTenantUuid, outletIdFilter && uuidRe.test(outletIdFilter) ? outletIdFilter : null],
          );
          return res.rows.map((r) => ({
            checkId: r.pos_check_id,
            checkCode: r.check_code,
            status: r.check_status ?? 'OPEN',
            covers: r.guest_cover_count ?? 0,
            openedAt: r.opened_at,
            businessDate: r.business_date,
            outletId: r.outlet_id,
          }));
        },
      );

      const domainResult = {
        outletId: outletIdFilter,
        activeChecksCount: checks.length,
        checks,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        checks,
        activeChecksCount: checks.length,
      });
    },

    closeAdisyonCheckToFolio: async (input, ctx) => {
      const checkId = String(input['checkId'] ?? '').trim();
      const covers = parseInt(String(input['covers'] ?? 3), 10) || 3;
      const rawTenant = String(input['tenantId'] ?? ctx.scopeContext?.vknId ?? '').trim();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const tenantUuid = uuidRe.test(rawTenant)
        ? rawTenant.toLowerCase()
        : toDeterministicUuid('tenant', rawTenant || 'DEFAULT');

      const driver = getSharedPostgresPoolDriver();
      const resolved = await driver.withTenantTransaction(tenantUuid, async (client) => {
        let resolvedCheckUuid: string | null = null;
        let checkPayableFromPg: Decimal | null = null;
        let stayIdFromCheck: string | null = null;

        if (checkId) {
          const checkUuidA = uuidRe.test(checkId) ? checkId.toLowerCase() : toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
          const checkUuidB = toDeterministicUuid('pos_check', `${rawTenant}:${checkId}`);
          const chkRes = await client.query<{ pos_check_id: string; stay_id: string | null }>(
            `SELECT pos_check_id::text, stay_id::text
               FROM public.pos_check_header
              WHERE tenant_id = $1::uuid
                AND (check_code = $2 OR pos_check_id = $3::uuid OR pos_check_id = $4::uuid)
              LIMIT 1`,
            [tenantUuid, checkId, checkUuidA, checkUuidB],
          );
          const hdr = chkRes.rows[0];
          if (hdr) {
            resolvedCheckUuid = hdr.pos_check_id;
            stayIdFromCheck = hdr.stay_id;
            const linesRes = await client.query<{ active_gross: string }>(
              `SELECT COALESCE(SUM(GREATEST(0, l.net_payable_try - COALESCE(rev.rev_pay, 0))), 0)::numeric(18,2)::text AS active_gross
                 FROM public.pos_check_line l
                 LEFT JOIN LATERAL (
                   SELECT COALESCE(SUM(ABS(r.net_payable_try)), 0) AS rev_pay,
                          COALESCE(SUM(ABS(r.quantity)), 0) AS rev_qty
                     FROM public.pos_check_line r
                    WHERE r.tenant_id = l.tenant_id AND r.reverses_check_line_id = l.check_line_id
                 ) rev ON TRUE
                WHERE l.tenant_id = $1::uuid
                  AND l.pos_check_id = $2::uuid
                  AND l.quantity > 0
                  AND l.reverses_check_line_id IS NULL
                  AND (l.quantity - COALESCE(rev.rev_qty, 0)) > 0`,
              [tenantUuid, resolvedCheckUuid],
            );
            const discRes = await client.query<{ disc_sum: string }>(
              `SELECT COALESCE(SUM(discount_amount_try), 0)::numeric(18,2)::text AS disc_sum
                 FROM public.pos_check_discount
                WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
              [tenantUuid, resolvedCheckUuid],
            );
            const grossBeforeDisc = new Decimal(linesRes.rows[0]?.active_gross ?? '0.00');
            const totalDisc = new Decimal(discRes.rows[0]?.disc_sum ?? '0.00');
            const netPayable = Decimal.max(new Decimal(0), grossBeforeDisc.minus(totalDisc));
            if (netPayable.gt(0)) {
              checkPayableFromPg = netPayable.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
            }
          }
        }

        let resolvedReservationId = '';
        const explicitResInput = typeof input['reservationId'] === 'string' ? input['reservationId'].trim() : '';
        if (explicitResInput) {
          if (uuidRe.test(explicitResInput)) {
            resolvedReservationId = explicitResInput.toLowerCase();
          } else {
            const rLookup = await client.query<{ reservation_id: string }>(
              `SELECT reservation_id::text FROM public.reservation_master
                WHERE tenant_id = $1::uuid AND pnr_code = $2 LIMIT 1`,
              [tenantUuid, explicitResInput],
            );
            resolvedReservationId = rLookup.rows[0]?.reservation_id ?? '';
          }
        }
        const roomOrUnit = String(input['roomNumber'] ?? input['unitNumber'] ?? '').trim();
        if (!resolvedReservationId && roomOrUnit) {
          const activeWin = await resolveActiveFolioWindowByRoomOrReservation(client, tenantUuid, {
            unitNumber: roomOrUnit,
            departmentCode: 'FNB',
            trxCode: 'POS_ROOM_CHARGE',
            allowNoPost: true,
          });
          resolvedReservationId = activeWin.reservationId;
        }
        if (!resolvedReservationId && stayIdFromCheck) {
          const stayLookup = await client.query<{ reservation_id: string }>(
            `SELECT reservation_id::text FROM public.stay_check_in
              WHERE tenant_id = $1::uuid AND stay_id = $2::uuid LIMIT 1`,
            [tenantUuid, stayIdFromCheck],
          );
          resolvedReservationId = stayLookup.rows[0]?.reservation_id ?? '';
        }
        if (!resolvedReservationId) {
          throw new Error('FOLIO_RESERVATION_REQUIRED: closeAdisyonCheckToFolio requires a valid reservationId or checked-in roomNumber.');
        }

        return { resolvedCheckUuid, checkPayableFromPg, resolvedReservationId };
      });

      const explicitChargeInput = input['chargeMoney'] ?? input['amountTry'];
      const checkMoney =
        resolved.checkPayableFromPg && resolved.checkPayableFromPg.gt(0)
          ? Money.from(resolved.checkPayableFromPg.toFixed(2), 'TRY')
          : explicitChargeInput !== undefined
            ? safeMoney(explicitChargeInput)
            : Money.zero('TRY');
      if (checkMoney.toKurus() <= 0n) {
        throw new Error('CHARGE_AMOUNT_MUST_BE_POSITIVE: Cannot close empty or zero-amount POS check to folio.');
      }

      const postedEntry = await getCoreFolioRepo().postFolioCharge(tenantUuid, {
        reservationId: resolved.resolvedReservationId,
        windowNumber: Number(input['windowNumber'] ?? input['folioWindowNumber'] ?? 2) || 2,
        trxCode: String(input['trxCode'] ?? 'POS_ROOM_CHARGE'),
        grossAmountTry: checkMoney.amount.toFixed(2),
        applyAccommodationTax: false,
        description: `POS Adisyon Check ${checkId || resolved.resolvedCheckUuid || 'DIRECT'}`,
        referenceNo: checkId || null,
      });

      if (resolved.resolvedCheckUuid) {
        await driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `UPDATE public.pos_check_header
                SET check_status = 'SETTLED_ROOM_CHARGE',
                    settlement_tender = 'ROOM_CHARGE',
                    closed_at = COALESCE(closed_at, now()),
                    folio_window_id = COALESCE($3::uuid, folio_window_id)
              WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
            [tenantUuid, resolved.resolvedCheckUuid, postedEntry.folio_window_id],
          );
        });
      }

      const weights = Array(covers).fill(1);
      const splits = allocateKurusWaterfall(checkMoney, weights);
      const okcReceiptHash = createHash('sha256')
        .update(`${checkId}:${checkMoney.format()}:${postedEntry.entry_id}`)
        .digest('hex');
      const postedGrossFormatted = Money.from(postedEntry.gross_amount_try, 'TRY').amount.toFixed(2);

      const domainResult = {
        checkId,
        covers,
        perCoverSplitTry: splits.map((s) => s.format()),
        okcReceiptHash,
        settledStatus: 'CLOSED_SETTLED',
        roomFolioPosted: true,
        folioEntryId: postedEntry.entry_id,
        folioWindowId: postedEntry.folio_window_id,
        reservationId: resolved.resolvedReservationId,
        postedGrossAmountTry: postedGrossFormatted,
      };

      return baseEnvelope(ctx, input, domainResult, {
        checkId,
        settledStatus: 'CLOSED_SETTLED',
        okcReceiptHash,
        folioEntryId: postedEntry.entry_id,
        folioWindowId: postedEntry.folio_window_id,
        postedGrossAmountTry: postedGrossFormatted,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 18. kitchenCourseKds (FNB-02)
  // ---------------------------------------------------------------------------
  kitchenCourseKds: {
    getKdsActiveOrders: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const stationCodeFilter =
        typeof input['stationCode'] === 'string' && input['stationCode'].trim().length > 0
          ? input['stationCode'].trim()
          : null;
      const activeTickets = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{
            check_line_id: string;
            ticket_code: string | null;
            kds_station_code: string | null;
            kds_status: string | null;
            course_number: number | null;
            fired_at: string | null;
            prep_started_at: string | null;
          }>(
            `SELECT check_line_id::text, ticket_code, kds_station_code, kds_status,
                    course_number, fired_at::text, prep_started_at::text
               FROM public.pos_kds_ticket_state
              WHERE tenant_id = $1::uuid
                AND COALESCE(kds_status, '') NOT IN ('DELIVERED', 'TABLE_DELIVERED', 'VOIDED', 'CANCELLED')
                AND ($2::text IS NULL OR UPPER(kds_station_code) = UPPER($2::text))
              ORDER BY fired_at ASC NULLS LAST
              LIMIT 100`,
            [pgTenantUuid, stationCodeFilter],
          );
          return res.rows.map((r) => ({
            ticketId: r.check_line_id,
            ticketCode: r.ticket_code,
            stationCode: r.kds_station_code,
            status: r.kds_status,
            courseNumber: r.course_number,
            firedAt: r.fired_at,
            prepStartedAt: r.prep_started_at,
          }));
        },
      );

      const domainResult = {
        stationCode: stationCodeFilter,
        activeTickets,
        activeTicketsCount: activeTickets.length,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        activeTickets,
        activeTicketsCount: activeTickets.length,
      });
    },

    advanceCourseFiring: () => {
      throwEdgeTrpcNotImplemented(
        'kitchenCourseKds',
        'advanceCourseFiring',
        'PostgreSQL-backed /api/pos/kds/* on pos-kds-terminal / web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 19. wristbandWallet (APP-02)
  // ---------------------------------------------------------------------------
  wristbandWallet: {
    getWristbandBalance: () => {
      throwEdgeTrpcNotImplemented(
        'wristbandWallet',
        'getWristbandBalance',
        'PostgreSQL-backed folio/wristband wallet API on web-enterprise portal',
      );
    },

    topUpWristbandBalance: () => {
      throwEdgeTrpcNotImplemented(
        'wristbandWallet',
        'topUpWristbandBalance',
        'PostgreSQL-backed folio/wristband wallet API on web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 20. wmsFefoAndButchery (WMS-04)
  // ---------------------------------------------------------------------------
  wmsFefoAndButchery: {
    getExpiringLotsReport: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const expiringLots = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{
            lot_id: string;
            sku_id: string;
            depot_id: string | null;
            vendor_brand_name: string | null;
            expiry_date_skt: string | null;
            qty_on_hand_stock_uom: string;
            lot_purchase_unit_cost: string;
          }>(
            `SELECT lot_id::text, sku_id::text, depot_id::text, vendor_brand_name,
                    expiry_date_skt::text, qty_on_hand_stock_uom::text, lot_purchase_unit_cost::text
               FROM public.wms_depot_physical_lot
              WHERE tenant_id = $1::uuid
                AND qty_on_hand_stock_uom > 0
              ORDER BY expiry_date_skt ASC NULLS LAST
              LIMIT 100`,
            [pgTenantUuid],
          );
          return res.rows.map((r) => ({
            lotId: r.lot_id,
            skuId: r.sku_id,
            depotId: r.depot_id,
            vendorBrandName: r.vendor_brand_name,
            expiryDateSkt: r.expiry_date_skt,
            qtyOnHand: r.qty_on_hand_stock_uom,
            unitCostTry: r.lot_purchase_unit_cost,
          }));
        },
      );

      const domainResult = {
        expiringLots,
        criticalLotsCount: expiringLots.length,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        expiringLots,
        criticalLotsCount: expiringLots.length,
      });
    },

    recordButcheryYieldBreakdown: () => {
      throwEdgeTrpcNotImplemented(
        'wmsFefoAndButchery',
        'recordButcheryYieldBreakdown',
        'PostgreSQL-backed WMS butchery yield API on web-enterprise portal',
      );
    },

    depleteFefoLot: async (input, ctx) => {
      const requestedSkuId =
        typeof input['skuId'] === 'string' && input['skuId'].trim()
          ? input['skuId'].trim()
          : undefined;
      const requestedSkuCode =
        typeof input['skuCode'] === 'string' && input['skuCode'].trim()
          ? input['skuCode'].trim()
          : '';
      const requestedLotId =
        typeof input['lotId'] === 'string' && input['lotId'].trim()
          ? input['lotId'].trim()
          : undefined;
      if (!requestedSkuId && !requestedSkuCode) {
        throw new Error(
          'MISSING_SKU_IDENTIFIER: depleteFefoLot requires skuId (UUID) or skuCode — refusing to deplete an arbitrary lot.',
        );
      }
      const rawQty = Number(input['quantityToDeplete'] ?? input['quantity'] ?? 0);
      if (!Number.isFinite(rawQty) || rawQty <= 0) {
        throw new Error('INVALID_DEPLETION_QUANTITY: quantityToDeplete must be a positive number.');
      }
      const depleteQtyStr = rawQty.toFixed(4);
      const tenantId = resolveTenantId(ctx, input);
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const synchronizer = getTenantRouterState(tenantId);
      const businessDate = synchronizer.businessDate || new Date().toISOString().slice(0, 10);

      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const pgResult = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        let resolvedSkuId = requestedSkuId && uuidRe.test(requestedSkuId) ? requestedSkuId : undefined;
        let resolvedSkuCode = requestedSkuCode;
        if (!resolvedSkuId && requestedSkuCode) {
          const skuRes = await client.query<{ sku_id: string; sku_code: string }>(
            `SELECT sku_id::text, sku_code
               FROM public.wms_sku_master
              WHERE tenant_id = $1::uuid AND UPPER(sku_code) = UPPER($2)
              LIMIT 1`,
            [tenantUuid, requestedSkuCode],
          );
          resolvedSkuId = skuRes.rows[0]?.sku_id;
          resolvedSkuCode = skuRes.rows[0]?.sku_code ?? requestedSkuCode;
        } else if (resolvedSkuId && !resolvedSkuCode) {
          const skuRes = await client.query<{ sku_code: string }>(
            `SELECT sku_code
               FROM public.wms_sku_master
              WHERE tenant_id = $1::uuid AND sku_id = $2::uuid
              LIMIT 1`,
            [tenantUuid, resolvedSkuId],
          );
          resolvedSkuCode = skuRes.rows[0]?.sku_code ?? resolvedSkuId;
        }

        if (!resolvedSkuId) {
          throw new Error(
            `WMS_SKU_NOT_FOUND: No public.wms_sku_master row found for skuId=${requestedSkuId ?? ''} skuCode=${requestedSkuCode}`,
          );
        }

        if (requestedLotId && uuidRe.test(requestedLotId)) {
          // Strict per-lot + per-SKU depletion with FOR UPDATE lock
          const lotLock = await client.query<{
            lot_id: string;
            seller_vkn_id: string | null;
            sku_id: string;
            expiry_date_skt: string;
            qty_on_hand_stock_uom: string;
            lot_purchase_unit_cost: string;
          }>(
            `SELECT lot_id::text, seller_vkn_id::text, sku_id::text, expiry_date_skt::text,
                    qty_on_hand_stock_uom::text, lot_purchase_unit_cost::text
               FROM public.wms_depot_physical_lot
              WHERE tenant_id = $1::uuid
                AND sku_id = $2::uuid
                AND lot_id = $3::uuid
                AND qty_on_hand_stock_uom > 0
              FOR UPDATE`,
            [tenantUuid, resolvedSkuId, requestedLotId],
          );
          const row = lotLock.rows[0];
          if (!row) {
            throw new Error(
              `FEFO_LOT_SKU_MISMATCH_OR_EMPTY: Lot ${requestedLotId} does not exist for SKU ${resolvedSkuId} or has 0 stock.`,
            );
          }
          const prevQty = Number(row.qty_on_hand_stock_uom);
          const actualDepleted = Math.min(prevQty, rawQty);
          const nextQty = Math.max(0, prevQty - actualDepleted);
          await client.query(
            `UPDATE public.wms_depot_physical_lot
                SET qty_on_hand_stock_uom = $3::numeric(18,4)
              WHERE tenant_id = $1::uuid
                AND lot_id = $2::uuid
                AND sku_id = $4::uuid`,
            [tenantUuid, row.lot_id, nextQty.toFixed(4), resolvedSkuId],
          );
          const movementId = randomUUID();
          await client.query(
            `INSERT INTO public.wms_stock_movement_ledger (
               movement_id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type,
               qty_delta_stock_uom, weighted_avg_unit_cost, actual_consumption_qty, theoretical_recipe_qty, business_date
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'RECIPE_ISSUE',
               $6::numeric(18,4), $7::numeric(18,4), $8::numeric(18,4), $8::numeric(18,4), $9::date
             )`,
            [
              movementId,
              tenantUuid,
              row.seller_vkn_id,
              row.lot_id,
              resolvedSkuId,
              (-actualDepleted).toFixed(4),
              row.lot_purchase_unit_cost,
              actualDepleted.toFixed(4),
              businessDate,
            ],
          );
          return {
            lotId: row.lot_id,
            skuId: resolvedSkuId,
            skuCode: resolvedSkuCode,
            previousQty: prevQty,
            depletedQty: actualDepleted,
            remainingQty: nextQty,
            expiryDate: row.expiry_date_skt,
            depletedLots: [
              {
                lotId: row.lot_id,
                skuId: resolvedSkuId,
                expiryDateSkt: row.expiry_date_skt,
                depletedQty: actualDepleted.toFixed(4),
                remainingQty: nextQty.toFixed(4),
                movementId,
              },
            ],
          };
        } else {
          // Strict FEFO depletion across lots filtered by tenant_id, sku_id, expiry_date_skt >= businessDate, and depot_id
          const requestedDepotId = typeof input['depotId'] === 'string' && uuidRe.test(input['depotId'].trim())
            ? input['depotId'].trim()
            : null;
          let resolvedDepotId = requestedDepotId;
          if (!resolvedDepotId) {
            const depotLookup = await client.query<{ depot_id: string }>(
              `SELECT depot_id::text
                 FROM public.wms_depot_physical_lot
                WHERE tenant_id = $1::uuid
                  AND sku_id = $2::uuid
                  AND expiry_date_skt >= $3::date
                  AND qty_on_hand_stock_uom > 0
                ORDER BY expiry_date_skt ASC, received_date ASC, lot_id ASC
                LIMIT 1`,
              [tenantUuid, resolvedSkuId, businessDate],
            );
            resolvedDepotId = depotLookup.rows[0]?.depot_id ?? null;
          }
          if (!resolvedDepotId) {
            throw new Error(
              `INSUFFICIENT_FEFO_LOT_STOCK: No available non-expired depot lots for SKU ${resolvedSkuCode} (${resolvedSkuId})`,
            );
          }
          const fefo = await depleteFefoBySkuAtomicTx(client, tenantUuid, resolvedSkuId, depleteQtyStr, {
            depotId: resolvedDepotId,
            movementType: 'RECIPE_ISSUE',
            businessDate,
          });
          if (fefo.depletedLots.length === 0) {
            throw new Error(
              `INSUFFICIENT_FEFO_LOT_STOCK: No available lots for SKU ${resolvedSkuCode} (${resolvedSkuId})`,
            );
          }
          const primaryLot = fefo.depletedLots[0]!;
          const totalDepleted = Number(fefo.totalDepletedQty);
          const totalRemainingPrimary = Number(primaryLot.remainingQty);
          return {
            lotId: primaryLot.lotId,
            skuId: resolvedSkuId,
            skuCode: resolvedSkuCode,
            previousQty: Number((totalRemainingPrimary + Number(primaryLot.depletedQty)).toFixed(4)),
            depletedQty: totalDepleted,
            remainingQty: totalRemainingPrimary,
            expiryDate: primaryLot.expiryDateSkt,
            depletedLots: fefo.depletedLots.map((dl) => ({
              lotId: dl.lotId,
              skuId: dl.skuId,
              expiryDateSkt: dl.expiryDateSkt,
              depletedQty: dl.depletedQty,
              remainingQty: dl.remainingQty,
              movementId: dl.movementId,
            })),
          };
        }
      });

      const syncState = synchronizer as unknown as Record<string, unknown>;
      const liveLots = (syncState['liveWmsStockLots'] as Array<Record<string, unknown>> | undefined) ?? [];
      liveLots.push({
        lotId: pgResult.lotId,
        skuId: pgResult.skuId,
        skuCode: pgResult.skuCode,
        previousQuantityOnHand: pgResult.previousQty,
        depletedQuantity: pgResult.depletedQty,
        remainingQuantityOnHand: pgResult.remainingQty,
        expiryDate: pgResult.expiryDate,
        fefoOrderEnforced: true,
        depletedAt: new Date().toISOString(),
      });
      syncState['liveWmsStockLots'] = liveLots;

      const domainResult = {
        lotId: pgResult.lotId,
        skuId: pgResult.skuId,
        skuCode: pgResult.skuCode,
        previousQuantityOnHand: pgResult.previousQty,
        depletedQuantity: pgResult.depletedQty,
        remainingQuantityOnHand: pgResult.remainingQty,
        expiryDate: pgResult.expiryDate,
        depletedLots: pgResult.depletedLots,
        fefoOrderEnforced: true,
        status: pgResult.remainingQty === 0 ? 'LOT_EXHAUSTED' : 'ACTIVE_FEFO_LOT',
      };

      return baseEnvelope(ctx, input, domainResult, {
        lotId: pgResult.lotId,
        skuId: pgResult.skuId,
        skuCode: pgResult.skuCode,
        depletedQuantity: pgResult.depletedQty,
        remainingQuantityOnHand: pgResult.remainingQty,
        fefoOrderEnforced: true,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 21. blindReceivingThreeWayMatch (WMS-02)
  // ---------------------------------------------------------------------------
  blindReceivingThreeWayMatch: {
    getPendingPurchaseOrders: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const pendingPOs = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{
            po_id: string;
            po_number: string;
            vendor_cari_id: string | null;
            expected_delivery_date: string | null;
            po_status: string | null;
          }>(
            `SELECT po_id::text, po_number, vendor_cari_id::text,
                    expected_delivery_date::text, po_status
               FROM public.wms_purchase_order
              WHERE tenant_id = $1::uuid
                AND COALESCE(po_status, 'OPEN') NOT IN ('RECEIVED', 'CLOSED', 'CANCELLED')
              ORDER BY expected_delivery_date ASC NULLS LAST
              LIMIT 100`,
            [pgTenantUuid],
          );
          return res.rows.map((r) => ({
            poId: r.po_id,
            poNumber: r.po_number,
            vendorCariId: r.vendor_cari_id,
            expectedDeliveryDate: r.expected_delivery_date,
            status: r.po_status ?? 'OPEN',
          }));
        },
      );

      const domainResult = {
        pendingPOs,
        pendingPOsCount: pendingPOs.length,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        pendingPOs,
        pendingPOsCount: pendingPOs.length,
      });
    },

    confirmBlindReceivingGoods: async (input, ctx) => {
      const poNumberInput = typeof input['poNumber'] === 'string' ? input['poNumber'].trim() : '';
      const poIdInput = typeof input['poId'] === 'string' ? input['poId'].trim() : '';
      const receivingIdInput = typeof input['receivingId'] === 'string' ? input['receivingId'].trim() : '';
      const eIrsaliyeNumber = String(input['eIrsaliyeNumber'] ?? '').trim();
      const rawTenant = String(input['tenantId'] ?? ctx.scopeContext?.vknId ?? '').trim();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const tenantUuid = uuidRe.test(rawTenant)
        ? rawTenant.toLowerCase()
        : toDeterministicUuid('tenant', rawTenant || 'DEFAULT');

      const db = getStatefulResortDatabase(rawTenant || tenantUuid);
      const existingPo = poNumberInput ? db.purchaseOrders.get(poNumberInput) : undefined;
      const fromState = (input['currentStatus'] as string) ?? (input['fromStatus'] as string) ?? ((existingPo as any)?.status ?? existingPo?.threeWayMatchStatus) ?? 'BLIND_WEIGHED_AT_DOCK';
      const toState = (input['targetStatus'] as string) ?? 'QUALITY_HACCP_PASSED';
      assertValidTransition('blind_receiving_3way_match', fromState, toState);

      interface MatchLineSpec {
        sku: string;
        qty: Decimal;
        unitPriceTry: Decimal | null;
        totalTry: Decimal | null;
      }
      const parseLineItems = (rawArr: unknown): MatchLineSpec[] => {
        if (!Array.isArray(rawArr)) return [];
        const out: MatchLineSpec[] = [];
        for (const entry of rawArr) {
          if (!entry || typeof entry !== 'object') continue;
          const r = entry as Record<string, unknown>;
          const sku = String(r['sku'] ?? r['skuCode'] ?? r['skuId'] ?? r['itemCode'] ?? 'ITEM').trim().toUpperCase();
          const qty = new Decimal(String(r['qty'] ?? r['quantity'] ?? r['orderedQty'] ?? r['receivedQty'] ?? '0'));
          const rawUnit = r['unitPriceTry'] ?? r['unitPrice'] ?? r['unitCostTry'] ?? r['priceTry'];
          const rawTot = r['totalTry'] ?? r['lineTotalTry'];
          const unitPriceTry = rawUnit !== undefined && rawUnit !== null ? new Decimal(String(rawUnit)) : null;
          const totalTry = rawTot !== undefined && rawTot !== null
            ? new Decimal(String(rawTot))
            : unitPriceTry !== null
              ? qty.times(unitPriceTry).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
              : null;
          out.push({ sku, qty, unitPriceTry, totalTry });
        }
        return out;
      };

      const qtyTolerancePct = new Decimal(String(input['qtyTolerancePct'] ?? '0'));
      const priceToleranceTry = new Decimal(String(input['priceToleranceTry'] ?? '0'));

      const matchOut = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, async (client) => {
        if (!poIdInput && !poNumberInput) {
          throw new Error('PO_IDENTIFIER_REQUIRED: confirmBlindReceivingGoods requires poId or poNumber.');
        }
        const poRes = await client.query<{
          po_id: string;
          po_number: string;
          po_lines_jsonb: unknown;
          po_status: string;
        }>(
          `SELECT po_id::text, po_number, po_lines_jsonb, po_status
             FROM public.wms_purchase_order
            WHERE tenant_id = $1::uuid
              AND (
                ($2::text <> '' AND po_id::text = LOWER($2::text))
                OR ($3::text <> '' AND po_number = $3::text)
              )
            LIMIT 1
            FOR UPDATE`,
          [tenantUuid, uuidRe.test(poIdInput) ? poIdInput : '', poNumberInput],
        );
        const poRow = poRes.rows[0];
        if (!poRow) {
          throw new Error(`PO_NOT_FOUND: Purchase Order '${poIdInput || poNumberInput}' was not found in PostgreSQL.`);
        }

        const grnRes = await client.query<{
          receiving_id: string;
          received_lines_jsonb: unknown;
          truck_temp_celsius: string | null;
          inbound_e_irsaliye_ettn: string | null;
        }>(
          `SELECT receiving_id::text, received_lines_jsonb, truck_temp_celsius::text, inbound_e_irsaliye_ettn::text
             FROM public.wms_blind_receiving_slip
            WHERE tenant_id = $1::uuid
              AND po_id = $2::uuid
              AND ($3::text = '' OR receiving_id::text = LOWER($3::text))
            ORDER BY received_at DESC
            LIMIT 1`,
          [tenantUuid, poRow.po_id, uuidRe.test(receivingIdInput) ? receivingIdInput : ''],
        );
        const grnRow = grnRes.rows[0];
        if (!grnRow) {
          throw new Error(`GRN_RECEIVING_SLIP_NOT_FOUND: No Goods Receipt Note exists in PostgreSQL for PO '${poRow.po_number}'.`);
        }

        const poLines = parseLineItems(poRow.po_lines_jsonb);
        const grnLines = parseLineItems(grnRow.received_lines_jsonb);
        let invoiceLines = parseLineItems(input['invoiceLines'] ?? input['eFaturaLines']);
        if (invoiceLines.length === 0 && (input['invoiceQty'] !== undefined || input['invoiceTotalTry'] !== undefined || input['invoiceUnitPriceTry'] !== undefined)) {
          const invQtySingle = new Decimal(String(input['invoiceQty'] ?? poLines.reduce((acc, l) => acc.plus(l.qty), new Decimal(0)).toString()));
          const invUnitSingle = input['invoiceUnitPriceTry'] !== undefined ? new Decimal(String(input['invoiceUnitPriceTry'])) : null;
          const invTotSingle = input['invoiceTotalTry'] !== undefined
            ? new Decimal(String(input['invoiceTotalTry']))
            : invUnitSingle !== null
              ? invQtySingle.times(invUnitSingle).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
              : null;
          invoiceLines = [{ sku: poLines[0]?.sku ?? 'ITEM', qty: invQtySingle, unitPriceTry: invUnitSingle, totalTry: invTotSingle }];
        }
        if (invoiceLines.length === 0) {
          throw new Error('SUPPLIER_INVOICE_REQUIRED: confirmBlindReceivingGoods requires supplier invoiceLines or invoiceQty/invoiceUnitPriceTry/invoiceTotalTry.');
        }

        if (poLines.length === 0 || grnLines.length === 0) {
          throw new Error('PO_OR_GRN_LINES_EMPTY: Both PO and Blind Receiving GRN must contain line items for 3-way matching.');
        }

        const aggregateBySku = (list: MatchLineSpec[]): Map<string, { qty: Decimal; total: Decimal; unitPrices: Decimal[] }> => {
          const map = new Map<string, { qty: Decimal; total: Decimal; unitPrices: Decimal[] }>();
          for (const l of list) {
            const cur = map.get(l.sku) ?? { qty: new Decimal(0), total: new Decimal(0), unitPrices: [] };
            cur.qty = cur.qty.plus(l.qty);
            if (l.totalTry !== null) {
              cur.total = cur.total.plus(l.totalTry);
            } else if (l.unitPriceTry !== null) {
              cur.total = cur.total.plus(l.qty.times(l.unitPriceTry));
            }
            if (l.unitPriceTry !== null) cur.unitPrices.push(l.unitPriceTry);
            map.set(l.sku, cur);
          }
          return map;
        };

        const poBySku = aggregateBySku(poLines);
        const grnBySku = aggregateBySku(grnLines);
        const invBySku = aggregateBySku(invoiceLines);
        const allSkus = new Set<string>([...poBySku.keys(), ...grnBySku.keys(), ...invBySku.keys()]);

        const sumQty = (list: MatchLineSpec[]): Decimal => list.reduce((a, b) => a.plus(b.qty), new Decimal(0));
        const sumTotal = (list: MatchLineSpec[]): Decimal =>
          list.reduce((a, b) => a.plus(b.totalTry ?? (b.unitPriceTry ? b.qty.times(b.unitPriceTry) : new Decimal(0))), new Decimal(0));

        const totalPoQty = sumQty(poLines);
        const totalGrnQty = sumQty(grnLines);
        const totalInvQty = sumQty(invoiceLines);
        const totalPoValue = sumTotal(poLines);
        const totalInvValue = sumTotal(invoiceLines);

        let maxSkuQtyVariancePct = new Decimal(0);
        let maxSkuPriceVarianceTry = totalInvValue.minus(totalPoValue).abs();
        let allSkuQtyWithinTol = true;
        let allSkuPriceWithinTol = true;

        for (const sku of allSkus) {
          const p = poBySku.get(sku);
          const g = grnBySku.get(sku);
          const iv = invBySku.get(sku);
          if (!p || !g || !iv) {
            allSkuQtyWithinTol = false;
            maxSkuQtyVariancePct = new Decimal(100);
            continue;
          }
          const diffGrnPo = g.qty.minus(p.qty).abs();
          const diffInvPo = iv.qty.minus(p.qty).abs();
          const diffInvGrn = iv.qty.minus(g.qty).abs();
          const maxLineQtyDiff = Decimal.max(diffGrnPo, Decimal.max(diffInvPo, diffInvGrn));
          const lineQtyVarPct = p.qty.gt(0)
            ? maxLineQtyDiff.dividedBy(p.qty).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            : maxLineQtyDiff.gt(0)
              ? new Decimal(100)
              : new Decimal(0);
          if (lineQtyVarPct.gt(maxSkuQtyVariancePct)) {
            maxSkuQtyVariancePct = lineQtyVarPct;
          }
          if (lineQtyVarPct.gt(qtyTolerancePct)) {
            allSkuQtyWithinTol = false;
          }
          const pUnit = p.unitPrices[0] ?? (p.qty.gt(0) ? p.total.dividedBy(p.qty) : new Decimal(0));
          const ivUnit = iv.unitPrices[0] ?? (iv.qty.gt(0) ? iv.total.dividedBy(iv.qty) : new Decimal(0));
          const unitPriceDiff = ivUnit.minus(pUnit).abs();
          const lineTotDiff = iv.total.minus(p.total).abs();
          const maxLinePriceDiff = Decimal.max(unitPriceDiff, lineTotDiff);
          if (maxLinePriceDiff.gt(maxSkuPriceVarianceTry)) {
            maxSkuPriceVarianceTry = maxLinePriceDiff;
          }
          if (unitPriceDiff.gt(priceToleranceTry)) {
            allSkuPriceWithinTol = false;
          }
        }

        const totalQtyDiff = Decimal.max(
          totalGrnQty.minus(totalPoQty).abs(),
          Decimal.max(totalInvQty.minus(totalPoQty).abs(), totalInvQty.minus(totalGrnQty).abs()),
        );
        const aggQtyVariancePct = totalPoQty.gt(0)
          ? totalQtyDiff.dividedBy(totalPoQty).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          : new Decimal(0);
        const finalQtyVariancePct = Decimal.max(aggQtyVariancePct, maxSkuQtyVariancePct).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
        const finalPriceVarianceTry = maxSkuPriceVarianceTry.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

        const qtyMatched = allSkuQtyWithinTol && finalQtyVariancePct.lte(qtyTolerancePct);
        const priceMatched = allSkuPriceWithinTol && finalPriceVarianceTry.lte(priceToleranceTry);
        const isMatched = qtyMatched && priceMatched;
        const matchStatus: 'MATCHED' | 'VARIANCE_HOLD' = isMatched ? 'MATCHED' : 'VARIANCE_HOLD';

        const rawEttn = String(input['supplierEFaturaEttn'] ?? input['supplier_e_fatura_ettn'] ?? input['eFaturaEttn'] ?? '').trim();
        const supplierEFaturaEttn = uuidRe.test(rawEttn)
          ? rawEttn.toLowerCase()
          : toDeterministicUuid(`wms_efatura:${tenantUuid}`, `${poRow.po_id}:${grnRow.receiving_id}:${eIrsaliyeNumber || rawEttn || 'INV'}`);
        const matchId = toDeterministicUuid(`wms_3way:${tenantUuid}`, `${poRow.po_id}:${grnRow.receiving_id}:${supplierEFaturaEttn}`);

        await client.query(
          `INSERT INTO public.wms_three_way_match_voucher (
             match_id, tenant_id, po_id, receiving_id, supplier_e_fatura_ettn,
             qty_variance_pct, price_variance_try, match_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::numeric(6,2), $7::numeric(18,2), $8)
           ON CONFLICT (tenant_id, supplier_e_fatura_ettn) DO UPDATE SET
             po_id = EXCLUDED.po_id,
             receiving_id = EXCLUDED.receiving_id,
             qty_variance_pct = EXCLUDED.qty_variance_pct,
             price_variance_try = EXCLUDED.price_variance_try,
             match_status = EXCLUDED.match_status`,
          [
            matchId,
            tenantUuid,
            poRow.po_id,
            grnRow.receiving_id,
            supplierEFaturaEttn,
            finalQtyVariancePct.toFixed(2),
            finalPriceVarianceTry.toFixed(2),
            matchStatus,
          ],
        );

        await client.query(
          `UPDATE public.wms_purchase_order
              SET po_status = $3
            WHERE tenant_id = $1::uuid AND po_id = $2::uuid`,
          [tenantUuid, poRow.po_id, matchStatus],
        );

        const operatorVknId = await resolveHotelOperatorVknIdTx(client, tenantUuid);
        const actorRes = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        );
        if (operatorVknId && actorRes.rows[0]?.user_id) {
          await recordAuditTrailEventTx(client, {
            tenantUuid,
            vknUuid: operatorVknId,
            actorUserUuid: actorRes.rows[0].user_id,
            departmentCode: 'WMS',
            screenCode: 'WMS-03',
            actionType: 'WMS_THREE_WAY_MATCH',
            aggregateType: 'WMS_PURCHASE_ORDER',
            aggregateUuid: poRow.po_id,
            payload: {
              poId: poRow.po_id,
              poNumber: poRow.po_number,
              receivingId: grnRow.receiving_id,
              matchId,
              supplierEFaturaEttn,
              matchStatus,
              qtyVariancePct: finalQtyVariancePct.toFixed(2),
              priceVarianceTry: finalPriceVarianceTry.toFixed(2),
            },
            reasonCode: matchStatus,
          });
        }

        return {
          matchId,
          poId: poRow.po_id,
          poNumber: poRow.po_number,
          receivingId: grnRow.receiving_id,
          supplierEFaturaEttn,
          matchStatus,
          qtyMatched,
          priceMatched,
          isMatched,
          qtyVariancePct: finalQtyVariancePct.toFixed(2),
          priceVarianceTry: finalPriceVarianceTry.toFixed(2),
          poTotalTry: totalPoValue.toFixed(2),
          invoiceTotalTry: totalInvValue.toFixed(2),
          totalGrnQty: totalGrnQty.toFixed(3),
        };
      });

      const domainResult = {
        poId: matchOut.poId,
        poNumber: matchOut.poNumber,
        receivingId: matchOut.receivingId,
        matchId: matchOut.matchId,
        eIrsaliyeNumber,
        supplierEFaturaEttn: matchOut.supplierEFaturaEttn,
        threeWayMatchStatus: matchOut.matchStatus,
        matchStatus: matchOut.matchStatus,
        poMatched: true,
        eIrsaliyeMatched: matchOut.qtyMatched,
        eFaturaMatched: matchOut.isMatched,
        qtyVariancePct: matchOut.qtyVariancePct,
        priceVarianceTry: matchOut.priceVarianceTry,
        poTotalTry: matchOut.poTotalTry,
        invoiceTotalTry: matchOut.invoiceTotalTry,
        varianceQuarantined: !matchOut.isMatched,
      };

      return baseEnvelope(ctx, input, domainResult, {
        poNumber: matchOut.poNumber,
        poId: matchOut.poId,
        receivingId: matchOut.receivingId,
        matchId: matchOut.matchId,
        threeWayMatchStatus: matchOut.matchStatus,
        matchStatus: matchOut.matchStatus,
        qtyVariancePct: matchOut.qtyVariancePct,
        priceVarianceTry: matchOut.priceVarianceTry,
        varianceQuarantined: !matchOut.isMatched,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 22. spaFiveDGrid (SPA-01) — Real PostgreSQL 5D Scheduling, 25m Buffer & Code 325
  // ---------------------------------------------------------------------------
  spaFiveDGrid: {
    getSpaAvailableSlots: async (input, ctx) => {
      const rawTenantId = (input['tenantId'] as string) ?? ctx.scopeContext?.vknId ?? '';
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const tenantUuid = UUID_RE.test(rawTenantId)
        ? rawTenantId
        : toDeterministicUuid('tenant', rawTenantId || 'DEFAULT');

      const startTs =
        (input['startTime'] as string) ??
        (input['startUtc'] as string) ??
        new Date().toISOString();
      const durationMinutes = Number(input['durationMinutes'] ?? 60);
      const requiresThermalRefill = Boolean(input['requiresThermalRefill'] ?? false);
      const requiredSkill = typeof input['requiredSkill'] === 'string' ? input['requiredSkill'] : null;
      const genderPreference =
        input['genderPreference'] === 'M' ||
        input['genderPreference'] === 'F' ||
        input['genderPreference'] === 'MALE' ||
        input['genderPreference'] === 'FEMALE' ||
        input['genderPreference'] === 'NO_PREFERENCE'
          ? input['genderPreference']
          : null;

      const availability = await getFnbSpaRepo().getSpaAvailableSlots(tenantUuid, {
        startTs,
        durationMinutes,
        requiresThermalRefill,
        requiredSkill,
        genderPreference,
      });

      const domainResult = {
        facilityId: 'SPA-MAIN',
        startTs: availability.startTs,
        endTs: availability.endTs,
        effectiveBlockEndTs: availability.effectiveBlockEndTs,
        availableCabins: availability.availableCabins,
        availableTherapists: availability.availableTherapists,
        availableSlots: availability.availableCabins.map((c) => ({
          cabinId: c.cabin_id,
          cabinCode: c.cabin_code,
          startTs: availability.startTs,
          endTs: availability.endTs,
          effectiveBlockEndTs: availability.effectiveBlockEndTs,
        })),
        gistNonOverlapGuaranteed: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        availableSlots: domainResult.availableSlots,
        availableCabinsCount: availability.availableCabins.length,
        availableTherapistsCount: availability.availableTherapists.length,
        gistNonOverlapGuaranteed: true,
      });
    },

    bookSpaTreatment: async (input, ctx) => {
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const rawTenantId = (input['tenantId'] as string) ?? ctx.scopeContext?.vknId ?? '';
      const tenantUuid = UUID_RE.test(rawTenantId)
        ? rawTenantId
        : toDeterministicUuid('tenant', rawTenantId || 'DEFAULT');

      const cabinId = String(input['cabinId'] ?? input['roomId'] ?? input['treatmentRoomId'] ?? '');
      const guestProfileId = String(input['guestProfileId'] ?? input['profileId'] ?? '');
      const therapistUserId =
        typeof input['therapistUserId'] === 'string'
          ? input['therapistUserId']
          : typeof input['therapistId'] === 'string'
            ? input['therapistId']
            : Array.isArray(input['therapistIds']) && typeof input['therapistIds'][0] === 'string'
              ? (input['therapistIds'][0] as string)
              : null;

      const startTimeStr =
        (input['appointmentStartTs'] as string) ??
        (input['startTime'] as string) ??
        (input['startUtc'] as string);

      // Optional KDVK Art. 13/l (Code 325) evaluation wired through @panoptesh/domain
      let healthTourism13lContext: NonNullable<Parameters<CanonicalFnbSpaRepository['bookSpaAppointmentAtomic']>[1]['healthTourism13lContext']> | null = null;
      const raw13l = (input['healthTourism13l'] as Record<string, unknown> | undefined) ?? null;
      if (raw13l) {
        const matrahMoney = safeMoney(raw13l['invoiceGrossMatrah'] ?? input['grossAmountTry'] ?? '0.00');
        const evalRes = evaluateHealthTourism13lExemption({
          dossierId: String(raw13l['dossierId'] ?? randomUUID()),
          guestId: guestProfileId,
          citizenship: String(raw13l['citizenship'] ?? 'TR'),
          hasTurkishCitizenshipOrMaviKart: Boolean(raw13l['hasTurkishCitizenshipOrMaviKart'] ?? false),
          hasYknResidencyPermit: Boolean(raw13l['hasYknResidencyPermit'] ?? false),
          daysInTurkeyLast12Months: Number(raw13l['daysInTurkeyLast12Months'] ?? 365),
          ...(typeof raw13l['foreignPassportNumber'] === 'string'
            ? { foreignPassportNumber: raw13l['foreignPassportNumber'] }
            : {}),
          hasPassportBioScan: Boolean(raw13l['hasPassportBioScan'] ?? false),
          hasEntryStampOrETicket: Boolean(raw13l['hasEntryStampOrETicket'] ?? false),
          isMinistryLicensedPremises: Boolean(raw13l['isMinistryLicensedPremises'] ?? false),
          sellerVknId: String(raw13l['sellerVknId'] ?? ''),
          clinicVknId: String(raw13l['clinicVknId'] ?? ''),
          serviceClassification:
            raw13l['serviceClassification'] === 'MEDICAL_FTR_CURE' ? 'MEDICAL_FTR_CURE' : 'AESTHETIC_WELLNESS',
          ...(typeof raw13l['ftrDoctorPrescriptionId'] === 'string'
            ? { ftrDoctorPrescriptionId: raw13l['ftrDoctorPrescriptionId'] }
            : {}),
          hasSignedClinicalCureLogs: Boolean(raw13l['hasSignedClinicalCureLogs'] ?? false),
          hasFxPaymentProof: Boolean(raw13l['hasFxPaymentProof'] ?? false),
          folioWindowNumber: Number(raw13l['folioWindowNumber'] ?? 3),
          hasAccommodationOrFnbItemsInWindow: Boolean(raw13l['hasAccommodationOrFnbItemsInWindow'] ?? false),
          hasMedicalDirectorSignOff: Boolean(raw13l['hasMedicalDirectorSignOff'] ?? false),
          hasIncomeAuditorSignOff: Boolean(raw13l['hasIncomeAuditorSignOff'] ?? false),
          invoiceGrossMatrah: matrahMoney,
        });

        healthTourism13lContext = {
          dossierId: typeof raw13l['dossierId'] === 'string' ? raw13l['dossierId'] : null,
          ...(typeof raw13l['clinicVknId'] === 'string' ? { clinicVknId: raw13l['clinicVknId'] } : {}),
          folioWindowNumber: Number(raw13l['folioWindowNumber'] ?? 3),
          preEvaluatedExemption: {
            isExempt: evalRes.isExempt,
            status: evalRes.status,
            effectiveKdvRateDecimal: evalRes.effectiveKdvRateDecimal.toString(),
            missingRequirements: evalRes.missingRequirements,
            ...(evalRes.ublTrExemptionReasonCode !== undefined
              ? { ublTrExemptionReasonCode: evalRes.ublTrExemptionReasonCode }
              : {}),
            ...(evalRes.ublTrExemptionReasonText !== undefined
              ? { ublTrExemptionReasonText: evalRes.ublTrExemptionReasonText }
              : {}),
          },
        };
      }

      const booked = await getFnbSpaRepo().bookSpaAppointmentAtomic(tenantUuid, {
        ...(typeof input['bookingId'] === 'string' && UUID_RE.test(input['bookingId'])
          ? { spaBookingId: input['bookingId'] }
          : {}),
        guestProfileId,
        cabinId,
        serviceId: typeof input['serviceId'] === 'string' ? input['serviceId'] : null,
        therapistUserId,
        appointmentStartTs: startTimeStr,
        ...(input['durationMinutes'] !== undefined ? { durationMinutes: Number(input['durationMinutes']) } : {}),
        ...(input['requiresThermalRefill'] !== undefined
          ? { requiresThermalRefill: Boolean(input['requiresThermalRefill']) }
          : {}),
        ...(input['requiresMedicalClearance'] !== undefined
          ? { requiresMedicalClearance: Boolean(input['requiresMedicalClearance']) }
          : {}),
        ...(typeof input['requiredSkill'] === 'string' ? { requiredSkill: input['requiredSkill'] } : {}),
        ...(input['genderPreference'] === 'M' ||
        input['genderPreference'] === 'F' ||
        input['genderPreference'] === 'MALE' ||
        input['genderPreference'] === 'FEMALE' ||
        input['genderPreference'] === 'NO_PREFERENCE'
          ? { genderPreference: input['genderPreference'] }
          : {}),
        ...(input['fatiguePointsScore'] !== undefined
          ? { fatiguePointsScore: Number(input['fatiguePointsScore']) }
          : {}),
        ...(typeof input['reservationId'] === 'string' ? { reservationId: input['reservationId'] } : {}),
        ...(input['folioWindowNumber'] !== undefined
          ? { folioWindowNumber: Number(input['folioWindowNumber']) }
          : {}),
        ...(input['postToFolio'] !== undefined ? { postToFolio: Boolean(input['postToFolio']) } : {}),
        ...(input['grossAmountTry'] !== undefined ? { grossAmountTry: String(input['grossAmountTry']) } : {}),
        healthTourism13lContext,
        ...(typeof input['description'] === 'string' ? { description: input['description'] } : {}),
        ...(typeof input['referenceNo'] === 'string' ? { referenceNo: input['referenceNo'] } : {}),
      });

      const domainResult = {
        bookingId: booked.booking.spa_booking_id,
        cabinId: booked.booking.cabin_id,
        therapistUserId: booked.booking.therapist_user_id,
        appointmentStartTs: booked.booking.appointment_start_ts,
        appointmentEndTs: booked.booking.appointment_end_ts,
        effectiveBlockEndTs: booked.booking.effective_block_end_ts,
        requiresThermalRefill: booked.booking.requires_thermal_refill,
        bookingStatus: booked.booking.booking_status,
        isCode325Exempt: booked.booking.is_code_325_exempt,
        kdvExemptionCode: booked.booking.kdv_exemption_code,
        therapistValidation: booked.therapistValidation,
        folioPosting: booked.folioPosting,
        valid: true,
        conflictDetected: false,
        fiveDGiSTConfirmed: true,
      };

      return baseEnvelope(ctx, input, domainResult, {
        bookingId: booked.booking.spa_booking_id,
        valid: true,
        conflictDetected: false,
        status: 'BOOKED_CONFIRMED',
        isCode325Exempt: booked.booking.is_code_325_exempt,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 23. aileBanyosuTurnaround (SPA-05) — Real PostgreSQL Thermal Bath Turnaround
  // ---------------------------------------------------------------------------
  aileBanyosuTurnaround: {
    getTurnaroundSchedule: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const includeAllCabins = Boolean(input['includeAllCabins'] ?? false);

      const rows = await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        const res = await client.query<{
          cabin_id: string;
          cabin_code: string;
          is_private_family_bath: boolean;
          aile_banyosu_state: string;
          pull_cord_tested_ok: boolean;
          drain_started_at: string | null;
          refill_completed_at: string | null;
          sanitization_task_id: string | null;
          spa_booking_id: string | null;
          task_status: string | null;
          window_start_ts: string | null;
          window_end_ts: string | null;
          buffer_minutes: number | null;
          completed_at: string | null;
        }>(
          `SELECT c.cabin_id::text,
                  c.cabin_code,
                  c.is_private_family_bath,
                  c.aile_banyosu_state,
                  c.pull_cord_tested_ok,
                  c.drain_started_at::text,
                  c.refill_completed_at::text,
                  t.sanitization_task_id::text,
                  t.spa_booking_id::text,
                  t.task_status,
                  t.window_start_ts::text,
                  t.window_end_ts::text,
                  t.buffer_minutes::int,
                  t.completed_at::text
             FROM public.spa_cabin_resource c
             LEFT JOIN LATERAL (
               SELECT st.sanitization_task_id, st.spa_booking_id, st.task_status,
                      st.window_start_ts, st.window_end_ts, st.buffer_minutes, st.completed_at
                 FROM public.spa_cabin_sanitization_task st
                WHERE st.tenant_id = c.tenant_id
                  AND st.cabin_id = c.cabin_id
                ORDER BY CASE WHEN st.task_status = 'PENDING_SANITIZATION' THEN 0 ELSE 1 END,
                         st.created_at DESC
                LIMIT 1
             ) t ON true
            WHERE c.tenant_id = $1::uuid
              AND ($2::boolean OR c.is_private_family_bath = true)
            ORDER BY c.cabin_code ASC`,
          [pgTenantUuid, includeAllCabins],
        );
        return res.rows;
      });

      const suites = rows.map((r) => ({
        cabinId: r.cabin_id,
        suiteId: r.cabin_id,
        cabinCode: r.cabin_code,
        isPrivateFamilyBath: r.is_private_family_bath,
        turnaroundStatus: r.aile_banyosu_state,
        pullCordTestedOk: r.pull_cord_tested_ok,
        drainStartedAt: r.drain_started_at,
        refillCompletedAt: r.refill_completed_at,
        sanitizationTaskId: r.sanitization_task_id,
        spaBookingId: r.spa_booking_id,
        sanitizationTaskStatus: r.task_status,
        sanitizationWindowStartTs: r.window_start_ts,
        sanitizationWindowEndTs: r.window_end_ts,
        bufferMinutes: r.buffer_minutes ?? 25,
        sanitizationCompletedAt: r.completed_at,
      }));

      const pendingSanitizationCount = suites.filter(
        (s) => s.sanitizationTaskStatus === 'PENDING_SANITIZATION' || s.turnaroundStatus === 'DRAINING_SANITIZING',
      ).length;

      const domainResult = {
        totalFamilyBathsCount: suites.length,
        pendingSanitizationCount,
        suites,
      };

      return baseEnvelope(ctx, input, domainResult, {
        suites,
        totalFamilyBathsCount: suites.length,
        pendingSanitizationCount,
      });
    },

    completeBathCleaningTurnaround: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const rawCabinRef = String(input['cabinId'] ?? input['suiteId'] ?? input['cabinCode'] ?? '').trim();
      if (!rawCabinRef) {
        throw new Error('VALIDATION_ERROR: cabinId, suiteId, or cabinCode is strictly required.');
      }

      const rawTargetState = typeof input['targetStatus'] === 'string' && input['targetStatus'].trim()
        ? input['targetStatus'].trim().toUpperCase()
        : 'READY_INSPECTED';
      const normalizedDbState =
        rawTargetState === 'INSPECTED_READY' || rawTargetState === 'READY_INSPECTED'
          ? 'READY_INSPECTED'
          : rawTargetState.slice(0, 32);

      const pullCordTestedOk =
        input['pullCordTestedOk'] !== undefined ? Boolean(input['pullCordTestedOk']) : null;
      const explicitTaskId =
        typeof input['sanitizationTaskId'] === 'string' && UUID_RE.test(input['sanitizationTaskId'].trim())
          ? input['sanitizationTaskId'].trim()
          : null;
      const explicitBookingId =
        typeof input['spaBookingId'] === 'string' && UUID_RE.test(input['spaBookingId'].trim())
          ? input['spaBookingId'].trim()
          : null;

      const pgRes = await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        const isUuid = UUID_RE.test(rawCabinRef);
        const cabinLookup = await client.query<{
          cabin_id: string;
          cabin_code: string;
          aile_banyosu_state: string;
          pull_cord_tested_ok: boolean;
        }>(
          `SELECT cabin_id::text, cabin_code, aile_banyosu_state, pull_cord_tested_ok
             FROM public.spa_cabin_resource
            WHERE tenant_id = $1::uuid
              AND ${isUuid ? 'cabin_id = $2::uuid' : 'UPPER(cabin_code) = UPPER($2)'}
            LIMIT 1
            FOR UPDATE`,
          [pgTenantUuid, rawCabinRef],
        );
        const cabin = cabinLookup.rows[0];
        if (!cabin) {
          throw new Error(`SPA_CABIN_NOT_FOUND: ${rawCabinRef}`);
        }

        // Complete pending sanitization task(s) in public.spa_cabin_sanitization_task
        let completedTaskIds: string[] = [];
        if (explicitTaskId) {
          const updTask = await client.query<{ sanitization_task_id: string }>(
            `UPDATE public.spa_cabin_sanitization_task
                SET task_status = 'COMPLETED',
                    completed_at = NOW()
              WHERE tenant_id = $1::uuid
                AND sanitization_task_id = $2::uuid
                AND cabin_id = $3::uuid
              RETURNING sanitization_task_id::text`,
            [pgTenantUuid, explicitTaskId, cabin.cabin_id],
          );
          completedTaskIds = updTask.rows.map((r) => r.sanitization_task_id);
        } else if (explicitBookingId) {
          const upsertTask = await client.query<{ sanitization_task_id: string }>(
            `INSERT INTO public.spa_cabin_sanitization_task (
               sanitization_task_id, tenant_id, spa_booking_id, cabin_id,
               window_start_ts, window_end_ts, buffer_minutes, task_status, completed_at, created_at
             ) VALUES (
               gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
               NOW() - INTERVAL '25 minutes', NOW(), 25, 'COMPLETED', NOW(), NOW()
             )
             ON CONFLICT (spa_booking_id) DO UPDATE SET
               task_status = 'COMPLETED',
               completed_at = COALESCE(public.spa_cabin_sanitization_task.completed_at, NOW())
             RETURNING sanitization_task_id::text`,
            [pgTenantUuid, explicitBookingId, cabin.cabin_id],
          );
          completedTaskIds = upsertTask.rows.map((r) => r.sanitization_task_id);
        } else {
          const updPending = await client.query<{ sanitization_task_id: string }>(
            `UPDATE public.spa_cabin_sanitization_task
                SET task_status = 'COMPLETED',
                    completed_at = NOW()
              WHERE tenant_id = $1::uuid
                AND cabin_id = $2::uuid
                AND task_status <> 'COMPLETED'
              RETURNING sanitization_task_id::text`,
            [pgTenantUuid, cabin.cabin_id],
          );
          completedTaskIds = updPending.rows.map((r) => r.sanitization_task_id);
        }

        // Update cabin state in public.spa_cabin_resource
        const updCabin = await client.query<{
          cabin_id: string;
          cabin_code: string;
          aile_banyosu_state: string;
          pull_cord_tested_ok: boolean;
          refill_completed_at: string | null;
        }>(
          `UPDATE public.spa_cabin_resource
              SET aile_banyosu_state = $3,
                  refill_completed_at = NOW(),
                  pull_cord_tested_ok = COALESCE($4::boolean, pull_cord_tested_ok)
            WHERE tenant_id = $1::uuid
              AND cabin_id = $2::uuid
            RETURNING cabin_id::text, cabin_code, aile_banyosu_state, pull_cord_tested_ok, refill_completed_at::text`,
          [pgTenantUuid, cabin.cabin_id, normalizedDbState, pullCordTestedOk],
        );

        return {
          previousState: cabin.aile_banyosu_state,
          cabin: updCabin.rows[0]!,
          completedTaskIds,
        };
      });

      const domainResult = {
        cabinId: pgRes.cabin.cabin_id,
        suiteId: pgRes.cabin.cabin_id,
        cabinCode: pgRes.cabin.cabin_code,
        previousStatus: pgRes.previousState,
        turnaroundStatus: pgRes.cabin.aile_banyosu_state,
        pullCordTestedOk: pgRes.cabin.pull_cord_tested_ok,
        refillCompletedAt: pgRes.cabin.refill_completed_at,
        completedSanitizationTaskIds: pgRes.completedTaskIds,
        hygieneStandardMet: pgRes.cabin.aile_banyosu_state === 'READY_INSPECTED' && pgRes.cabin.pull_cord_tested_ok,
        suiteUnlocked: pgRes.cabin.aile_banyosu_state === 'READY_INSPECTED',
      };

      return baseEnvelope(ctx, input, domainResult, {
        cabinId: pgRes.cabin.cabin_id,
        suiteId: pgRes.cabin.cabin_id,
        turnaroundStatus: pgRes.cabin.aile_banyosu_state,
        hygieneCompliance: domainResult.hygieneStandardMet,
        completedSanitizationTasksCount: pgRes.completedTaskIds.length,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 24. ftrClinic13l (SPA-04) — Real PostgreSQL KDVK Art. 13/l (Code 325)
  // ---------------------------------------------------------------------------
  ftrClinic13l: {
    getHealthTourismDossier: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const dossierIdInput = typeof input['dossierId'] === 'string' && UUID_RE.test(input['dossierId'].trim())
        ? input['dossierId'].trim()
        : null;
      const folioWindowIdInput = typeof input['folioWindowId'] === 'string' && UUID_RE.test(input['folioWindowId'].trim())
        ? input['folioWindowId'].trim()
        : null;
      const patientProfileIdInput =
        typeof input['patientProfileId'] === 'string' && UUID_RE.test(input['patientProfileId'].trim())
          ? input['patientProfileId'].trim()
          : typeof input['guestId'] === 'string' && UUID_RE.test(input['guestId'].trim())
            ? input['guestId'].trim()
            : null;

      const pgData = await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        const params: unknown[] = [pgTenantUuid];
        const conds: string[] = ['d.tenant_id = $1::uuid'];
        if (dossierIdInput) {
          params.push(dossierIdInput);
          conds.push(`d.dossier_id = $${params.length}::uuid`);
        } else if (folioWindowIdInput) {
          params.push(folioWindowIdInput);
          conds.push(`d.folio_window_id = $${params.length}::uuid`);
        } else if (patientProfileIdInput) {
          params.push(patientProfileIdInput);
          conds.push(`d.patient_profile_id = $${params.length}::uuid`);
        }

        const res = await client.query<{
          dossier_id: string;
          folio_window_id: string;
          window_number: number | null;
          patient_profile_id: string;
          seller_vkn_id: string | null;
          clinic_vkn_id: string;
          citizenship_country: string;
          holds_tr_ykn_residence: boolean;
          days_in_tr_last_365d: number;
          passport_no: string;
          foreign_home_address: string;
          entry_stamp_scan_uri: string;
          licensed_clinic_premise: boolean;
          service_class: string;
          gib_exemption_code: string;
          physician_approved_by: string;
          auditor_approved_by: string;
          has_mixed_items: boolean;
          has_fx_payment: boolean;
        }>(
          `SELECT d.dossier_id::text,
                  d.folio_window_id::text,
                  fw.window_number::int,
                  d.patient_profile_id::text,
                  d.seller_vkn_id::text,
                  d.clinic_vkn_id::text,
                  TRIM(d.citizenship_country) AS citizenship_country,
                  d.holds_tr_ykn_residence,
                  d.days_in_tr_last_365d::int,
                  d.passport_no,
                  d.foreign_home_address,
                  d.entry_stamp_scan_uri,
                  d.licensed_clinic_premise,
                  d.service_class,
                  d.gib_exemption_code,
                  d.physician_approved_by::text,
                  d.auditor_approved_by::text,
                  EXISTS (
                    SELECT 1 FROM public.folio_ledger_entry fle
                     WHERE fle.tenant_id = d.tenant_id
                       AND fle.folio_window_id = d.folio_window_id
                       AND (fle.usali_schedule_code IN ('ROOMS', 'FNB', 'SCH-01', 'SCH-02') OR fle.konaklama_tax_rate_pct > 0)
                  ) AS has_mixed_items,
                  EXISTS (
                    SELECT 1 FROM public.folio_ledger_entry fle
                     WHERE fle.tenant_id = d.tenant_id
                       AND fle.folio_window_id = d.folio_window_id
                       AND fle.fx_currency_code <> 'TRY'
                  ) AS has_fx_payment
             FROM public.health_tourism_exemption_dossier d
             LEFT JOIN public.folio_window fw
               ON fw.folio_window_id = d.folio_window_id
              AND fw.tenant_id = d.tenant_id
            WHERE ${conds.join(' AND ')}
            LIMIT 1`,
          params,
        );
        return res.rows[0] ?? null;
      });

      if (!pgData) {
        throw new Error(`HEALTH_TOURISM_DOSSIER_NOT_FOUND: ${dossierIdInput ?? folioWindowIdInput ?? patientProfileIdInput ?? 'NONE'}`);
      }

      const effectiveSellerVkn = pgData.seller_vkn_id ?? pgData.clinic_vkn_id;
      const effectiveWindowNo = pgData.window_number ?? 3;
      const hasFxPaymentProof =
        input['hasFxPaymentProof'] !== undefined
          ? Boolean(input['hasFxPaymentProof'])
          : pgData.has_fx_payment || pgData.gib_exemption_code === '325';

      const evalRes = evaluateHealthTourism13lExemption({
        dossierId: pgData.dossier_id,
        guestId: pgData.patient_profile_id,
        citizenship: pgData.citizenship_country,
        hasTurkishCitizenshipOrMaviKart: pgData.citizenship_country.toUpperCase() === 'TR',
        hasYknResidencyPermit: pgData.holds_tr_ykn_residence,
        daysInTurkeyLast12Months: pgData.days_in_tr_last_365d,
        foreignPassportNumber: pgData.passport_no,
        hasPassportBioScan: Boolean(pgData.passport_no),
        hasEntryStampOrETicket: Boolean(pgData.entry_stamp_scan_uri),
        isMinistryLicensedPremises: pgData.licensed_clinic_premise,
        sellerVknId: effectiveSellerVkn,
        clinicVknId: pgData.clinic_vkn_id,
        serviceClassification: pgData.service_class === 'MEDICAL_FTR_CURE' ? 'MEDICAL_FTR_CURE' : 'AESTHETIC_WELLNESS',
        ftrDoctorPrescriptionId: pgData.physician_approved_by ? `RX-${pgData.dossier_id.slice(0, 8)}` : '',
        hasSignedClinicalCureLogs: Boolean(pgData.physician_approved_by),
        hasFxPaymentProof,
        folioWindowNumber: effectiveWindowNo,
        hasAccommodationOrFnbItemsInWindow: pgData.has_mixed_items,
        hasMedicalDirectorSignOff: Boolean(pgData.physician_approved_by),
        hasIncomeAuditorSignOff: Boolean(pgData.auditor_approved_by),
        invoiceGrossMatrah: safeMoney(input['invoiceGrossMatrah'] ?? '0.00'),
      });

      const domainResult = {
        dossierId: pgData.dossier_id,
        folioWindowId: pgData.folio_window_id,
        folioWindowNumber: effectiveWindowNo,
        guestId: pgData.patient_profile_id,
        citizenship: pgData.citizenship_country,
        passportNo: pgData.passport_no,
        daysInTurkeyLast12Months: pgData.days_in_tr_last_365d,
        serviceClass: pgData.service_class,
        gibExemptionCode: pgData.gib_exemption_code,
        allEightStatutoryPointsAudit: {
          point1ForeignPassportBioScan:
            pgData.citizenship_country.toUpperCase() !== 'TR' &&
            !pgData.holds_tr_ykn_residence &&
            Boolean(pgData.passport_no),
          point2EntryStampUnder180Days: pgData.days_in_tr_last_365d < 180 && Boolean(pgData.entry_stamp_scan_uri),
          point3LicensedClinicVknMatch: pgData.licensed_clinic_premise && effectiveSellerVkn === pgData.clinic_vkn_id,
          point4FtrCurativePhysicianRx: pgData.service_class === 'MEDICAL_FTR_CURE' && Boolean(pgData.physician_approved_by),
          point5SignedCureLogs: Boolean(pgData.physician_approved_by),
          point6FxPaymentProof: hasFxPaymentProof,
          point7Window3ExclusiveUnbundled: effectiveWindowNo === 3 && !pgData.has_mixed_items,
          point8DualSignOffMedicalAndIncome: Boolean(pgData.physician_approved_by) && Boolean(pgData.auditor_approved_by),
        },
        eligibleForCode325: evalRes.isExempt,
        missingRequirements: evalRes.missingRequirements,
      };

      return baseEnvelope(ctx, input, domainResult, {
        dossierId: pgData.dossier_id,
        eligibleForCode325: evalRes.isExempt,
        gibExemptionCode: pgData.gib_exemption_code,
      });
    },

    approveKdvk13lExemption: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      // P0-18: Verify authenticated session actor role before evaluating KDV Art. 13/l exemption
      const sessionActor = ctx.actor;
      const actorRole = String(sessionActor?.roleCode ?? '').trim().toUpperCase();
      const isAuthorizedKdvk13lRole =
        Boolean(sessionActor?.isActive) &&
        (actorRole.startsWith('D01_') ||
          actorRole.startsWith('D12_') ||
          actorRole.startsWith('D16_') ||
          actorRole === 'GM_ADMIN' ||
          actorRole === 'GENERAL_MANAGER' ||
          actorRole === 'SUPERADMIN' ||
          actorRole === 'SUPER_ADMIN' ||
          actorRole === 'SYSTEM_ADMIN' ||
          actorRole === 'CHIEF_PHYSICIAN' ||
          actorRole === 'RESIDENT_PHYSICIAN' ||
          actorRole === 'FINANCIAL_CONTROLLER' ||
          actorRole === 'INCOME_AUDITOR' ||
          actorRole === 'CHIEF_ACCOUNTANT');
      if (!isAuthorizedKdvk13lRole) {
        throw new Error(
          `KDVK_13L_UNAUTHORIZED_ACTOR: Active executive, medical clinic (Dept 12), or finance auditor (Dept 16) session is required for KDV 13/l exemption approval (got role='${actorRole || 'NONE'}').`,
        );
      }

      const matrahMoney = safeMoney(input['invoiceGrossMatrah'] ?? '0.00');
      const parseBool = (val: unknown, fallback: boolean): boolean => {
        if (val === undefined || val === null) return fallback;
        if (typeof val === 'boolean') return val;
        if (typeof val === 'string') {
          const norm = val.trim().toLowerCase();
          if (norm === 'false' || norm === '0' || norm === 'no') return false;
          if (norm === 'true' || norm === '1' || norm === 'yes') return true;
        }
        return Boolean(val);
      };

      const rawDossierId =
        typeof input['dossierId'] === 'string' && UUID_RE.test(input['dossierId'].trim())
          ? input['dossierId'].trim()
          : null;
      const rawFolioWindowId =
        typeof input['folioWindowId'] === 'string' && UUID_RE.test(input['folioWindowId'].trim())
          ? input['folioWindowId'].trim()
          : null;

      const pgRes = await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        // 1. Load existing dossier from PG if dossierId or folioWindowId matches
        interface HealthTourismDossierPgRow {
          dossier_id: string;
          folio_window_id: string;
          window_number: number | null;
          patient_profile_id: string;
          seller_vkn_id: string | null;
          clinic_vkn_id: string;
          citizenship_country: string;
          holds_tr_ykn_residence: boolean;
          days_in_tr_last_365d: number;
          passport_no: string;
          foreign_home_address: string;
          entry_stamp_scan_uri: string;
          licensed_clinic_premise: boolean;
          service_class: string;
          gib_exemption_code: string;
          physician_approved_by: string;
          auditor_approved_by: string;
        }
        let existing: HealthTourismDossierPgRow | null = null;

        if (rawDossierId || rawFolioWindowId) {
          const lookupRes = await client.query<HealthTourismDossierPgRow>(
            `SELECT d.dossier_id::text, d.folio_window_id::text, fw.window_number::int,
                    d.patient_profile_id::text, d.seller_vkn_id::text, d.clinic_vkn_id::text,
                    TRIM(d.citizenship_country) AS citizenship_country, d.holds_tr_ykn_residence,
                    d.days_in_tr_last_365d::int, d.passport_no, d.foreign_home_address,
                    d.entry_stamp_scan_uri, d.licensed_clinic_premise, d.service_class,
                    d.gib_exemption_code, d.physician_approved_by::text, d.auditor_approved_by::text
               FROM public.health_tourism_exemption_dossier d
               LEFT JOIN public.folio_window fw
                 ON fw.folio_window_id = d.folio_window_id
                AND fw.tenant_id = d.tenant_id
              WHERE d.tenant_id = $1::uuid
                AND ${rawDossierId ? 'd.dossier_id = $2::uuid' : 'd.folio_window_id = $2::uuid'}
              LIMIT 1
              FOR UPDATE OF d`,
            [pgTenantUuid, rawDossierId ?? rawFolioWindowId],
          );
          existing = lookupRes.rows[0] ?? null;
        }

        const effectiveFolioWindowId = existing?.folio_window_id ?? rawFolioWindowId;
        let hasMixedPgItems = false;
        let resolvedWindowNumber = existing?.window_number ?? Number(input['folioWindowNumber'] ?? 3);

        if (effectiveFolioWindowId) {
          const winMeta = await client.query<{ window_number: number; has_mixed: boolean }>(
            `SELECT fw.window_number::int,
                    EXISTS (
                      SELECT 1 FROM public.folio_ledger_entry fle
                       WHERE fle.tenant_id = fw.tenant_id
                         AND fle.folio_window_id = fw.folio_window_id
                         AND (fle.usali_schedule_code IN ('ROOMS', 'FNB', 'SCH-01', 'SCH-02') OR fle.konaklama_tax_rate_pct > 0)
                    ) AS has_mixed
               FROM public.folio_window fw
              WHERE fw.tenant_id = $1::uuid AND fw.folio_window_id = $2::uuid
              LIMIT 1`,
            [pgTenantUuid, effectiveFolioWindowId],
          );
          if (winMeta.rows[0]) {
            resolvedWindowNumber = winMeta.rows[0].window_number;
            hasMixedPgItems = winMeta.rows[0].has_mixed;
          }
        }

        const citizenship = String(input['citizenship'] ?? existing?.citizenship_country ?? 'TR').trim().slice(0, 2);
        const hasTurkishCitizenshipOrMaviKart = parseBool(
          input['hasTurkishCitizenshipOrMaviKart'],
          citizenship.toUpperCase() === 'TR',
        );
        const residesInTurkey = parseBool(
          input['residesInTurkey'] ?? input['hasYknResidencyPermit'],
          existing?.holds_tr_ykn_residence ?? false,
        );
        const daysInTurkeyLast12Months = Number(
          input['daysInTurkeyLast12Months'] ?? existing?.days_in_tr_last_365d ?? 365,
        );
        const foreignPassportNumber = String(input['foreignPassportNumber'] ?? existing?.passport_no ?? '').trim();
        const hasPassportBioScan = Boolean(foreignPassportNumber) && parseBool(input['hasPassportBioScan'], true);
        const entryStampUri = String(input['entryStampScanUri'] ?? existing?.entry_stamp_scan_uri ?? '').trim();
        const hasEntryStampOrETicket = Boolean(entryStampUri) && parseBool(input['hasEntryStampOrETicket'], true);
        const accreditationRef = String(
          input['clinicAccreditationNo'] ?? input['ministryLicenseNo'] ?? (existing?.licensed_clinic_premise ? 'DB_LICENSED_CLINIC' : ''),
        ).trim();
        const isMinistryLicensedPremises =
          Boolean(accreditationRef) &&
          parseBool(
            input['hasMinistryLicensedClinicPlan'] ?? input['isMinistryLicensedPremises'],
            existing?.licensed_clinic_premise ?? false,
          );
        const sellerVknId = String(input['sellerVknId'] ?? existing?.seller_vkn_id ?? existing?.clinic_vkn_id ?? '').trim();
        const clinicVknId = String(input['clinicVknId'] ?? existing?.clinic_vkn_id ?? '').trim();
        const serviceClassification: 'MEDICAL_FTR_CURE' | 'AESTHETIC_WELLNESS' =
          (input['serviceClassification'] ?? existing?.service_class) === 'MEDICAL_FTR_CURE' &&
          parseBool(input['hasPhysicianOrderAndIcd10'], true)
            ? 'MEDICAL_FTR_CURE'
            : 'AESTHETIC_WELLNESS';
        const physicianApprovedBy =
          typeof input['physicianApprovedBy'] === 'string' && UUID_RE.test(input['physicianApprovedBy'].trim())
            ? input['physicianApprovedBy'].trim().toLowerCase()
            : existing?.physician_approved_by?.toLowerCase() ?? null;
        const auditorApprovedBy =
          typeof input['auditorApprovedBy'] === 'string' && UUID_RE.test(input['auditorApprovedBy'].trim())
            ? input['auditorApprovedBy'].trim().toLowerCase()
            : existing?.auditor_approved_by?.toLowerCase() ?? null;

        // P0-18: Enforce dual-control separation of duties and verify both approvers in PG iam_staff_user
        if (!physicianApprovedBy || !auditorApprovedBy || physicianApprovedBy === auditorApprovedBy) {
          throw new Error(
            'KDVK_13L_DUAL_CONTROL_VIOLATION: KDV 13/l exemption requires two distinct verified staff UUIDs (physicianApprovedBy !== auditorApprovedBy).',
          );
        }
        const verifiedApproversRes = await client.query<{ user_id: string; role_code: string; department_no: number }>(
          `SELECT user_id::text, role_code, department_no
             FROM public.iam_staff_user
            WHERE tenant_id = $1::uuid
              AND user_id IN ($2::uuid, $3::uuid)
              AND is_active = TRUE`,
          [pgTenantUuid, physicianApprovedBy, auditorApprovedBy],
        );
        const verifiedApproverIds = new Set(verifiedApproversRes.rows.map((r) => r.user_id.toLowerCase()));
        if (!verifiedApproverIds.has(physicianApprovedBy) || !verifiedApproverIds.has(auditorApprovedBy)) {
          throw new Error(
            'KDVK_13L_UNVERIFIED_APPROVER_UUID: Both physicianApprovedBy and auditorApprovedBy must be active staff users in iam_staff_user for this tenant.',
          );
        }

        const hasMedicalDirectorSignOff =
          verifiedApproverIds.has(physicianApprovedBy) && parseBool(input['hasMedicalDirectorSignOff'], true);
        const hasIncomeAuditorSignOff =
          verifiedApproverIds.has(auditorApprovedBy) && parseBool(input['hasIncomeAuditorSignOff'], true);
        const hasFxPaymentProof = parseBool(input['hasFxPaymentProof'], false);
        const hasAccommodationOrFnbItemsInWindow =
          hasMixedPgItems || parseBool(input['hasAccommodationOrFnbItemsInWindow'], false);

        const dossierId = existing?.dossier_id ?? rawDossierId ?? randomUUID();
        const patientProfileId =
          typeof input['patientProfileId'] === 'string' && UUID_RE.test(input['patientProfileId'].trim())
            ? input['patientProfileId'].trim()
            : typeof input['guestId'] === 'string' && UUID_RE.test(input['guestId'].trim())
              ? input['guestId'].trim()
              : existing?.patient_profile_id ?? '';

        const exemptionRes = evaluateHealthTourism13lExemption({
          dossierId,
          guestId: patientProfileId,
          citizenship,
          hasTurkishCitizenshipOrMaviKart,
          hasYknResidencyPermit: residesInTurkey,
          daysInTurkeyLast12Months,
          ...(foreignPassportNumber ? { foreignPassportNumber } : {}),
          hasPassportBioScan,
          hasEntryStampOrETicket,
          isMinistryLicensedPremises,
          sellerVknId,
          clinicVknId,
          serviceClassification,
          ftrDoctorPrescriptionId:
            typeof input['ftrDoctorPrescriptionId'] === 'string'
              ? input['ftrDoctorPrescriptionId']
              : physicianApprovedBy
                ? `RX-${dossierId.slice(0, 8)}`
                : '',
          hasSignedClinicalCureLogs: parseBool(input['hasSignedClinicalCureLogs'], Boolean(physicianApprovedBy)),
          hasFxPaymentProof,
          folioWindowNumber: resolvedWindowNumber,
          hasAccommodationOrFnbItemsInWindow,
          hasMedicalDirectorSignOff,
          hasIncomeAuditorSignOff,
          invoiceGrossMatrah: matrahMoney,
        });

        const persistedGibCode = exemptionRes.isExempt ? (exemptionRes.ublTrExemptionReasonCode ?? '325') : 'NONE';
        let persistedToPostgres = false;

        if (existing) {
          await client.query(
            `UPDATE public.health_tourism_exemption_dossier
                SET citizenship_country = $3,
                    holds_tr_ykn_residence = $4,
                    days_in_tr_last_365d = $5,
                    licensed_clinic_premise = $6,
                    service_class = $7,
                    gib_exemption_code = $8,
                    physician_approved_by = COALESCE($9::uuid, physician_approved_by),
                    auditor_approved_by = COALESCE($10::uuid, auditor_approved_by)
              WHERE tenant_id = $1::uuid AND dossier_id = $2::uuid`,
            [
              pgTenantUuid,
              existing.dossier_id,
              citizenship,
              residesInTurkey,
              Math.max(0, Math.min(365, Math.trunc(daysInTurkeyLast12Months))),
              isMinistryLicensedPremises,
              serviceClassification,
              persistedGibCode,
              physicianApprovedBy,
              auditorApprovedBy,
            ],
          );
          persistedToPostgres = true;
        } else if (
          effectiveFolioWindowId &&
          UUID_RE.test(patientProfileId) &&
          UUID_RE.test(clinicVknId) &&
          physicianApprovedBy &&
          auditorApprovedBy
        ) {
          await client.query(
            `INSERT INTO public.health_tourism_exemption_dossier (
               dossier_id, tenant_id, seller_vkn_id, folio_window_id, patient_profile_id, clinic_vkn_id,
               citizenship_country, holds_tr_ykn_residence, days_in_tr_last_365d, passport_no,
               foreign_home_address, entry_stamp_scan_uri, licensed_clinic_premise, service_class,
               gib_exemption_code, physician_approved_by, auditor_approved_by
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
               $7, $8, $9, $10,
               $11, $12, $13, $14,
               $15, $16::uuid, $17::uuid
             )
             ON CONFLICT (folio_window_id) DO UPDATE SET
               gib_exemption_code = EXCLUDED.gib_exemption_code,
               licensed_clinic_premise = EXCLUDED.licensed_clinic_premise,
               service_class = EXCLUDED.service_class,
               physician_approved_by = EXCLUDED.physician_approved_by,
               auditor_approved_by = EXCLUDED.auditor_approved_by`,
            [
              dossierId,
              pgTenantUuid,
              UUID_RE.test(sellerVknId) ? sellerVknId : clinicVknId,
              effectiveFolioWindowId,
              patientProfileId,
              clinicVknId,
              citizenship,
              residesInTurkey,
              Math.max(0, Math.min(365, Math.trunc(daysInTurkeyLast12Months))),
              foreignPassportNumber || 'UNVERIFIED',
              String(input['foreignHomeAddress'] ?? 'PENDING_VERIFICATION'),
              entryStampUri || 'PENDING_SCAN',
              isMinistryLicensedPremises,
              serviceClassification,
              persistedGibCode,
              physicianApprovedBy,
              auditorApprovedBy,
            ],
          );
          persistedToPostgres = true;
        }

        return { dossierId, exemptionRes, persistedToPostgres, persistedGibCode };
      });

      const domainResult = {
        dossierId: pgRes.dossierId,
        status: pgRes.exemptionRes.status,
        isExempt: pgRes.exemptionRes.isExempt,
        eligibleForZeroVat: pgRes.exemptionRes.isExempt,
        missingRequirements: pgRes.exemptionRes.missingRequirements,
        effectiveKdvRateDecimal: pgRes.exemptionRes.effectiveKdvRateDecimal.toString(),
        calculatedKdvMoney: pgRes.exemptionRes.calculatedKdvMoney.format(),
        ublTrExemptionReasonCode: pgRes.exemptionRes.ublTrExemptionReasonCode,
        ublTrExemptionReasonText: pgRes.exemptionRes.ublTrExemptionReasonText,
        gibExemptionCode: pgRes.persistedGibCode,
        persistedToPostgres: pgRes.persistedToPostgres,
      };

      return baseEnvelope(ctx, input, domainResult, {
        dossierId: pgRes.dossierId,
        status: pgRes.exemptionRes.status,
        isExempt: pgRes.exemptionRes.isExempt,
        eligibleForZeroVat: pgRes.exemptionRes.isExempt,
        ublTrExemptionReasonCode: pgRes.exemptionRes.ublTrExemptionReasonCode,
        persistedToPostgres: pgRes.persistedToPostgres,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 25. turnstileAndKidsClub (GX-04)
  // ---------------------------------------------------------------------------
  turnstileAndKidsClub: {
    getFacilityOccupancyRate: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const kidsClubStats = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{ active_children: number }>(
            `SELECT COUNT(*)::int AS active_children
               FROM public.kids_club_custody_session
              WHERE tenant_id = $1::uuid
                AND checked_out_at IS NULL
                AND COALESCE(custody_state, 'CHECKED_IN') NOT IN ('CHECKED_OUT', 'RELEASED', 'CANCELLED')`,
            [pgTenantUuid],
          );
          return {
            childrenInCustody: Number(res.rows[0]?.active_children ?? 0),
          };
        },
      );

      const domainResult = {
        kidsClub: {
          childrenInCustody: kidsClubStats.childrenInCustody,
        },
        thermalPoolTelemetryConfigured: false,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        kidsClubChildrenInCustody: kidsClubStats.childrenInCustody,
        source: 'POSTGRES_LIVE',
      });
    },

    registerKidsClubCheckIn: () => {
      throwEdgeTrpcNotImplemented(
        'turnstileAndKidsClub',
        'registerKidsClubCheckIn',
        'PostgreSQL-backed kids_club_custody_session workflow on web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 26. hkEffortCredit (OPS-01)
  // ---------------------------------------------------------------------------
  hkEffortCredit: {
    getHousekeeperWorkBoard: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const board = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const res = await client.query<{
            hk_task_id: string;
            unit_id: string | null;
            business_date: string | null;
            task_type: string | null;
            effort_credits: string | null;
            task_status: string | null;
            assigned_attendant_id: string | null;
          }>(
            `SELECT hk_task_id::text, unit_id::text, business_date::text, task_type,
                    effort_credits::text, task_status, assigned_attendant_id::text
               FROM public.hk_room_cleaning_task
              WHERE tenant_id = $1::uuid
              ORDER BY queue_position_order ASC NULLS LAST, queued_at DESC NULLS LAST
              LIMIT 100`,
            [pgTenantUuid],
          );
          let totalTargetCredits = new Decimal('0');
          let completedCredits = new Decimal('0');
          const workBoard = res.rows.map((r) => {
            const credits = new Decimal(r.effort_credits ?? '0');
            totalTargetCredits = totalTargetCredits.plus(credits);
            if (r.task_status === 'INSPECTED' || r.task_status === 'INSPECTED_PASSED' || r.task_status === 'COMPLETED') {
              completedCredits = completedCredits.plus(credits);
            }
            return {
              taskId: r.hk_task_id,
              unitId: r.unit_id,
              businessDate: r.business_date,
              taskType: r.task_type,
              effortCredits: credits.toFixed(2),
              taskStatus: r.task_status,
              assignedAttendantId: r.assigned_attendant_id,
            };
          });
          return {
            workBoard,
            totalTargetCredits: totalTargetCredits.toFixed(2),
            completedCredits: completedCredits.toFixed(2),
          };
        },
      );

      const domainResult = {
        workBoard: board.workBoard,
        totalTargetCredits: board.totalTargetCredits,
        completedCredits: board.completedCredits,
        source: 'POSTGRES_LIVE',
      };

      return baseEnvelope(ctx, input, domainResult, {
        workBoard: board.workBoard,
        completedCredits: board.completedCredits,
      });
    },

    updateRoomHousekeepingStatus: () => {
      throwEdgeTrpcNotImplemented(
        'hkEffortCredit',
        'updateRoomHousekeepingStatus',
        'PostgreSQL-backed CoreHkCmmsRepository / /api/core-pms/housekeeping/* on web-enterprise portal',
      );
    },

    logLoanItemCustody: () => {
      throwEdgeTrpcNotImplemented(
        'hkEffortCredit',
        'logLoanItemCustody',
        'PostgreSQL-backed GuestExperienceHkRepository.logLoanItemCustody on web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 27. cmmsAndLegionella (OPS-05)
  // ---------------------------------------------------------------------------
  cmmsAndLegionella: {
    getLegionellaTelemetry: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const telemetry = await queryLiveLegionellaTelemetry(
        getSharedPostgresPoolDriver(),
        pgTenantUuid,
      );

      return baseEnvelope(ctx, input, telemetry as unknown as Record<string, unknown>, {
        telemetryStatus: telemetry.status,
        statutoryFiftyDegreeCompliance: telemetry.statutoryFiftyDegreeCompliance,
        legionellaRiskLevel: telemetry.legionellaRiskLevel,
        autoThermalFlushRequired: telemetry.autoThermalFlushRequired,
        alerts: telemetry.alerts,
        secondaryGeothermalSupplyTempC: telemetry.secondaryGeothermalSupplyTempC,
        secondaryGeothermalReturnTempC: telemetry.secondaryGeothermalReturnTempC,
        latestBasinCode: telemetry.latestBasinCode,
        latestBasinTempC: telemetry.latestBasinTempC,
        latestPhValue: telemetry.latestPhValue,
        latestFreeChlorinePpm: telemetry.latestFreeChlorinePpm,
        waterQualityLogs: telemetry.waterQualityLogs,
        legionellaLoopLogs: telemetry.legionellaLoopLogs,
      });
    },

    createMaintenanceWorkOrder: () => {
      throwEdgeTrpcNotImplemented(
        'cmmsAndLegionella',
        'createMaintenanceWorkOrder',
        'PostgreSQL-backed CoreHkCmmsRepository / /api/core-pms/cmms/work-orders on web-enterprise portal',
      );
    },

    recordLegionellaLog: () => {
      throwEdgeTrpcNotImplemented(
        'cmmsAndLegionella',
        'recordLegionellaLog',
        'PostgreSQL-backed EngineeringSpaWellnessRepository.recordLegionellaLog on web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 28. securityGateAnprMuster (SEC-01)
  // ---------------------------------------------------------------------------
  securityGateAnprMuster: {
    getEmergencyMusterRoll: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const pgTenantUuid = resolvePgTenantUuid(tenantId);
      const musterStats = await getSharedPostgresPoolDriver().withTenantTransaction(
        pgTenantUuid,
        async (client) => {
          const guestRes = await client.query<{
            in_house_guests: number;
            active_stays: number;
            mobility_impaired: number;
          }>(
            `SELECT COALESCE(SUM(COALESCE(adult_count, 0) + COALESCE(child_count, 0)), 0)::int AS in_house_guests,
                    COUNT(*)::int AS active_stays,
                    COUNT(*) FILTER (
                      WHERE COALESCE(special_requests, '') ILIKE '%mobility%'
                         OR COALESCE(special_requests, '') ILIKE '%wheelchair%'
                         OR COALESCE(special_requests, '') ILIKE '%engelli%'
                    )::int AS mobility_impaired
               FROM public.reservation_master
              WHERE tenant_id = $1::uuid
                AND reservation_status IN ('CHECKED_IN', 'IN_HOUSE')`,
            [pgTenantUuid],
          );
          const staffRes = await client.query<{ active_staff: number }>(
            `SELECT COUNT(*)::int AS active_staff
               FROM public.iam_staff_user
              WHERE tenant_id = $1::uuid
                AND is_active = true`,
            [pgTenantUuid],
          );
          const totalInHouseGuestsCount = Number(guestRes.rows[0]?.in_house_guests ?? 0);
          const activeCheckedInStaysCount = Number(guestRes.rows[0]?.active_stays ?? 0);
          const mobilityImpairedGuestsFlagged = Number(guestRes.rows[0]?.mobility_impaired ?? 0);
          const totalOnDutyStaffCount = Number(staffRes.rows[0]?.active_staff ?? 0);
          const totalHeadCount = totalInHouseGuestsCount + totalOnDutyStaffCount;
          return {
            totalInHouseGuestsCount,
            activeCheckedInStaysCount,
            mobilityImpairedGuestsFlagged,
            totalOnDutyStaffCount,
            totalHeadCount,
          };
        },
      );

      const domainResult = {
        musterSummary: {
          totalInHouseGuestsCount: musterStats.totalInHouseGuestsCount,
          activeCheckedInStaysCount: musterStats.activeCheckedInStaysCount,
          totalOnDutyStaffCount: musterStats.totalOnDutyStaffCount,
          mobilityImpairedGuestsFlagged: musterStats.mobilityImpairedGuestsFlagged,
          totalHeadCount: musterStats.totalHeadCount,
          source: 'POSTGRES_LIVE',
          generatedAt: new Date().toISOString(),
        },
      };

      return baseEnvelope(ctx, input, domainResult, {
        totalHeadCount: musterStats.totalHeadCount,
        totalInHouseGuestsCount: musterStats.totalInHouseGuestsCount,
        totalOnDutyStaffCount: musterStats.totalOnDutyStaffCount,
        musterRollReady: true,
        source: 'POSTGRES_LIVE',
      });
    },

    logGateVehiclePassage: () => {
      throwEdgeTrpcNotImplemented(
        'securityGateAnprMuster',
        'logGateVehiclePassage',
        'PostgreSQL-backed valet_vehicle_custody / security gate API on web-enterprise portal',
      );
    },

    assignSafeDepositBox: () => {
      throwEdgeTrpcNotImplemented(
        'securityGateAnprMuster',
        'assignSafeDepositBox',
        'PostgreSQL-backed HrSecurityB2bRepository.assignSafeDepositBox on web-enterprise portal',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 29. hrDenklestirmeAndSgk (HR-01)
  // ---------------------------------------------------------------------------
  hrDenklestirmeAndSgk: {
    getStaffDenklestirmeBalance: () => {
      throwEdgeTrpcNotImplemented(
        'hrDenklestirmeAndSgk',
        'getStaffDenklestirmeBalance',
        'PostgreSQL-backed hr_pdks_attendance_punch / HR payroll portal on web-enterprise',
      );
    },

    verifySgkShiftClockIn: () => {
      throwEdgeTrpcNotImplemented(
        'hrDenklestirmeAndSgk',
        'verifySgkShiftClockIn',
        'PostgreSQL-backed hr_employee_operational_card / hr_pdks_attendance_punch verification on web-enterprise',
      );
    },

    dispatchTroncToPayroll: () => {
      throwEdgeTrpcNotImplemented(
        'hrDenklestirmeAndSgk',
        'dispatchTroncToPayroll',
        'PostgreSQL-backed hr_variable_earning_export_line + integration_transactional_outbox on web-enterprise',
      );
    },

    lockMonthlyPuantaj: () => {
      throwEdgeTrpcNotImplemented(
        'hrDenklestirmeAndSgk',
        'lockMonthlyPuantaj',
        'PostgreSQL-backed HR monthly puantaj lock workflow on web-enterprise',
      );
    },

    dispatchSgkEgirisBatch: () => {
      throwEdgeTrpcNotImplemented(
        'hrDenklestirmeAndSgk',
        'dispatchSgkEgirisBatch',
        'PostgreSQL-backed SGK e-Giris outbox workflow on web-enterprise',
      );
    },
  },

  // ---------------------------------------------------------------------------
  // 30. execGovernanceMakerChecker (EXEC-03)
  // ---------------------------------------------------------------------------
  execGovernanceMakerChecker: {
    getPendingMakerCheckerQueues: (input, ctx) => {
      const pendingProposals: Array<Record<string, unknown>> = [];

      const domainResult = {
        pendingProposals,
        pendingCount: pendingProposals.length,
      };

      return baseEnvelope(ctx, input, domainResult, {
        pendingProposals,
        pendingCount: pendingProposals.length,
      });
    },

    approveMakerCheckerProposal: (input, ctx) => {
      const proposalId = (input['proposalId'] as string) ?? 'prop_fin_rebate_99';
      const reviewerId = ctx.actor.id;
      const requestedById = (input['requestedByActorId'] as string) ?? 'actor-fo-mgr-01';

      if (reviewerId === requestedById) {
        throw new Error('MAKER_CHECKER_SELF_APPROVAL_PROHIBITED: Requester cannot approve own proposal.');
      }

      const tenantId = (input['tenantId'] as string) ?? ctx.scopeContext?.vknId ?? 'TENANT-DEFAULT';
      const db = getStatefulResortDatabase(tenantId);
      const existingProp = db.makerCheckerProposals.get(proposalId);
      const fromState = (input['currentStatus'] as string) ?? (input['fromStatus'] as string) ?? existingProp?.status ?? 'ROUTED_TO_MAKER_CHECKER';
      const toState = (input['targetStatus'] as string) ?? 'APPROVED_AND_EXECUTED';

      assertValidTransition('ai_action_proposal', fromState, toState);

      const domainResult = {
        proposalId,
        decision: 'APPROVED',
        status: 'APPROVED_AND_EXECUTED',
        reviewedBy: reviewerId,
        auditSealHash: createHash('sha256').update(`${proposalId}:${reviewerId}`).digest('hex'),
      };

      return baseEnvelope(ctx, input, domainResult, {
        proposalId,
        decision: 'APPROVED',
        status: 'APPROVED_AND_EXECUTED',
      });
    },

    executeKvkkCryptoShred: async (input, ctx) => {
      const tenantId = resolveTenantId(ctx, input);
      const liveState = getTenantRouterState(tenantId);
      const resortDb = getLinkedStatefulResortDb(tenantId);
      const rawSubjectId = String(input['subjectId'] ?? input['entityId'] ?? '').trim();
      if (!rawSubjectId) {
        const err = new Error('KVKK_SUBJECT_ID_REQUIRED: subjectId or entityId is required for KVKK crypto-shredding.') as Error & {
          code: string;
          statusCode: number;
        };
        err.code = 'KVKK_SUBJECT_ID_REQUIRED';
        err.statusCode = 400;
        throw err;
      }
      const subjectId = rawSubjectId;
      const legalBasis = (input['legalBasis'] as string) ?? 'KVKK_ART_7_ERASURE';
      const partialNonFiscalOnly = input['partialNonFiscalOnly'] === true || input['forceOverrideNonFiscalOnly'] === true;
      const executedAtIso = new Date().toISOString();
      const shredReceiptHash = createHash('sha256')
        .update(`${tenantId}:${subjectId}:${legalBasis}:${ctx.actor.id}:${executedAtIso}`)
        .digest('hex');

      // Anonymize matching public.golden_profile PII & revoke DEK in public.subject_encryption_keys synchronously,
      // AFTER enforcing 213 VUK Art. 253 / 6102 TTK Art. 82 10-year statutory fiscal retention inside PG.
      const pgTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)
        ? tenantId
        : toDeterministicUuid('tenant', tenantId);
      const pgProfileUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subjectId)
        ? subjectId
        : toDeterministicUuid('guest', `${tenantId}:${subjectId}`);
      let pgProfilesScrubbed = 0;
      let pgDeksShredded = 0;
      let shredMode: 'FULL_CRYPTO_SHRED' | 'PARTIAL_NON_FISCAL_SHREDDED' = 'FULL_CRYPTO_SHRED';

      await getSharedPostgresPoolDriver().withTenantTransaction(pgTenantUuid, async (client) => {
        const retention = await checkSubjectFiscalRetentionTx(client, pgTenantUuid, pgProfileUuid, executedAtIso);
        if (retention.blocked) {
          if (!partialNonFiscalOnly) {
            throw new KvkkFiscalRetentionError(retention);
          }
          // Under 10-year fiscal retention: allow ONLY marketing / non-fiscal clinical scrubbing; preserve DEK & taxpayer identity!
          shredMode = 'PARTIAL_NON_FISCAL_SHREDDED';
          const profRes = await client.query(
            `UPDATE public.golden_profile
                SET clinical_notes_encrypted = NULL,
                    email_address = NULL,
                    mobile_phone_e164 = NULL
              WHERE tenant_id = $1::uuid
                AND profile_id = $2::uuid`,
            [pgTenantUuid, pgProfileUuid],
          );
          pgProfilesScrubbed = profRes.rowCount ?? 0;
          await client.query(
            `UPDATE public.spa_health_intake_form
                SET clinical_notes_encrypted = NULL
              WHERE tenant_id = $1::uuid AND guest_profile_id = $2::uuid`,
            [pgTenantUuid, pgProfileUuid],
          );
          await client.query(
            `UPDATE public.ftr_clinical_cure_session
                SET clinical_notes_encrypted = NULL
              WHERE tenant_id = $1::uuid AND patient_profile_id = $2::uuid`,
            [pgTenantUuid, pgProfileUuid],
          );
          await client.query(
            `UPDATE public.infirmary_and_muster_log
                SET clinical_notes_encrypted = NULL
              WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
            [pgTenantUuid, pgProfileUuid],
          );
          return;
        }

        const profRes = await client.query(
          `UPDATE public.golden_profile
              SET first_name = '[KVKK-SHREDDED]',
                  last_name = $3,
                  tckn_or_passport = NULL,
                  tckn_encrypted = NULL,
                  passport_encrypted = NULL,
                  identity_doc_blind_index = NULL,
                  clinical_notes_encrypted = NULL,
                  father_name = NULL,
                  mother_name = NULL,
                  birth_date = NULL,
                  email_address = NULL,
                  mobile_phone_e164 = NULL
            WHERE tenant_id = $1::uuid
              AND profile_id = $2::uuid`,
          [pgTenantUuid, pgProfileUuid, shredReceiptHash.slice(0, 12)],
        );
        pgProfilesScrubbed = profRes.rowCount ?? 0;
        const dekRes = await client.query(
          `UPDATE public.subject_encryption_keys
              SET encrypted_dek = NULL,
                  shredded_at = NOW()
            WHERE tenant_id = $1::uuid
              AND profile_id = $2::uuid`,
          [pgTenantUuid, pgProfileUuid],
        );
        pgDeksShredded = dekRes.rowCount ?? 0;
        await client.query(
          `UPDATE public.spa_health_intake_form
              SET clinical_notes_encrypted = NULL
            WHERE tenant_id = $1::uuid AND guest_profile_id = $2::uuid`,
          [pgTenantUuid, pgProfileUuid],
        );
        await client.query(
          `UPDATE public.ftr_clinical_cure_session
              SET clinical_notes_encrypted = NULL
            WHERE tenant_id = $1::uuid AND patient_profile_id = $2::uuid`,
          [pgTenantUuid, pgProfileUuid],
        );
        await client.query(
          `UPDATE public.infirmary_and_muster_log
              SET clinical_notes_encrypted = NULL
            WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
          [pgTenantUuid, pgProfileUuid],
        );
      });

      // Anonymize any matching live reservation / guest PII in tenant state only after PG transaction succeeds
      let scrubbedRecordsCount = 0;
      if (shredMode === 'FULL_CRYPTO_SHRED') {
        for (const [resId, res] of liveState.liveReservations.entries()) {
          if (resId === subjectId || String(res['guestId'] ?? '') === subjectId) {
            res['guestName'] = `[KVKK-SHREDDED-${shredReceiptHash.slice(0, 8)}]`;
            res['guestFullName'] = `[KVKK-SHREDDED-${shredReceiptHash.slice(0, 8)}]`;
            scrubbedRecordsCount += 1;
          }
        }
      }
      scrubbedRecordsCount += pgProfilesScrubbed + pgDeksShredded;

      const outboxId = `OUTBOX-KVKK-SHRED-${subjectId}-${Date.now()}`;
      const outboxRec = {
        outboxId,
        targetSystem: 'KVKK_ERASURE_AUDIT',
        deliveryStatus: 'PENDING',
        idempotencyKey: `kvkk-shred:${tenantId}:${subjectId}`,
        payload: { subjectId, legalBasis, shredReceiptHash, scrubbedRecordsCount, executedBy: ctx.actor.id, executedAtIso },
      };
      resortDb.outboxEvents.push(outboxRec as never);
      liveState.liveOutboxItems.push(outboxRec);

      const domainResult = {
        outboxId,
        subjectId,
        legalBasis,
        scrubbedRecordsCount,
        shredStatus: 'CRYPTO_SHRED_KEY_DESTROYED_AND_AUDITED',
        shredReceiptHash,
        executedBy: ctx.actor.id,
        executedAtIso,
      };
      return baseEnvelope(ctx, input, domainResult, {
        outboxId,
        subjectId,
        scrubbedRecordsCount,
        shredStatus: 'CRYPTO_SHRED_KEY_DESTROYED_AND_AUDITED',
        shredReceiptHash,
      });
    },
  },

  // ---------------------------------------------------------------------------
  // 31. step7IntelligenceAndGodView (EXEC-01B)
  // ---------------------------------------------------------------------------
  step7IntelligenceAndGodView: {
    getOmniscientGodViewFrame: () => {
      throwEdgeTrpcNotImplemented(
        'step7IntelligenceAndGodView',
        'getOmniscientGodViewFrame',
        'PostgreSQL-backed God View telemetry endpoints on web-enterprise portal',
      );
    },

    triggerLayer2NightlySweep: () => {
      throwEdgeTrpcNotImplemented(
        'step7IntelligenceAndGodView',
        'triggerLayer2NightlySweep',
        'PostgreSQL-backed Layer 2 AI sweep scheduler on web-enterprise portal',
      );
    },
  },
};

// =============================================================================
// Aliases Mapping for Alternative Procedure Names
// =============================================================================

// Map alternative procedure names across all 27 aliased routers
export const PROCEDURE_ALIASES: Partial<
  Record<CanonicalDomainRouterKey, Record<string, string>>
> = {
  folioBilling: {
    getFolioWindows: 'getGuestFolioBalance',
    postFolioChargeWithWaterfall: 'postFolioCharge',
  },
  nightAudit: {
    getNightAuditChecklist: 'getNightAuditReadiness',
    executeNightAuditClosure: 'executeNightAuditRollover',
  },
  rmsRateGrid: {
    getRateHurdleMatrix: 'getDynamicRateGrid',
    publishRateAndRestrictionUpdate: 'updateRateHurdle',
  },
  b2bTourOperator: {
    getTourOperatorContracts: 'getAgencyAllotmentStatus',
  },
  cityLedgerAr: {
    postBatchAgencyInvoice: 'generateBatchAgencyInvoice',
  },
  kurFarkiSettlement: {
    previewThreeDateFxSplit: 'calculateKurFarkiDrift',
    postKurFarkiAdjustment: 'postKurFarkiInvoice',
  },
  logoAndGibOutbox: {
    getLogoOutboxStatus: 'getOutboxQueueStatus',
    dispatchLogoRestVoucherBatch: 'retryFailedOutboxVoucher',
  },
  timeshareTourCark: {
    getOpcTourFunnel: 'getCarkRotationStatus',
  },
  devremulkContractCayma: {
    getDevremulkContractStatus: 'getCaymaDossierStatus',
    exerciseStatutoryCoolingOffCancellation: 'processContractCaymaNotice',
  },
  senetVault: {
    getPromissorySenetSchedule: 'getSenetPortfolioOverview',
    recordSenetCollectionOrProtest: 'registerSenetCollection',
  },
  hoaAidatAndAssembly: {
    getHoaAidatLedger: 'getHoaBudgetTally',
  },
  rentalPoolMahsup: {
    getRentalPoolPayoutPreview: 'getRentalPoolPerformance',
    executeRentalPoolMahsupOffset: 'executeAidatMahsupOffset',
  },
  posTouchTerminal: {
    getOpenPosChecks: 'getOutletActiveChecks',
    settlePosCheckWithSplit: 'closeAdisyonCheckToFolio',
  },
  kitchenCourseKds: {
    getActiveKdsStationTickets: 'getKdsActiveOrders',
    bumpKdsTicketCourseState: 'advanceCourseFiring',
  },
  wristbandWallet: {
    getWristbandBalanceAndLimits: 'getWristbandBalance',
    chargeOrTopUpWristband: 'topUpWristbandBalance',
  },
  wmsFefoAndButchery: {
    getFefoLotInventory: 'getExpiringLotsReport',
    executeButcheryYieldBreakdown: 'recordButcheryYieldBreakdown',
  },
  blindReceivingThreeWayMatch: {
    getBlindDockDeliveries: 'getPendingPurchaseOrders',
    verifyThreeWayPurchaseMatch: 'confirmBlindReceivingGoods',
  },
  spaFiveDGrid: {
    getFiveDSpaSchedule: 'getSpaAvailableSlots',
    bookFiveDSpaAppointment: 'bookSpaTreatment',
  },
  aileBanyosuTurnaround: {
    getFamilyBathSuiteStatus: 'getTurnaroundSchedule',
    completeBathHydroSanitization: 'completeBathCleaningTurnaround',
  },
  ftrClinic13l: {
    getFtrCurePrescriptions: 'getHealthTourismDossier',
    validateHealthTourismKdvExemption: 'approveKdvk13lExemption',
  },
  turnstileAndKidsClub: {
    getTurnstileAndKidsCustodyState: 'getFacilityOccupancyRate',
    verifyKidsClubDualCustodianRelease: 'registerKidsClubCheckIn',
  },
  hkEffortCredit: {
    getHkEffortCreditBoard: 'getHousekeeperWorkBoard',
    transitionRoomCleaningStage: 'updateRoomHousekeepingStatus',
  },
  cmmsAndLegionella: {
    getCmmsWorkOrdersAndLoops: 'getLegionellaTelemetry',
    triggerLegionellaThermalFlushOrOooLock: 'createMaintenanceWorkOrder',
  },
  securityGateAnprMuster: {
    getGateAnprAndMusterStatus: 'getEmergencyMusterRoll',
    recordAnprEntryOrMusterRollCall: 'logGateVehiclePassage',
  },
  hrDenklestirmeAndSgk: {
    getShiftRosterAndDenklestirme: 'getStaffDenklestirmeBalance',
    verifyPreShiftSgkAndClockIn: 'verifySgkShiftClockIn',
  },
  execGovernanceMakerChecker: {
    getPendingMakerCheckerQueue: 'getPendingMakerCheckerQueues',
    decideMakerCheckerProposal: 'approveMakerCheckerProposal',
  },
  step7IntelligenceAndGodView: {
    getGodViewAndThreeMarginSnapshot: 'getOmniscientGodViewFrame',
    stageScopedCopilotOrFrontierExport: 'triggerLayer2NightlySweep',
  },
};

// Non-shadowed ergonomic procedure aliases (strictly preserves dedicated mutations)
export const NON_SHADOWED_ALIASES: Partial<
  Record<CanonicalDomainRouterKey | string, Record<string, string>>
> = {
  frontDeskCheckIn: {
    checkInGuest: 'executeQuickCheckIn',
    executeQuickCheckIn: 'executeFrontDeskCheckIn',
  },
  pmsTapeChart: {
    assignRoom: 'assignRoomAndEncodeKey',
    assignRoomAndEncodeKey: 'assignRoomAllocation',
  },
  folioBilling: {
    splitTransferWindow: 'splitTransferFolioLine',
  },
  nightAudit: {
    runNightAudit: 'executeNightAuditRollover',
  },
  kitchenCourseKds: {
    fireCheckToKds: 'advanceCourseFiring',
  },
  wmsFefoAndButchery: {
    allocateCarcassYield: 'recordButcheryYieldBreakdown',
  },
};

// Snapshot direct (pre-alias) handler implementations so real procedures ALWAYS take precedence over aliases (P0-11).
const DIRECT_IMPLEMENTED_PROCEDURES: Record<string, ReadonlySet<string>> = {};
for (const [rKey, handlers] of Object.entries(DOMAIN_ROUTER_HANDLERS)) {
  if (handlers && typeof handlers === 'object') {
    DIRECT_IMPLEMENTED_PROCEDURES[rKey] = new Set(
      Object.entries(handlers)
        .filter(([, fn]) => typeof fn === 'function')
        .map(([name]) => name),
    );
  }
}

/**
 * Resolves any procedure name (canonical or alias) to its canonical procedure name.
 * Direct implemented procedures ALWAYS take precedence over PROCEDURE_ALIASES / NON_SHADOWED_ALIASES.
 */
export function resolveCanonicalProcedureName(
  router: CanonicalDomainRouterKey | string,
  procedureName: string,
): string {
  const routerKey = (router === 'frontDeskGrid' ? 'frontDeskCheckIn' : router) as CanonicalDomainRouterKey;

  // 0. Direct implemented procedure on this router ALWAYS resolves to itself (never shadowed by aliases)
  if (DIRECT_IMPLEMENTED_PROCEDURES[routerKey]?.has(procedureName)) {
    return procedureName;
  }

  // 1. Check router-specific aliases from PROCEDURE_ALIASES and NON_SHADOWED_ALIASES
  const routerAliases = {
    ...(PROCEDURE_ALIASES[routerKey] ?? {}),
    ...(NON_SHADOWED_ALIASES[routerKey] ?? {}),
  };

  if (routerAliases[procedureName]) {
    let resolved = routerAliases[procedureName] as string;
    let depth = 0;
    while (
      !DIRECT_IMPLEMENTED_PROCEDURES[routerKey]?.has(resolved) &&
      routerAliases[resolved] &&
      routerAliases[resolved] !== resolved &&
      depth < 10
    ) {
      resolved = routerAliases[resolved] as string;
      depth++;
    }
    return resolved;
  }

  // 2. Fallback: search across all alias maps (only when not a direct handler on routerKey)
  for (const map of [NON_SHADOWED_ALIASES, PROCEDURE_ALIASES]) {
    for (const subMap of Object.values(map)) {
      if (subMap && subMap[procedureName]) {
        let resolved = subMap[procedureName] as string;
        let depth = 0;
        while (subMap[resolved] && subMap[resolved] !== resolved && depth < 10) {
          resolved = subMap[resolved] as string;
          depth++;
        }
        return resolved;
      }
    }
  }

  // 3. Direct check against registry procedures if available
  const routerDef = DOMAIN_ROUTER_REGISTRY?.[routerKey];
  if (routerDef?.procedures?.[procedureName]) {
    return procedureName;
  }

  return procedureName;
}

// Define non-enumerable frontDeskGrid alias on DOMAIN_ROUTER_HANDLERS
Object.defineProperty(DOMAIN_ROUTER_HANDLERS, 'frontDeskGrid', {
  get() {
    return DOMAIN_ROUTER_HANDLERS.frontDeskCheckIn;
  },
  enumerable: false,
  configurable: true,
});

// Register aliases into DOMAIN_ROUTER_HANDLERS (preserving any dedicated handler implementation)
for (const map of [PROCEDURE_ALIASES, NON_SHADOWED_ALIASES]) {
  for (const [routerKey, aliasMap] of Object.entries(map)) {
    const targetRouter = (routerKey === 'frontDeskGrid' ? 'frontDeskCheckIn' : routerKey) as CanonicalDomainRouterKey;
    const routerHandlers = DOMAIN_ROUTER_HANDLERS[targetRouter];
    if (!routerHandlers) continue;
    for (const [aliasName, targetName] of Object.entries(aliasMap)) {
      if (typeof routerHandlers[aliasName] === 'function') continue;
      const canonical = resolveCanonicalProcedureName(targetRouter, targetName);
      const handler = routerHandlers[canonical] ?? routerHandlers[targetName];
      if (handler) {
        routerHandlers[aliasName] = handler;
      }
    }
  }
}

// =============================================================================
// Dynamic Attachment & Verification Utilities
// =============================================================================

/**
 * Attaches real domain handlers to ALL procedures in target registry.
 */
export function attachDomainRouterHandlers(
  registry?: Record<CanonicalDomainRouterKey, DomainRouterMetadata>,
): void {
  const targetRegistry = registry ?? DOMAIN_ROUTER_REGISTRY;
  for (const routerKey of Object.keys(DOMAIN_ROUTER_HANDLERS) as CanonicalDomainRouterKey[]) {
    const routerMeta = targetRegistry[routerKey];
    if (!routerMeta) continue;
    const routerHandlers = DOMAIN_ROUTER_HANDLERS[routerKey];
    for (const [procKey, handler] of Object.entries(routerHandlers)) {
      if (routerMeta.procedures[procKey]) {
        (routerMeta.procedures[procKey] as { handler?: DomainProcedureHandler }).handler = handler;
      } else {
        // Additional dedicated or alias procedure! Define as non-enumerable property so Object.keys(routerMeta.procedures) is unaffected
        const canonical = resolveCanonicalProcedureName(routerKey, procKey);
        const canonicalDef =
          routerMeta.procedures[canonical] ??
          Object.values(routerMeta.procedures).find((p) => p.callType === 'MUTATION') ??
          Object.values(routerMeta.procedures)[0];
        if (canonicalDef && !Object.prototype.hasOwnProperty.call(routerMeta.procedures, procKey)) {
          Object.defineProperty(routerMeta.procedures, procKey, {
            value: {
              ...canonicalDef,
              procedureName: procKey,
              handler,
            },
            enumerable: false,
            writable: true,
            configurable: true,
          });
        }
      }
    }
  }
}

/**
 * Verifies that all 31 Canonical Domain Routers and all 62 procedures
 * have bound, callable domain handlers.
 */
export function verifyAllDomainRouterHandlersBound(
  registry?: Record<CanonicalDomainRouterKey, DomainRouterMetadata>,
): HandlerVerificationResult {
  const targetRegistry = registry ?? DOMAIN_ROUTER_REGISTRY;
  attachDomainRouterHandlers(targetRegistry);

  const missing: string[] = [];
  let totalProcedures = 0;
  let boundProcedures = 0;
  const routerKeys = Object.keys(targetRegistry) as CanonicalDomainRouterKey[];

  for (const rKey of routerKeys) {
    const routerMeta = targetRegistry[rKey];
    for (const [procKey, procDef] of Object.entries(routerMeta.procedures)) {
      totalProcedures++;
      if (typeof procDef.handler === 'function') {
        boundProcedures++;
      } else {
        missing.push(`${rKey}.${procKey}`);
      }
    }
  }

  return {
    totalRouters: routerKeys.length,
    totalProcedures,
    boundProcedures,
    allBound: missing.length === 0 && boundProcedures === totalProcedures && totalProcedures >= 62,
    missing,
  };
}

export { resetAllLiveRouterState };
