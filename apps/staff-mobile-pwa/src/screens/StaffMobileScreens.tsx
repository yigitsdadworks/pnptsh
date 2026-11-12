/**
 * @panoptesh/staff-mobile-pwa — Staff Mobile PWA TSX Screens
 *
 * Implements:
 * - MaidRoomTurnoverScreen (OPS-02, M-HK-01): Offline-first Maid Room Turnover,
 *   Effort-Credit badge, Minibar quick-tap logger (OPS-03), and offline mutation queue counter.
 * - ValetAndPoolPlantScreen (PMS-08, OPS-05, SPA-06): Bellboy/Valet QR Custody & Vehicle Retrieval,
 *   and Thermal Pool Plant Telemetry & Backwash Safety Interlock alert.
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import type { HkTaskCorridorStatus } from '@panoptesh/contracts';

void Fragment;
export type StaffMobileNode = VNode;

// ============================================================================
// 0. Live In-Memory Staff Mobile State Store
// ============================================================================

export type StaffHkCondition = 'DIRTY' | 'CLEANING_IN_PROGRESS' | 'CLEAN' | 'INSPECTED';
export type StaffValetStatus = 'PARKED' | 'REQUESTED' | 'DELIVERED';

export interface LiveRoomTurnover {
  roomNumber: string;
  blockCode: string;
  hkCondition: StaffHkCondition;
  assignedMaidId: string;
  linenKitScanned: boolean;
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

export interface LiveStaffMobileStore {
  roomTurnovers: LiveRoomTurnover[];
  minibarPostings: LiveMinibarPosting[];
  poolReadings: LivePoolReading[];
  valetTickets: LiveValetTicket[];
  revision: number;
}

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

export interface MinibarItemDisplay {
  readonly itemCode: string;
  readonly name: string;
  readonly count: number;
  readonly itemPriceTry: string;
}

export interface MaidRoomTurnoverScreenProps {
  readonly roomNumber?: string;
  readonly maidName?: string;
  readonly maidStaffId?: string;
  readonly status?: HkTaskCorridorStatus;
  readonly effortCredits?: string;
  readonly offlineQueueCount?: number;
  readonly minibarItems?: readonly MinibarItemDisplay[];
  readonly onTransitionStage?: (toStatus: HkTaskCorridorStatus) => void;
  readonly onTapMinibar?: (itemCode: string) => void;
  readonly onReportDemirbas?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const MaidRoomTurnoverScreen: FC<MaidRoomTurnoverScreenProps> = ({
  roomNumber = 'Room 304 (Deluxe Thermal)',
  maidName = 'Fatma Kaya',
  maidStaffId = 'HK-MAID-12',
  status = 'CLEAN_STARTED',
  effortCredits = '2.5',
  offlineQueueCount = 3,
  minibarItems = [
    { itemCode: 'MB-WATER', name: 'Doğal Kaynak Suyu 0.5L', count: 2, itemPriceTry: '35.00' },
    { itemCode: 'MB-SODA', name: 'Kızılay Maden Suyu', count: 1, itemPriceTry: '45.00' },
    { itemCode: 'MB-NUTS', name: 'Karışık Kuruyemiş', count: 0, itemPriceTry: '120.00' },
    { itemCode: 'MB-CHOC', name: 'Artisan Çikolata', count: 0, itemPriceTry: '95.00' },
  ],
  onTransitionStage,
  onTapMinibar,
  onReportDemirbas,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LiveStaffMobileStore | undefined) ?? getLiveStaffMobileStore(tenantId);
  return (
    <div data-testid="ops-02-maid-turnover" class="maid-turnover-container">
      {/* PWA Mobile Header */}
      <header class="pwa-header">
        <div class="pwa-title-row">
          <span class="pwa-unit font-bold">{roomNumber}</span>
          <span class="pwa-staff font-mono">
            {maidName} ({maidStaffId})
          </span>
        </div>

        <div class="pwa-status-row">
          {/* Effort-Credit Badge (1.0 / 2.5 / 3.5 credits) */}
          <div data-testid="effort-credit-badge" class="badge badge-effort">
            Effort Credit: {effortCredits}
          </div>

          {/* Offline Mutation Queue Counter */}
          <div data-testid="offline-queue-badge" class="badge badge-offline-queue">
            Offline Outbox: {offlineQueueCount} queued
          </div>
        </div>
      </header>

      {/* Turnover Stage Progress & Action Buttons */}
      <section class="turnover-stage-section">
        <div class="current-stage-banner">
          <span class="stage-label">Current Stage:</span>
          <span class="stage-value font-bold" data-testid="current-stage-value">
            {status}
          </span>
        </div>

        <div class="stage-action-grid">
          <button
            type="button"
            data-testid="stage-strip-btn"
            class="btn btn-stage"
            onClick={() => onTransitionStage?.('STRIP_DONE')}
          >
            ✓ Strip Bed & Linen
          </button>
          <button
            type="button"
            data-testid="stage-clean-btn"
            class="btn btn-stage"
            onClick={() => onTransitionStage?.('CLEAN_DONE')}
          >
            ✓ Cleaning Completed
          </button>
          <button
            type="button"
            data-testid="stage-inspect-request-btn"
            class="btn btn-stage btn-highlight"
            onClick={() => onTransitionStage?.('INSPECTOR_REQUESTED')}
          >
            ★ Call Inspector
          </button>
        </div>
      </section>

      {/* OPS-03 Minibar Quick-Tap Logger */}
      <section data-testid="ops-03-minibar-logger" class="minibar-logger-section">
        <div class="minibar-header">
          <h3>OPS-03 Minibar Quick-Tap Consumption Logger</h3>
          <span class="minibar-hint">Tap item to log guest consumption</span>
        </div>

        <div class="minibar-items-grid">
          {minibarItems.map((item) => (
            <div
              key={item.itemCode}
              data-testid={`minibar-item-${item.itemCode}`}
              class="minibar-tap-card"
              onClick={() => onTapMinibar?.(item.itemCode)}
            >
              <div class="mb-name">{item.name}</div>
              <div class="mb-price font-mono">{item.itemPriceTry} TRY</div>
              <div class="mb-count-badge" data-testid={`mb-count-${item.itemCode}`}>
                Logged: {item.count}
              </div>
              <button
                type="button"
                data-testid={`minibar-tap-btn-${item.itemCode}`}
                class="btn btn-tap-plus"
                onClick={() => onTapMinibar?.(item.itemCode)}
              >
                + Tap Add
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Live Telemetry & Active Records Section */}
      <section data-testid="staff-mobile-live-turnovers" class="staff-mobile-live-section">
        <div class="live-turnovers-header">
          <h4>Live Maid Room Turnovers &amp; Minibar Telemetry (Revision: {liveStore.revision})</h4>
          <span class="badge badge-rooms-count font-mono">{liveStore.roomTurnovers.length} rooms tracked</span>
        </div>
        <div class="live-turnover-cards">
          {liveStore.roomTurnovers.map((room) => (
            <div
              key={room.roomNumber}
              class={`live-room-card condition-${room.hkCondition.toLowerCase()}`}
              data-testid={`live-turnover-room-${room.roomNumber}`}
            >
              <div class="room-hdr">
                <span class="room-num font-bold">{room.roomNumber}</span>
                <span class="block-code font-mono">({room.blockCode})</span>
                <span class={`badge condition-badge condition-${room.hkCondition.toLowerCase()}`}>
                  {room.hkCondition}
                </span>
              </div>
              <div class="room-meta">
                <span>Maid: {room.assignedMaidId}</span>
                <span>Linen Scanned: {room.linenKitScanned ? 'YES' : 'NO'}</span>
              </div>
            </div>
          ))}
        </div>
        <div class="live-minibar-postings">
          <h5>Active Minibar Ledger Postings ({liveStore.minibarPostings.length})</h5>
          {liveStore.minibarPostings.map((mb) => (
            <div
              key={mb.postingId}
              class="minibar-posting-row font-mono"
              data-testid={`live-minibar-post-${mb.postingId}`}
            >
              <span class="mb-post-id">{mb.postingId}</span>
              <span class="mb-room">{mb.roomNumber}</span>
              <span class="mb-item">{mb.itemCode}</span>
              <span class="mb-amount font-bold">{mb.amountTryFormatted}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Demirbaş Discrepancy Button */}
      <footer class="pwa-footer-actions">
        <button
          type="button"
          data-testid="demirbas-discrepancy-btn"
          class="btn btn-danger-outline"
          onClick={onReportDemirbas}
        >
          ⚠ Report Missing / Damaged Demirbaş
        </button>
      </footer>
    </div>
  );
};

// ============================================================================
// 2. ValetAndPoolPlantScreen (PMS-08, OPS-05, SPA-06)
// ============================================================================

export interface ValetVehicleRecord {
  readonly ticketId: string;
  readonly licensePlate: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly parkingBay: string;
  readonly status: 'PARKED' | 'RETRIEVING' | 'READY_AT_CURB';
}

export interface PoolSensorTelemetry {
  readonly freeChlorinePpm: string;
  readonly combinedChlorinePpm: string;
  readonly phValue: string;
  readonly orpMv: string;
  readonly tempCelsius: string;
  readonly backwashInterlockActive: boolean;
}

export interface ValetAndPoolPlantScreenProps {
  readonly valetVehicles?: readonly ValetVehicleRecord[];
  readonly poolSensors?: PoolSensorTelemetry;
  readonly onRetrieveVehicle?: (ticketId: string) => void;
  readonly onAcknowledgeInterlock?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const ValetAndPoolPlantScreen: FC<ValetAndPoolPlantScreenProps> = ({
  valetVehicles = [
    {
      ticketId: 'VALET-101',
      licensePlate: '34 VR 8812',
      guestName: 'Mehmet Demir',
      roomNumber: 'Villa 12',
      parkingBay: 'B-14 (Covered)',
      status: 'PARKED',
    },
    {
      ticketId: 'VALET-102',
      licensePlate: '06 ANK 900',
      guestName: 'Selin Yıldız',
      roomNumber: 'Suite 204',
      parkingBay: 'A-02 (EV Charger)',
      status: 'RETRIEVING',
    },
  ],
  poolSensors = {
    freeChlorinePpm: '1.45',
    combinedChlorinePpm: '0.18',
    phValue: '7.35',
    orpMv: '740',
    tempCelsius: '38.5',
    backwashInterlockActive: true,
  },
  onRetrieveVehicle,
  onAcknowledgeInterlock,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LiveStaffMobileStore | undefined) ?? getLiveStaffMobileStore(tenantId);
  return (
    <div class="valet-pool-combined-screen">
      {/* Top Half: Bellboy & Valet QR Custody & Vehicle Retrieval (PMS-08) */}
      <section data-testid="pms-08-bellboy-valet" class="valet-panel">
        <header class="valet-header">
          <h2>PMS-08 Bellboy/Valet QR Custody & Vehicle Retrieval</h2>
          <span class="active-count">Active Vehicles: {valetVehicles.length}</span>
        </header>

        <div class="valet-vehicles-list">
          {valetVehicles.map((vehicle) => (
            <div
              key={vehicle.ticketId}
              data-testid={`valet-vehicle-${vehicle.ticketId}`}
              class="valet-vehicle-card"
            >
              <div class="vehicle-plate-badge font-mono font-bold">
                {vehicle.licensePlate}
              </div>
              <div class="vehicle-meta">
                <span class="guest-name">{vehicle.guestName}</span>
                <span class="room-pill">{vehicle.roomNumber}</span>
                <span class="bay-pill">Bay: {vehicle.parkingBay}</span>
                <span class={`status-pill status-${vehicle.status.toLowerCase()}`}>
                  {vehicle.status}
                </span>
              </div>
              <div class="vehicle-actions">
                <button
                  type="button"
                  data-testid={`retrieve-btn-${vehicle.ticketId}`}
                  class="btn btn-retrieve"
                  onClick={() => onRetrieveVehicle?.(vehicle.ticketId)}
                >
                  Retrieve to Curb
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Half: Thermal Pool Plant Telemetry & Backwash Interlock (OPS-05, SPA-06) */}
      <section data-testid="ops-05-pool-telemetry" class="pool-telemetry-panel">
        <header class="pool-header">
          <h2>OPS-05 & SPA-06 Thermal Pool Plant Telemetry</h2>
          <span class="loop-badge">Loop: Geothermal Primary Circuit</span>
        </header>

        {/* Backwash Safety Interlock Alert */}
        {poolSensors.backwashInterlockActive && (
          <div
            data-testid="backwash-safety-interlock"
            class="backwash-alert-banner alert-critical"
          >
            <span class="alert-icon">⚠</span>
            <div class="alert-text">
              <strong>BACKWASH SAFETY INTERLOCK ACTIVE:</strong> Pool filtration backwash cycle running.
              Chemical dosers paused. Bath entry barred.
            </div>
            <button
              type="button"
              data-testid="interlock-ack-btn"
              class="btn btn-ack-interlock"
              onClick={onAcknowledgeInterlock}
            >
              Acknowledge & Clear Interlock
            </button>
          </div>
        )}

        {/* Sensor Telemetry Badges */}
        <div class="sensor-readings-grid">
          <div class="sensor-card" data-testid="sensor-free-cl">
            <span class="sensor-name">Free Cl</span>
            <span class="sensor-val font-bold font-mono">
              {poolSensors.freeChlorinePpm} ppm
            </span>
            <span class="sensor-safe-badge">Safe (1.0–2.0)</span>
          </div>

          <div class="sensor-card" data-testid="sensor-comb-cl">
            <span class="sensor-name">Combined Cl</span>
            <span class="sensor-val font-bold font-mono">
              {poolSensors.combinedChlorinePpm} ppm
            </span>
            <span class="sensor-safe-badge">Safe (&lt;0.2)</span>
          </div>

          <div class="sensor-card" data-testid="sensor-ph">
            <span class="sensor-name">pH</span>
            <span class="sensor-val font-bold font-mono">{poolSensors.phValue}</span>
            <span class="sensor-safe-badge">Target (7.2–7.6)</span>
          </div>

          <div class="sensor-card" data-testid="sensor-orp">
            <span class="sensor-name">ORP</span>
            <span class="sensor-val font-bold font-mono">{poolSensors.orpMv} mV</span>
            <span class="sensor-safe-badge">Optimal (&gt;700 mV)</span>
          </div>

          <div class="sensor-card" data-testid="sensor-temp">
            <span class="sensor-name">Temp</span>
            <span class="sensor-val font-bold font-mono">
              {poolSensors.tempCelsius} °C
            </span>
            <span class="sensor-safe-badge">Thermal (38–40 °C)</span>
          </div>
        </div>
      </section>

      {/* Live Telemetry & Active Records Section */}
      <section data-testid="staff-mobile-live-pool-valet" class="staff-mobile-live-section">
        <div class="live-pool-valet-header">
          <h4>Live Pool Plant Telemetry &amp; Valet Retrieval (Revision: {liveStore.revision})</h4>
        </div>
        <div class="pool-telemetry-live-list">
          <h5>Thermal Pool Plant Sensors ({liveStore.poolReadings.length})</h5>
          {liveStore.poolReadings.map((reading) => (
            <div
              key={reading.readingId}
              class={`pool-reading-card ${reading.compliant ? 'compliant' : 'non-compliant'}`}
              data-testid={`live-pool-reading-${reading.readingId}`}
            >
              <span class="pool-id font-bold">{reading.poolId}</span>
              <span class="reading-cl font-mono">Free Cl: {reading.freeChlorinePpm} ppm</span>
              <span class="reading-ph font-mono">pH: {reading.phLevel}</span>
              <span class="reading-temp font-mono">{reading.tempCelsius} °C</span>
              <span class={`badge ${reading.compliant ? 'badge-safe' : 'badge-danger'}`}>
                {reading.compliant ? 'MOH COMPLIANT' : 'BREACH'}
              </span>
            </div>
          ))}
        </div>
        <div class="valet-live-list">
          <h5>Active Valet Fleet Dispatches ({liveStore.valetTickets.length})</h5>
          {liveStore.valetTickets.map((valet) => (
            <div
              key={valet.ticketId}
              class="valet-ticket-card font-mono"
              data-testid={`live-valet-ticket-${valet.ticketId}`}
            >
              <span class="ticket-id font-bold">{valet.ticketId}</span>
              <span class="plate-number">{valet.plateNumber}</span>
              <span class={`badge valet-status-${valet.status.toLowerCase()}`}>{valet.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
