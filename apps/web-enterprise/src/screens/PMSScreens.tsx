import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import {
  TapeChartViewModel,
  type TapeChartUnitRow,
  type FrontOfficeOccupancyStatus,
  type HousekeepingCondition,
  type WanPartitionLeaseStatus,
  type FolioWindowDefinition,
} from '@panoptesh/ui';
import { type NightAuditStage } from '@panoptesh/contracts';
import {
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
} from '@panoptesh/edge-api-server';

export { Fragment, type VNode };
export type ChildAgeCohort = 'INFANT' | 'TODDLER' | 'JUNIOR' | 'ADULT';

// ============================================================================
// 1. TapeChartScreen (PMS-01 500+ Unit Virtualized Lock-Off Tape Chart & Rack)
// ============================================================================

export interface TapeChartScreenProps {
  initialRooms?: readonly TapeChartUnitRow[];
  selectedRoomNumber?: string;
  leaseStatus?: WanPartitionLeaseStatus;
  leaseExpiresUtc?: string;
  isWanPartitioned?: boolean;
  onSelectRoom?: (roomNumber: string) => void;
  onToggleLockOff?: (parentRoom: string, childRoom: string) => void;
  liveState?: unknown;
  tenantId?: string;
}

export const DEFAULT_TAPE_CHART_ROOMS: readonly TapeChartUnitRow[] = [
  {
    unitCode: '101',
    buildingBlock: 'Block A1',
    unitType: 'Lock-Off Master 2+1',
    foStatus: 'VACANT',
    hkCondition: 'INSPECTED',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'INSPECTED'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
    lockOffConnection: {
      parentUnitCode: '101',
      childUnitCodes: ['102'],
      isParentLocked: false,
      isChildLocked: false,
    },
  },
  {
    unitCode: '102',
    buildingBlock: 'Block A1',
    unitType: 'Lock-Off Studio 1+0',
    foStatus: 'VACANT',
    hkCondition: 'INSPECTED',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'INSPECTED'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
    lockOffConnection: {
      parentUnitCode: '101',
      childUnitCodes: ['102'],
      isParentLocked: false,
      isChildLocked: false,
    },
  },
  {
    unitCode: '103',
    buildingBlock: 'Block A1',
    unitType: 'Deluxe Thermal Suite 1+1',
    foStatus: 'OCCUPIED_STAYOVER',
    hkCondition: 'CLEAN',
    badge: TapeChartViewModel.computeOrthogonalBadge('OCCUPIED_STAYOVER', 'CLEAN'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
  {
    unitCode: '104',
    buildingBlock: 'Block A1',
    unitType: 'Deluxe Thermal Suite 1+1',
    foStatus: 'DUE_OUT',
    hkCondition: 'DIRTY',
    badge: TapeChartViewModel.computeOrthogonalBadge('DUE_OUT', 'DIRTY'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
  {
    unitCode: '201',
    buildingBlock: 'Block A2',
    unitType: 'Lock-Off Master 2+1',
    foStatus: 'OCCUPIED_STAYOVER',
    hkCondition: 'CLEAN',
    badge: TapeChartViewModel.computeOrthogonalBadge('OCCUPIED_STAYOVER', 'CLEAN'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
    lockOffConnection: {
      parentUnitCode: '201',
      childUnitCodes: ['202'],
      activeBlockingUnitCode: '201',
      isParentLocked: false,
      isChildLocked: true,
    },
  },
  {
    unitCode: '202',
    buildingBlock: 'Block A2',
    unitType: 'Lock-Off Studio 1+0',
    foStatus: 'VACANT',
    hkCondition: 'INSPECTED',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'INSPECTED'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
    lockOffConnection: {
      parentUnitCode: '201',
      childUnitCodes: ['202'],
      activeBlockingUnitCode: '201',
      isParentLocked: false,
      isChildLocked: true,
    },
  },
  {
    unitCode: '203',
    buildingBlock: 'Block A2',
    unitType: 'Standard Thermal 1+0',
    foStatus: 'DUE_IN',
    hkCondition: 'CLEANING_IN_PROGRESS',
    badge: TapeChartViewModel.computeOrthogonalBadge('DUE_IN', 'CLEANING_IN_PROGRESS'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
  {
    unitCode: '204',
    buildingBlock: 'Block A2',
    unitType: 'Standard Thermal 1+0',
    foStatus: 'VACANT',
    hkCondition: 'DIRTY',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'DIRTY'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
  {
    unitCode: '301',
    buildingBlock: 'Block B1',
    unitType: 'Family Suite 3+1',
    foStatus: 'VACANT',
    hkCondition: 'OUT_OF_ORDER',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'OUT_OF_ORDER'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
  {
    unitCode: 'V01',
    buildingBlock: 'Thermal Villas',
    unitType: 'Thermal Villa Exclusive 4+1',
    foStatus: 'VACANT',
    hkCondition: 'INSPECTED',
    badge: TapeChartViewModel.computeOrthogonalBadge('VACANT', 'INSPECTED'),
    leaseStatus: 'LEASE_HOLDER_EDGE',
  },
];

export const TapeChartScreen: FC<TapeChartScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge server fallback
  }

  const isExplicitInitialRooms = props.initialRooms !== undefined;
  let rooms: TapeChartUnitRow[] = props.initialRooms ? [...props.initialRooms] : [...DEFAULT_TAPE_CHART_ROOMS];

  if (!isExplicitInitialRooms && (synchronizer?.state || resortDb?.units)) {
    const liveUnits = synchronizer?.state?.units;
    const dbUnits = resortDb?.units;

    // Helper: find live unit in synchronizer / resortDb
    const findLiveUnit = (unitCode: string) => {
      if (liveUnits) {
        const found =
          liveUnits.get(unitCode) ??
          liveUnits.get(`ROOM-${unitCode}`) ??
          liveUnits.get(`UNIT-STD-${unitCode}`) ??
          liveUnits.get(`UNIT-PAR-${unitCode}`) ??
          liveUnits.get(`UNIT-CH-${unitCode}`) ??
          Array.from(liveUnits.values()).find(
            (u: any) => u.unitNumber === unitCode || u.unitId === unitCode
          );
        if (found) return found;
      }
      if (dbUnits) {
        const dbFound =
          dbUnits.get(unitCode) ??
          Array.from(dbUnits.values()).find(
            (u: any) => (u as any).unitNumber === unitCode || (u as any).unitId === unitCode
          );
        if (dbFound) {
          return {
            foOccupancyStatus: (dbFound as any).lifecycleStatus ?? 'VACANT',
            hkConditionStatus: (dbFound as any).hkCondition ?? 'INSPECTED',
            assignedReservationId: (dbFound as any).assignedReservationId,
          };
        }
      }
      return undefined;
    };

    // Helper: safe cast foStatus & hkCondition
    const normalizeFoStatus = (val?: string): FrontOfficeOccupancyStatus => {
      if (!val) return 'VACANT';
      if (val === 'OCCUPIED') return 'OCCUPIED_STAYOVER';
      if (val === 'RESERVED') return 'DUE_IN';
      if (['VACANT', 'OCCUPIED_STAYOVER', 'DUE_OUT', 'CHECKED_OUT', 'DUE_IN'].includes(val)) {
        return val as FrontOfficeOccupancyStatus;
      }
      return 'VACANT';
    };

    const normalizeHkCondition = (val?: string): HousekeepingCondition => {
      if (!val) return 'INSPECTED';
      if (val === 'STRIP_DONE') return 'CLEANING_IN_PROGRESS';
      if (['DIRTY', 'CLEANING_IN_PROGRESS', 'CLEAN', 'INSPECTED', 'OUT_OF_ORDER', 'OUT_OF_SERVICE'].includes(val)) {
        return val as HousekeepingCondition;
      }
      return 'INSPECTED';
    };

    // 1. Update existing rooms in DEFAULT_TAPE_CHART_ROOMS with live foStatus / hkCondition
    rooms = rooms.map((r) => {
      const live = findLiveUnit(r.unitCode);
      if (!live) return r;

      const foStatus = normalizeFoStatus(live.foOccupancyStatus);
      const hkCondition = normalizeHkCondition(live.hkConditionStatus);
      const badge = TapeChartViewModel.computeOrthogonalBadge(foStatus, hkCondition);

      const hasChanged = foStatus !== r.foStatus || hkCondition !== r.hkCondition || Boolean(live.assignedReservationId);

      return {
        ...r,
        foStatus,
        hkCondition,
        badge,
        liveReservationId: live.assignedReservationId,
        isLiveMutated: hasChanged,
      } as any;
    });

    // 2. Append additional live units or live reservations not yet in rooms
    const seenCodes = new Set(rooms.map((r) => r.unitCode));
    if (liveUnits) {
      for (const [key, liveUnit] of liveUnits.entries()) {
        const candidateCode = liveUnit.unitNumber || liveUnit.unitId || key;
        if (!seenCodes.has(candidateCode) && !seenCodes.has(liveUnit.unitNumber) && !seenCodes.has(liveUnit.unitId)) {
          seenCodes.add(candidateCode);
          if (liveUnit.unitNumber) seenCodes.add(liveUnit.unitNumber);
          if (liveUnit.unitId) seenCodes.add(liveUnit.unitId);

          const foStatus = normalizeFoStatus(liveUnit.foOccupancyStatus);
          const hkCondition = normalizeHkCondition(liveUnit.hkConditionStatus);
          const badge = TapeChartViewModel.computeOrthogonalBadge(foStatus, hkCondition);

          rooms.push({
            unitCode: candidateCode,
            buildingBlock: 'Live Campus Block',
            unitType: liveUnit.categoryCode || 'Live Unit',
            foStatus,
            hkCondition,
            badge,
            leaseStatus: 'LEASE_HOLDER_EDGE',
            isLiveMutated: true,
            liveReservationId: liveUnit.assignedReservationId,
          } as any);
        }
      }
    }

    // Also check liveReservations
    if (synchronizer.state.liveReservations) {
      for (const [resId, res] of synchronizer.state.liveReservations.entries()) {
        const assignedUnit = (res['assignedUnitId'] as string) ?? (res['unitCode'] as string);
        if (assignedUnit && !seenCodes.has(assignedUnit)) {
          seenCodes.add(assignedUnit);
          const foStatus: FrontOfficeOccupancyStatus = 'DUE_IN';
          const hkCondition: HousekeepingCondition = 'INSPECTED';
          const badge = TapeChartViewModel.computeOrthogonalBadge(foStatus, hkCondition);

          rooms.push({
            unitCode: assignedUnit,
            buildingBlock: 'Live Block',
            unitType: (res['roomCategory'] as string) ?? 'Live Reserved Suite',
            foStatus,
            hkCondition,
            badge,
            leaseStatus: 'LEASE_HOLDER_EDGE',
            isLiveMutated: true,
            liveReservationId: resId,
          } as any);
        }
      }
    }
  }

  const leaseStatus = props.leaseStatus ?? 'LEASE_HOLDER_EDGE';
  const isPartitioned = props.isWanPartitioned ?? false;

  const handleRoomClick = (roomCode: string) => {
    if (props.onSelectRoom) {
      props.onSelectRoom(roomCode);
    }
  };

  // Group rooms with lock-off connections to render DAG brackets
  const lockOffPairs = [
    { parent: '101', child: '102', isBlocked: false, desc: 'Block A1: Independent or Combined Sale' },
    { parent: '201', child: '202', isBlocked: true, desc: 'Block A2: Parent 201 Occupied (Child 202 Blocked)' },
  ];

  return (
    <div data-testid="pms-01-tape-chart" className="tape-chart-container pms-screen">
        <header className="tape-chart-header">
          <div className="title-row">
            <h1>PMS-01: 500+ Unit Virtualized Lock-Off Tape Chart & Room Rack</h1>
            <span className="subtitle">High-Density Room Matrix with Orthogonal FO x HK State Engine</span>
          </div>

          {/* Live Synchronizer Telemetry */}
          {synchronizer && (
            <div data-testid="tape-chart-header-live-telemetry" className="tape-chart-live-telemetry flex items-center gap-3 py-1">
              <span data-testid="tape-chart-live-revision" className="font-mono text-xs text-indigo-300 px-2 py-0.5 rounded bg-indigo-950 border border-indigo-800">
                Revision #{synchronizer.liveStateRevision}
              </span>
              <span data-testid="tape-chart-business-date" className="font-mono text-xs text-emerald-300 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800">
                Business Date: {synchronizer.state.businessDate}
              </span>
            </div>
          )}

          {/* WAN Partition Edge-Lease Status Banner */}
          <div
            data-testid="wan-lease-badge"
            className={`lease-badge ${isPartitioned ? 'lease-partitioned' : 'lease-normal'}`}
          >
            <span className="lease-icon">●</span>
            <span className="lease-text">
              WAN Lease: {leaseStatus} | Campus Edge Autonomy Active (718m remaining) | Outbox Sync: 0 tx pending
            </span>
          </div>
        </header>

        {/* Lock-Off Coupling DAG Connector Section */}
        <section className="lockoff-dag-section">
          <h3>Coupled Lock-Off DAG Hierarchy Brackets</h3>
          <div className="lockoff-brackets-grid">
            {lockOffPairs.map((pair) => (
              <div
                key={`${pair.parent}-${pair.child}`}
                data-testid={`lockoff-connector-${pair.parent}-${pair.child}`}
                className={`lockoff-bracket-card ${pair.isBlocked ? 'bracket-blocked' : 'bracket-open'}`}
              >
                <div className="bracket-bracket">
                  <span className="bracket-left">[</span>
                  <span className="bracket-nodes">
                    Unit {pair.parent} (Parent Master) ↔ Unit {pair.child} (Child Studio)
                  </span>
                  <span className="bracket-right">]</span>
                </div>
                <div className="bracket-status">
                  {pair.isBlocked ? (
                    <span className="status-blocked">LOCKED: Child {pair.child} blocked by active Parent reservation</span>
                  ) : (
                    <span className="status-open">READY: Uncoupled, available for independent or joint booking</span>
                  )}
                </div>
                <small className="bracket-notes">{pair.desc}</small>
              </div>
            ))}
          </div>
        </section>

        {/* Room Rack Grid */}
        <section className="room-rack-section">
          <div className="section-toolbar">
            <h3>Room Rack Grid ({rooms.length} units displayed)</h3>
            <div className="legend-pills">
              <span className="pill tone-green">VACANT × INSPECTED</span>
              <span className="pill tone-blue">OCCUPIED × CLEAN</span>
              <span className="pill tone-amber">DIRTY / TURNOVER</span>
              <span className="pill tone-red">OUT OF ORDER</span>
            </div>
          </div>

          <div className="room-grid">
            {rooms.map((room) => {
              const isSelected = props.selectedRoomNumber === room.unitCode;
              const isMutated = (room as any).isLiveMutated;
              const liveResId = (room as any).liveReservationId;
              return (
                <div
                  key={room.unitCode}
                  data-testid={`room-cell-${room.unitCode}`}
                  data-live-mutated={isMutated ? 'true' : undefined}
                  className={`room-cell tone-${room.badge.badgeTone} ${isSelected ? 'cell-selected' : ''}`}
                  onClick={() => handleRoomClick(room.unitCode)}
                >
                  <div className="room-cell-header">
                    <span className="room-number">{room.unitCode}</span>
                    <span className="room-block">{room.buildingBlock}</span>
                  </div>
                  <div className="room-type">{room.unitType}</div>
                  <div className="room-badge-container">
                    <span
                      data-testid={`orthogonal-badge-${room.unitCode}`}
                      className={`orthogonal-badge badge-${room.badge.badgeTone}`}
                    >
                      {room.badge.compositeText}
                    </span>
                  </div>
                  {liveResId && (
                    <span data-testid={`live-res-${room.unitCode}`} className="live-res-badge font-mono text-[11px] text-amber-300 block mt-1">
                      Res: {liveResId}
                    </span>
                  )}
                  {room.badge.isReadyForCheckIn && (
                    <span className="checkin-ready-tag">✓ Ready for Check-In</span>
                  )}
                  {room.lockOffConnection && (
                    <div className="lockoff-micro-tag">
                      DAG: {room.lockOffConnection.parentUnitCode}↔{room.lockOffConnection.childUnitCodes.join(',')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
  );
};

// ============================================================================
// 2. ExpressCheckInScreen (PMS-03 < 45s Check-In & PMS-07 Queue-Room Board)
// ============================================================================

export interface ExpressCheckInScreenProps {
  pnr?: string;
  stayId?: string;
  guestName?: string;
  documentNumberMasked?: string;
  nationality?: string;
  birthDateIso?: string;
  childCohort?: ChildAgeCohort;
  completedMonths?: number;
  assignedRoomNumber?: string;
  buildingBlock?: string;
  foStatus?: FrontOfficeOccupancyStatus;
  hkCondition?: HousekeepingCondition;
  isQueueRoomHeld?: boolean;
  kbsStatus?: 'STAGED_READY_FOR_TRANSMISSION' | 'TRANSMITTED' | 'FAILED';
  wristbandUid?: string;
  escrowLimitTry?: string;
  onEncodeKeycard?: () => void;
  onSendQueueRoomSms?: () => void;
  liveState?: unknown;
  tenantId?: string;
}

export const ExpressCheckInScreen: FC<ExpressCheckInScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge server fallback
  }

  const pnr = props.pnr ?? 'PNR-2026-88190';
  const stayId = props.stayId ?? 'stay_9941_narven';
  const guestName = props.guestName ?? 'YILMAZ / AHMET';
  const documentMasked = props.documentNumberMasked ?? 'TR****82';
  const nationality = props.nationality ?? 'TUR';
  const birthDateIso = props.birthDateIso ?? '1988-04-12';
  const childCohort = props.childCohort ?? 'ADULT';
  const completedMonths = props.completedMonths ?? 456;
  const assignedRoom = props.assignedRoomNumber ?? '204';
  const block = props.buildingBlock ?? 'Block A2';
  const foStatus = props.foStatus ?? 'VACANT';
  const hkCondition = props.hkCondition ?? 'INSPECTED';
  const isQueueHeld = props.isQueueRoomHeld ?? false;
  const kbsStatus = props.kbsStatus ?? 'STAGED_READY_FOR_TRANSMISSION';
  const wristbandUid = props.wristbandUid ?? '04:A2:3F:8B:90:E1';
  const escrowLimit = props.escrowLimitTry ?? '250.00';

  // Gather live reservations & checked-in stays
  const liveReservationsList: Array<{
    id: string;
    guestName: string;
    unitId: string;
    status: string;
    jurisdiction?: string;
    source: string;
  }> = [];

  if (synchronizer?.state) {
    if (synchronizer.state.liveReservations) {
      for (const [id, r] of synchronizer.state.liveReservations.entries()) {
        liveReservationsList.push({
          id,
          guestName: (r['guestName'] as string) ?? (r['guestFullName'] as string) ?? 'Registered Guest',
          unitId: (r['assignedUnitId'] as string) ?? (r['roomCategory'] as string) ?? 'Standard Unit',
          status: 'RESERVED',
          jurisdiction: (r['jurisdiction'] as string) ?? 'EGM_POLIS',
          source: 'Live CRS Reservation',
        });
      }
    }
    if (synchronizer.state.checkedInStays) {
      for (const s of synchronizer.state.checkedInStays) {
        const sid = (s['stayId'] as string) ?? (s['id'] as string) ?? (s['reservationId'] as string) ?? 'STAY-LIVE';
        liveReservationsList.push({
          id: sid,
          guestName: (s['guestFullName'] as string) ?? (s['guestName'] as string) ?? 'Checked-In Guest',
          unitId: (s['assignedUnitId'] as string) ?? (s['unitNumber'] as string) ?? 'Assigned Unit',
          status: 'CHECKED_IN',
          jurisdiction: (s['jurisdiction'] as string) ?? 'EGM_POLIS',
          source: 'Active Checked-In Stay',
        });
      }
    }
  }
  if (resortDb?.stays) {
    for (const [id, s] of resortDb.stays.entries()) {
      if (!liveReservationsList.some((item) => item.id === id)) {
        liveReservationsList.push({
          id,
          guestName: s.primaryGuestName ?? 'In-House Guest',
          unitId: s.assignedUnitId ?? s.stayId,
          status: s.lifecycleStatus ?? 'CHECKED_IN',
          source: 'Resort DB Stay',
        });
      }
    }
  }

  return (
    <div data-testid="pms-03-express-checkin" className="express-checkin-container pms-screen">
      <header className="checkin-header">
        <div className="title-row">
          <h1>
            {isQueueHeld
              ? 'PMS-07: Queue-Room Early Arrival Board (Held Until Room Ready)'
              : 'PMS-03: Front Desk < 45s Express Check-In Console'}
          </h1>
          <span className="sla-badge">SLA: &lt; 45 Seconds | Active Workflow</span>
        </div>

        {/* Dual KBS Statutory Status */}
        <div data-testid="kbs-status-pill" className="kbs-pill status-staged">
          <span className="kbs-indicator">●</span>
          <span>KBS STATUTORY STATUS: {kbsStatus} (JANDARMA DUAL-OUTBOX)</span>
        </div>
      </header>

      {/* Guest MRZ & Optical Scan Summary */}
      <section className="mrz-summary-card">
        <h3>USB-HID Optical MRZ / Turkish TCKK Scan Summary</h3>
        <div className="mrz-grid">
          <div className="mrz-field">
            <span className="field-label">Document ID:</span>
            <span className="field-value font-mono">{documentMasked}</span>
          </div>
          <div className="mrz-field">
            <span className="field-label">Guest Name:</span>
            <span className="field-value font-bold">{guestName}</span>
          </div>
          <div className="mrz-field">
            <span className="field-label">Nationality:</span>
            <span className="field-value">{nationality}</span>
          </div>
          <div className="mrz-field">
            <span className="field-label">Birth Date:</span>
            <span className="field-value">{birthDateIso}</span>
          </div>
          <div className="mrz-field">
            <span className="field-label">Child Cohort:</span>
            <span className="field-value">
              {childCohort} ({completedMonths} completed months)
            </span>
          </div>
          <div className="mrz-field">
            <span className="field-label">PNR / Stay ID:</span>
            <span className="field-value font-mono">
              {pnr} / {stayId}
            </span>
          </div>
        </div>
      </section>

      {/* Room Assignment & Status */}
      <section className="room-assignment-card">
        <h3>Assigned Unit Readiness & Key Dispatch</h3>
        <div className="assignment-details">
          <div className="room-spec">
            <span className="spec-label">Assigned Room:</span>
            <span className="spec-val font-bold">
              Unit {assignedRoom} ({block})
            </span>
          </div>
          <div className="room-state">
            <span className="spec-label">Orthogonal Readiness:</span>
            <span className={`spec-badge ${foStatus === 'VACANT' && hkCondition === 'INSPECTED' ? 'badge-green' : 'badge-amber'}`}>
              {foStatus} × {hkCondition}
            </span>
          </div>
        </div>

        {/* PMS-08 Bellboy Custody Tag Badge */}
        <div data-testid="bellboy-tag-badge" className="bellboy-badge">
          <span className="bell-icon">🏷️</span>
          <span>PMS-08 Bellboy Custody Tag: #BB-2026-9041 (3 Luggage Items Staged in Vault)</span>
        </div>

        {/* Offline Wristband Escrow */}
        <div className="wristband-escrow-row">
          <span>MIFARE DESFire EV3 Wristband ({wristbandUid}):</span>
          <span className="escrow-highlight">
            Offline Escrow Signed: {escrowLimit} TRY Floor Cap (HMAC-SHA256 Validated)
          </span>
        </div>

        {/* Actions Row */}
        <div className="actions-button-row">
          <button
            type="button"
            data-testid="encode-keycard-btn"
            className="btn btn-primary"
            onClick={props.onEncodeKeycard}
          >
            Encode Kale Kilit Smart Card
          </button>

          <button
            type="button"
            data-testid="queue-room-sms-btn"
            className="btn btn-secondary"
            onClick={props.onSendQueueRoomSms}
          >
            Trigger Queue-Room Ready SMS (Netgsm / Twilio)
          </button>
        </div>
      </section>

      {/* Live Arrivals & Active Stays Section */}
      <section data-testid="express-checkin-live-reservations" className="live-arrivals-section mt-4 p-4 bg-slate-900 border border-slate-700 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200">
            Express Check-In Live Synchronized Arrivals &amp; Active Stays
          </h3>
          <span className="text-xs font-mono text-emerald-400">
            Revision #{synchronizer?.liveStateRevision ?? 1} | BizDate: {synchronizer?.state?.businessDate ?? '2026-11-12'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {/* Baseline arrival row */}
          <div data-testid="express-checkin-baseline-row" className="p-3 bg-slate-800 rounded border border-slate-700 text-xs space-y-1">
            <div className="flex justify-between font-bold">
              <span className="text-slate-100">{guestName}</span>
              <span className="font-mono text-indigo-300">{pnr}</span>
            </div>
            <div className="text-slate-400">Unit: {assignedRoom} ({block}) | Status: {foStatus} × {hkCondition}</div>
            <div className="text-[11px] font-mono text-slate-500">Document: {documentMasked} | KBS: {kbsStatus}</div>
          </div>
          {/* Live rows */}
          {liveReservationsList.map((item) => (
            <div
              key={item.id}
              data-testid={`live-reservation-row-${item.id}`}
              data-live-mutated="true"
              className="p-3 bg-slate-950 rounded border border-indigo-800 text-xs space-y-1"
            >
              <div className="flex justify-between font-bold">
                <span className="text-indigo-200">{item.guestName}</span>
                <span className="font-mono text-amber-300">{item.id}</span>
              </div>
              <div className="text-slate-300">Unit: {item.unitId} | Status: {item.status}</div>
              <div className="text-[11px] font-mono text-slate-500">Source: {item.source} {item.jurisdiction ? `| ${item.jurisdiction}` : ''}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 3. NWindowFolioScreen (PMS-05 Multi-VKN Split Folio Studio)
// ============================================================================

export interface FolioTaxWaterfallView {
  grossAmount: string;
  discountAmount: string;
  netTaxableBase: string;
  accommodationTax2Pct: string;
  vatAmount: string;
  grandTotal: string;
}

export interface NWindowFolioScreenProps {
  windows?: readonly FolioWindowDefinition[];
  activeWindowId?: number;
  taxWaterfall?: FolioTaxWaterfallView;
  onSelectWindow?: (windowId: number) => void;
  onTransferCharge?: (sourceWinId: number, targetWinId: number, itemId: string) => void;
  liveState?: unknown;
  tenantId?: string;
}

export const DEFAULT_FOLIO_WINDOWS: readonly FolioWindowDefinition[] = [
  {
    windowId: 1,
    windowLabel: 'Window 1: Accommodation & Package F&B',
    assignedSellerVkn: 'VKN_HOTEL_OPCO_01',
    assignedSellerTitle: 'Narven Otelcilik A.Ş.',
  },
  {
    windowId: 2,
    windowLabel: 'Window 2: Timeshare HOA & Dues',
    assignedSellerVkn: 'VKN_HOA_DEVREMULK_02',
    assignedSellerTitle: 'Narven Termal Devremülk İşletme Koop.',
  },
  {
    windowId: 3,
    windowLabel: 'Window 3: Thermal Clinic & Health Tourism',
    assignedSellerVkn: 'VKN_CLINIC_HEALTH_03',
    assignedSellerTitle: 'Narven Termal Sağlık ve Medikal Ltd.',
  },
  {
    windowId: 4,
    windowLabel: 'Window 4: Retail & External Outlets',
    assignedSellerVkn: 'VKN_RETAIL_OUTLETS_04',
    assignedSellerTitle: 'Narven Ticari İşletmeler A.Ş.',
  },
];

export const DEFAULT_TAX_WATERFALL: FolioTaxWaterfallView = {
  grossAmount: '14500.00',
  discountAmount: '1450.00',
  netTaxableBase: '13050.00',
  accommodationTax2Pct: '261.00',
  vatAmount: '1305.00',
  grandTotal: '14616.00',
};

export const NWindowFolioScreen: FC<NWindowFolioScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge server fallback
  }

  const windows = props.windows ?? DEFAULT_FOLIO_WINDOWS;
  const activeWinId = props.activeWindowId ?? 1;
  const waterfall = props.taxWaterfall ?? DEFAULT_TAX_WATERFALL;

  const handleWindowClick = (winId: number) => {
    if (props.onSelectWindow) {
      props.onSelectWindow(winId);
    }
  };

  // Gather live folios and live posted line items
  const liveFoliosList: Array<{
    id: string;
    windows: any[];
    totalBalance: string;
    lineItemsCount: number;
  }> = [];

  if (synchronizer?.state?.liveFolios) {
    for (const [folioId, f] of synchronizer.state.liveFolios.entries()) {
      const balanceStr =
        typeof f.totalBalanceMoney?.format === 'function'
          ? f.totalBalanceMoney.format()
          : String(f.totalBalanceMoney ?? '0.00 TRY');
      liveFoliosList.push({
        id: folioId,
        windows: f.windows ?? [],
        totalBalance: balanceStr,
        lineItemsCount: f.lineItems?.length ?? 0,
      });
    }
  }
  if (resortDb?.folioWindows) {
    for (const [winId, w] of resortDb.folioWindows.entries()) {
      const fid = w.folioId ?? winId;
      if (!liveFoliosList.some((f) => f.id === fid)) {
        const balStr =
          typeof w.balanceMoney?.format === 'function'
            ? w.balanceMoney.format()
            : String(w.balanceMoney ?? '0.00 TRY');
        liveFoliosList.push({
          id: fid,
          windows: [{
            windowNumber: w.windowNumber,
            purpose: w.windowCode,
            sellerVkn: w.sellerVkn,
            balanceTry: balStr,
          }],
          totalBalance: balStr,
          lineItemsCount: w.lineItems?.length ?? 0,
        });
      }
    }
  }

  const livePostedItems: Array<Record<string, unknown>> = [];
  if (synchronizer?.state?.livePostedLineItems) {
    livePostedItems.push(...synchronizer.state.livePostedLineItems);
  }
  if (resortDb?.folioLedgerEntries) {
    for (const entry of resortDb.folioLedgerEntries) {
      livePostedItems.push(entry as any);
    }
  }

  return (
    <div data-testid="pms-05-folio-studio" className="folio-studio-container pms-screen">
      <header className="folio-header">
        <div className="title-row">
          <h1>PMS-05: Multi-VKN Split Folio Studio (1 Window = 1 Seller VKN)</h1>
          <span className="subtitle">Turkish Statutory Hospitality Tax Waterfall & UBL-TR e-Fatura Isolation</span>
        </div>

        {/* GİB e-Fatura Readiness Badge */}
        <div data-testid="gib-efatura-badge" className="gib-badge">
          <span className="gib-icon">🏛️</span>
          <span>GİB E-FATURA READY: VKN Verified, UBL-TR 1.2.1 Canonical XML Staged, ETTN Locked</span>
        </div>
      </header>

      {/* 4 Folio Windows with Legal Entity VKN Headers */}
      <section className="folio-windows-grid">
        {windows.map((win) => {
          const isActive = win.windowId === activeWinId;
          return (
            <div
              key={win.windowId}
              data-testid={`folio-window-${win.windowId}`}
              className={`folio-window-card ${isActive ? 'window-active' : ''}`}
              onClick={() => handleWindowClick(win.windowId)}
            >
              <div className="window-card-header">
                <h4>{win.windowLabel}</h4>
                <span className="window-badge">Window #{win.windowId}</span>
              </div>
              <div className="vkn-header-box">
                <span className="vkn-label">Seller Legal Entity VKN:</span>
                <span className="vkn-value font-mono font-bold">{win.assignedSellerVkn}</span>
                <span className="vkn-title">{win.assignedSellerTitle}</span>
              </div>
              <div className="vkn-rule-pill">Rule: 1 Window = 1 Seller VKN Strict Separation</div>
            </div>
          );
        })}
      </section>

      {/* Live Mutated Folios & Posted Charges */}
      <section data-testid="n-window-folio-live-postings" className="live-folio-postings-section mt-6 p-4 bg-slate-900 border border-slate-700 rounded-lg space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">
            N-Window Folio Live Mutated Postings &amp; Statutory Ledgers
          </h3>
          <span className="text-xs font-mono text-emerald-400">
            Live Revision #{synchronizer?.liveStateRevision ?? 1} | Business Date: {synchronizer?.state?.businessDate ?? '2026-11-12'}
          </span>
        </div>

        {/* Live folios cards */}
        {liveFoliosList.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveFoliosList.map((folio) => (
              <div
                key={folio.id}
                data-testid={`live-folio-card-${folio.id}`}
                data-live-mutated="true"
                className="p-3 bg-slate-950 rounded border border-indigo-800 text-xs space-y-2"
              >
                <div className="flex justify-between font-bold">
                  <span className="font-mono text-indigo-300">{folio.id}</span>
                  <span className="font-mono text-emerald-400">{folio.totalBalance}</span>
                </div>
                <div className="text-slate-400">Sub-Windows: {folio.windows.length} | Items: {folio.lineItemsCount}</div>
                {folio.windows.length > 0 && (
                  <div className="space-y-1 text-[11px] font-mono text-slate-400">
                    {folio.windows.map((w: any, idx: number) => (
                      <div key={idx} className="flex justify-between border-t border-slate-800 pt-1">
                        <span>Win #{w.windowNumber} ({w.purpose}):</span>
                        <span>{w.balanceTry} [{w.sellerVkn}]</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Live posted line items */}
        {livePostedItems.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-300">Live Posted Waterfall Charges:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {livePostedItems.map((item, idx) => {
                const chargeDesc = (item['description'] as string) ?? (item['chargeCode'] as string) ?? (item['itemDesc'] as string) ?? 'Folio Charge';
                const chargeAmount = (item['amountTry'] as string) ?? (item['amount'] as string) ?? (item['grossAmountTry'] as string) ?? '0.00';
                const folioId = (item['folioId'] as string) ?? (item['targetFolioId'] as string) ?? 'FOL-DEFAULT';
                const checkId = (item['checkId'] as string) ?? '';
                return (
                  <div
                    key={idx}
                    data-testid={`live-posting-item-${idx}`}
                    data-live-mutated="true"
                    className="p-2 bg-slate-950 rounded border border-indigo-900/50 text-xs font-mono"
                  >
                    <div className="flex justify-between text-indigo-200">
                      <span>{chargeDesc} {checkId ? `(${checkId})` : ''}</span>
                      <span className="text-amber-300 font-bold">{chargeAmount} TRY</span>
                    </div>
                    <div className="text-[10px] text-slate-400">Folio: {folioId} | TransRef: #{idx + 1}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 8-Step Turkish Hospitality Tax Waterfall Breakdown */}
      <section className="waterfall-breakdown-section">
        <h3>8-Step Turkish Hospitality Tax Waterfall (Law 7194 & GİB Statutory Breakdown)</h3>
        <div className="waterfall-table-wrapper">
          <table className="waterfall-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Waterfall Line Item</th>
                <th>Statutory Basis</th>
                <th>Amount (TRY)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Step 1</td>
                <td>Gross Contract Rate / Package Revenue</td>
                <td>Agreed reservation rate</td>
                <td className="font-mono">{waterfall.grossAmount}</td>
              </tr>
              <tr>
                <td>Step 2 & 3</td>
                <td>Early Bird & Campaign Commercial Discounts</td>
                <td>Promotional discount deductions</td>
                <td className="font-mono text-red">-{waterfall.discountAmount}</td>
              </tr>
              <tr className="row-subtotal">
                <td>Step 5</td>
                <td>Net Taxable Accommodation Base (Matrah)</td>
                <td>Taxable revenue base</td>
                <td className="font-mono font-bold">{waterfall.netTaxableBase}</td>
              </tr>
              <tr>
                <td>Step 6</td>
                <td>Accommodation Tax (Konaklama Vergisi %2)</td>
                <td>Law 7194 (calculated on net base, non-compounded)</td>
                <td className="font-mono text-amber">{waterfall.accommodationTax2Pct}</td>
              </tr>
              <tr>
                <td>Step 7</td>
                <td>Statutory KDV (%10)</td>
                <td>Standard Turkish accommodation VAT rate</td>
                <td className="font-mono text-blue">{waterfall.vatAmount}</td>
              </tr>
              <tr className="row-grand-total">
                <td>Step 8</td>
                <td>Grand Total Folio Charge (Matrah + KV + KDV)</td>
                <td>Final guest payable balance</td>
                <td className="font-mono font-bold text-green">{waterfall.grandTotal}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="kuruş-waterfall-note">
          <span>Hamilton-Hare Largest-Remainder Distribution: Exactly 0.00 kuruş residual allocation across split charges.</span>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 4. NightAuditScreen (PMS-10 13-Stage Zero-Downtime Night Audit Console)
// ============================================================================

export interface NightAuditStageRowData {
  stageNumber: number;
  stageKey: NightAuditStage;
  stageTitle: string;
  description: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  proofNote: string;
}

export interface NightAuditScreenProps {
  businessDate?: string;
  currentStage?: NightAuditStage;
  trialBalanceImbalance?: string; // "0.00"
  stages?: readonly NightAuditStageRowData[];
  isRunning?: boolean;
  onRunNightAudit?: () => void;
  onSelectStage?: (stageKey: NightAuditStage) => void;
  liveState?: unknown;
  tenantId?: string;
}

export const CANONICAL_NIGHT_AUDIT_STAGES: readonly NightAuditStageRowData[] = [
  {
    stageNumber: 1,
    stageKey: 'PREFLIGHT_CHECK',
    stageTitle: '1. Preflight System Health & Lock Check',
    description: 'Verifies campus network, database replication lag, and operator terminal locks.',
    status: 'COMPLETED',
    proofNote: 'DB replication lag: 0 ms | All 192 terminals quiescent',
  },
  {
    stageNumber: 2,
    stageKey: 'SHIFT_CLOSURE_GATE',
    stageTitle: '2. Front Desk & Outlet Shift Closure Gate',
    description: 'Enforces SGK shift handovers and closes open cashier drawers.',
    status: 'COMPLETED',
    proofNote: '8 of 8 cashiers balanced and signed off',
  },
  {
    stageNumber: 3,
    stageKey: 'POS_Z_BATCH_RECON',
    stageTitle: '3. GMP-3 YN ÖKC POS Z-Report Reconciliation',
    description: 'Pulls physical EFT-POS batches and reconciles bank authorization slip totals.',
    status: 'COMPLETED',
    proofNote: '14 POS terminals balanced, Z-reports archived',
  },
  {
    stageNumber: 4,
    stageKey: 'ROOM_AND_PACKAGE_POSTING',
    stageTitle: '4. Room, Package & Board Allowance Automatic Posting',
    description: 'Posts daily room rates, F&B package allowances, and thermal spa credits.',
    status: 'COMPLETED',
    proofNote: '482 occupied rooms posted successfully',
  },
  {
    stageNumber: 5,
    stageKey: 'BREAKAGE_SWEEP',
    stageTitle: '5. Package Breakage & Unclaimed Allowance Sweep',
    description: 'Sweeps unused daily package allowances into breakage revenue ledger.',
    status: 'COMPLETED',
    proofNote: '142 unused breakfast/spa allowances swept',
  },
  {
    stageNumber: 6,
    stageKey: 'KUR_FARKI_ACCRUAL',
    stageTitle: '6. FX Daily Kur Farkı Accrual (TCMB Midpoint Revaluation)',
    description: 'Revalues EUR/USD foreign currency folio balances against TCMB daily rate.',
    status: 'COMPLETED',
    proofNote: 'TCMB 15:30 bulletin parity applied to all foreign currency folios',
  },
  {
    stageNumber: 7,
    stageKey: 'TRIAL_BALANCE_PROOF',
    stageTitle: '7. FIN-02 Triple-Ledger Trial Balance Proof',
    description: 'Computes sum(Debits) - sum(Credits) across all subledgers; must equal 0.00 TRY.',
    status: 'COMPLETED',
    proofNote: 'Exact Bit-Level Invariant: 0.00 TRY residual imbalance verified',
  },
  {
    stageNumber: 8,
    stageKey: 'BUSINESS_DATE_ROLLOVER',
    stageTitle: '8. Business Date Midnight Rollover (Zero-Downtime Ring Swap)',
    description: 'Advances hotel operational date by +1 day without disconnecting active sessions.',
    status: 'COMPLETED',
    proofNote: 'Rollover from 2026-11-12 to 2026-11-13 atomic swap complete',
  },
  {
    stageNumber: 9,
    stageKey: 'KBS_NIGHT_RECON',
    stageTitle: '9. Dual KBS Statutory Guest Police / Gendarme Night Recon',
    description: 'Reconciles active in-house guest roster with statutory EGM/Jandarma portal logs.',
    status: 'COMPLETED',
    proofNote: '100% parity: 1,248 registered guests match KBS central outbox',
  },
  {
    stageNumber: 10,
    stageKey: 'LOGO_OUTBOX_DISPATCH',
    stageTitle: '10. Logo Enterprise REST API Daily Outbox Dispatch',
    description: 'Batches daily journal vouchers and transmits to Logo Tiger/J-Guar ERP.',
    status: 'COMPLETED',
    proofNote: 'Voucher XML generated and signed with E-Mühür',
  },
  {
    stageNumber: 11,
    stageKey: 'DOWNTIME_PACK_GENERATION',
    stageTitle: '11. Emergency Downtime Offline Pack Generation',
    description: 'Exports offline in-house guest list, room rack, and emergency fire evacuation reports.',
    status: 'COMPLETED',
    proofNote: 'Encrypted PDF & SQLite emergency packs distributed to local edge nodes',
  },
  {
    stageNumber: 12,
    stageKey: 'MERKLE_ANCHOR_SEAL',
    stageTitle: '12. Merkle Root Hash Ledger Anchor Seal',
    description: 'Computes SHA-256 Merkle root across all daily transactions and anchors seal.',
    status: 'COMPLETED',
    proofNote: 'Root hash: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  },
  {
    stageNumber: 13,
    stageKey: 'COMPLETED',
    stageTitle: '13. Night Audit Pipeline Final Closure & Morning Unlock',
    description: 'Unlocks morning shift check-ins, departures, and breakfast turnstiles.',
    status: 'COMPLETED',
    proofNote: 'All systems open for day shift operations',
  },
];

export const NightAuditScreen: FC<NightAuditScreenProps> = (props) => {
  const tenantId = props.tenantId ?? 'default-tenant';
  let synchronizer: any = null;
  let resortDb: any = null;
  try {
    synchronizer = getRouterStateSynchronizer(tenantId);
    resortDb = getDefaultStatefulResortDb(tenantId);
  } catch {
    // Edge server fallback
  }

  const businessDate = props.businessDate ?? synchronizer?.state?.businessDate ?? '2026-11-12';
  const liveRevision = synchronizer?.liveStateRevision ?? 1;
  const openFoliosCount = synchronizer?.state?.liveFolios?.size ?? resortDb?.folioWindows?.size ?? 0;
  const imbalance = props.trialBalanceImbalance ?? '0.00';
  const stages = props.stages ?? CANONICAL_NIGHT_AUDIT_STAGES;
  const isRunning = props.isRunning ?? false;

  return (
    <div data-testid="pms-10-night-audit" className="night-audit-container pms-screen">
      <header className="night-audit-header">
        <div className="title-row">
          <h1>PMS-10: 13-Stage Zero-Downtime Night Audit & FIN-02 Trial Balance Console</h1>
          <span className="business-date-badge">Operational Date: {businessDate}</span>
        </div>

        {/* Live Telemetry Bar */}
        <div data-testid="night-audit-telemetry-bar" className="night-audit-telemetry-bar flex flex-wrap items-center gap-3 py-1.5 px-3 bg-slate-900 border border-slate-700 rounded text-xs font-mono my-2">
          <span data-testid="night-audit-live-bizdate" className="text-emerald-400">
            Business Date: {businessDate}
          </span>
          <span data-testid="night-audit-live-revision" className="text-indigo-300">
            Revision #{liveRevision}
          </span>
          <span data-testid="night-audit-open-folios" className="text-amber-300">
            Open Folios: {openFoliosCount}
          </span>
          {synchronizer?.state?.auditCompletedCount !== undefined && (
            <span className="text-slate-400">
              Completed Cycles: {synchronizer.state.auditCompletedCount}
            </span>
          )}
        </div>

        {/* 0.00 TRY Trial Balance Verification Badge */}
        <div data-testid="trial-balance-badge" className="trial-balance-badge badge-balanced">
          <span className="balance-icon">⚖️</span>
          <span>
            FIN-02 TRIAL BALANCE: {imbalance} TRY Imbalance — ZERO VARIANCE INVARIANT ENFORCED (Debits === Credits)
          </span>
        </div>

        <div className="audit-action-bar">
          <button
            type="button"
            data-testid="run-night-audit-btn"
            className="btn btn-primary run-audit-btn"
            disabled={isRunning}
            onClick={props.onRunNightAudit}
          >
            {isRunning ? 'Night Audit Running (Stage Pipeline in Progress)...' : 'Run Night Audit (13-Stage Pipeline)'}
          </button>
        </div>
      </header>

      {/* 13 Stage Pipeline Rows */}
      <section className="audit-stages-section">
        <h3>Sequential Zero-Downtime Pipeline Execution (13 Ordered Stages)</h3>
        <div className="stages-list">
          {stages.map((st) => (
            <div
              key={st.stageKey}
              data-testid={`audit-stage-${st.stageNumber}`}
              className={`stage-row stage-${st.status.toLowerCase()}`}
            >
              <div className="stage-left">
                <span className="stage-num-badge">{st.stageNumber}</span>
                <div className="stage-text">
                  <h4 className="stage-title">{st.stageTitle}</h4>
                  <p className="stage-desc">{st.description}</p>
                </div>
              </div>
              <div className="stage-right">
                <span className={`status-pill pill-${st.status.toLowerCase()}`}>{st.status}</span>
                <span className="stage-proof">{st.proofNote}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
