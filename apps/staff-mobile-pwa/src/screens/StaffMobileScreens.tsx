/**
 * @panoptesh/staff-mobile-pwa — Staff Mobile PWA TSX Screens
 *
 * Implements:
 * - MaidRoomTurnoverScreen (OPS-02, M-HK-01): Offline-first Maid Room Turnover,
 *   Shift Effort-Credit Progress Card, 2.5x Lock-Off Villa Multiplier,
 *   Minibar quick-tap logger (OPS-03), and HLC offline mutation queue counter.
 * - ValetAndPoolPlantScreen (PMS-08, OPS-05, SPA-06): Bellboy/Valet QR Custody & Vehicle Retrieval,
 *   and Thermal Pool Plant Telemetry & Industrial Backwash Safety Interlock alert.
 */

import { h, Fragment, humanizeEnum, formatStaffName, formatDisplayRef, getInitials, type VNode, type FC } from '@panoptesh/ui';
import type { HkTaskCorridorStatus } from '@panoptesh/contracts';

void Fragment;
export type StaffMobileNode = VNode;

// ============================================================================
// 0. Live In-Memory Staff Mobile State Store & Default Fixtures
// ============================================================================

export type StaffHkCondition =
  | 'DIRTY'
  | 'CLEANING_IN_PROGRESS'
  | 'CLEAN'
  | 'CLEAN_UNINSPECTED'
  | 'INSPECTED'
  | 'OUT_OF_ORDER'
  | 'OUT_OF_SERVICE';
export type StaffValetStatus = 'PARKED' | 'REQUESTED' | 'RETRIEVING' | 'DELIVERED';
export type StaffCmmsDefectCategory =
  | 'HVAC_GEOTHERMAL'
  | 'PLUMBING_THERMAL'
  | 'KALE_LOCK_BATTERY'
  | 'FURNITURE_DEMIRBAS';
export type StaffCmmsSeverity = 'ROUTINE' | 'URGENT' | 'OOO_BLOCKING';

export interface LiveRoomTurnover {
  roomNumber: string;
  blockCode: string;
  foStatus?: string;
  hkCondition: StaffHkCondition;
  assignedMaidId: string;
  linenKitScanned: boolean;
  effortCredits?: number;
  isLockOffVilla?: boolean;
  stripDoneAtIso?: string;
  cleanStartedAtIso?: string;
  cleanDoneAtIso?: string;
  inspectedAtIso?: string;
  inspectionFailedReason?: string | null;
  sleepSkipDiscrepancy?: 'NONE' | 'DND' | 'SLEEP_OUT' | 'SKIP';
}

export interface LiveMinibarPosting {
  postingId: string;
  roomNumber: string;
  itemCode: string;
  amountTryFormatted: string;
}

export interface LivePoolReading {
  readingId: string;
  poolId: string;
  freeChlorinePpm: string;
  phLevel: string;
  tempCelsius: string;
  compliant: boolean;
}

export interface LiveValetTicket {
  ticketId: string;
  plateNumber: string;
  status: StaffValetStatus;
  guestName?: string;
  parkingZone?: string;
  evChargingKwh?: string;
}

export interface LiveCmmsWorkOrder {
  workOrderId: string;
  unitId: string;
  roomNumber: string;
  defectCategory: StaffCmmsDefectCategory;
  severity: StaffCmmsSeverity;
  description: string;
  reportedByStaffId: string;
  status: 'DISPATCHED_TO_CMMS' | 'IN_PROGRESS' | 'VERIFIED_CLOSED';
  createdAtIso: string;
}

export type StaffPreventiveMaintenanceTaskType =
  | 'HEAT_EXCHANGER_DESCALE'
  | 'KALE_LOCK_BATTERY_SWAP'
  | 'DEMIRBAS_INVENTORY_AUDIT'
  | 'FAN_COIL_FILTER_REPLACE';

export interface LivePreventiveMaintenanceLog {
  logId: string;
  assetId: string;
  unitOrZoneId: string;
  taskType: StaffPreventiveMaintenanceTaskType;
  sparePartSku: string;
  sparePartQtyUsed: number;
  technicianId: string;
  demirbasVerified: boolean;
  loggedAtIso: string;
}

export interface LiveStaffMobileStore {
  roomTurnovers: LiveRoomTurnover[];
  minibarPostings: LiveMinibarPosting[];
  poolReadings: LivePoolReading[];
  valetTickets: LiveValetTicket[];
  cmmsWorkOrders: LiveCmmsWorkOrder[];
  preventiveMaintenanceLogs: LivePreventiveMaintenanceLog[];
  completedEffortCredits?: number;
  offlineQueueCount?: number;
  revision: number;
}

export interface TurnoverRoomCard {
  readonly unitCode: string;
  readonly roomNumber: string;
  readonly unitType: string;
  readonly blockCode: string;
  readonly hkCondition: StaffHkCondition;
  readonly foStatus: 'DUE_IN' | 'VACANT' | 'CHECKED_OUT' | 'OCCUPIED_STAYOVER';
  readonly guestEta: string;
  readonly vipTier?: string;
  readonly effortCredits: string;
  readonly isLockOffVilla?: boolean;
  readonly nextCondition: StaffHkCondition;
  readonly nextStageLabel: string;
}

export const DEFAULT_TURNOVER_ROOMS: readonly TurnoverRoomCard[]  = [];

export interface MinibarItemDisplay {
  readonly itemCode: string;
  readonly sku?: string;
  readonly name: string;
  readonly count: number;
  readonly itemPriceTry: string;
  readonly priceTry?: string;
  readonly category?: string;
}

export const DEFAULT_MINIBAR_ITEMS: readonly MinibarItemDisplay[]  = [];

export interface ValetVehicleRecord {
  readonly ticketId: string;
  readonly ticketCode?: string;
  readonly licensePlate: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly parkingBay: string;
  readonly status: 'PARKED' | 'RETRIEVING' | 'READY_AT_CURB';
}

export const DEFAULT_VALET_TICKETS: readonly ValetVehicleRecord[]  = [];

export interface PoolSensorTelemetry {
  readonly freeChlorinePpm: string;
  readonly combinedChlorinePpm: string;
  readonly phValue: string;
  readonly orpMv: string;
  readonly tempCelsius: string;
  readonly backwashInterlockActive: boolean;
}

export const DEFAULT_POOL_SENSORS: PoolSensorTelemetry = {
  freeChlorinePpm: '0.00',
  combinedChlorinePpm: '0.00',
  phValue: '0.00',
  orpMv: '0',
  tempCelsius: '0.0',
  backwashInterlockActive: false,
};

export interface PoolCircuitPlantCard {
  readonly poolId: string;
  readonly poolName: string;
  readonly loopCode: string;
  readonly freeChlorinePpm: string;
  readonly phLevel: string;
  readonly tempCelsius: string;
  readonly orpMv: string;
  readonly statutoryBandCl: string;
  readonly statutoryBandPh: string;
  readonly compliant: boolean;
}

export const DEFAULT_POOL_CIRCUITS: readonly PoolCircuitPlantCard[]  = [];

