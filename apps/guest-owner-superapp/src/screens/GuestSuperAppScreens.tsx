/**
 * @panoptesh/guest-owner-superapp — Guest & Devremülk Owner SuperApp TSX Screens
 *
 * Implements:
 * - GuestAndOwnerSuperAppScreen (APP-01..08):
 *   - APP-02: Guest Digital Key & BLE/QR Kale Kilit Unlocker (data-testid="app-02-digital-key")
 *   - APP-03: Thermal Aile Banyosu & Cabana Slot Booker (data-testid="app-03-bath-booker")
 *   - APP-05: Live Guest Folio & 1-Click Express Checkout (data-testid="app-05-guest-folio")
 *   - APP-06..08: Devremülk Owner Portal (data-testid="app-06-owner-portal")
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';

void Fragment;
export type GuestSuperAppNode = VNode;

// ============================================================================
// Guest & Owner SuperApp Screen (APP-01..08)
// ============================================================================

export interface GuestBathSlotOption {
  readonly slotId: string;
  readonly bathName: string;
  readonly slotTime: string;
  readonly thermalTempCelsius: string;
  readonly capacityPersons: number;
  readonly priceTry: string;
  readonly isAvailable: boolean;
}

export interface GuestFolioChargeItem {
  readonly date: string;
  readonly outlet: string;
  readonly description: string;
  readonly netAmountTry: string;
}

export interface DevremulkTapuSummary {
  readonly periodCode: string;
  readonly weekNumber: number;
  readonly deededShare: string;
  readonly arsaPayi: string;
  readonly tapuStatus: 'VERIFIED_OFFICIAL' | 'IN_REGISTRATION';
}

export interface DevremulkAidatLedger {
  readonly fiscalYear: number;
  readonly annualDuesDueTry: string;
  readonly paidDuesTry: string;
  readonly remainingBalanceTry: string;
  readonly latePenaltyPercent: string;
}

export interface DevremulkRentalPayoutSummary {
  readonly grossIncomeTry: string;
  readonly operatorFeeTry: string;
  readonly netPayoutTry: string;
  readonly settlementStatus: 'SETTLED' | 'PENDING_AUDIT';
}

// ============================================================================
// Live Guest & Devremülk Owner SuperApp State Store
// ============================================================================

export interface LiveMobileCheckInRecord {
  readonly reservationId: string;
  readonly guestName: string;
  readonly unitNumber: string;
  readonly bleKeyTokenId: string;
  readonly status: 'CHECKED_IN_BLE_ISSUED';
  readonly checkInTimeIso?: string | undefined;
}

export interface LiveOwnerTapuDeedRecord {
  readonly deedId: string;
  readonly ownerId: string;
  readonly unitNumber: string;
  readonly annualPeriodNumber: number;
  readonly periodDurationDays: number; // 15
  readonly unitShare: string; // '1/24'
  readonly arsaPayi: string; // '1/10800'
  rciSpacebankStatus: 'HOME_RESORT' | 'DEPOSITED_RCI';
  readonly registeredAtIso?: string | undefined;
}

export interface LiveAidatMahsupStatementRecord {
  readonly statementId: string;
  readonly ownerId: string;
  readonly grossRentalShareTry: string;
  readonly stopajWithholding20PctTry: string;
  readonly netAfterTaxTry: string;
  readonly aidatOffsetTry: string;
  readonly netPayoutTry: string;
  readonly giderPusulasiDocNo: string;
  readonly muhtasarCode: '041';
  readonly settledAtIso?: string | undefined;
}

export interface LiveAssemblyBallotRecord {
  readonly ballotId: string;
  readonly resolutionId: string;
  readonly voterOwnerId: string;
  readonly EffectiveVotesCount: number;
  readonly cappedAtOneThird: boolean;
  readonly boardIbraExcluded: boolean;
  readonly vote?: 'KABUL' | 'RED' | 'CEKIMSER' | undefined;
  readonly votedAtIso?: string | undefined;
}

export interface LiveGuestOwnerSuperAppStore {
  readonly tenantId: string;
  revision: number;
  mobileCheckIns: LiveMobileCheckInRecord[];
  ownerTapuDeeds: LiveOwnerTapuDeedRecord[];
  aidatMahsupStatements: LiveAidatMahsupStatementRecord[];
  assemblyBallots: LiveAssemblyBallotRecord[];
  reset: () => void;
}

const liveStoresByTenant = new Map<string, LiveGuestOwnerSuperAppStore>();

function createInitialStore(tenantId: string): LiveGuestOwnerSuperAppStore {
  const store: LiveGuestOwnerSuperAppStore = {
    tenantId,
    revision: 0,
    mobileCheckIns: [
      {
        reservationId: 'RES-88219-IREM',
        guestName: 'Prof. Dr. İrem Çelik',
        unitNumber: 'Thermal Suite 402',
        bleKeyTokenId: 'BLE-KALE-402-SEED-9A1F',
        status: 'CHECKED_IN_BLE_ISSUED',
        checkInTimeIso: '2026-11-12T14:00:00.000Z',
      },
    ],
    ownerTapuDeeds: [
      {
        deedId: 'DEED-KMK-AYDIN-303-P10',
        ownerId: 'OWNER-AYDIN-01',
        unitNumber: 'VILLA-303',
        annualPeriodNumber: 10,
        periodDurationDays: 15,
        unitShare: '1/24',
        arsaPayi: '1/10800',
        rciSpacebankStatus: 'HOME_RESORT',
        registeredAtIso: '2026-01-15T10:00:00.000Z',
      },
      {
        deedId: 'DEED-KMK-IREM-402-P24',
        ownerId: 'OWNER-IREM-402',
        unitNumber: 'Thermal Suite 402',
        annualPeriodNumber: 24,
        periodDurationDays: 15,
        unitShare: '1/24',
        arsaPayi: '1/10800',
        rciSpacebankStatus: 'HOME_RESORT',
        registeredAtIso: '2026-02-01T10:00:00.000Z',
      },
    ],
    aidatMahsupStatements: [
      {
        statementId: 'MAHSUP-INIT-001',
        ownerId: 'OWNER-AYDIN-01',
        grossRentalShareTry: '70000.00',
        stopajWithholding20PctTry: '14000.00',
        netAfterTaxTry: '56000.00',
        aidatOffsetTry: '25000.00',
        netPayoutTry: '31000.00',
        giderPusulasiDocNo: 'GP-MAHSUP-INIT-001',
        muhtasarCode: '041',
        settledAtIso: '2026-10-31T18:00:00.000Z',
      },
    ],
    assemblyBallots: [
      {
        ballotId: 'BAL-INIT-001',
        resolutionId: 'AGENDA-2026-BUDGET',
        voterOwnerId: 'OWNER-AYDIN-01',
        EffectiveVotesCount: 1,
        cappedAtOneThird: false,
        boardIbraExcluded: false,
        vote: 'KABUL',
        votedAtIso: '2026-11-01T10:00:00.000Z',
      },
    ],
    reset() {
      const fresh = createInitialStore(tenantId);
      store.revision = fresh.revision;
      store.mobileCheckIns = [...fresh.mobileCheckIns];
      store.ownerTapuDeeds = fresh.ownerTapuDeeds.map((d) => ({ ...d }));
      store.aidatMahsupStatements = [...fresh.aidatMahsupStatements];
      store.assemblyBallots = [...fresh.assemblyBallots];
    },
  };
  return store;
}

export function getLiveGuestOwnerSuperAppStore(tenantId: string = 'default-tenant'): LiveGuestOwnerSuperAppStore {
  let store = liveStoresByTenant.get(tenantId);
  if (!store) {
    store = createInitialStore(tenantId);
    liveStoresByTenant.set(tenantId, store);
  }
  return store;
}

export function resetLiveGuestOwnerSuperAppStore(tenantId: string = 'default-tenant'): LiveGuestOwnerSuperAppStore {
  const store = getLiveGuestOwnerSuperAppStore(tenantId);
  store.reset();
  return store;
}

export interface GuestAndOwnerSuperAppScreenProps {
  readonly guestName?: string;
  readonly roomUnitCode?: string;
  readonly activeTab?: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL';
  readonly bleUnlockStatus?: 'READY' | 'BROADCASTING' | 'UNLOCKED' | 'ERROR';
  readonly bathSlots?: readonly GuestBathSlotOption[];
  readonly folioCharges?: readonly GuestFolioChargeItem[];
  readonly folioOutstandingBalanceTry?: string;
  readonly tapuSummary?: DevremulkTapuSummary;
  readonly aidatLedger?: DevremulkAidatLedger;
  readonly rciExchangeStatus?: string;
  readonly rentalPayout?: DevremulkRentalPayoutSummary;
  readonly liveState?: unknown | undefined;
  readonly tenantId?: string | undefined;
  readonly onUnlockKaleKilit?: () => void;
  readonly onBookBathSlot?: (slotId: string) => void;
  readonly onExpressCheckout?: () => void;
}

export const GuestAndOwnerSuperAppScreen: FC<GuestAndOwnerSuperAppScreenProps> = ({
  guestName = 'Prof. Dr. İrem Çelik',
  roomUnitCode = 'Thermal Suite 402',
  activeTab = 'ALL',
  bleUnlockStatus = 'READY',
  bathSlots = [
    {
      slotId: 'SLOT-BATH-10',
      bathName: 'Sultan Aile Banyosu #1',
      slotTime: '10:00 - 11:30',
      thermalTempCelsius: '39.8',
      capacityPersons: 4,
      priceTry: '1200.00',
      isAvailable: true,
    },
    {
      slotId: 'SLOT-BATH-14',
      bathName: 'Hürrem VIP Termal Havuz',
      slotTime: '14:00 - 15:30',
      thermalTempCelsius: '40.2',
      capacityPersons: 6,
      priceTry: '1800.00',
      isAvailable: true,
    },
  ],
  folioCharges = [
    {
      date: '2026-11-10',
      outlet: 'Thermal Spa & Hamam',
      description: 'Kese-Köpük Masajı (2 Pax)',
      netAmountTry: '1600.00',
    },
    {
      date: '2026-11-11',
      outlet: 'Sedir A La Carte',
      description: 'Gala Yemeği (Window 1)',
      netAmountTry: '2450.00',
    },
  ],
  folioOutstandingBalanceTry = '4050.00',
  tapuSummary = {
    periodCode: 'DÖNEM-K-24',
    weekNumber: 24,
    deededShare: '1/52 Müstakil Tapu Payı',
    arsaPayi: '1/23400 Arsa Payı',
    tapuStatus: 'VERIFIED_OFFICIAL',
  },
  aidatLedger = {
    fiscalYear: 2026,
    annualDuesDueTry: '14500.00',
    paidDuesTry: '14500.00',
    remainingBalanceTry: '0.00',
    latePenaltyPercent: '5.0%',
  },
  rciExchangeStatus = 'HIGH_THERMAL Season Deposited • Matched with RCI Whistler Alpine Lodge',
  rentalPayout = {
    grossIncomeTry: '48000.00',
    operatorFeeTry: '9600.00',
    netPayoutTry: '38400.00',
    settlementStatus: 'SETTLED',
  },
  liveState,
  tenantId,
  onUnlockKaleKilit,
  onBookBathSlot,
  onExpressCheckout,
}) => {
  const showAll = activeTab === 'ALL';
  const store = (liveState as LiveGuestOwnerSuperAppStore | undefined) ?? getLiveGuestOwnerSuperAppStore(tenantId);

  return (
    <div class="superapp-container" data-testid="guest-owner-superapp-root">
      {/* SuperApp Top Banner */}
      <header class="superapp-header">
        <div class="superapp-brand">
          <span class="brand-title">Panoptesh Resort SuperApp</span>
          <span class="user-greeting">Hoş Geldiniz, {guestName}</span>
        </div>
        <div class="room-pill font-mono">{roomUnitCode}</div>
      </header>

      {/* 1. APP-02: Guest Digital Key & BLE/QR Kale Kilit Unlocker */}
      {(showAll || activeTab === 'DIGITAL_KEY') && (
        <section data-testid="app-02-digital-key" class="superapp-card digital-key-card">
          <div class="card-header">
            <h3>APP-02 Guest Digital Key & Kale Kilit BLE Unlocker</h3>
            <span
              class={`status-pill status-${bleUnlockStatus.toLowerCase()}`}
              data-testid="ble-status-pill"
            >
              BLE: {bleUnlockStatus}
            </span>
          </div>

          <div class="card-body">
            <div class="key-graphics">
              <span class="key-icon">🗝</span>
              <div class="key-details">
                <span class="assigned-unit font-bold">{roomUnitCode}</span>
                <span class="key-type">Kale Kilit BLE v5.2 Direct Proximity</span>
              </div>
            </div>

            <div class="key-actions">
              <button
                type="button"
                data-testid="ble-unlock-btn"
                class="btn btn-unlock-key"
                onClick={onUnlockKaleKilit}
              >
                1-Tap Proximity Unlock Door
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 2. APP-03: Thermal Aile Banyosu & Cabana Slot Booker */}
      {(showAll || activeTab === 'THERMAL_SPA') && (
        <section data-testid="app-03-bath-booker" class="superapp-card bath-booker-card">
          <div class="card-header">
            <h3>APP-03 Thermal Aile Banyosu & Cabana Slot Booker</h3>
            <span class="badge badge-thermal">Geothermal Mineral Water</span>
          </div>

          <div class="card-body">
            <div class="bath-slots-grid">
              {bathSlots.map((slot) => (
                <div
                  key={slot.slotId}
                  data-testid={`bath-slot-${slot.slotId}`}
                  class="bath-slot-card"
                >
                  <div class="slot-name font-bold">{slot.bathName}</div>
                  <div class="slot-time font-mono">{slot.slotTime}</div>
                  <div class="slot-meta">
                    <span class="meta-pill">{slot.thermalTempCelsius} °C Termal</span>
                    <span class="meta-pill">{slot.capacityPersons} Kişilik</span>
                    <span class="meta-pill price font-bold">{slot.priceTry} TRY</span>
                  </div>
                  <button
                    type="button"
                    data-testid={`book-slot-btn-${slot.slotId}`}
                    class="btn btn-book-slot"
                    onClick={() => onBookBathSlot?.(slot.slotId)}
                  >
                    Reserve Private Bath
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. APP-05: Live Guest Folio & 1-Click Express Checkout */}
      {(showAll || activeTab === 'FOLIO_CHECKOUT') && (
        <section data-testid="app-05-guest-folio" class="superapp-card guest-folio-card">
          <div class="card-header">
            <h3>APP-05 Live Guest Folio & 1-Click Express Checkout</h3>
            <span class="balance-badge" data-testid="folio-balance-badge">
              Balance: {folioOutstandingBalanceTry} TRY
            </span>
          </div>

          <div class="card-body">
            <div class="folio-table-container">
              <table class="folio-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Outlet</th>
                    <th>Description</th>
                    <th>Amount (TRY)</th>
                  </tr>
                </thead>
                <tbody>
                  {folioCharges.map((c, i) => (
                    <tr key={`charge-${i}`} data-testid={`folio-charge-${i}`}>
                      <td class="font-mono">{c.date}</td>
                      <td>{c.outlet}</td>
                      <td>{c.description}</td>
                      <td class="font-mono font-bold">{c.netAmountTry}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div class="checkout-footer">
              <span class="checkout-note">
                Encrypted token on file. Zero front desk queues.
              </span>
              <button
                type="button"
                data-testid="express-checkout-btn"
                class="btn btn-express-checkout"
                onClick={onExpressCheckout}
              >
                1-Click Express Checkout & Settle Folio
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4. APP-06..08: Devremülk Owner Portal */}
      {(showAll || activeTab === 'OWNER_PORTAL') && (
        <section data-testid="app-06-owner-portal" class="superapp-card owner-portal-card">
          <div class="card-header">
            <h3>APP-06..08 Devremülk Owner Portal & Tapu Governance</h3>
            <span class="badge badge-gold">KMK Kat Mülkiyeti Kanunu Law 634</span>
          </div>

          <div class="card-body">
            {/* Tapu Status Card */}
            <div class="owner-grid-panel" data-testid="tapu-status-panel">
              <h4>Deeded Tapu Period & Arsa Payı</h4>
              <div class="telemetry-row">
                <span class="label">Period:</span>
                <span class="val font-bold">{tapuSummary.periodCode} (Week {tapuSummary.weekNumber})</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Müstakil Tapu Payı:</span>
                <span class="val">{tapuSummary.deededShare}</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Resort Arsa Payı:</span>
                <span class="val font-mono">{tapuSummary.arsaPayi}</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Tapu Kadastro Registry:</span>
                <span class="badge badge-verified">{tapuSummary.tapuStatus}</span>
              </div>
            </div>

            {/* Aidat Ledger Card */}
            <div class="owner-grid-panel" data-testid="aidat-ledger-panel">
              <h4>Annual Aidat Dues Ledger ({aidatLedger.fiscalYear})</h4>
              <div class="telemetry-row">
                <span class="label">Annual Dues Assessed:</span>
                <span class="val font-mono">{aidatLedger.annualDuesDueTry} TRY</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Paid to Date:</span>
                <span class="val font-mono">{aidatLedger.paidDuesTry} TRY</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Remaining Balance:</span>
                <span class="val font-mono font-bold">{aidatLedger.remainingBalanceTry} TRY</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Statutory Monthly Late Penalty:</span>
                <span class="val font-mono text-warning">{aidatLedger.latePenaltyPercent}</span>
              </div>
            </div>

            {/* RCI Exchange & Rental Pool Payout */}
            <div class="owner-grid-panel" data-testid="rci-rental-pool-panel">
              <h4>RCI Global Exchange & Rental Pool Payout</h4>
              <div class="telemetry-row">
                <span class="label">RCI Exchange:</span>
                <span class="val font-bold">{rciExchangeStatus}</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Gross Rental Pool Income:</span>
                <span class="val font-mono">{rentalPayout.grossIncomeTry} TRY</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Operator Management Fee (20%):</span>
                <span class="val font-mono">-{rentalPayout.operatorFeeTry} TRY</span>
              </div>
              <div class="telemetry-row">
                <span class="label">Net Payout to Owner:</span>
                <span class="val font-mono font-bold text-success">
                  {rentalPayout.netPayoutTry} TRY ({rentalPayout.settlementStatus})
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Live Domain Telemetry & Records */}
      <section data-testid="superapp-live-domain-records" class="superapp-card live-records-card">
        <div class="card-header">
          <h3>Live Workstation Telemetry &amp; Records</h3>
          <span class="revision-badge font-mono" data-testid="superapp-live-revision">
            Rev #{store.revision}
          </span>
        </div>

        <div class="card-body">
          {/* Mobile Check-Ins & BLE Keys */}
          <div class="live-subpanel" data-testid="superapp-live-checkins-panel">
            <h4>Mobile Check-Ins &amp; BLE Key Tokens ({store.mobileCheckIns.length})</h4>
            <div class="records-list" data-testid="superapp-live-checkins-list">
              {store.mobileCheckIns.map((ci) => (
                <div key={ci.reservationId} class="record-row" data-testid={`live-checkin-${ci.reservationId}`}>
                  <span class="font-bold">{ci.guestName}</span>
                  <span class="font-mono">Unit: {ci.unitNumber}</span>
                  <span class="font-mono text-xs">Res: {ci.reservationId}</span>
                  <span class="font-mono badge-token">BLE: {ci.bleKeyTokenId}</span>
                  <span class="status-pill status-checked-in">{ci.status}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Owner Tapu Deeds */}
          <div class="live-subpanel" data-testid="superapp-live-deeds-panel">
            <h4>Law 634 KMK Art. 57/59 Tapu Deeds ({store.ownerTapuDeeds.length})</h4>
            <div class="records-list" data-testid="superapp-live-deeds-list">
              {store.ownerTapuDeeds.map((deed) => (
                <div key={deed.deedId} class="record-row" data-testid={`live-deed-${deed.deedId}`}>
                  <span class="font-bold">{deed.deedId}</span>
                  <span>Owner: {deed.ownerId}</span>
                  <span class="font-mono">Unit: {deed.unitNumber}</span>
                  <span class="font-mono">Period: #{deed.annualPeriodNumber} ({deed.periodDurationDays} days)</span>
                  <span class="font-mono">Share: {deed.unitShare} | Arsa: {deed.arsaPayi}</span>
                  <span class={`status-pill status-${deed.rciSpacebankStatus.toLowerCase()}`} data-testid={`deed-rci-status-${deed.deedId}`}>
                    {deed.rciSpacebankStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Aidat Mahsup Statements */}
          <div class="live-subpanel" data-testid="superapp-live-mahsup-panel">
            <h4>Law 193 GVK Art. 70 &amp; 94 Aidat Mahsup Statements ({store.aidatMahsupStatements.length})</h4>
            <div class="records-list" data-testid="superapp-live-mahsup-list">
              {store.aidatMahsupStatements.map((stmt) => (
                <div key={stmt.statementId} class="record-row" data-testid={`live-mahsup-${stmt.statementId}`}>
                  <span class="font-bold">{stmt.statementId}</span>
                  <span>Owner: {stmt.ownerId}</span>
                  <span class="font-mono">Gross: {stmt.grossRentalShareTry} TRY</span>
                  <span class="font-mono text-warning">Stopaj (20%): -{stmt.stopajWithholding20PctTry} TRY [041]</span>
                  <span class="font-mono">Net After Tax: {stmt.netAfterTaxTry} TRY</span>
                  <span class="font-mono">Aidat Offset: -{stmt.aidatOffsetTry} TRY</span>
                  <span class="font-mono font-bold text-success">Net Payout: {stmt.netPayoutTry} TRY</span>
                  <span class="font-mono text-xs">VUK 234 Doc: {stmt.giderPusulasiDocNo}</span>
                  <span class="badge font-mono">Muhtasar: {stmt.muhtasarCode}</span>
                </div>
              ))}
            </div>
          </div>

          {/* General Assembly Ballots */}
          <div class="live-subpanel" data-testid="superapp-live-ballots-panel">
            <h4>Law 634 KMK Art. 31 General Assembly Ballots ({store.assemblyBallots.length})</h4>
            <div class="records-list" data-testid="superapp-live-ballots-list">
              {store.assemblyBallots.map((b) => (
                <div key={b.ballotId} class="record-row" data-testid={`live-ballot-${b.ballotId}`}>
                  <span class="font-bold">{b.ballotId}</span>
                  <span class="font-mono">Resolution: {b.resolutionId}</span>
                  <span>Voter: {b.voterOwnerId}</span>
                  <span class="font-mono">EffectiveVotes: {b.EffectiveVotesCount}</span>
                  {b.vote && <span class="badge">{b.vote}</span>}
                  {b.cappedAtOneThird && (
                    <span class="badge badge-warning" data-testid={`ballot-capped-${b.ballotId}`}>
                      KMK 31/1 1/3 Capped
                    </span>
                  )}
                  {b.boardIbraExcluded && (
                    <span class="badge badge-danger" data-testid={`ballot-excluded-${b.ballotId}`}>
                      KMK 31/3 Board İbra Excluded
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
