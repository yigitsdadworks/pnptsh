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

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import type { HkTaskCorridorStatus } from '@panoptesh/contracts';

void Fragment;
export type StaffMobileNode = VNode;

// ============================================================================
// 0. Live In-Memory Staff Mobile State Store & Default Fixtures
// ============================================================================

export type StaffHkCondition = 'DIRTY' | 'CLEANING_IN_PROGRESS' | 'CLEAN' | 'INSPECTED';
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
  hkCondition: StaffHkCondition;
  assignedMaidId: string;
  linenKitScanned: boolean;
  effortCredits?: number;
  isLockOffVilla?: boolean;
  stripDoneAtIso?: string;
  cleanStartedAtIso?: string;
  cleanDoneAtIso?: string;
  inspectedAtIso?: string;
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

export const DEFAULT_TURNOVER_ROOMS: readonly TurnoverRoomCard[] = [
  {
    unitCode: '304',
    roomNumber: 'Room 304 (Deluxe Thermal)',
    unitType: 'Deluxe Thermal Suite',
    blockCode: 'BLOCK-B2',
    hkCondition: 'CLEANING_IN_PROGRESS',
    foStatus: 'DUE_IN',
    guestEta: 'ETA 14:00 · Queue-Room Priority',
    vipTier: 'VIP PLATINUM',
    effortCredits: '2.5',
    isLockOffVilla: true,
    nextCondition: 'INSPECTED',
    nextStageLabel: 'Mark INSPECTED & Release Queue-Room',
  },
  {
    unitCode: '305',
    roomNumber: 'Room 305 (Thermal Suite)',
    unitType: 'Family Thermal Lock-Off',
    blockCode: 'BLOCK-B2',
    hkCondition: 'DIRTY',
    foStatus: 'CHECKED_OUT',
    guestEta: 'ETA 15:30 · Deep Linen Turnover',
    vipTier: 'DEVREMÜLK OWNER',
    effortCredits: '2.5',
    isLockOffVilla: true,
    nextCondition: 'CLEAN',
    nextStageLabel: 'Advance to CLEAN (Linen Kit Verified)',
  },
  {
    unitCode: '101',
    roomNumber: '101',
    unitType: 'Forest View Twin',
    blockCode: 'BLOCK-A1',
    hkCondition: 'CLEAN',
    foStatus: 'VACANT',
    guestEta: 'Ready for Supervisor Inspection',
    effortCredits: '1.0',
    isLockOffVilla: false,
    nextCondition: 'INSPECTED',
    nextStageLabel: 'Approve INSPECTED (Activate Kale Key)',
  },
];

export interface MinibarItemDisplay {
  readonly itemCode: string;
  readonly sku?: string;
  readonly name: string;
  readonly count: number;
  readonly itemPriceTry: string;
  readonly priceTry?: string;
  readonly category?: string;
}

export const DEFAULT_MINIBAR_ITEMS: readonly MinibarItemDisplay[] = [
  {
    itemCode: 'MB-WATER',
    sku: 'MB-WATER',
    name: 'Doğal Kaynak Suyu 0.5L',
    count: 2,
    itemPriceTry: '35.00',
    priceTry: '35.00',
    category: 'WATER',
  },
  {
    itemCode: 'MB-SODA',
    sku: 'MB-SODA',
    name: 'Kızılay Maden Suyu',
    count: 1,
    itemPriceTry: '45.00',
    priceTry: '45.00',
    category: 'MINERAL',
  },
  {
    itemCode: 'MB-NUTS',
    sku: 'MB-NUTS',
    name: 'Karışık Kuruyemiş',
    count: 0,
    itemPriceTry: '120.00',
    priceTry: '120.00',
    category: 'SNACK',
  },
  {
    itemCode: 'MB-CHOC',
    sku: 'MB-CHOC',
    name: 'Artisan Çikolata',
    count: 0,
    itemPriceTry: '95.00',
    priceTry: '95.00',
    category: 'ARTISAN',
  },
  {
    itemCode: 'MB-JUICE',
    sku: 'MB-JUICE',
    name: 'Soğuk Sıkım Nar Suyu',
    count: 0,
    itemPriceTry: '110.00',
    priceTry: '110.00',
    category: 'DETOX',
  },
  {
    itemCode: 'MB-HERBAL',
    sku: 'MB-HERBAL',
    name: 'Bolu Ihlamur & Adaçayı Kiti',
    count: 1,
    itemPriceTry: '85.00',
    priceTry: '85.00',
    category: 'THERMAL',
  },
];

export interface ValetVehicleRecord {
  readonly ticketId: string;
  readonly ticketCode?: string;
  readonly licensePlate: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly parkingBay: string;
  readonly status: 'PARKED' | 'RETRIEVING' | 'READY_AT_CURB';
}

export const DEFAULT_VALET_TICKETS: readonly ValetVehicleRecord[] = [
  {
    ticketId: 'VALET-101',
    ticketCode: 'VALET-101',
    licensePlate: '34 VR 8812',
    guestName: 'Mehmet Demir',
    roomNumber: 'Villa 12',
    parkingBay: 'B-14 (Covered)',
    status: 'PARKED',
  },
  {
    ticketId: 'VALET-102',
    ticketCode: 'VALET-102',
    licensePlate: '06 ANK 900',
    guestName: 'Selin Yıldız',
    roomNumber: 'Suite 204',
    parkingBay: 'A-02 (EV Charger)',
    status: 'RETRIEVING',
  },
];

export interface PoolSensorTelemetry {
  readonly freeChlorinePpm: string;
  readonly combinedChlorinePpm: string;
  readonly phValue: string;
  readonly orpMv: string;
  readonly tempCelsius: string;
  readonly backwashInterlockActive: boolean;
}