function createInitialStaffMobileStore(): LiveStaffMobileStore {
  return {
    revision: 1,
    roomTurnovers: [],
    minibarPostings: [],
    poolReadings: [],
    valetTickets: [],
    cmmsWorkOrders: [],
    preventiveMaintenanceLogs: [],
  };
}

const staffMobileStoresByTenant = new Map<string, LiveStaffMobileStore>();

export function getLiveStaffMobileStore(tenantId: string = 'default'): LiveStaffMobileStore {
  let store = staffMobileStoresByTenant.get(tenantId);
  if (!store) {
    store = createInitialStaffMobileStore();
    staffMobileStoresByTenant.set(tenantId, store);
  }
  return store;
}

export function resetLiveStaffMobileStore(tenantId: string = 'default'): LiveStaffMobileStore {
  const fresh = createInitialStaffMobileStore();
  staffMobileStoresByTenant.set(tenantId, fresh);
  return fresh;
}

// ============================================================================
// 1. MaidRoomTurnoverScreen (OPS-02, M-HK-01, OPS-03)
// ============================================================================

export interface MaidRoomTurnoverScreenProps {
  readonly roomNumber?: string;
  readonly maidName?: string;
  readonly maidStaffId?: string;
  readonly status?: HkTaskCorridorStatus;
  readonly effortCredits?: string;
  readonly offlineQueueCount?: number;
  readonly activeView?: 'hk' | 'maintenance';
  readonly isSupervisor?: boolean;
  readonly turnoverRooms?: readonly TurnoverRoomCard[];
  readonly minibarItems?: readonly MinibarItemDisplay[];
  readonly assets?: readonly {
    readonly assetId: string;
    readonly statusLabel: string;
    readonly badgeTone?: 'green' | 'blue' | 'amber';
  }[];
  readonly onTransitionStage?: (toStatus: HkTaskCorridorStatus) => void;
  readonly onAdvanceStage?: (unitCode: string) => void;
  readonly onTapMinibar?: (itemCode: string) => void;
  readonly onTapMinibarItem?: (sku: string) => void;
  readonly onReportDemirbas?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

function getConditionBorderStyle(condition: StaffHkCondition): string {
  switch (condition) {
    case 'DIRTY':
      return 'background: var(--surface-1); border: 1px solid var(--border-hairline); border-left: 4px solid var(--accent-bronze);';
    case 'CLEANING_IN_PROGRESS':
      return 'background: var(--surface-1); border: 1px solid var(--border-hairline); border-left: 4px solid var(--status-info);';
    case 'CLEAN':
    case 'CLEAN_UNINSPECTED':
      return 'background: var(--surface-1); border: 1px solid var(--border-hairline); border-left: 4px solid var(--accent-primary);';
    case 'OUT_OF_ORDER':
    case 'OUT_OF_SERVICE':
      return 'background: var(--surface-1); border: 1px solid var(--border-hairline); border-left: 4px solid var(--status-crit);';
    case 'INSPECTED':
      return 'background: var(--surface-1); border: 1px solid var(--border-hairline); border-left: 4px solid var(--status-ok);';
  }
}
void getConditionBorderStyle;

export const MaidRoomTurnoverScreen: FC<MaidRoomTurnoverScreenProps> = ({
  roomNumber = 'Unassigned',
  maidName = 'Floor Attendant',
  maidStaffId = '',
  status = 'CLEAN_STARTED',
  effortCredits = '0.0',
  offlineQueueCount,
  activeView = 'hk',
  isSupervisor = false,
  turnoverRooms = DEFAULT_TURNOVER_ROOMS,
  minibarItems = DEFAULT_MINIBAR_ITEMS,
  assets = [],
  onTransitionStage,
  onAdvanceStage,
  onTapMinibar,
  onTapMinibarItem,
  onReportDemirbas,
  liveState,
  tenantId,
}) => {
  void effortCredits;
  const liveStore = (liveState as LiveStaffMobileStore | undefined) ?? getLiveStaffMobileStore(tenantId);
  const effectiveOfflineQueueCount = offlineQueueCount ?? liveStore.offlineQueueCount ?? 0;
  const completedTurnoversCredits = (liveStore.roomTurnovers ?? []).reduce((sum, r) => {
    const isSuiteOrVilla =
      r.isLockOffVilla === true ||
      /suite|villa|thermal|lock-off|deluxe/i.test(r.roomNumber);
    const weight = typeof r.effortCredits === 'number' ? r.effortCredits : isSuiteOrVilla ? 2.5 : 1.0;
    return r.hkCondition === 'INSPECTED' || r.hkCondition === 'CLEAN' ? sum + weight : sum;
  }, 0);
  const TARGET_SHIFT_EFFORT_CREDITS = 16.0;
  const effectiveEarnedCredits =
    typeof liveStore.completedEffortCredits === 'number'
      ? liveStore.completedEffortCredits
      : completedTurnoversCredits;

  const displayStaffName = formatStaffName(maidName, 'Attendant');
  const staffInitials = getInitials(displayStaffName, 'AT');
  const progressPct = Math.min(100, Math.round((effectiveEarnedCredits / TARGET_SHIFT_EFFORT_CREDITS) * 100));

  const getRoomCtaMeta = (hkCondition: StaffHkCondition) => {
    switch (hkCondition) {
      case 'DIRTY':
        return {
          label: 'Start Cleaning',
          nextCondition: 'CLEANING_IN_PROGRESS' as StaffHkCondition,
          ready: false,
          awaitingSupervisor: false,
          supervisorInspect: false,
          lockedOoo: false,
        };
      case 'CLEANING_IN_PROGRESS':
        return {
          label: 'Mark Clean (Request Inspection)',
          nextCondition: 'CLEAN_UNINSPECTED' as StaffHkCondition,
          ready: false,
          awaitingSupervisor: false,
          supervisorInspect: false,
          lockedOoo: false,
        };
      case 'CLEAN':
      case 'CLEAN_UNINSPECTED':
        return isSupervisor
          ? {
              label: '✓ Approve Inspected',
              nextCondition: 'INSPECTED' as StaffHkCondition,
              ready: false,
              awaitingSupervisor: false,
              supervisorInspect: true,
              lockedOoo: false,
            }
          : {
              label: 'Awaiting Supervisor Inspection',
              nextCondition: 'CLEAN_UNINSPECTED' as StaffHkCondition,
              ready: false,
              awaitingSupervisor: true,
              supervisorInspect: false,
              lockedOoo: false,
            };
      case 'OUT_OF_ORDER':
      case 'OUT_OF_SERVICE':
        return {
          label: hkCondition === 'OUT_OF_ORDER' ? 'Out of Order (CMMS Hold)' : 'Out of Service (CMMS Hold)',
          nextCondition: hkCondition,
          ready: false,
          awaitingSupervisor: false,
          supervisorInspect: false,
          lockedOoo: true,
        };
      case 'INSPECTED':
      default:
        return {
          label: 'Ready for Guest',
          nextCondition: 'INSPECTED' as StaffHkCondition,
          ready: true,
          awaitingSupervisor: false,
          supervisorInspect: false,
          lockedOoo: false,
        };
    }
  };

  const isMaintenanceView = activeView === 'maintenance';

  return (
    <div data-testid="ops-02-maid-turnover" class="maid-turnover-container">
      <div data-testid="maid-room-turnover-screen" class="flex flex-col gap-4">
        {!isMaintenanceView && (
          <div class="flex flex-col gap-4">
            {/* Compact Shift Quota Card (<= 92px) */}
            <header class="pwa-header" data-testid="hk-header">
          <div class="pwa-title-row">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <span class="neon-avatar" style="width:32px;height:32px;font-size:12px;">
                {staffInitials}
              </span>
              <div style="min-width:0;">
                <h1 class="pwa-unit editorial-serif" style="font-size:21px;font-weight:500;color:var(--text-primary);margin:0;">
                  {displayStaffName}
                </h1>
                <div style="font-size:12.5px;color:var(--text-secondary);">
                  Floor Queue · {turnoverRooms.length} Rooms Assigned
                </div>
              </div>
            </div>
            <div
              data-testid="effort-credit-badge"
              class="tabular-nums"
              style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;"
            >
              {effectiveEarnedCredits.toFixed(1)} / {TARGET_SHIFT_EFFORT_CREDITS.toFixed(1)} Cr
            </div>
          </div>

          <div
            data-testid="staff-hk-credit-tracker"
            data-earned-credits={effectiveEarnedCredits.toFixed(1)}
            class="w-full"
          >
            <div class="neon-progress-track">
              <div class="neon-progress-fill" style={`width: ${progressPct}%;`} />
            </div>
          </div>

          {effectiveOfflineQueueCount > 0 && (
            <div
              data-testid="offline-queue-badge"
              style="background:var(--status-warn-bg);color:var(--status-warn-text);border:1px solid rgba(245,158,11,0.3);border-radius:var(--radius-sm);padding:6px 10px;font-size:12px;font-weight:500;"
            >
              Pending sync: {effectiveOfflineQueueCount} updates queued
            </div>
          )}
        </header>

        {/* Room Turnover Cards FIRST (Immediate Actionability on Mobile & Desktop) */}
        <section class="turnover-stage-section">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <h3 style="font-family:var(--font-display);font-size:15px;font-weight:600;color:var(--text-primary);margin:0;">
              Assigned Rooms
            </h3>
            <span
              class="stage-value"
              data-testid="current-stage-value"
              style="font-size:12px;font-weight:500;color:var(--text-secondary);background:var(--surface-2);padding:3px 9px;border-radius:9999px;border:1px solid var(--border-hairline);"
            >
              {humanizeEnum(status)}
            </span>
          </div>

          {/* Responsive Room Turnover Cards Grid (2-col on desktop, 1-col on mobile) */}
          <div data-testid="turnover-grid" class="turnover-grid">
            {turnoverRooms.map((room) => {
              const cta = getRoomCtaMeta(room.hkCondition);
              const showEta = room.guestEta && room.guestEta.trim() !== '' && room.guestEta.trim() !== '-';
              const statusToneStyle =
                room.hkCondition === 'INSPECTED'
                  ? 'background:var(--status-ok-bg);color:var(--status-ok-text);'
                  : room.hkCondition === 'DIRTY'
                    ? 'background:var(--status-danger-bg);color:var(--status-crit-text);'
                    : room.hkCondition === 'CLEAN'
                      ? 'background:var(--status-info-bg);color:var(--status-info-text);'
                      : 'background:var(--status-warn-bg);color:var(--status-warn-text);';

              return (
                <div
                  key={room.unitCode}
                  data-testid={`turnover-card-${room.unitCode}`}
                  class={`turnover-card condition-${room.hkCondition.toLowerCase()}`}
                >
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                    <div style="min-width:0;">
                      <div class="tabular-nums" style="font-size:17px;font-weight:600;color:var(--text-primary);">
                        Room {room.unitCode}
                      </div>
                      <div style="font-size:12.5px;color:var(--text-secondary);margin-top:2px;">
                        {room.blockCode} · {humanizeEnum(room.foStatus)}
                      </div>
                    </div>
                    <span
                      data-testid={`hk-stage-badge-${room.unitCode}`}
                      style={`font-size:12px;font-weight:600;padding:3px 9px;border-radius:9999px;white-space:nowrap;${statusToneStyle}`}
                    >
                      {humanizeEnum(room.hkCondition)}
                    </span>
                  </div>

                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
                    <span
                      class="font-mono"
                      style="font-size:11.5px;color:var(--text-secondary);background:var(--surface-2);padding:2px 8px;border-radius:4px;"
                    >
                      +{room.effortCredits} Cr
                    </span>
                    {room.vipTier && (
                      <span style="font-size:11.5px;font-weight:600;background:var(--status-warn-bg);color:var(--status-warn-text);padding:2px 8px;border-radius:4px;">
                        {room.vipTier}
                      </span>
                    )}
                    {showEta && (
                      <span style="font-size:12px;color:var(--text-secondary);">{room.guestEta}</span>
                    )}
                  </div>

                  <div style="margin-top:4px;display:flex;flex-direction:column;gap:6px;">
                    {cta.ready ? (
                      <div
                        data-testid={`advance-stage-btn-${room.unitCode}`}
                        style="min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:var(--radius-sm);background:var(--status-ok-bg);color:var(--status-ok-text);font-size:13px;font-weight:600;border:1px solid rgba(34,197,94,0.25);"
                      >
                        ✓ Ready for Guest
                      </div>
                    ) : cta.lockedOoo ? (
                      <div
                        data-testid={`advance-stage-btn-${room.unitCode}`}
                        style="min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:var(--radius-sm);background:var(--status-danger-bg);color:var(--status-crit-text);font-size:12.5px;font-weight:600;border:1px solid rgba(239,68,68,0.25);"
                      >
                        {cta.label}
                      </div>
                    ) : cta.awaitingSupervisor ? (
                      <div
                        data-testid={`awaiting-supervisor-badge-${room.unitCode}`}
                        style="min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:var(--radius-sm);background:var(--status-info-bg);color:var(--status-info-text);font-size:12.5px;font-weight:600;border:1px solid rgba(56,189,248,0.3);"
                      >
                        ⏳ Awaiting Supervisor
                      </div>
                    ) : cta.supervisorInspect ? (
                      <div style="display:flex;gap:6px;">
                        <button
                          type="button"
                          data-testid={`approve-inspected-btn-${room.unitCode}`}
                          class="btn btn-primary"
                          style="flex:1;min-height:44px;font-size:13px;"
                          data-action="staff-hk-status"
                          data-unit-id={room.roomNumber}
                          data-unit-number={room.unitCode}
                          data-room-number={room.roomNumber}
                          data-condition="INSPECTED"
                          data-status="INSPECTED"
                          data-attendant-name={displayStaffName}
                          onClick={() => onAdvanceStage?.(room.unitCode)}
                        >
                          ✓ Approve Inspected
                        </button>
                        <button
                          type="button"
                          data-testid={`fail-inspection-btn-${room.unitCode}`}
                          class="btn btn-secondary"
                          style="flex:1;min-height:44px;font-size:12.5px;border-color:rgba(239,68,68,0.45);color:var(--status-crit-text);"
                          data-action="staff-hk-fail-inspection"
                          data-unit-id={room.roomNumber}
                          data-unit-number={room.unitCode}
                          data-room-number={room.unitCode}
                        >
                          ✕ Fail → Re-Clean
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`advance-stage-btn-${room.unitCode}`}
                        class="btn btn-primary w-full"
                        style="min-height:44px;font-size:13.5px;"
                        data-action="staff-hk-status"
                        data-unit-id={room.roomNumber}
                        data-unit-number={room.unitCode}
                        data-room-number={room.roomNumber}
                        data-condition={cta.nextCondition}
                        data-status={cta.nextCondition}
                        data-attendant-name={displayStaffName}
                        onClick={() => onAdvanceStage?.(room.unitCode)}
                      >
                        {cta.label}
                      </button>
                    )}

                    {/* Per-room Minibar & DND/Discrepancy quick actions (strictly bound to THIS room.unitCode) */}
                    <div style="display:flex;flex-wrap:wrap;gap:4px;">
                      <button
                        type="button"
                        data-testid={`card-minibar-btn-${room.unitCode}`}
                        class="btn btn-secondary"
                        style="flex:1;min-height:34px;font-size:11.5px;padding:4px 8px;"
                        data-action="staff-select-minibar-room"
                        data-room-number={room.unitCode}
                      >
                        Minibar ({room.unitCode})
                      </button>
                      <button
                        type="button"
                        data-testid={`card-dnd-btn-${room.unitCode}`}
                        class="btn btn-secondary"
                        style="min-height:34px;font-size:11px;padding:4px 8px;"
                        data-action="staff-hk-flag-discrepancy"
                        data-unit-number={room.unitCode}
                        data-room-number={room.unitCode}
                        data-discrepancy-type="DND"
                      >
                        DND
                      </button>
                      <button
                        type="button"
                        data-testid={`card-sleepout-btn-${room.unitCode}`}
                        class="btn btn-secondary"
                        style="min-height:34px;font-size:11px;padding:4px 8px;"
                        data-action="staff-hk-flag-discrepancy"
                        data-unit-number={room.unitCode}
                        data-room-number={room.unitCode}
                        data-discrepancy-type="SLEEP_OUT"
                      >
                        Sleep-Out
                      </button>
                      <button
                        type="button"
                        data-testid={`card-skip-btn-${room.unitCode}`}
                        class="btn btn-secondary"
                        style="min-height:34px;font-size:11px;padding:4px 8px;"
                        data-action="staff-hk-flag-discrepancy"
                        data-unit-number={room.unitCode}
                        data-room-number={room.unitCode}
                        data-discrepancy-type="SKIP"
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick Corridor Stage Triggers (Collapsible on Mobile to Keep Room Cards First) */}
        <details class="neon-form-disclosure">
          <summary>
            <span>Quick Corridor Actions ({roomNumber})</span>
            <span style="font-size:12px;color:var(--text-muted);">Tap to expand</span>
          </summary>
          <div class="neon-form-disclosure-body stage-action-grid">
            <button
              type="button"
              data-testid="stage-strip-btn"
              class="btn btn-secondary"
              data-action="staff-hk-status"
              data-unit-id={roomNumber}
              data-room-number={roomNumber}
              data-condition="CLEANING_IN_PROGRESS"
              onClick={() => onTransitionStage?.('STRIP_DONE')}
            >
              Linen Stripped
            </button>
            <button
              type="button"
              data-testid="stage-clean-btn"
              class="btn btn-secondary"
              data-action="staff-hk-status"
              data-unit-id={roomNumber}
              data-room-number={roomNumber}
              data-condition="CLEAN_UNINSPECTED"
              onClick={() => onTransitionStage?.('CLEAN_DONE')}
            >
              Mark Clean
            </button>
            <button
              type="button"
              data-testid="stage-inspect-request-btn"
              class="btn btn-primary"
              data-action="staff-hk-status"
              data-unit-id={roomNumber}
              data-room-number={roomNumber}
              data-condition="CLEAN_UNINSPECTED"
              onClick={() => onTransitionStage?.('INSPECTOR_REQUESTED')}
            >
              Request Inspection
            </button>
          </div>
        </details>

        {/* Minibar Quick-Tap Logger */}
        <section data-testid="ops-03-minibar-logger" class="minibar-logger-section" style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px 16px;">
          <div class="minibar-header" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <div>
              <h3 style="font-size:14.5px;font-weight:600;color:var(--text-primary);margin:0;">
                Minibar Consumption Logger
              </h3>
              <span style="font-size:12px;color:var(--text-muted);">
                Posts directly to selected room folio &amp; depletes FEFO cart stock
              </span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <label for="minibarRoomSelector" style="font-size:12px;font-weight:600;color:var(--text-secondary);">
                Target Room:
              </label>
              <select
                id="minibarRoomSelector"
                data-testid="minibar-room-selector"
                style="background:var(--surface-2);color:var(--text-primary);border:1px solid var(--border-hairline);border-radius:6px;padding:4px 8px;font-size:12.5px;font-weight:600;"
              >
                {turnoverRooms.length > 0 ? (
                  turnoverRooms.map((r) => (
                    <option key={r.unitCode} value={r.unitCode}>
                      Room {r.unitCode}
                    </option>
                  ))
                ) : (
                  <option value="">Select Room</option>
                )}
              </select>
            </div>
          </div>

          <div data-testid="minibar-quick-logger" class="minibar-items-grid minibar-grid">
            {minibarItems.map((item) => {
              const sku = item.sku ?? item.itemCode;
              const priceTry = item.priceTry ?? item.itemPriceTry;
              return (
                <div
                  key={item.itemCode}
                  data-testid={`minibar-item-${item.itemCode}`}
                  class="minibar-tap-card"
                  style="background:var(--surface-2);border:1px solid var(--border-hairline);border-radius:var(--radius-sm);padding:10px 12px;display:flex;flex-direction:column;gap:6px;"
                  onClick={() => {
                    onTapMinibar?.(item.itemCode);
                    onTapMinibarItem?.(sku);
                  }}
                >
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                    <span class="font-mono" style="font-size:11px;color:var(--text-muted);">{item.itemCode}</span>
                    <span class="font-mono" style="font-size:11.5px;color:var(--text-secondary);" data-testid={`mb-count-${item.itemCode}`}>
                      ×{item.count}
                    </span>
                  </div>
                  <div style="font-weight:500;color:var(--text-primary);font-size:13px;">{item.name}</div>
                  <div class="font-mono" style="color:var(--text-primary);font-weight:600;font-size:13px;">{priceTry} TRY</div>
                  <button
                    type="button"
                    data-testid={`minibar-tap-btn-${item.itemCode}`}
                    class="btn btn-secondary w-full"
                    style="min-height:40px;font-size:12.5px;"
                    data-action="staff-minibar-post"
                    data-room-selector="minibarRoomSelector"
                    data-item-code={item.itemCode}
                    data-item={item.name}
                    data-item-name={item.name}
                    data-qty="1"
                    data-amount={priceTry}
                    data-amount-try={`${priceTry} TRY`}
                    onClick={() => {
                      onTapMinibar?.(item.itemCode);
                      onTapMinibarItem?.(sku);
                    }}
                  >
                    +1 Add
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Minibar Postings (shown cleanly only when postings exist) */}
        {liveStore.minibarPostings.length > 0 && (
          <section data-testid="staff-mobile-live-turnovers" class="turnover-card" style="background:var(--surface-1);border:1px solid var(--border-hairline);">
            <div data-testid="staff-live-minibar-list" class="live-minibar-postings flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <h4 style="font-size:13.5px;font-weight:600;color:var(--text-primary);margin:0;">
                  Recent Minibar Charges ({liveStore.minibarPostings.length})
                </h4>
              </div>
              {liveStore.minibarPostings.map((mb) => (
                <div
                  key={mb.postingId}
                  class="minibar-posting-row flex items-center justify-between gap-2 p-2 rounded border text-xs"
                  style="background:var(--surface-2);border-color:var(--border-hairline);"
                  data-testid={`live-minibar-post-${mb.postingId}`}
                >
                  <div data-testid={`live-minibar-${mb.postingId}`} class="flex items-center justify-between w-full gap-2">
                    <span class="font-mono" style="color:var(--text-muted);">{mb.postingId}</span>
                    <span style="color:var(--text-primary);font-weight:500;">{mb.roomNumber}</span>
                    <span style="color:var(--text-secondary);">{mb.itemCode}</span>
                    <span class="font-mono" style="font-weight:600;color:var(--accent-primary);">{mb.amountTryFormatted}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
          </div>
        )}

        {isMaintenanceView && (
          <div class="flex flex-col gap-4">
            <header class="pwa-header" data-testid="maintenance-header">
              <div class="pwa-title-row">
                <div>
                  <h1 class="editorial-serif" style="font-size:21px;font-weight:500;color:var(--text-primary);margin:0;">
                    Maintenance &amp; Engineering
                  </h1>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin:2px 0 0;">
                    Dispatch room repair work orders and log preventive maintenance inspections
                  </p>
                </div>
                <span class="atelier-pill atelier-pill--ready">
                  {(liveStore.cmmsWorkOrders ?? []).length} Open Orders
                </span>
              </div>
            </header>

            {/* Quick Room Defect / CMMS Ticket Reporter */}
            <section
              data-testid="staff-cmms-defect-reporter"
              class="turnover-card flex flex-col gap-3"
              style="background: var(--surface-1); border: 1px solid var(--border-hairline);"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 style="font-size:14px;font-weight:600;color:var(--text-primary);margin:0;">
                    Report Room Defect &amp; Work Order
                  </h4>
                  <p style="font-size:12px;color:var(--text-secondary);margin:2px 0 0;">
                    Dispatches to engineering and blocks room sale until repaired &amp; cleaned
                  </p>
                </div>
                <span class="atelier-pill atelier-pill--bronze">Maintenance Interlock</span>
              </div>

              <form
                action="/api/staff/create-cmms-ticket"
                method="POST"
                data-testid="staff-cmms-defect-form"
                class="grid grid-cols-1 gap-3 text-xs"
              >
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="neon-field">
                    <label for="cmms-defect-unit">Room / Area</label>
                    <input
                      id="cmms-defect-unit"
                      type="text"
                      name="unitId"
                      data-testid="cmms-defect-unit-input"
                      value={roomNumber === 'Unassigned' ? '' : roomNumber}
                      placeholder="e.g. Room 101"
                    />
                  </div>
                  <div class="neon-field">
                    <label for="cmms-defect-category">Category</label>
                    <select
                      id="cmms-defect-category"
                      name="defectCategory"
                      data-testid="cmms-defect-category-select"
                    >
                      <option value="HVAC_GEOTHERMAL">HVAC / Thermal Heating</option>
                      <option value="PLUMBING_THERMAL">Plumbing / Hot Water</option>
                      <option value="KALE_LOCK_BATTERY">Door Lock / Battery</option>
                      <option value="FURNITURE_DEMIRBAS">Room Fixture / Furniture</option>
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="neon-field">
                    <label for="cmms-defect-severity">Priority</label>
                    <select
                      id="cmms-defect-severity"
                      name="severity"
                      data-testid="cmms-defect-severity-select"
                    >
                      <option value="ROUTINE">Routine</option>
                      <option value="URGENT" selected>Urgent</option>
                      <option value="OOO_BLOCKING">Out of Order (Blocking)</option>
                    </select>
                  </div>
                  <div class="neon-field">
                    <label for="cmms-defect-staff">Reported By</label>
                    <input
                      id="cmms-defect-staff"
                      type="text"
                      name="reportedByStaffId"
                      data-testid="cmms-defect-staff-input"
                      value={maidStaffId}
                      placeholder="Staff ID or Name"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div class="neon-field">
                    <label for="cmms-defect-hold">Hold Classification</label>
                    <select
                      id="cmms-defect-hold"
                      name="holdClassification"
                      data-testid="cmms-defect-hold-select"
                    >
                      <option value="NONE">NONE (Operational)</option>
                      <option value="OUT_OF_SERVICE">OUT_OF_SERVICE</option>
                      <option value="OUT_OF_ORDER">OUT_OF_ORDER (OOO Block)</option>
                    </select>
                  </div>
                  <div class="neon-field">
                    <label for="cmms-defect-ooo-start">OOO Start Date</label>
                    <input
                      id="cmms-defect-ooo-start"
                      type="date"
                      name="oooStartDate"
                      data-testid="cmms-defect-ooo-start-input"
                      value=""
                    />
                  </div>
                  <div class="neon-field">
                    <label for="cmms-defect-ooo-end">OOO End Date</label>
                    <input
                      id="cmms-defect-ooo-end"
                      type="date"
                      name="oooEndDate"
                      data-testid="cmms-defect-ooo-end-input"
                      value=""
                    />
                  </div>
                </div>

                <div class="neon-field">
                  <label for="cmms-defect-desc">Issue Description</label>
                  <input
                    id="cmms-defect-desc"
                    type="text"
                    name="description"
                    data-testid="cmms-defect-description-input"
                    value=""
                    placeholder="Describe defect or maintenance issue"
                  />
                </div>

                <button
                  type="button"
                  data-testid="cmms-defect-submit-btn"
                  data-action="staff-create-cmms-ticket"
                  data-unit-id={roomNumber}
                  data-room-number={roomNumber}
                  data-defect-category="HVAC_GEOTHERMAL"
                  data-severity="URGENT"
                  class="btn btn-primary w-full"
                  style="min-height:44px;"
                >
                  Dispatch Maintenance Work Order
                </button>
              </form>

              <div
                data-testid="staff-live-cmms-list"
                class="flex flex-col gap-2 pt-2 border-t"
                style="border-color: var(--border-hairline);"
              >
                <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">
                  Active Work Orders ({(liveStore.cmmsWorkOrders ?? []).length})
                </span>
                {(liveStore.cmmsWorkOrders ?? []).length === 0 ? (
                  <div style="font-size:12.5px;color:var(--text-muted);padding:6px 0;">
                    No open maintenance work orders.
                  </div>
                ) : (
                  (liveStore.cmmsWorkOrders ?? []).map((wo) => (
                    <div
                      key={wo.workOrderId}
                      data-testid={`live-cmms-ticket-${wo.workOrderId}`}
                      class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border text-xs"
                      style="background: var(--surface-2); border-color: var(--border-hairline);"
                    >
                      <span class="font-mono" style="font-weight:600;color:var(--text-primary);">{formatDisplayRef(wo.workOrderId, 'WO')}</span>
                      <span style="color:var(--text-secondary);">{wo.unitId}</span>
                      <span class="atelier-pill atelier-pill--neutral">{humanizeEnum(wo.defectCategory)}</span>
                      <span class="atelier-pill atelier-pill--warm">{humanizeEnum(wo.severity)}</span>
                      <span class="atelier-pill atelier-pill--ready">{humanizeEnum(wo.status)}</span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Preventive Maintenance & Room Fixture Checklist */}
            <section
              data-testid="staff-preventive-maintenance-panel"
              class="turnover-card flex flex-col gap-3"
              style="background: var(--surface-1); border: 1px solid var(--border-hairline);"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 style="font-size:14px;font-weight:600;color:var(--text-primary);margin:0;">
                    Preventive Maintenance &amp; Room Fixtures
                  </h4>
                  <p style="font-size:12px;color:var(--text-secondary);margin:2px 0 0;">
                    Scheduled descaling, lock battery replacement, and spare-parts tracking
                  </p>
                </div>
                <span class="atelier-pill atelier-pill--ready">Audit Active</span>
              </div>

              {(() => {
                const dynamicAssets =
                  assets.length > 0
                    ? assets
                    : Array.from(
                        new Map(
                          (liveStore.preventiveMaintenanceLogs ?? [])
                            .filter((pm) => Boolean(pm.assetId))
                            .map((pm) => [
                              pm.assetId,
                              {
                                assetId: pm.assetId,
                                statusLabel: pm.demirbasVerified ? 'Verified' : humanizeEnum(pm.taskType),
                                badgeTone: (pm.demirbasVerified ? 'green' : 'blue') as 'green' | 'blue' | 'amber',
                              },
                            ]),
                        ).values(),
                      );
                if (dynamicAssets.length === 0) {
                  return (
                    <div
                      data-testid="staff-assets-empty-state"
                      class="p-2.5 rounded border text-xs"
                      style="background: var(--surface-2); border-color: var(--border-hairline); color: var(--text-secondary);"
                    >
                      No unit fixtures audited yet. Log an inspection below to record spare parts.
                    </div>
                  );
                }
                return (
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {dynamicAssets.map((asset) => (
                      <div
                        key={asset.assetId}
                        class="p-2 rounded border flex items-center justify-between"
                        style="background: var(--surface-2); border-color: var(--border-hairline);"
                      >
                        <span class="font-mono" style="color:var(--text-primary);">{asset.assetId}</span>
                        <span class={`atelier-pill ${asset.badgeTone === 'green' ? 'atelier-pill--ready' : 'atelier-pill--warm'}`}>{asset.statusLabel}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <form
                action="/api/staff/log-preventive-maintenance"
                method="POST"
                data-testid="staff-preventive-maintenance-form"
                class="grid grid-cols-1 gap-3 text-xs"
              >
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="neon-field">
                    <label for="pm-asset-id">Asset Code</label>
                    <input
                      id="pm-asset-id"
                      type="text"
                      name="assetId"
                      data-testid="pm-asset-id-input"
                      value=""
                      placeholder="e.g. LOCK-101"
                    />
                  </div>
                  <div class="neon-field">
                    <label for="pm-unit-zone">Room / Zone</label>
                    <input
                      id="pm-unit-zone"
                      type="text"
                      name="unitOrZoneId"
                      data-testid="pm-unit-zone-input"
                      value={roomNumber === 'Unassigned' ? '' : roomNumber}
                      placeholder="Room or Zone"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="neon-field">
                    <label for="pm-task-type">Task Type</label>
                    <select
                      id="pm-task-type"
                      name="taskType"
                      data-testid="pm-task-type-select"
                    >
                      <option value="DEMIRBAS_INVENTORY_AUDIT" selected>Room Fixture Audit</option>
                      <option value="KALE_LOCK_BATTERY_SWAP">Lock Battery Replacement</option>
                      <option value="HEAT_EXCHANGER_DESCALE">Heat Exchanger Descaling</option>
                      <option value="FAN_COIL_FILTER_REPLACE">Fan Coil Filter Swap</option>
                    </select>
                  </div>
                  <div class="neon-field">
                    <label for="pm-spare-sku">Spare Part SKU</label>
                    <input
                      id="pm-spare-sku"
                      type="text"
                      name="sparePartSku"
                      data-testid="pm-spare-part-sku-input"
                      value=""
                      placeholder="Spare Part SKU"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="staff-log-pm-btn"
                  data-action="staff-log-preventive-maintenance"
                  data-unit-or-zone-id={roomNumber}
                  data-task-type="DEMIRBAS_INVENTORY_AUDIT"
                  data-spare-part-qty="1"
                  class="btn btn-primary w-full"
                  style="min-height:44px;"
                >
                  Log Preventive Maintenance &amp; Deduct Part
                </button>
              </form>

              {(liveStore.preventiveMaintenanceLogs ?? []).length > 0 && (
                <div
                  data-testid="staff-live-pm-logs-list"
                  class="flex flex-col gap-2 pt-2 border-t"
                  style="border-color: var(--border-hairline);"
                >
                  <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">
                    Recent Maintenance Logs ({(liveStore.preventiveMaintenanceLogs ?? []).length})
                  </span>
                  {(liveStore.preventiveMaintenanceLogs ?? []).map((pm) => (
                    <div
                      key={pm.logId}
                      data-testid={`live-pm-log-${pm.logId}`}
                      class="flex flex-wrap items-center justify-between gap-2 p-2 rounded border text-xs"
                      style="background: var(--surface-2); border-color: var(--border-hairline);"
                    >
                      <span class="font-mono" style="font-weight:600;color:var(--text-primary);">{formatDisplayRef(pm.logId, 'PM')}</span>
                      <span style="color:var(--text-secondary);">{pm.assetId}</span>
                      <span class="atelier-pill atelier-pill--neutral">{humanizeEnum(pm.taskType)}</span>
                      <span class="atelier-pill atelier-pill--warm">
                        {pm.sparePartSku} (-{pm.sparePartQtyUsed})
                      </span>
                      <span class="atelier-pill atelier-pill--ready">Verified</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <footer class="pwa-footer-actions flex items-center justify-between gap-3">
              <button
                type="button"
                data-testid="demirbas-discrepancy-btn"
                data-action="staff-create-cmms-ticket"
                data-unit-id={roomNumber}
                data-room-number={roomNumber}
                data-defect-category="FURNITURE_DEMIRBAS"
                data-severity="URGENT"
                class="btn btn-secondary w-full"
                style="min-height:44px;"
                onClick={onReportDemirbas}
              >
                Report Missing / Damaged Room Fixture
              </button>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. ValetAndPoolPlantScreen (PMS-08, OPS-05, SPA-06)
// ============================================================================

export interface ValetAndPoolPlantScreenProps {
  readonly valetVehicles?: readonly ValetVehicleRecord[];
  readonly poolSensors?: PoolSensorTelemetry;
  readonly poolCircuits?: readonly PoolCircuitPlantCard[];
  readonly onRetrieveVehicle?: (ticketId: string) => void;
  readonly onAcknowledgeInterlock?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
  readonly activeView?: 'valet' | 'pool-plant';
}

export const ValetAndPoolPlantScreen: FC<ValetAndPoolPlantScreenProps> = ({
  valetVehicles = DEFAULT_VALET_TICKETS,
  poolSensors = DEFAULT_POOL_SENSORS,
  poolCircuits = DEFAULT_POOL_CIRCUITS,
  onRetrieveVehicle,
  onAcknowledgeInterlock,
  liveState,
  tenantId,
  activeView = 'valet',
}) => {
  const liveStore = (liveState as LiveStaffMobileStore | undefined) ?? getLiveStaffMobileStore(tenantId);
  const isPoolFocus = activeView === 'pool-plant';

  return (
    <div
      data-testid="valet-and-pool-plant-screen"
      data-active-view={activeView}
      class="valet-pool-combined-screen flex flex-col gap-4"
    >
      <header class="pwa-header" data-testid={isPoolFocus ? 'pool-plant-mode-header' : 'valet-mode-header'}>
        <div class="pwa-title-row">
          <div>
            <h1 class="editorial-serif" style="font-size:21px;font-weight:500;color:var(--text-primary);margin:0;">
              {isPoolFocus ? 'Thermal Pool & Water Plant' : 'Valet & Vehicle Custody'}
            </h1>
            <p style="font-size:12.5px;color:var(--text-secondary);margin:2px 0 0;">
              {isPoolFocus
                ? 'Geothermal water chemistry, temperature & health compliance checks'
                : 'Parking bays, key safe custody & curbside vehicle retrieval'}
            </p>
          </div>
          <span class="atelier-pill atelier-pill--ready">
            {isPoolFocus ? `${poolCircuits.length} Basins Active` : `${valetVehicles.length} Vehicles`}
          </span>
        </div>
      </header>

      {!isPoolFocus && (
        <section data-testid="pms-08-bellboy-valet" class="turnover-card flex flex-col gap-3">
          <header class="flex items-center justify-between gap-2">
            <div>
              <h3 style="font-size:15px;font-weight:600;color:var(--text-primary);margin:0;">
                Guest Vehicles &amp; Parking Custody
              </h3>
              <p style="font-size:12px;color:var(--text-secondary);margin:2px 0 0;">
                Key safe hooks and porte-cochère retrieval queue
              </p>
            </div>
            <span class="atelier-pill atelier-pill--neutral">
              {valetVehicles.length} Parked
            </span>
          </header>

          {valetVehicles.length === 0 ? (
            <div class="p-4 rounded border text-center text-sm" style="background:var(--surface-2);border-color:var(--border-hairline);color:var(--text-muted);">
              No vehicles currently checked into valet custody.
            </div>
          ) : (
            <div data-testid="valet-grid" class="valet-vehicles-list valet-grid">
              {valetVehicles.map((vehicle) => {
                const code = vehicle.ticketCode ?? vehicle.ticketId;
                return (
                  <div
                    key={vehicle.ticketId}
                    data-testid={`valet-vehicle-${vehicle.ticketId}`}
                    class="turnover-card"
                    style="background: var(--surface-2); border: 1px solid var(--border-hairline);"
                  >
                    <div data-testid={`valet-card-${code}`} class="flex flex-col gap-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="font-mono font-bold text-sm" style="color:var(--text-primary);">
                          {vehicle.licensePlate}
                        </div>
                        <span class="atelier-pill atelier-pill--ready">
                          {humanizeEnum(vehicle.status)}
                        </span>
                      </div>

                      <div class="flex flex-wrap items-center gap-2 text-xs" style="color:var(--text-secondary);">
                        <span class="font-semibold" style="color:var(--text-primary);">{vehicle.guestName}</span>
                        {vehicle.roomNumber && <span class="atelier-pill atelier-pill--neutral">{vehicle.roomNumber}</span>}
                        <span class="atelier-pill atelier-pill--bronze">Bay: {vehicle.parkingBay}</span>
                      </div>

                      <div class="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          data-testid={`retrieve-btn-${vehicle.ticketId}`}
                          class="btn btn-retrieve btn-primary flex-1"
                          style="min-height:42px;"
                          data-action="staff-valet-dispatch"
                          data-ticket-id={code}
                          data-plate={vehicle.licensePlate}
                          data-plate-number={vehicle.licensePlate}
                          data-status="RETRIEVING"
                          onClick={() => onRetrieveVehicle?.(vehicle.ticketId)}
                        >
                          Retrieve to Curb
                        </button>
                        <button
                          type="button"
                          data-testid={`retrieve-vehicle-btn-${code}`}
                          class="btn btn-secondary"
                          style="min-height:42px;"
                          data-action="staff-valet-dispatch"
                          data-ticket-id={code}
                          data-plate={vehicle.licensePlate}
                          data-plate-number={vehicle.licensePlate}
                          data-status="DELIVERED"
                          onClick={() => onRetrieveVehicle?.(vehicle.ticketId)}
                        >
                          Hand Keys
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {liveStore.valetTickets.length > 0 && (
            <div data-testid="staff-live-valet-list" class="flex flex-col gap-2 pt-2 border-t" style="border-color:var(--border-hairline);">
              <h5 style="font-size:12px;font-weight:600;color:var(--text-secondary);margin:0;">
                Recent Valet Dispatches ({liveStore.valetTickets.length})
              </h5>
              {liveStore.valetTickets.map((valet) => (
                <div
                  key={valet.ticketId}
                  class="flex items-center justify-between gap-2 p-2 rounded border text-xs"
                  style="background:var(--surface-2);border-color:var(--border-hairline);"
                  data-testid={`live-valet-ticket-${valet.ticketId}`}
                >
                  <span class="font-mono font-semibold" style="color:var(--text-primary);">{formatDisplayRef(valet.ticketId, 'VL')}</span>
                  <span class="font-mono" style="color:var(--text-secondary);">{valet.plateNumber}</span>
                  <span class="atelier-pill atelier-pill--ready">{humanizeEnum(valet.status)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {isPoolFocus && (
        <section data-testid="ops-05-pool-telemetry" class="flex flex-col gap-4">
          {/* Industrial Backwash Safety Interlock Alert — clears dynamically once a new compliant sample is logged */}
          {(poolSensors.backwashInterlockActive && !(Array.isArray(liveStore?.poolReadings) && liveStore.poolReadings.length > 1 && liveStore.poolReadings[liveStore.poolReadings.length - 1]?.compliant === true)) && (
            <div
              data-testid="backwash-safety-interlock"
              class="turnover-card"
              style="background:var(--status-alert-bg);border:1px solid rgba(158,51,43,0.35);border-left:4px solid var(--status-danger);"
            >
              <div data-testid="backwash-alert-banner" class="flex flex-wrap items-center justify-between gap-3 w-full">
                <div class="flex items-start gap-2.5">
                  <span class="atelier-pill atelier-pill--alert">Interlock Active</span>
                  <div class="text-xs">
                    <div class="font-semibold text-sm" style="color:var(--status-alert-text);">
                      Backwash Safety Interlock Active — Gate Locked
                    </div>
                    <div style="color:var(--text-secondary);margin-top:2px;">
                      Filtration cycle running. Chemical dosers paused until a compliant sample is logged.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="interlock-ack-btn"
                  class="btn btn-primary"
                  style="min-height:40px;"
                  data-action="staff-pool-telemetry"
                  data-pool-id={poolCircuits[0]?.poolId ?? ""}
                  data-chlorine={poolSensors.freeChlorinePpm}
                  data-ph={poolSensors.phValue}
                  data-temp={poolSensors.tempCelsius}
                  onClick={onAcknowledgeInterlock}
                >
                  Log Compliant Sample &amp; Clear
                </button>
              </div>
            </div>
          )}

          {/* Primary Sensor KPI Grid (2-col on mobile, 4-col on desktop) */}
          <div class="staff-kpi-grid">
            <div class="turnover-card" data-testid="sensor-free-cl">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">Free Chlorine</span>
              <span class="tabular-nums" style="font-size:20px;font-weight:600;color:var(--text-primary);">{poolSensors.freeChlorinePpm} ppm</span>
              <span class="atelier-pill atelier-pill--ready" style="align-self:flex-start;">Target 1.0–3.0 ppm</span>
            </div>

            <div class="turnover-card" data-testid="sensor-comb-cl">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">Combined Cl</span>
              <span class="tabular-nums" style="font-size:20px;font-weight:600;color:var(--text-primary);">{poolSensors.combinedChlorinePpm} ppm</span>
              <span class="atelier-pill atelier-pill--ready" style="align-self:flex-start;">Target &lt; 0.2 ppm</span>
            </div>

            <div class="turnover-card" data-testid="sensor-ph">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">pH Level</span>
              <span class="tabular-nums" style="font-size:20px;font-weight:600;color:var(--text-primary);">{poolSensors.phValue}</span>
              <span class="atelier-pill atelier-pill--ready" style="align-self:flex-start;">Target 7.2–7.6</span>
            </div>

            <div class="turnover-card" data-testid="sensor-temp">
              <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">Geothermal Temp</span>
              <span class="tabular-nums" style="font-size:20px;font-weight:600;color:var(--text-primary);">{poolSensors.tempCelsius} °C</span>
              <span class="atelier-pill atelier-pill--ready" style="align-self:flex-start;">ORP {poolSensors.orpMv} mV</span>
            </div>
          </div>

          {/* Pool Plant Circuit Cards Grid */}
          <div data-testid="pool-plant-grid" class="pool-plant-grid">
            {poolCircuits.map((p) => (
              <div
                key={p.poolId}
                data-testid={`pool-card-${p.poolId}`}
                class="turnover-card flex flex-col gap-3"
                style="background: var(--surface-1); border: 1px solid var(--border-hairline);"
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span class="font-semibold text-sm block" style="color:var(--text-primary);">{humanizeEnum(p.poolId)}</span>
                    <span class="text-xs" style="color:var(--text-secondary);">
                      {humanizeEnum(p.loopCode)}
                    </span>
                  </div>
                  <span class={`atelier-pill ${p.compliant ? 'atelier-pill--ready' : 'atelier-pill--alert'} shrink-0`}>
                    {p.compliant ? 'Compliant' : 'Check Level'}
                  </span>
                </div>

                <div class="flex flex-col gap-2 p-2.5 rounded border" style="background: var(--surface-2); border-color: var(--border-hairline);">
                  <div class="flex items-center justify-between text-xs">
                    <span style="color:var(--text-secondary);">Free Cl ({p.statutoryBandCl})</span>
                    <span data-testid={`pool-chl-${p.poolId}`} class="font-mono font-semibold" style="color:var(--text-primary);">
                      {p.freeChlorinePpm} ppm
                    </span>
                  </div>
                  <div class="flex items-center justify-between text-xs border-t pt-1.5" style="border-color: var(--border-hairline);">
                    <span style="color:var(--text-secondary);">pH ({p.statutoryBandPh})</span>
                    <span data-testid={`pool-ph-${p.poolId}`} class="font-mono font-semibold" style="color:var(--text-primary);">
                      {p.phLevel}
                    </span>
                  </div>
                  <div class="flex items-center justify-between text-xs border-t pt-1.5" style="border-color: var(--border-hairline);">
                    <span style="color:var(--text-secondary);">Water Temp</span>
                    <span data-testid={`pool-temp-${p.poolId}`} class="font-mono font-semibold" style="color:var(--text-primary);">
                      {p.tempCelsius} °C
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  class="btn btn-primary w-full"
                  style="min-height:42px;"
                  data-action="staff-pool-telemetry"
                  data-pool-id={p.poolId}
                  data-pool-name={p.poolName}
                  data-chlorine={p.freeChlorinePpm}
                  data-ph={p.phLevel}
                  data-temp={p.tempCelsius}
                >
                  Log Sample ({humanizeEnum(p.poolId)})
                </button>
              </div>
            ))}
          </div>

          {liveStore.poolReadings.length > 0 && (
            <div data-testid="staff-live-pools-list" class="turnover-card flex flex-col gap-2">
              <h5 style="font-size:13px;font-weight:600;color:var(--text-primary);margin:0;">
                Recent Basin Readings ({liveStore.poolReadings.length})
              </h5>
              {liveStore.poolReadings.map((reading) => (
                <div
                  key={reading.readingId}
                  class="flex flex-wrap items-center justify-between gap-2 p-2 rounded border text-xs"
                  style="background:var(--surface-2);border-color:var(--border-hairline);"
                  data-testid={`live-pool-reading-${reading.readingId}`}
                >
                  <div data-testid={`live-pool-${reading.poolId}`} class="flex flex-wrap items-center justify-between w-full gap-2">
                    <span class="font-semibold" style="color:var(--text-primary);">{humanizeEnum(reading.poolId)}</span>
                    <span class="font-mono" style="color:var(--text-secondary);">Cl: {reading.freeChlorinePpm} ppm</span>
                    <span class="font-mono" style="color:var(--text-secondary);">pH: {reading.phLevel}</span>
                    <span class="font-mono" style="color:var(--text-secondary);">{reading.tempCelsius} °C</span>
                    <span
                      data-testid={`live-pool-interlock-${reading.poolId}`}
                      class={`atelier-pill ${reading.compliant ? 'atelier-pill--ready' : 'atelier-pill--alert'}`}
                    >
                      {reading.compliant ? 'Compliant' : 'Breach'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