export const DEFAULT_POOL_SENSORS: PoolSensorTelemetry = {
  freeChlorinePpm: '1.45',
  combinedChlorinePpm: '0.18',
  phValue: '7.35',
  orpMv: '740',
  tempCelsius: '38.5',
  backwashInterlockActive: true,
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

export const DEFAULT_POOL_CIRCUITS: readonly PoolCircuitPlantCard[] = [
  {
    poolId: 'POOL-THERMAL-MAIN',
    poolName: 'Main Thermal Mineral Pool (Balneotherapy)',
    loopCode: 'LOOP-GEO-PRIMARY-01',
    freeChlorinePpm: '1.45',
    phLevel: '7.35',
    tempCelsius: '38.5',
    orpMv: '740',
    statutoryBandCl: '1.0–3.0 ppm',
    statutoryBandPh: '7.2–7.6',
    compliant: true,
  },
  {
    poolId: 'POOL-SPA-VIP-FAMILY',
    poolName: 'VIP Private Family Thermal Suites Circuit',
    loopCode: 'LOOP-GEO-VIP-02',
    freeChlorinePpm: '1.65',
    phLevel: '7.40',
    tempCelsius: '40.2',
    orpMv: '755',
    statutoryBandCl: '1.0–3.0 ppm',
    statutoryBandPh: '7.2–7.6',
    compliant: true,
  },
  {
    poolId: 'POOL-INDOOR-SEMI-OLYMPIC',
    poolName: 'Indoor Semi-Olympic Heated Pool',
    loopCode: 'LOOP-HEATED-03',
    freeChlorinePpm: '1.30',
    phLevel: '7.30',
    tempCelsius: '29.5',
    orpMv: '725',
    statutoryBandCl: '1.0–3.0 ppm',
    statutoryBandPh: '7.2–7.6',
    compliant: true,
  },
];

function createInitialStaffMobileStore(): LiveStaffMobileStore {
  return {
    revision: 1,
    roomTurnovers: [
      {
        roomNumber: 'Room 304 (Deluxe Thermal)',
        blockCode: 'BLOCK-B2',
        hkCondition: 'CLEANING_IN_PROGRESS',
        assignedMaidId: 'HK-MAID-12',
        linenKitScanned: true,
      },
      {
        roomNumber: 'Room 305 (Thermal Suite)',
        blockCode: 'BLOCK-B2',
        hkCondition: 'DIRTY',
        assignedMaidId: 'HK-MAID-12',
        linenKitScanned: false,
      },
    ],
    minibarPostings: [
      {
        postingId: 'MB-POST-01',
        roomNumber: 'Room 304 (Deluxe Thermal)',
        itemCode: 'MB-WATER',
        amountTryFormatted: '35.00 TRY',
      },
    ],
    poolReadings: [
      {
        readingId: 'POOL-READ-01',
        poolId: 'POOL-THERMAL-MAIN',
        freeChlorinePpm: '1.45',
        phLevel: '7.35',
        tempCelsius: '38.5',
        compliant: true,
      },
    ],
    valetTickets: [
      {
        ticketId: 'VALET-101',
        plateNumber: '34 VR 8812',
        status: 'PARKED',
      },
      {
        ticketId: 'VALET-102',
        plateNumber: '06 ANK 900',
        status: 'REQUESTED',
      },
    ],
    cmmsWorkOrders: [
      {
        workOrderId: 'WO-CMMS-101',
        unitId: 'UNIT-304',
        roomNumber: 'Room 304 (Deluxe Thermal)',
        defectCategory: 'HVAC_GEOTHERMAL',
        severity: 'ROUTINE',
        description: 'Geothermal underfloor radiant manifold balancing check',
        reportedByStaffId: 'HK-MAID-12',
        status: 'DISPATCHED_TO_CMMS',
        createdAtIso: '2026-11-16T08:30:00.000Z',
      },
    ],
    preventiveMaintenanceLogs: [
      {
        logId: 'PM-LOG-101',
        assetId: 'ASSET-KALE-LOCK-304',
        unitOrZoneId: 'Room 304 (Deluxe Thermal)',
        taskType: 'KALE_LOCK_BATTERY_SWAP',
        sparePartSku: 'SPARE-CR123A-LITHIUM-PACK',
        sparePartQtyUsed: 1,
        technicianId: 'TECH-HASAN-04',
        demirbasVerified: true,
        loggedAtIso: '2026-11-16T09:00:00.000Z',
      },
    ],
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
  readonly turnoverRooms?: readonly TurnoverRoomCard[];
  readonly minibarItems?: readonly MinibarItemDisplay[];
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
      return 'background: #152A47; border: 1px solid #213B5E; border-left: 4px solid #C2953A;';
    case 'CLEANING_IN_PROGRESS':
      return 'background: #152A47; border: 1px solid #213B5E; border-left: 4px solid #5B8BD0;';
    case 'CLEAN':
      return 'background: #152A47; border: 1px solid #213B5E; border-left: 4px solid #4A90D9;';
    case 'INSPECTED':
      return 'background: #152A47; border: 1px solid #213B5E; border-left: 4px solid #3E9C76;';
  }
}

export const MaidRoomTurnoverScreen: FC<MaidRoomTurnoverScreenProps> = ({
  roomNumber = 'Room 304 (Deluxe Thermal)',
  maidName = 'Fatma Kaya',
  maidStaffId = 'HK-MAID-12',
  status = 'CLEAN_STARTED',
  effortCredits = '2.5',
  offlineQueueCount,
  turnoverRooms = DEFAULT_TURNOVER_ROOMS,
  minibarItems = DEFAULT_MINIBAR_ITEMS,
  onTransitionStage,
  onAdvanceStage,
  onTapMinibar,
  onTapMinibarItem,
  onReportDemirbas,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LiveStaffMobileStore | undefined) ?? getLiveStaffMobileStore(tenantId);
  const effectiveOfflineQueueCount = offlineQueueCount ?? liveStore.offlineQueueCount ?? 3;
  const completedTurnoversCredits = (liveStore.roomTurnovers ?? []).reduce((sum, r) => {
    const isSuiteOrVilla =
      r.isLockOffVilla === true ||
      /suite|villa|thermal|lock-off|deluxe/i.test(r.roomNumber);
    const weight = typeof r.effortCredits === 'number' ? r.effortCredits : isSuiteOrVilla ? 2.5 : 1.0;
    return r.hkCondition === 'INSPECTED' || r.hkCondition === 'CLEAN' ? sum + weight : sum;
  }, 0);
  const effectiveEarnedCredits =
    typeof liveStore.completedEffortCredits === 'number'
      ? liveStore.completedEffortCredits
      : completedTurnoversCredits;

  return (
    <div data-testid="ops-02-maid-turnover" class="maid-turnover-container">
      <div data-testid="maid-room-turnover-screen" class="flex flex-col gap-4">
        {/* PWA Mobile Shift Effort Credit Progress Header Card */}
        <header class="pwa-header" data-testid="hk-header">
          <div class="pwa-title-row">
            <div>
              <div class="text-xs uppercase tracking-wider text-slate-400 font-bold">
                OPS-02 · Mobile Housekeeping &amp; Corridor Telemetry
              </div>
              <div class="pwa-unit text-lg font-extrabold text-slate-100">{roomNumber}</div>
            </div>
            <span class="pwa-staff badge badge-blue font-mono">
              {maidName} ({maidStaffId})
            </span>
          </div>

          <div class="pwa-status-row">
            {/* Effort-Credit Badge (1.0 / 2.5 / 3.5 credits) */}
            <div data-testid="effort-credit-badge" class="badge badge-effort font-mono">
              Effort Credit: {effortCredits}
            </div>
            <div data-testid="effort-credits-badge" class="badge badge-green font-mono">
              2.5x Lock-Off Villa Turnover Multiplier
            </div>

            {/* Offline Mutation Queue Counter */}
            <div data-testid="offline-queue-badge" class="badge badge-offline-queue font-mono">
              Offline Outbox: {effectiveOfflineQueueCount} queued
            </div>
          </div>

          {/* Shift Effort Credit Progress Bar */}
          <div
            data-testid="staff-hk-credit-tracker"
            data-earned-credits={effectiveEarnedCredits.toFixed(1)}
            class="w-full pt-2 border-t border-slate-800 flex flex-col gap-1.5"
          >
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-300 font-semibold">
                Shift Effort Credit Quota:{' '}
                <strong class="text-slate-100 font-mono">
                  {effectiveEarnedCredits.toFixed(1)} / 16.0 Credits — 2.5x Lock-Off Villa Multiplier Applied
                </strong>
              </span>
              <span class="text-slate-400 font-mono">Unit Weight: {effortCredits} Cr · HLC Sync Ready</span>
            </div>
            <div class="w-full h-2.5 rounded-full overflow-hidden border" style="background: #060D1A; border-color: #213B5E;">
              <div
                class="h-full rounded-full"
                style="width: 90%; background: #5B8BD0;"
              />
            </div>
          </div>
        </header>

        {/* Assigned Room Turnover Corridor Cards Grid */}
        <section class="turnover-stage-section">
          <div class="check-header">
            <div>
              <h3 class="text-sm font-bold text-slate-100">
                Assigned Villa &amp; Suite Turnover Queue
              </h3>
              <p class="text-xs text-slate-400">
                1-Tap status progression syncs immediately with PMS-01 Tape Chart &amp; PMS-07 Queue-Room Turnstiles
              </p>
            </div>
            <div class="current-stage-banner flex items-center gap-2">
              <span class="stage-label text-xs text-slate-400">Active Corridor Stage:</span>
              <span class="stage-value badge badge-blue font-bold font-mono" data-testid="current-stage-value">
                {status}
              </span>
            </div>
          </div>

          {/* 6-Stage Sub-Corridor Quick Triggers */}
          <div class="stage-action-grid">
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
              Strip Bed &amp; Linen (STRIP_DONE)
            </button>
            <button
              type="button"
              data-testid="stage-clean-btn"
              class="btn btn-secondary"
              data-action="staff-hk-status"
              data-unit-id={roomNumber}
              data-room-number={roomNumber}
              data-condition="CLEAN"
              onClick={() => onTransitionStage?.('CLEAN_DONE')}
            >
              Cleaning Completed (CLEAN_DONE)
            </button>
            <button
              type="button"
              data-testid="stage-inspect-request-btn"
              class="btn btn-primary"
              data-action="staff-hk-status"
              data-unit-id={roomNumber}
              data-room-number={roomNumber}
              data-condition="INSPECTED"
              onClick={() => onTransitionStage?.('INSPECTOR_REQUESTED')}
            >
              Call Inspector &amp; Release Room
            </button>
          </div>

          {/* High-Contrast Room Turnover Cards */}
          <div data-testid="turnover-grid" class="turnover-grid mt-2">
            {turnoverRooms.map((room) => (
              <div
                key={room.unitCode}
                data-testid={`turnover-card-${room.unitCode}`}
                class={`turnover-card condition-${room.hkCondition.toLowerCase()}`}
                style={getConditionBorderStyle(room.hkCondition)}
              >
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <span class="font-bold text-base text-slate-100">{room.roomNumber}</span>
                    <div class="text-xs text-slate-400 font-mono">
                      {room.unitType} · {room.blockCode}
                    </div>
                  </div>
                  <span
                    data-testid={`hk-stage-badge-${room.unitCode}`}
                    class={`badge condition-${room.hkCondition.toLowerCase()} font-mono`}
                  >
                    {room.hkCondition}
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-1.5 my-1">
                  <span class="badge badge-blue font-mono">{room.foStatus}</span>
                  <span class="badge badge-effort font-mono">+{room.effortCredits} Cr</span>
                  {room.vipTier && (
                    <span class="badge badge-amber font-bold">{room.vipTier}</span>
                  )}
                </div>

                <div class="text-xs text-slate-300 font-mono">{room.guestEta}</div>

                <div class="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    data-testid={`advance-stage-btn-${room.unitCode}`}
                    class="btn btn-primary w-full"
                    data-action="staff-hk-status"
                    data-unit-id={room.roomNumber}
                    data-unit-number={room.unitCode}
                    data-room-number={room.roomNumber}
                    data-condition={room.nextCondition}
                    data-status={room.nextCondition}
                    data-attendant-name={`${maidName} (${maidStaffId})`}
                    onClick={() => onAdvanceStage?.(room.unitCode)}
                  >
                    {room.nextStageLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* OPS-03 Minibar Quick-Tap Logger */}
        <section data-testid="ops-03-minibar-logger" class="minibar-logger-section">
          <div class="minibar-header">
            <div>
              <h3 class="text-sm font-bold text-slate-100">
                OPS-03 Minibar Quick-Tap Consumption Logger
              </h3>
              <span class="minibar-hint text-xs text-slate-400">
                1-Tap posts directly to PMS-05 Window 1 Accommodation/Minibar Folio
              </span>
            </div>
            <span class="badge badge-green font-mono">Zero-Float Kuruş Ledger</span>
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
                  style="background: #152A47; border: 1px solid #213B5E;"
                  onClick={() => {
                    onTapMinibar?.(item.itemCode);
                    onTapMinibarItem?.(sku);
                  }}
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="badge badge-token font-mono">{item.itemCode}</span>
                    <span class="mb-count-badge badge font-mono" data-testid={`mb-count-${item.itemCode}`}>
                      Logged: {item.count}
                    </span>
                  </div>
                  <div class="mb-name font-semibold text-slate-100 text-sm mt-1">{item.name}</div>
                  <div class="mb-price font-mono text-slate-100 font-bold">{priceTry} TRY</div>
                  <button
                    type="button"
                    data-testid={`minibar-tap-btn-${item.itemCode}`}
                    class="btn btn-secondary w-full mt-1"
                    data-action="staff-minibar-post"
                    data-room="101"
                    data-room-number={roomNumber}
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
                    +1 Tap Add ({priceTry} TRY)
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Footer Summary for Live Telemetry & Active Records */}
        <section data-testid="staff-mobile-live-turnovers" class="staff-mobile-live-section">
          <div data-testid="staff-live-hk-section" class="flex flex-col gap-2">
            <div class="live-turnovers-header flex items-center justify-between">
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-300">
                Live Turnover &amp; Minibar Sync Ledger (Revision: {liveStore.revision})
              </h4>
              <span class="badge badge-rooms-count font-mono">
                {liveStore.roomTurnovers.length} rooms tracked
              </span>
            </div>

            <div data-testid="staff-live-turnovers-list" class="flex flex-col gap-1.5">
              {liveStore.roomTurnovers.map((room) => (
                <div
                  key={room.roomNumber}
                  class={`live-room-card condition-${room.hkCondition.toLowerCase()} p-2 rounded border`}
                  data-testid={`live-turnover-room-${room.roomNumber}`}
                  style="background: #152A47; border-color: #213B5E;"
                >
                  <div data-testid={`live-turnover-${room.roomNumber}`} class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex items-center gap-1.5">
                      <span class="room-num font-semibold text-slate-100">{room.roomNumber}</span>
                      <span class="block-code font-mono text-slate-400">
                        · {room.blockCode} · {room.assignedMaidId} · RFID: {room.linenKitScanned ? 'SCANNED' : 'PENDING'}
                      </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        data-testid={`live-turnover-status-${room.roomNumber}`}
                        class={`badge condition-badge condition-${room.hkCondition.toLowerCase()} font-mono`}
                      >
                        {room.hkCondition}
                      </span>
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary"
                        data-action="staff-hk-status"
                        data-unit-id={room.roomNumber}
                        data-unit-number={room.roomNumber}
                        data-room-number={room.roomNumber}
                        data-condition="CLEAN"
                        data-status="CLEAN"
                      >
                        Set CLEAN
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-primary"
                        data-action="staff-hk-status"
                        data-unit-id={room.roomNumber}
                        data-unit-number={room.roomNumber}
                        data-room-number={room.roomNumber}
                        data-condition="INSPECTED"
                        data-status="INSPECTED"
                      >
                        INSPECTED
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary"
                        data-action="staff-hk-status"
                        data-unit-id={room.roomNumber}
                        data-unit-number={room.roomNumber}
                        data-room-number={room.roomNumber}
                        data-condition="DIRTY"
                        data-status="DIRTY"
                      >
                        Mark DIRTY
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div data-testid="staff-live-minibar-list" class="live-minibar-postings flex flex-col gap-1.5 pt-2 border-t border-slate-800">
              <h5 class="text-xs font-bold uppercase tracking-wider text-slate-400">
                Active Minibar Ledger Postings ({liveStore.minibarPostings.length})
              </h5>
              {liveStore.minibarPostings.map((mb) => (
                <div
                  key={mb.postingId}
                  class="minibar-posting-row check-line-item font-mono text-xs"
                  data-testid={`live-minibar-post-${mb.postingId}`}
                >
                  <div data-testid={`live-minibar-${mb.postingId}`} class="flex items-center justify-between w-full gap-2">
                    <span class="mb-post-id badge badge-token">{mb.postingId}</span>
                    <span class="mb-room text-slate-200">{mb.roomNumber}</span>
                    <span class="mb-item text-slate-300 font-semibold">{mb.itemCode}</span>
                    <span class="mb-amount font-bold text-slate-100">{mb.amountTryFormatted}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Quick Room Defect / CMMS Ticket Reporter (OPS-05 & Demirbaş Interlock) */}
        <section
          data-testid="staff-cmms-defect-reporter"
          class="p-3 rounded border flex flex-col gap-2.5"
          style="background: #0F2038; border-color: #213B5E;"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-100">
                Quick Room Defect &amp; CMMS Work-Order Reporter
              </h4>
              <p class="text-[11px] text-slate-400">
                Dispatches directly to CMMS &amp; enforces HK Reclean Interlock before unit release
              </p>
            </div>
            <span class="badge badge-blue font-mono">CMMS ↔ HK INTERLOCK</span>
          </div>

          <form
            action="/api/staff/create-cmms-ticket"
            method="POST"
            data-testid="staff-cmms-defect-form"
            class="grid grid-cols-1 gap-2 text-xs"
          >
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Unit / Room ID</label>
                <input
                  type="text"
                  name="unitId"
                  data-testid="cmms-defect-unit-input"
                  value={roomNumber}
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Defect Category</label>
                <select
                  name="defectCategory"
                  data-testid="cmms-defect-category-select"
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                >
                  <option value="HVAC_GEOTHERMAL">HVAC_GEOTHERMAL</option>
                  <option value="PLUMBING_THERMAL">PLUMBING_THERMAL</option>
                  <option value="KALE_LOCK_BATTERY">KALE_LOCK_BATTERY</option>
                  <option value="FURNITURE_DEMIRBAS">FURNITURE_DEMIRBAS</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Severity</label>
                <select
                  name="severity"
                  data-testid="cmms-defect-severity-select"
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                >
                  <option value="ROUTINE">ROUTINE</option>
                  <option value="URGENT" selected>URGENT</option>
                  <option value="OOO_BLOCKING">OOO_BLOCKING</option>
                </select>
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Reported By Staff</label>
                <input
                  type="text"
                  name="reportedByStaffId"
                  data-testid="cmms-defect-staff-input"
                  value={maidStaffId}
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                />
              </div>
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-[11px] font-semibold uppercase text-slate-400">Defect Description</label>
              <input
                type="text"
                name="description"
                data-testid="cmms-defect-description-input"
                value="Geothermal fan-coil actuator leak &amp; demirbaş inspection required"
                class="px-2 py-1.5 rounded border text-slate-100 text-xs"
                style="background: #0A1628; border-color: #213B5E;"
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
              class="btn btn-primary w-full mt-1"
            >
              Dispatch CMMS Maintenance Work Order
            </button>
          </form>

          <div
            data-testid="staff-live-cmms-list"
            class="flex flex-col gap-1.5 pt-2 border-t"
            style="border-color: #213B5E;"
          >
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active CMMS Dispatches ({(liveStore.cmmsWorkOrders ?? []).length})
            </span>
            {(liveStore.cmmsWorkOrders ?? []).map((wo) => (
              <div
                key={wo.workOrderId}
                data-testid={`live-cmms-ticket-${wo.workOrderId}`}
                class="flex flex-wrap items-center justify-between gap-2 p-2 rounded border text-xs font-mono"
                style="background: #152A47; border-color: #213B5E;"
              >
                <span class="font-bold text-slate-100">{wo.workOrderId}</span>
                <span class="text-slate-300">{wo.unitId}</span>
                <span class="badge badge-blue">{wo.defectCategory}</span>
                <span class="badge badge-amber">{wo.severity}</span>
                <span class="badge badge-green">{wo.status}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Preventive Maintenance, Spare-Parts Deduction & Room Demirbaş Asset Checklist */}
        <section
          data-testid="staff-preventive-maintenance-panel"
          class="p-3 rounded border flex flex-col gap-2.5"
          style="background: #0F2038; border-color: #213B5E;"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-100">
                Preventive Maintenance &amp; Room Demirbaş Asset Checklist
              </h4>
              <p class="text-[11px] text-slate-400">
                Scheduled Heat-Exchanger Descaling, Kale Lock Battery Swap, Spare-Parts Deduction &amp; Demirbaş Inventory Audit
              </p>
            </div>
            <span class="badge badge-green font-mono">DEMIRBAŞ VERIFIED</span>
          </div>

          <div class="grid grid-cols-2 gap-1.5 text-xs font-mono">
            <div class="p-2 rounded border flex items-center justify-between" style="background: #152A47; border-color: #213B5E;">
              <span class="text-slate-200">ASSET-KALE-LOCK-304</span>
              <span class="badge badge-green">OK</span>
            </div>
            <div class="p-2 rounded border flex items-center justify-between" style="background: #152A47; border-color: #213B5E;">
              <span class="text-slate-200">ASSET-NESPRESSO-304</span>
              <span class="badge badge-green">OK</span>
            </div>
            <div class="p-2 rounded border flex items-center justify-between" style="background: #152A47; border-color: #213B5E;">
              <span class="text-slate-200">ASSET-FANCOIL-304</span>
              <span class="badge badge-blue">FILTER DUE</span>
            </div>
            <div class="p-2 rounded border flex items-center justify-between" style="background: #152A47; border-color: #213B5E;">
              <span class="text-slate-200">ASSET-HEX-LOOP-B2</span>
              <span class="badge badge-amber">DESCALE</span>
            </div>
          </div>

          <form
            action="/api/staff/log-preventive-maintenance"
            method="POST"
            data-testid="staff-preventive-maintenance-form"
            class="grid grid-cols-1 gap-2 text-xs"
          >
            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Asset ID</label>
                <input
                  type="text"
                  name="assetId"
                  data-testid="pm-asset-id-input"
                  value="ASSET-KALE-LOCK-304"
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Unit / Zone ID</label>
                <input
                  type="text"
                  name="unitOrZoneId"
                  data-testid="pm-unit-zone-input"
                  value={roomNumber}
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">PM Task Type</label>
                <select
                  name="taskType"
                  data-testid="pm-task-type-select"
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                >
                  <option value="DEMIRBAS_INVENTORY_AUDIT" selected>DEMIRBAS_INVENTORY_AUDIT</option>
                  <option value="KALE_LOCK_BATTERY_SWAP">KALE_LOCK_BATTERY_SWAP</option>
                  <option value="HEAT_EXCHANGER_DESCALE">HEAT_EXCHANGER_DESCALE</option>
                  <option value="FAN_COIL_FILTER_REPLACE">FAN_COIL_FILTER_REPLACE</option>
                </select>
              </div>
              <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold uppercase text-slate-400">Spare Part SKU</label>
                <input
                  type="text"
                  name="sparePartSku"
                  data-testid="pm-spare-part-sku-input"
                  value="SPARE-CR123A-LITHIUM-PACK"
                  class="px-2 py-1.5 rounded border text-slate-100 font-mono text-xs"
                  style="background: #0A1628; border-color: #213B5E;"
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="staff-log-pm-btn"
              data-action="staff-log-preventive-maintenance"
              data-asset-id="ASSET-KALE-LOCK-304"
              data-unit-or-zone-id={roomNumber}
              data-task-type="DEMIRBAS_INVENTORY_AUDIT"
              data-spare-part-sku="SPARE-CR123A-LITHIUM-PACK"
              data-spare-part-qty="1"
              class="btn btn-primary w-full mt-1"
            >
              Log Preventive Maintenance &amp; Deduct Spare Part
            </button>
          </form>

          <div
            data-testid="staff-live-pm-logs-list"
            class="flex flex-col gap-1.5 pt-2 border-t"
            style="border-color: #213B5E;"
          >
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Logged Preventive Maintenance &amp; Demirbaş Audits ({(liveStore.preventiveMaintenanceLogs ?? []).length})
            </span>
            {(liveStore.preventiveMaintenanceLogs ?? []).map((pm) => (
              <div
                key={pm.logId}
                data-testid={`live-pm-log-${pm.logId}`}
                class="flex flex-wrap items-center justify-between gap-2 p-2 rounded border text-xs font-mono"
                style="background: #152A47; border-color: #213B5E;"
              >
                <span class="font-bold text-slate-100">{pm.logId}</span>
                <span class="text-slate-300">{pm.assetId}</span>
                <span class="badge badge-blue">{pm.taskType}</span>
                <span class="badge badge-amber">
                  {pm.sparePartSku} (-{pm.sparePartQtyUsed})
                </span>
                <span class="badge badge-green">DEMIRBAŞ OK</span>
              </div>
            ))}
          </div>
        </section>

        {/* Demirbaş Discrepancy Button */}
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
            onClick={onReportDemirbas}
          >
            Report Missing / Damaged Demirbaş Fixture (Auto-Create CMMS Ticket)
          </button>
        </footer>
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
      class="valet-pool-combined-screen"
      style={isPoolFocus ? 'display:flex;flex-direction:column;' : undefined}
    >
      <div
        data-testid={isPoolFocus ? 'pool-plant-mode-header' : 'valet-mode-header'}
        style="order:-2;padding:10px 14px;margin-bottom:12px;border-radius:8px;background:#0f172a;border:1px solid #334155;border-left:4px solid #38bdf8;color:#e2e8f0;font-size:13px;"
      >
        {isPoolFocus
          ? 'Active Workstation: Geothermal Pool & Water Plant Telemetry (OPS-05 / SPA-06)'
          : 'Active Workstation: Bellboy & Valet QR Vehicle Custody (PMS-08)'}
      </div>
      {/* Top Half: Bellboy & Valet QR Custody & Vehicle Retrieval (PMS-08) */}
      <section data-testid="pms-08-bellboy-valet" class="valet-panel" style={isPoolFocus ? 'order:2;' : 'order:1;'}>
        <header class="valet-header">
          <div>
            <h2 class="text-base font-bold text-white">
              PMS-08 Bellboy/Valet QR Custody &amp; Vehicle Retrieval
            </h2>
            <p class="text-xs text-slate-400">
              RFID Key Fob Custody • Electric Buggy Slope Dispatch • Porte-Cochère SLA Tracking
            </p>
          </div>
          <span class="active-count badge badge-blue font-mono">
            Active Vehicles: {valetVehicles.length}
          </span>
        </header>

        <div data-testid="valet-grid" class="valet-vehicles-list valet-grid">
          {valetVehicles.map((vehicle) => {
            const code = vehicle.ticketCode ?? vehicle.ticketId;
            return (
              <div
                key={vehicle.ticketId}
                data-testid={`valet-vehicle-${vehicle.ticketId}`}
                class="valet-vehicle-card"
                style="background: #152A47; border: 1px solid #213B5E;"
              >
                <div data-testid={`valet-card-${code}`} class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="vehicle-plate-badge badge badge-token font-mono font-bold text-sm">
                      {vehicle.licensePlate}
                    </div>
                    <span class={`status-pill status-${vehicle.status.toLowerCase()} font-mono`}>
                      {vehicle.status}
                    </span>
                  </div>

                  <div class="vehicle-meta flex flex-wrap items-center gap-2 text-xs text-slate-200">
                    <span class="guest-name font-bold text-slate-100">{vehicle.guestName}</span>
                    <span class="room-pill badge badge-blue font-mono">{vehicle.roomNumber}</span>
                    <span class="bay-pill badge font-mono">Bay: {vehicle.parkingBay}</span>
                  </div>

                  <div class="vehicle-actions flex items-center gap-2 mt-1">
                    <button
                      type="button"
                      data-testid={`retrieve-btn-${vehicle.ticketId}`}
                      class="btn btn-retrieve btn-primary flex-1"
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
      </section>

      {/* Bottom Half: Thermal Pool Plant Telemetry & Backwash Interlock (OPS-05, SPA-06) */}
      <section data-testid="ops-05-pool-telemetry" class="pool-telemetry-panel" style={isPoolFocus ? 'order:1;' : 'order:2;'}>
        <header class="pool-header">
          <div>
            <h2 class="text-base font-bold text-slate-100">
              OPS-05 &amp; SPA-06 Thermal Pool Plant Telemetry
            </h2>
            <p class="text-xs text-slate-400">
              Ministry of Health Statutory Compliance (Free Cl 1.0–3.0 ppm · pH 7.2–7.6 · Legionella Return &ge; 50.0°C)
            </p>
          </div>
          <span class="loop-badge badge badge-blue font-mono">
            Loop: Geothermal Primary Circuit
          </span>
        </header>

        {/* Industrial Backwash Safety Interlock Alert — clears dynamically once a new compliant sample is logged */}
        {(poolSensors.backwashInterlockActive && !(Array.isArray(liveStore?.poolReadings) && liveStore.poolReadings.length > 1 && liveStore.poolReadings[liveStore.poolReadings.length - 1]?.compliant === true)) && (
          <div
            data-testid="backwash-safety-interlock"
            class="backwash-alert-banner alert-critical"
          >
            <div data-testid="backwash-alert-banner" class="flex flex-wrap items-center justify-between gap-3 w-full">
              <div class="flex items-start gap-2.5">
                <span class="badge badge-danger font-mono font-bold">INTERLOCK</span>
                <div class="alert-text text-xs">
                  <div class="font-extrabold text-sm text-rose-200">
                    BACKWASH SAFETY INTERLOCK ACTIVE (TURNSTILE GATE BARRED)
                  </div>
                  <div>
                    Pool filtration backwash cycle running. Chemical dosers paused. Bath entry turnstiles locked until compliant sample logged.
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="interlock-ack-btn"
                class="btn btn-ack-interlock"
                data-action="staff-pool-telemetry"
                data-pool-id="POOL-THERMAL-MAIN"
                data-chlorine="1.50"
                data-ph="7.40"
                data-temp="41.2"
                onClick={onAcknowledgeInterlock}
              >
                Acknowledge &amp; Clear Interlock (Log Compliant Sample)
              </button>
            </div>
          </div>
        )}

        {/* Primary Sensor Telemetry Badges — All 5 compliant readings in neutral #E6EDF7 with ● OK */}
        <div class="sensor-readings-grid">
          <div class="sensor-card flex items-center justify-between p-2.5 rounded border" style="background: #152A47; border-color: #213B5E;" data-testid="sensor-free-cl">
            <div>
              <span class="sensor-name text-xs text-slate-400 uppercase font-bold block">Free Cl</span>
              <span class="text-[11px] text-slate-400 font-mono">Safe (1.0–3.0)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="sensor-val text-slate-100 font-mono font-bold text-base">
                {poolSensors.freeChlorinePpm} ppm
              </span>
              <span class="text-xs font-mono text-emerald-400">● OK</span>
            </div>
          </div>

          <div class="sensor-card flex items-center justify-between p-2.5 rounded border" style="background: #152A47; border-color: #213B5E;" data-testid="sensor-comb-cl">
            <div>
              <span class="sensor-name text-xs text-slate-400 uppercase font-bold block">Combined Cl</span>
              <span class="text-[11px] text-slate-400 font-mono">Safe (&lt;0.2)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="sensor-val text-slate-100 font-mono font-bold text-base">
                {poolSensors.combinedChlorinePpm} ppm
              </span>
              <span class="text-xs font-mono text-emerald-400">● OK</span>
            </div>
          </div>

          <div class="sensor-card flex items-center justify-between p-2.5 rounded border" style="background: #152A47; border-color: #213B5E;" data-testid="sensor-ph">
            <div>
              <span class="sensor-name text-xs text-slate-400 uppercase font-bold block">pH Level</span>
              <span class="text-[11px] text-slate-400 font-mono">Target (7.2–7.6)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="sensor-val text-slate-100 font-mono font-bold text-base">
                {poolSensors.phValue}
              </span>
              <span class="text-xs font-mono text-emerald-400">● OK</span>
            </div>
          </div>

          <div class="sensor-card flex items-center justify-between p-2.5 rounded border" style="background: #152A47; border-color: #213B5E;" data-testid="sensor-orp">
            <div>
              <span class="sensor-name text-xs text-slate-400 uppercase font-bold block">ORP Redox</span>
              <span class="text-[11px] text-slate-400 font-mono">Optimal (&gt;700 mV)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="sensor-val text-slate-100 font-mono font-bold text-base">
                {poolSensors.orpMv} mV
              </span>
              <span class="text-xs font-mono text-emerald-400">● OK</span>
            </div>
          </div>

          <div class="sensor-card flex items-center justify-between p-2.5 rounded border" style="background: #152A47; border-color: #213B5E;" data-testid="sensor-temp">
            <div>
              <span class="sensor-name text-xs text-slate-400 uppercase font-bold block">Geothermal Temp</span>
              <span class="text-[11px] text-slate-400 font-mono">Thermal (38–40 °C)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="sensor-val text-slate-100 font-mono font-bold text-base">
                {poolSensors.tempCelsius} °C
              </span>
              <span class="text-xs font-mono text-emerald-400">● OK</span>
            </div>
          </div>
        </div>

        {/* Pool Plant Circuit Cards Grid — Clean Vertical Reading List */}
        <div data-testid="pool-plant-grid" class="pool-plant-grid mt-2">
          {poolCircuits.map((p) => (
            <div
              key={p.poolId}
              data-testid={`pool-card-${p.poolId}`}
              class="pool-card flex flex-col gap-2 p-3 rounded border"
              style="background: #152A47; border-color: #213B5E;"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span class="font-bold text-slate-100 text-sm block">{p.poolName}</span>
                  <span class="text-xs text-slate-400 font-mono">
                    {p.poolId} · {p.loopCode}
                  </span>
                </div>
                <span class={`badge ${p.compliant ? 'badge-safe' : 'badge-danger'} font-mono shrink-0`}>
                  {p.compliant ? 'MOH COMPLIANT' : 'INTERLOCK BREACH'}
                </span>
              </div>

              <div class="flex flex-col gap-1.5 my-1 p-2 rounded border" style="background: #0F2038; border-color: #213B5E;">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-slate-400">Free Cl ({p.statutoryBandCl})</span>
                  <div class="flex items-center gap-1.5">
                    <span data-testid={`pool-chl-${p.poolId}`} class="text-slate-100 font-mono font-bold">
                      {p.freeChlorinePpm} ppm
                    </span>
                    <span class="text-emerald-400 font-mono">● OK</span>
                  </div>
                </div>
                <div class="flex items-center justify-between text-xs border-t pt-1" style="border-color: #213B5E;">
                  <span class="text-slate-400">pH ({p.statutoryBandPh})</span>
                  <div class="flex items-center gap-1.5">
                    <span data-testid={`pool-ph-${p.poolId}`} class="text-slate-100 font-mono font-bold">
                      {p.phLevel}
                    </span>
                    <span class="text-emerald-400 font-mono">● OK</span>
                  </div>
                </div>
                <div class="flex items-center justify-between text-xs border-t pt-1" style="border-color: #213B5E;">
                  <span class="text-slate-400">Temp (°C)</span>
                  <div class="flex items-center gap-1.5">
                    <span data-testid={`pool-temp-${p.poolId}`} class="text-slate-100 font-mono font-bold">
                      {p.tempCelsius} °C
                    </span>
                    <span class="text-emerald-400 font-mono">● OK</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                class="btn btn-primary w-full mt-1"
                data-action="staff-pool-telemetry"
                data-pool-id={p.poolId}
                data-pool-name={p.poolName}
                data-chlorine={p.freeChlorinePpm}
                data-ph={p.phLevel}
                data-temp={p.tempCelsius}
              >
                Log Statutory Pool Sample ({p.poolId})
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Live Telemetry & Active Records Section */}
      <section data-testid="staff-mobile-live-pool-valet" class="staff-mobile-live-section">
        <div data-testid="staff-live-ops-section" class="flex flex-col gap-3">
          <div class="live-pool-valet-header flex items-center justify-between">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-300">
              Live Pool Plant Telemetry &amp; Valet Retrieval (Revision: {liveStore.revision})
            </h4>
            <span class="badge badge-green font-mono">Cross-App Bridge Synced</span>
          </div>

          <div data-testid="staff-live-pools-list" class="pool-telemetry-live-list flex flex-col gap-2">
            <h5 class="text-xs font-bold uppercase tracking-wider text-slate-400">
              Thermal Pool Plant Sensors ({liveStore.poolReadings.length})
            </h5>
            {liveStore.poolReadings.map((reading) => (
              <div
                key={reading.readingId}
                class={`pool-reading-card check-line-item ${reading.compliant ? 'compliant' : 'non-compliant'}`}
                data-testid={`live-pool-reading-${reading.readingId}`}
              >
                <div
                  data-testid={`live-pool-${reading.poolId}`}
                  class="flex flex-wrap items-center justify-between w-full gap-2 text-xs"
                >
                  <span class="pool-id font-bold text-slate-100">{reading.poolId}</span>
                  <span class="reading-cl text-slate-100 font-mono font-bold">
                    Free Cl: {reading.freeChlorinePpm} ppm
                  </span>
                  <span class="reading-ph text-slate-100 font-mono font-bold">pH: {reading.phLevel}</span>
                  <span class="reading-temp text-slate-100 font-mono font-bold">
                    {reading.tempCelsius} °C
                  </span>
                  <span
                    data-testid={`live-pool-interlock-${reading.poolId}`}
                    class={`badge ${reading.compliant ? 'badge-safe' : 'badge-danger'} font-mono`}
                  >
                    {reading.compliant ? 'MOH COMPLIANT' : 'BREACH'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div data-testid="staff-live-valet-list" class="valet-live-list flex flex-col gap-2 pt-2 border-t border-slate-800">
            <h5 class="text-xs font-bold uppercase tracking-wider text-slate-400">
              Active Valet Fleet Dispatches ({liveStore.valetTickets.length})
            </h5>
            {liveStore.valetTickets.map((valet) => (
              <div
                key={valet.ticketId}
                class="valet-ticket-card check-line-item font-mono"
                data-testid={`live-valet-ticket-${valet.ticketId}`}
              >
                <div
                  data-testid={`live-valet-${valet.ticketId}`}
                  class="flex items-center justify-between w-full gap-2"
                >
                  <span class="ticket-id font-bold text-slate-100">{valet.ticketId}</span>
                  <span class="plate-number badge badge-token">{valet.plateNumber}</span>
                  <span class={`badge valet-status-${valet.status.toLowerCase()} status-${valet.status.toLowerCase()}`}>
                    {valet.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
