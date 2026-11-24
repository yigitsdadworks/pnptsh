/**
 * @panoptesh/guest-owner-superapp — Guest & Devremülk Owner SuperApp TSX Screens
 *
 * Implements Wave 46 Luxury Guest & Devremülk Co-Owner SuperApp Screens Overhaul:
 * - GuestAndOwnerSuperAppScreen (APP-01..08):
 *   - Luxury Thermal Resort Welcome Hero Banner & Interactive Tab Bar
 *   - APP-02: Guest Digital Key & BLE/NFC Kale Kilit Unlocker (data-testid="app-02-digital-key")
 *   - APP-03: Thermal Aile Banyosu & Private Cabana Slot Booker (data-testid="app-03-bath-booker")
 *   - APP-05: Itemized Guest Folio & 1-Click Express Checkout (data-testid="app-05-guest-folio")
 *   - APP-06..08: Devremülk Co-Owner Portal (data-testid="app-06-owner-portal")
 *   - Live Statutory Ledgers & Quick-Action Governance Cards (data-testid="superapp-live-telemetry-section")
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { Money } from '@panoptesh/kernel';

void Fragment;
export type GuestSuperAppNode = VNode;

// ============================================================================
// Guest & Owner SuperApp Domain Interfaces (APP-01..08)
// ============================================================================

export interface GuestBathSlotOption {
  readonly slotId: string;
  readonly bathName: string;
  readonly slotTime: string;
  readonly thermalTempCelsius: string;
  readonly capacityPersons: number;
  readonly priceTry: string;
  readonly isAvailable: boolean;
  readonly mineralProfile?: string | undefined;
  readonly amenities?: readonly string[] | undefined;
}

export interface GuestFolioChargeItem {
  readonly reservationId?: string | undefined;
  readonly date: string;
  readonly outlet: string;
  readonly description: string;
  readonly netAmountTry: string;
  readonly amountTry?: string | undefined;
  readonly category?: 'Accommodation' | 'Thermal Spa' | 'F&B Dining' | 'Settlement' | undefined;
  readonly taxNote?: string | undefined;
  readonly authorizedByCredential?: string | undefined;
  readonly authorizedByPerson?: string | undefined;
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
  readonly stopajWithholdingTry?: string;
  readonly netPayoutTry: string;
  readonly settlementStatus: 'SETTLED' | 'PENDING_AUDIT';
}

// ============================================================================
// Default Luxury Narven Thermal Town Datasets
// ============================================================================

export const DEFAULT_BATH_SLOTS: readonly GuestBathSlotOption[] = [
  {
    slotId: 'SLOT-BATH-10',
    bathName: 'Sultan Aile Banyosu #1',
    slotTime: '10:00 - 11:30',
    thermalTempCelsius: '41.5',
    capacityPersons: 4,
    priceTry: '1200.00',
    isAvailable: true,
    mineralProfile: 'NaHCO₃ Geothermal Spring',
    amenities: ['Private Travertine Pool', 'Hydro-Massage Jets', 'Turkish Hamam Kurna'],
  },
  {
    slotId: 'SLOT-BATH-14',
    bathName: 'Hürrem VIP Termal Havuz',
    slotTime: '14:00 - 15:30',
    thermalTempCelsius: '42.0',
    capacityPersons: 6,
    priceTry: '1800.00',
    isAvailable: true,
    mineralProfile: 'High-Mineral Balneotherapy',
    amenities: ['Private Travertine Pool', 'Steam Sauna Suite', 'Herbal Tea Lounge'],
  },
  {
    slotId: 'SLOT-BATH-18',
    bathName: 'Köroğlu Çamlık Private Cabana #3',
    slotTime: '18:00 - 19:30',
    thermalTempCelsius: '39.5',
    capacityPersons: 4,
    priceTry: '1550.00',
    isAvailable: true,
    mineralProfile: 'Pine Forest Panorama Thermal',
    amenities: ['Forest View Jacuzzi', 'Hydro-Massage Jets', 'Private Relaxation Deck'],
  },
];

export const DEFAULT_FOLIO_CHARGES: readonly GuestFolioChargeItem[] = [
  {
    date: '2026-11-10',
    outlet: 'Thermal Suite 402 Stay',
    description: 'Luxury Geothermal Suite Nightly Supplement (2% KV + 10% KDV)',
    netAmountTry: '1200.00',
    category: 'Accommodation',
    taxNote: '2% KV + 10% KDV',
    authorizedByCredential: 'BLE Digital Key #402',
    authorizedByPerson: 'Primary Room Guest',
  },
  {
    date: '2026-11-10',
    outlet: 'Thermal Spa & Hamam',
    description: 'Kese-Köpük Masajı & Aile Banyosu (2 Pax)',
    netAmountTry: '1600.00',
    category: 'Thermal Spa',
    taxNote: '20% KDV Verified',
    authorizedByCredential: 'MIFARE Wristband #WB-402-A',
    authorizedByPerson: 'Primary Room Guest',
  },
  {
    date: '2026-11-11',
    outlet: 'Sedir A La Carte',
    description: 'Gala Yemeği & Bolu Mengen Kuzu Kapama (Window 1)',
    netAmountTry: '1250.00',
    category: 'F&B Dining',
    taxNote: '10% KDV Verified',
    authorizedByCredential: 'MIFARE Wristband #WB-402-B',
    authorizedByPerson: 'Registered Room Companion',
  },
];

export const DEFAULT_TAPU_SUMMARY: DevremulkTapuSummary = {
  periodCode: 'DÖNEM-K-24',
  weekNumber: 24,
  deededShare: '1/24 Müstakil Tapu Payı (15 Gün)',
  arsaPayi: '1/10800 Arsa Payı',
  tapuStatus: 'VERIFIED_OFFICIAL',
};

export const DEFAULT_AIDAT_LEDGER: DevremulkAidatLedger = {
  fiscalYear: 2026,
  annualDuesDueTry: '25000.00',
  paidDuesTry: '14500.00',
  remainingBalanceTry: '10500.00',
  latePenaltyPercent: '5.0%',
};

export const DEFAULT_RENTAL_PAYOUT: DevremulkRentalPayoutSummary = {
  grossIncomeTry: '100000.00',
  operatorFeeTry: '30000.00',
  stopajWithholdingTry: '14000.00',
  netPayoutTry: '31000.00',
  settlementStatus: 'SETTLED',
};

// ============================================================================
// Live Guest & Devremülk Owner SuperApp State Store
// ============================================================================

export interface LiveMobileCheckInRecord {
  readonly reservationId: string;
  readonly guestName: string;
  readonly unitNumber: string;
  readonly bleKeyTokenId: string | null;
  status: 'PENDING_FRONT_DESK_ENCODER' | 'CHECKED_IN_BLE_ISSUED' | 'CHECKED_OUT_EXPRESS';
  readonly checkInTimeIso?: string | undefined;
  checkOutTimeIso?: string | undefined;
}

export interface LiveOwnerTapuDeedRecord {
  readonly deedId: string;
  readonly ownerId: string;
  readonly unitNumber: string;
  readonly annualPeriodNumber: number;
  readonly periodDurationDays: number; // 15
  readonly unitShare: string; // '1/24'
  readonly arsaPayi: string; // '1/10800'
  rciSpacebankStatus: 'HOME_RESORT' | 'OWNED_ACTIVE' | 'DEPOSITED_RCI';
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
  readonly overdueInterestPenaltyTry?: string | undefined;
  readonly monthsOverdue?: number | undefined;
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
  readonly arsaPayi?: string | undefined;
  readonly proxyRepresentativeId?: string | undefined;
  readonly isBoardMember?: boolean | undefined;
  readonly votedAtIso?: string | undefined;
}

export interface LiveThermalBathBookingRecord {
  readonly bookingId: string;
  readonly reservationId?: string | undefined;
  readonly bathSuiteId: string;
  readonly suiteName: string;
  readonly slotWindow: string;
  readonly guestName: string;
  readonly roomNumber: string;
  readonly priceTry: string;
  readonly guestsCount: number;
  readonly turnaroundMinutes: 25;
  readonly turnaroundWindow: string;
  readonly hydroSanitizationRequired: true;
  readonly turnaroundStatus: 'HYDRO_SANITIZATION_25M_TURNAROUND' | 'CONFIRMED';
  readonly geothermalHeaderValidated: boolean;
  readonly folioWindow: 2;
  readonly bookedAtIso: string;
}

export interface LiveSuperAppOutboxEvent {
  readonly outboxId: string;
  readonly eventType: string;
  readonly folioId: string;
  readonly reservationId: string;
  readonly ettnUuid: string;
  readonly eArchiveDocNo: string;
  readonly settledAmountTry: string;
  readonly status: 'QUEUED_FOR_GIB_EARSHIV';
  readonly createdAtIso: string;
}

export interface LiveGuestOwnerSuperAppStore {
  readonly tenantId: string;
  revision: number;
  mobileCheckIns: LiveMobileCheckInRecord[];
  ownerTapuDeeds: LiveOwnerTapuDeedRecord[];
  aidatMahsupStatements: LiveAidatMahsupStatementRecord[];
  assemblyBallots: LiveAssemblyBallotRecord[];
  bathBookings: LiveThermalBathBookingRecord[];
  outboxEvents?: LiveSuperAppOutboxEvent[];
  folioBalanceTry: string;
  folioItems: GuestFolioChargeItem[];
  reservationStatus: 'CHECKED_IN_BLE_ISSUED' | 'CHECKED_OUT_EXPRESS';
  maxConcurrentHeaderRefills: number;
  reset: () => void;
}

export type LiveGuestSuperAppStore = LiveGuestOwnerSuperAppStore;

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
        bleKeyTokenId: null,
        status: 'PENDING_FRONT_DESK_ENCODER',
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
        rciSpacebankStatus: 'OWNED_ACTIVE',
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
    bathBookings: [],
    outboxEvents: [],
    folioBalanceTry: '4050.00',
    folioItems: DEFAULT_FOLIO_CHARGES.map((item) => ({ ...item })),
    reservationStatus: 'CHECKED_IN_BLE_ISSUED',
    maxConcurrentHeaderRefills: 4,
    reset() {
      const fresh = createInitialStore(tenantId);
      store.revision = fresh.revision;
      store.mobileCheckIns = fresh.mobileCheckIns.map((ci) => ({ ...ci }));
      store.ownerTapuDeeds = fresh.ownerTapuDeeds.map((d) => ({ ...d }));
      store.aidatMahsupStatements = [...fresh.aidatMahsupStatements];
      store.assemblyBallots = [...fresh.assemblyBallots];
      store.bathBookings = [...fresh.bathBookings];
      store.outboxEvents = [];
      store.folioBalanceTry = fresh.folioBalanceTry;
      store.folioItems = fresh.folioItems.map((item) => ({ ...item }));
      store.reservationStatus = fresh.reservationStatus;
      store.maxConcurrentHeaderRefills = fresh.maxConcurrentHeaderRefills;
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

// ============================================================================
// Helper Functions
// ============================================================================

function inferFolioCategory(item: GuestFolioChargeItem): 'Accommodation' | 'Thermal Spa' | 'F&B Dining' | 'Settlement' {
  if (item.category) {
    return item.category;
  }
  const lower = `${item.outlet} ${item.description}`.toLowerCase();
  if (lower.includes('settlement') || lower.includes('checkout')) {
    return 'Settlement';
  }
  if (lower.includes('spa') || lower.includes('hamam') || lower.includes('banyo') || lower.includes('masaj')) {
    return 'Thermal Spa';
  }
  if (lower.includes('carte') || lower.includes('yeme') || lower.includes('dining') || lower.includes('rest')) {
    return 'F&B Dining';
  }
  return 'Accommodation';
}

// ============================================================================
// GuestAndOwnerSuperAppScreen Props & Component
// ============================================================================

export interface GuestAndOwnerSuperAppScreenProps {
  readonly guestName?: string;
  readonly roomUnitCode?: string;
  readonly roomNumber?: string;
  readonly activeTab?: 'DIGITAL_KEY' | 'THERMAL_SPA' | 'FOLIO_CHECKOUT' | 'OWNER_PORTAL' | 'ALL';
  readonly activeSubView?: 'OVERVIEW' | 'RCI_EXCHANGE' | 'GENERAL_ASSEMBLY' | undefined;
  readonly sessionRole?: 'guest' | 'owner' | 'staff' | undefined;
  readonly authenticatedSubjectId?: string | undefined;
  readonly authenticatedDisplayName?: string | undefined;
  readonly bleUnlockStatus?: 'READY' | 'BROADCASTING' | 'UNLOCKED' | 'ERROR';
  readonly bleKeyToken?: string;
  readonly bathSlots?: readonly GuestBathSlotOption[];
  readonly folioCharges?: readonly GuestFolioChargeItem[];
  readonly folioOutstandingBalanceTry?: string;
  readonly folioBalanceTry?: string;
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
  roomNumber,
  activeTab = 'ALL',
  activeSubView = 'OVERVIEW',
  sessionRole = 'staff',
  authenticatedSubjectId,
  authenticatedDisplayName,
  bleUnlockStatus = 'READY',
  bleKeyToken,
  bathSlots = DEFAULT_BATH_SLOTS,
  folioCharges,
  folioOutstandingBalanceTry,
  folioBalanceTry,
  tapuSummary = DEFAULT_TAPU_SUMMARY,
  aidatLedger = DEFAULT_AIDAT_LEDGER,
  rciExchangeStatus = 'HIGH_THERMAL Season Deposited • Matched with RCI Whistler Alpine Lodge',
  rentalPayout = DEFAULT_RENTAL_PAYOUT,
  liveState,
  tenantId,
  onUnlockKaleKilit,
  onBookBathSlot,
  onExpressCheckout,
}) => {
  const showAll = activeTab === 'ALL';
  const isGeneralAssemblyView = activeSubView === 'GENERAL_ASSEMBLY';
  const isRciExchangeView = activeSubView === 'RCI_EXCHANGE';
  const store = (liveState as LiveGuestOwnerSuperAppStore | undefined) ?? getLiveGuestOwnerSuperAppStore(tenantId);

  const effectiveRoom = roomNumber ?? roomUnitCode;
  const effectiveFolioCharges = folioCharges ?? store.folioItems ?? DEFAULT_FOLIO_CHARGES;
  const effectiveFolioBalanceTry = folioBalanceTry ?? folioOutstandingBalanceTry ?? store.folioBalanceTry ?? '4050.00';
  const latestCheckIn = store.mobileCheckIns[store.mobileCheckIns.length - 1];
  const activeBleToken = bleKeyToken ?? latestCheckIn?.bleKeyTokenId ?? 'PENDING_FRONT_DESK_ENCODER';
  const latestMahsup = store.aidatMahsupStatements[store.aidatMahsupStatements.length - 1];
  const effectiveStopajWithholdingTry =
    rentalPayout.stopajWithholdingTry ??
    latestMahsup?.stopajWithholding20PctTry ??
    Money.from(rentalPayout.grossIncomeTry, 'TRY')
      .subtract(Money.from(rentalPayout.operatorFeeTry, 'TRY'))
      .multiply('0.20')
      .amount.toFixed(2);
  const effectiveOwnerGrossShareTry = Money.from(rentalPayout.grossIncomeTry, 'TRY')
    .subtract(Money.from(rentalPayout.operatorFeeTry, 'TRY'))
    .amount.toFixed(2);

  const effectiveGuestName = authenticatedDisplayName || guestName;
  const effectiveReservationId =
    sessionRole === 'guest' && authenticatedSubjectId
      ? authenticatedSubjectId
      : (latestCheckIn?.reservationId ?? 'RES-NRV-ARRIVAL-01');
  const effectiveOwnerId =
    sessionRole === 'owner' && authenticatedSubjectId
      ? authenticatedSubjectId
      : 'OWNER-AYDIN-01';

  const heroTitleText =
    sessionRole === 'guest'
      ? `Welcome, ${effectiveGuestName}`
      : isGeneralAssemblyView
        ? `General Assembly Proxy Ballot — ${effectiveGuestName}`
        : isRciExchangeView
          ? `RCI Spacebank & Week Exchange — ${effectiveGuestName}`
          : `Welcome, ${effectiveGuestName}`;

  const heroSubtitleText =
    sessionRole === 'guest'
      ? 'VIP Resort Guest Concierge · Kale Kilit BLE Key, Thermal Spa & Live Room Folio'
      : isGeneralAssemblyView
        ? 'Law 634 KMK Art. 31 Statutory Shareholder Governance · Double-Majority Quorum & Proxy Voting Console'
        : isRciExchangeView
          ? 'Law 634 KMK Art. 59 Deeded 15-Day Period Exchange · RCI Global Spacebank Trading Power Statement'
          : 'Law 634 KMK Devremülk Co-Owner Concierge · Balneotherapy & Private-Banking Tapu Statement';

  const primaryOwnerDeed =
    store.ownerTapuDeeds.find((d) => d.ownerId === effectiveOwnerId) ??
    (effectiveOwnerId === 'OWNER-AYDIN-01'
      ? {
          deedId: 'DEED-KMK-AYDIN-303-P10',
          unitCode: 'VILLA-303',
          periodNumber: 10,
          periodDurationDays: 15,
        }
      : {
          deedId: `DEED-KMK-${effectiveOwnerId.replace(/^OWNER-/i, '').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8)}-P10`,
          unitCode: 'VILLA-308',
          periodNumber: 10,
          periodDurationDays: 15,
        });

  // Reusable RCI Spacebank Card (promoted on /rci-exchange, embedded in Owner Portal grid otherwise)
  const rciSpacebankPanelNode: VNode = (
    <div class="owner-grid-panel rci-exchange-card" data-testid="rci-panel">
      <div class="panel-header-row">
        <span class="tkgm-crest">RCI GLOBAL SPACEBANK NETWORK</span>
        <span class="badge badge-verified" data-testid="rci-quota-badge">
          RED HIGH_THERMAL · 28 TP Points
        </span>
      </div>
      <h4>RCI Spacebank &amp; Week Exchange</h4>

      <div class="telemetry-row">
        <span class="label">Exchange Status:</span>
        {' '}
        <span class="val font-bold">{rciExchangeStatus}</span>
      </div>
      <div class="telemetry-row">
        <span class="label">Trading Power Allocation:</span>
        {' '}
        <span class="val font-mono">28 TP Points (KMK Art. 59 15-Day Tier)</span>
      </div>
      <div class="telemetry-row">
        <span class="label">Eligible Deed Contract:</span>
        {' '}
        <span class="val font-mono">{primaryOwnerDeed.deedId} ({primaryOwnerDeed.unitCode})</span>
      </div>

      <button
        type="button"
        data-testid="rci-deposit-btn"
        data-action="superapp-rci-deposit"
        data-deed-id={primaryOwnerDeed.deedId}
        data-owner-id={effectiveOwnerId}
        data-unit={primaryOwnerDeed.unitCode}
        data-period={String(primaryOwnerDeed.periodNumber ?? 10)}
        data-days={String(primaryOwnerDeed.periodDurationDays ?? 15)}
        class="btn btn-owner-action"
      >
        Deposit 15-Day Period into RCI Spacebank
      </button>
    </div>
  );

  // Reusable Live Tapu Deeds Subpanel (promoted on /rci-exchange, embedded in Live Registry otherwise)
  const liveDeedsSubpanelNode: VNode = (
    <div class="live-subpanel" data-testid="superapp-live-deeds-panel">
      <h4>Law 634 KMK Art. 57/59 Tapu Deeds ({store.ownerTapuDeeds.length})</h4>
      <div class="records-list deed-cards-grid" data-testid="superapp-live-deeds-list">
        {store.ownerTapuDeeds.map((deed) => {
          const canDepositRci =
            deed.rciSpacebankStatus === 'OWNED_ACTIVE' ||
            deed.rciSpacebankStatus === 'HOME_RESORT';
          return (
            <div
              key={deed.deedId}
              class="record-row deed-card"
              data-testid={`live-deed-${deed.deedId}`}
            >
              <div class="deed-card-head">
                <span class="font-bold font-mono">{deed.deedId}</span>
                {' '}
                <span
                  class={`status-pill status-${deed.rciSpacebankStatus.toLowerCase()}`}
                  data-testid={`live-deed-rci-${deed.deedId}`}
                >
                  <span data-testid={`deed-rci-status-${deed.deedId}`}>
                    {deed.rciSpacebankStatus}
                  </span>
                </span>
              </div>
              <div class="deed-card-meta">
                <span>Owner: {deed.ownerId}</span>
                <span class="meta-sep" aria-hidden="true"> · </span>
                <span class="font-mono">Unit: {deed.unitNumber}</span>
                <span class="meta-sep" aria-hidden="true"> · </span>
                <span class="font-mono">
                  Period: #{deed.annualPeriodNumber} ({deed.periodDurationDays} days)
                </span>
                <span class="meta-sep" aria-hidden="true"> · </span>
                <span class="font-mono">
                  Share: {deed.unitShare} | Arsa: {deed.arsaPayi}
                </span>
              </div>
              {canDepositRci && (
                <button
                  type="button"
                  data-action="superapp-rci-deposit"
                  data-deed-id={deed.deedId}
                  data-owner-id={deed.ownerId}
                  data-unit={deed.unitNumber}
                  data-period={String(deed.annualPeriodNumber)}
                  data-days={String(deed.periodDurationDays)}
                  class="btn btn-sm-action"
                >
                  1-Click Deposit to RCI Spacebank
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Reusable General Assembly Ballots Subpanel (promoted on /general-assembly, embedded in Live Registry otherwise)
  const liveBallotsSubpanelNode: VNode = (
    <div class="live-subpanel" data-testid="superapp-live-ballots-panel">
      <h4>
        Law 634 KMK Art. 31 General Assembly Ballots ({store.assemblyBallots.length})
      </h4>

      {/* Quick 1-Click General Assembly Voting Bar */}
      <div class="assembly-quick-vote-bar" data-testid="assembly-quick-vote-bar">
        <span class="quick-vote-label font-mono">
          Quick Vote (AGENDA-2027-THERMAL-FACILITY · Arsa Payı 1/24):
        </span>
        <div class="quick-vote-buttons">
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="KABUL"
            data-resolution="AGENDA-2027-THERMAL-FACILITY"
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi="1/24"
            class="btn btn-vote-kabul"
          >
            ✓ KABUL
          </button>
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="RED"
            data-resolution="AGENDA-2027-THERMAL-FACILITY"
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi="1/24"
            class="btn btn-vote-red"
          >
            ✕ RED
          </button>
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="CEKIMSER"
            data-resolution="AGENDA-2027-THERMAL-FACILITY"
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi="1/24"
            class="btn btn-vote-cekimser"
          >
            ◯ CEKIMSER
          </button>
        </div>
      </div>

      <div class="records-list deed-cards-grid" data-testid="superapp-live-ballots-list">
        {store.assemblyBallots.map((b) => (
          <div
            key={b.ballotId}
            class="record-row assembly-card"
            data-testid={`live-ballot-${b.ballotId}`}
          >
            <div class="deed-card-head">
              <span class="font-bold font-mono">{b.ballotId}</span>
              {' '}
              {b.vote && <span class="badge font-mono">{b.vote}</span>}
            </div>
            <div class="deed-card-meta">
              <span class="font-mono">Resolution: {b.resolutionId}</span>
              <span class="meta-sep" aria-hidden="true"> · </span>
              <span>Voter: {b.voterOwnerId}</span>
              <span class="meta-sep" aria-hidden="true"> · </span>
              <span class="font-mono">EffectiveVotes: {b.EffectiveVotesCount}</span>
              {b.cappedAtOneThird && <span class="meta-sep" aria-hidden="true"> · </span>}
              {b.cappedAtOneThird && (
                <span
                  class="badge badge-warning"
                  data-testid={`ballot-capped-${b.ballotId}`}
                >
                  KMK 31/1 1/3 Capped
                </span>
              )}
              {b.boardIbraExcluded && <span class="meta-sep" aria-hidden="true"> · </span>}
              {b.boardIbraExcluded && (
                <span
                  class="badge badge-danger"
                  data-testid={`ballot-excluded-${b.ballotId}`}
                >
                  KMK 31/3 Board İbra Excluded
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div class="superapp-container" data-testid="guest-owner-superapp-root">
      <div class="superapp-screen-shell" data-testid="guest-owner-superapp-screen">
        {/* 1. Luxury Thermal Resort Welcome Hero Banner & Navigation Bar */}
        <header class="superapp-header superapp-hero" data-testid="superapp-header">
          <div class="hero-top-row">
            <span class="resort-campus-badge">
              NARVEN THERMAL TOWN &amp; DEVREMÜLK RESORT · BOLU GEOTHERMAL CAMPUS
            </span>
            <span class="spring-status-pill" data-testid="geothermal-spring-pill">
              41.8°C NaHCO₃ Mineral Spring Active
            </span>
          </div>

          <div class="hero-main-row">
            <div class="superapp-brand">
              <h1 class="brand-title">{heroTitleText}</h1>
              <p class="user-greeting">{heroSubtitleText}</p>
            </div>
            <div class="room-pill font-mono">{effectiveRoom}</div>
          </div>

          <div class="hero-metrics-grid">
            <div class="hero-metric-box">
              <span class="metric-label">ASSIGNED SUITE / VILLA</span>
              {' · '}
              <span class="metric-value font-mono">{effectiveRoom}</span>
              {' · '}
              <span class="metric-sub">Kale Kilit BLE v5.2 Active</span>
            </div>
            <div class="hero-metric-box">
              <span class="metric-label">LIVE FOLIO NET PAYABLE</span>
              {' · '}
              <span class="metric-value font-mono" data-testid="folio-total-value">{effectiveFolioBalanceTry} TRY</span>
              {' · '}
              <span class="metric-sub">2% KV &amp; 10% KDV Verified</span>
            </div>
            {sessionRole !== 'guest' && (
              <div class="hero-metric-box">
                <span class="metric-label">DEVREMÜLK TAPU PERIOD</span>
                {' · '}
                <span class="metric-value font-mono">{tapuSummary.periodCode} (Week {tapuSummary.weekNumber})</span>
                {' · '}
                <span class="metric-sub">{tapuSummary.deededShare}</span>
              </div>
            )}
            {sessionRole !== 'guest' && (
              <div class="hero-metric-box">
                <span class="metric-label">STATUTORY LAND SHARE</span>
                {' · '}
                <span class="metric-value font-mono">{tapuSummary.arsaPayi}</span>
                {' · '}
                <span class="metric-sub">TKGM Official Registry</span>
              </div>
            )}
          </div>

          {/* Interactive SuperApp Tabs Bar */}
          <nav class="superapp-tabs-bar" data-testid="superapp-tabs-bar">
            <a
              href="/"
              data-testid="tab-all"
              data-tab-target="ALL"
              class={`superapp-tab-btn ${activeTab === 'ALL' ? 'active' : ''}`}
            >
              {sessionRole === 'guest' ? 'All Stay Services' : 'All Concierge & Owner Views'}
            </a>
            <a
              href="/guest"
              data-testid="tab-digital-key"
              data-tab-target="DIGITAL_KEY"
              class={`superapp-tab-btn ${activeTab === 'DIGITAL_KEY' ? 'active' : ''}`}
            >
              BLE Digital Key
            </a>
            <a
              href="/thermal-spa"
              data-testid="tab-thermal-spa"
              data-tab-target="THERMAL_SPA"
              class={`superapp-tab-btn ${activeTab === 'THERMAL_SPA' ? 'active' : ''}`}
            >
              Thermal Aile Banyosu
            </a>
            <a
              href="/folio-checkout"
              data-testid="tab-folio-checkout"
              data-tab-target="FOLIO_CHECKOUT"
              class={`superapp-tab-btn ${activeTab === 'FOLIO_CHECKOUT' ? 'active' : ''}`}
            >
              Live Folio &amp; Checkout
            </a>
            {sessionRole !== 'guest' && (
              <a
                href="/owner-portal"
                data-testid="tab-owner-portal"
                data-tab-target="OWNER_PORTAL"
                class={`superapp-tab-btn ${activeTab === 'OWNER_PORTAL' && !isGeneralAssemblyView && !isRciExchangeView ? 'active' : ''}`}
              >
                Devremülk Co-Owner Portal
              </a>
            )}
          </nav>
        </header>

        {/* PROMOTED SUBVIEW A: /general-assembly — Private-Banking Shareholder Proxy Ballot Console */}
        {sessionRole !== 'guest' && isGeneralAssemblyView && (
          <section
            data-testid="general-assembly-promoted-console"
            class="superapp-card assembly-promoted-card"
          >
            <div class="card-header">
              <div>
                <span class="section-eyebrow">GENERAL ASSEMBLY &amp; SHAREHOLDER PROXY GOVERNANCE</span>
                <h3>Genel Kurul Voting &amp; Statutory Resolution Console (Law 634 KMK Art. 31)</h3>
              </div>
              <span class="badge badge-verified font-mono">
                Quorum Active · Double Majority (Headcount + Arsa Payı)
              </span>
            </div>

            <div class="card-body">
              <div class="folio-table-container">
                <table class="folio-table" data-testid="assembly-proxy-ballot-table">
                  <thead>
                    <tr>
                      <th>Resolution</th>
                      <th>Statutory Rule</th>
                      <th>Quorum</th>
                      <th class="text-right">Vote Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td class="font-mono font-bold">
                        AGENDA-2027-THERMAL-FACILITY — Geothermal Balneotherapy Wing Expansion
                      </td>
                      <td>Law 634 KMK Art. 31/1 (1/3 Single-Owner Voting Cap)</td>
                      <td class="font-mono">Double Majority (&gt;50% Headcount &amp; Arsa Payı)</td>
                      <td class="text-right font-mono">Active Ballot Below (KABUL / RED / CEKIMSER)</td>
                    </tr>
                    <tr>
                      <td class="font-mono font-bold">
                        AGENDA-2026-BOARD-FINANCIAL-DISCHARGE — Annual Board Financial Discharge (İbra)
                      </td>
                      <td>Law 634 KMK Art. 31/3 (Board Member Conflict Exclusion)</td>
                      <td class="font-mono">Independent Co-Owner Majority</td>
                      <td class="text-right font-mono">Conflict Filter Enforced</td>
                    </tr>
                    <tr>
                      <td class="font-mono font-bold">
                        AGENDA-2026-BUDGET — 2026 Fiscal Year HOA Aidat &amp; Thermal Maintenance Tariff
                      </td>
                      <td>Law 634 KMK Art. 20 &amp; Art. 31/4 (5% Proxy Representation Cap)</td>
                      <td class="font-mono">Ratified · 1/10,800 Arsa Payı Weighted</td>
                      <td class="text-right font-mono">RATIFIED (KABUL)</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {liveBallotsSubpanelNode}
            </div>
          </section>
        )}

        {/* PROMOTED SUBVIEW B: /rci-exchange — RCI Spacebank & Deeded Weeks Exchange Console */}
        {sessionRole !== 'guest' && isRciExchangeView && (
          <section
            data-testid="rci-exchange-promoted-console"
            class="superapp-card rci-promoted-card"
          >
            <div class="card-header">
              <div>
                <span class="section-eyebrow">RCI GLOBAL SPACEBANK &amp; DEEDED WEEK EXCHANGE</span>
                <h3>Deeded Tapulu Devremülk Spacebank &amp; Seasonal Trading Console (Law 634 KMK Art. 59)</h3>
              </div>
              <span class="badge badge-verified font-mono">
                RED HIGH_THERMAL · Min 15-Day Statutory Period
              </span>
            </div>

            <div class="card-body">
              <div class="promoted-subview-grid">
                {rciSpacebankPanelNode}
                {liveDeedsSubpanelNode}
              </div>
            </div>
          </section>
        )}

        {/* 2. APP-02: Interactive BLE / NFC Kale Kilit Digital Key Card */}
        {(showAll || activeTab === 'DIGITAL_KEY') && (
          <section data-testid="app-02-digital-key" class="superapp-card digital-key-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">DIGITAL ROOM KEY</span>
                <h3>Guest Digital Key &amp; Proximity Door Unlocker</h3>
              </div>
              <span
                class={`status-pill status-${bleUnlockStatus.toLowerCase()}`}
                data-testid="ble-status-pill"
              >
                BLE: {bleUnlockStatus}
              </span>
            </div>

            <div class="card-body digital-key-body">
              <div class="smart-keycard-visual">
                <div class="ble-proximity-ring">
                  <span class="key-icon font-mono">BLE</span>
                </div>
                <div class="key-details">
                  <span class="key-resort-tag">NARVEN THERMAL TOWN · VIP ACCESS CREDENTIAL</span>
                  {' · '}
                  <span class="assigned-unit font-bold">{effectiveRoom}</span>
                  {' · '}
                  <span class="key-type">
                    Kale Kilit 433MHz / BLE 5.2 Direct Proximity · AES-128 Encrypted Sector
                  </span>
                  <div class="key-badges-row">
                    <span class="badge-token font-mono" data-testid="ble-token-badge">
                      Token: {activeBleToken}
                    </span>
                    <span class="meta-sep" aria-hidden="true"> · </span>
                    <span class="badge-door-state">Door Lock: Armed &amp; In Range (0.4m)</span>
                  </div>
                </div>
              </div>

              <div class="key-actions">
                <button
                  type="button"
                  data-testid="ble-unlock-btn"
                  data-action="superapp-ble-unlock"
                  data-room={effectiveRoom}
                  data-guest={effectiveGuestName}
                  data-reservation={effectiveReservationId}
                  data-reservation-id={effectiveReservationId}
                  class="btn btn-unlock-key"
                  onClick={onUnlockKaleKilit}
                >
                  Unlock Room Door (BLE)
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 3. APP-03: Thermal Aile Banyosu & Private Cabana Slot Booker */}
        {(showAll || activeTab === 'THERMAL_SPA') && (
          <section data-testid="app-03-bath-booker" class="superapp-card bath-booker-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">THERMAL SPA &amp; PRIVATE BATHS</span>
                <h3>Thermal Aile Banyosu &amp; Private Cabana Slot Booker</h3>
              </div>
              <span class="badge badge-thermal">Geothermal Mineral Water · GiST Zero-Overlap</span>
            </div>

            <div class="card-body">
              <div class="bath-slots-grid">
                {bathSlots.map((slot) => {
                  const amenities = slot.amenities ?? [
                    'Private Travertine Pool',
                    'Hydro-Massage Jets',
                    'Geothermal Mineral Feed',
                  ];
                  const activeBathBooking = store.bathBookings.find(
                    (b) => b.bathSuiteId === slot.slotId && b.slotWindow === slot.slotTime,
                  );
                  return (
                    <div
                      key={slot.slotId}
                      data-testid={`bath-slot-${slot.slotId}`}
                      class="bath-slot-card"
                    >
                      <div class="slot-card-top">
                        <div class="slot-name font-bold">{slot.bathName}</div>
                        {' '}
                        <span class="meta-pill temp-pill font-mono">
                          {slot.thermalTempCelsius}°C Termal
                        </span>
                      </div>
                      <div class="slot-time font-mono">Slot: {slot.slotTime}</div>
                      <div class="slot-meta">
                        <span class="meta-pill">{slot.capacityPersons} Guests Private</span>
                        {' · '}
                        <span class="meta-pill">{slot.mineralProfile ?? 'NaHCO₃ Mineral'}</span>
                        {' · '}
                        <span class="meta-pill price font-bold font-mono">{slot.priceTry} TRY</span>
                      </div>
                      {activeBathBooking && (
                        <div
                          class="badge font-mono"
                          data-testid={`bath-slot-booked-badge-${slot.slotId}`}
                        >
                          BOOKED · {activeBathBooking.turnaroundStatus} ({activeBathBooking.turnaroundWindow})
                        </div>
                      )}
                      <div class="slot-amenities">
                        {amenities.map((tag, idx) => (
                          <span key={`${slot.slotId}-am-${idx}`} class="amenity-tag">
                            ✓ {tag}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        data-testid={`book-slot-btn-${slot.slotId}`}
                        data-action="book-bath-slot"
                        data-bath-suite-id={slot.slotId}
                        data-suite-name={slot.bathName}
                        data-slot-window={slot.slotTime}
                        data-slot-id={slot.slotId}
                        data-bath-name={slot.bathName}
                        data-slot-time={slot.slotTime}
                        data-price={slot.priceTry}
                        data-price-try={slot.priceTry}
                        data-guests-count={String(slot.capacityPersons)}
                        data-guest-name={guestName}
                        data-room-number={effectiveRoom}
                        class="btn btn-book-slot book-bath-btn"
                        onClick={() => onBookBathSlot?.(slot.slotId)}
                      >
                        Book Slot &amp; Charge to Room
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 4. APP-05: Itemized Guest Folio & 1-Click Express Checkout */}
        {(showAll || activeTab === 'FOLIO_CHECKOUT') && (
          <section data-testid="app-05-guest-folio" class="superapp-card guest-folio-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">GUEST FOLIO &amp; CHECKOUT</span>
                <h3>Itemized Guest Folio &amp; 1-Click Express Checkout</h3>
              </div>
              <span class="balance-badge font-mono" data-testid="folio-balance-badge">
                Balance: {effectiveFolioBalanceTry} TRY
              </span>
            </div>

            <div class="card-body">
              <div class="tax-compliance-strip">
                <span class="tax-pill">✓ 2% Konaklama Vergisi Included</span>
                {' · '}
                <span class="tax-pill">✓ 10% KDV Verified</span>
                {' · '}
                <span class="tax-pill">✓ GİB UBL-TR 1.2.1 e-Arşiv Ready</span>
              </div>

              <div class="folio-table-container">
                <table class="folio-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Outlet</th>
                      <th>Description</th>
                      <th>Authorized By (Card / Wristband · Person)</th>
                      <th class="text-right">Amount (TRY)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {effectiveFolioCharges.map((c, idx) => {
                      const category = inferFolioCategory(c);
                      const credLabel = c.authorizedByCredential ?? 'MIFARE Wristband / Room Card';
                      const personLabel = c.authorizedByPerson ?? guestName;
                      return (
                        <tr key={`charge-${idx}`} data-testid={`folio-item-${idx}`}>
                          <td class="font-mono" data-testid={`folio-charge-${idx}`}>
                            {c.date}
                          </td>
                          <td>
                            <span class="folio-cat-badge">{category}</span>
                          </td>
                          <td class="font-bold">{c.outlet}</td>
                          <td>{c.description}</td>
                          <td data-testid={`folio-item-auth-${idx}`}>
                            <span class="badge font-mono">{credLabel}</span>
                            {' · '}
                            <span>{personLabel}</span>
                          </td>
                          <td class="font-mono font-bold text-right">{c.amountTry ?? c.netAmountTry} TRY</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div class="checkout-footer">
                <span class="checkout-note">
                  Encrypted 3D-Secure card token on file · Zero front desk queues · Automatic Kale Kilit BLE release
                </span>
                <div class="key-badges-row">
                  <button
                    type="button"
                    data-testid="superapp-download-folio-pdf"
                    data-action="superapp-download-pdf"
                    data-pdf-type="GUEST_FOLIO"
                    data-href="/api/superapp/documents/pdf?type=GUEST_FOLIO"
                    class="btn btn-owner-action"
                  >
                    Download Folio PDF
                  </button>
                  <button
                    type="button"
                    data-testid="express-checkout-btn"
                    data-action="superapp-express-checkout"
                    data-reservation-id={effectiveReservationId}
                    data-guest-name={effectiveGuestName}
                    data-room-number={effectiveRoom}
                    data-payment-method="SAVED_VCC_TOKEN"
                    data-total={effectiveFolioBalanceTry}
                    class="btn btn-express-checkout"
                    onClick={onExpressCheckout}
                  >
                    1-Click Express Checkout &amp; e-Arşiv Invoice
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 5. APP-06..08: Devremülk Co-Owner Portal */}
        {sessionRole !== 'guest' && (showAll || activeTab === 'OWNER_PORTAL') && (
          <section data-testid="app-06-owner-portal" class="superapp-card owner-portal-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">CO-OWNER DEED &amp; FINANCIAL STATEMENT</span>
                <h3>Devremülk Co-Owner Portal &amp; Statutory Tapu Governance</h3>
              </div>
              <span class="badge badge-gold">KMK Kat Mülkiyeti Kanunu Law 634</span>
            </div>

            <div class="card-body owner-portal-grid">
              {/* Card 1: Official Tapu Senedi & Arsa Payı Card */}
              <div class="owner-grid-panel tapu-deed-card" data-testid="tapu-summary-card">
                <div data-testid="tapu-status-panel">
                  <div class="panel-header-row">
                    <span class="tkgm-crest">T.C. TAPU VE KADASTRO (TKGM)</span>
                    <span class="badge badge-verified" data-testid="tapu-status-badge">
                      {tapuSummary.tapuStatus}
                    </span>
                  </div>
                  <h4>Official Tapu Senedi &amp; Arsa Payı</h4>

                  <div class="telemetry-row">
                    <span class="label">Statutory Period Code:</span>
                    {' '}
                    <span class="val font-bold font-mono" data-testid="tapu-period-code">
                      {tapuSummary.periodCode} (Week {tapuSummary.weekNumber})
                    </span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">Müstakil Tapu Payı:</span>
                    {' '}
                    <span class="val font-mono" data-testid="tapu-deeded-share">
                      {tapuSummary.deededShare}
                    </span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">Resort Arsa Payı:</span>
                    {' '}
                    <span class="val font-mono" data-testid="tapu-arsa-payi">
                      {tapuSummary.arsaPayi}
                    </span>
                  </div>
                  <div class="statutory-footnote">
                    ✓ Law 634 KMK Art. 59 (&gt;= 15 Days Statutory Deeded Right) Verified
                  </div>
                  <button
                    type="button"
                    data-testid="superapp-download-tapu-pdf"
                    data-action="superapp-download-pdf"
                    data-pdf-type="TAPU_DEED_SUMMARY"
                    data-href="/api/superapp/documents/pdf?type=TAPU_DEED_SUMMARY"
                    class="btn btn-owner-action"
                  >
                    Download Tapu Deed Summary PDF
                  </button>
                </div>
              </div>

              {/* Card 2: HOA Aidat & Maintenance Dues Card */}
              <div class="owner-grid-panel aidat-dues-card" data-testid="aidat-ledger-card">
                <div data-testid="aidat-ledger-panel">
                  <div class="panel-header-row">
                    <span class="tkgm-crest">LAW 634 KMK ART. 20 HOA LEDGER</span>
                    <span class="badge badge-warning">Late Penalty: {aidatLedger.latePenaltyPercent}/mo</span>
                  </div>
                  <h4>Annual Aidat &amp; Maintenance Dues ({aidatLedger.fiscalYear})</h4>

                  <div class="aidat-progress-wrap">
                    <div class="aidat-progress-bar">
                      <div class="aidat-progress-fill" style="width: 58%;" />
                    </div>
                    <span class="aidat-progress-caption font-mono">
                      Paid: {aidatLedger.paidDuesTry} TRY / Assessed: {aidatLedger.annualDuesDueTry} TRY
                    </span>
                  </div>

                  <div class="telemetry-row">
                    <span class="label">Annual Dues Assessed:</span>
                    {' '}
                    <span class="val font-mono">{aidatLedger.annualDuesDueTry} TRY</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">Paid to Date:</span>
                    {' '}
                    <span class="val font-mono text-success">{aidatLedger.paidDuesTry} TRY</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">Remaining Balance:</span>
                    {' '}
                    <span
                      class="val font-mono font-bold text-warning"
                      data-testid="aidat-remaining-balance"
                    >
                      {aidatLedger.remainingBalanceTry} TRY
                    </span>
                  </div>

                  <button
                    type="button"
                    data-action="superapp-aidat-mahsup"
                    data-owner-id={effectiveOwnerId}
                    data-gross="70000.00"
                    data-aidat={aidatLedger.remainingBalanceTry}
                    class="btn btn-owner-action"
                  >
                    Offset Aidat via Rental Pool (Mahsup)
                  </button>
                </div>
              </div>

              {/* Card 3: RCI Spacebank & Internal Week Exchange Card (when not already promoted) */}
              {!isRciExchangeView && rciSpacebankPanelNode}

              {/* Card 4: Rental Pool Revenue, 20% Stopaj & Gider Pusulası Card */}
              <div class="owner-grid-panel rental-payout-card" data-testid="rental-payout-panel">
                <div data-testid="rci-rental-pool-panel">
                  <div class="panel-header-row">
                    <span class="tkgm-crest">GVK ART. 94 STOPAJ &amp; VUK 234</span>
                    <span class="badge badge-gold">Muhtasar Code 041</span>
                  </div>
                  <h4>Rental Pool Revenue, 20% Stopaj &amp; Gider Pusulası</h4>

                  <div class="telemetry-row">
                    <span class="label">1. Gross Rental Pool Share:</span>
                    {' '}
                    <span class="val font-mono">{rentalPayout.grossIncomeTry} TRY</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">2. -30% Operator Management Share:</span>
                    {' '}
                    <span class="val font-mono text-warning">-{rentalPayout.operatorFeeTry} TRY</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">3. -20% GVK Art. 94 Stopaj (Code 041):</span>
                    {' '}
                    <span class="val font-mono text-warning">-{effectiveStopajWithholdingTry} TRY</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">4. VUK Art. 234 Gider Pusulası:</span>
                    {' '}
                    <span class="val font-mono">Statutory Electronic Voucher Issued</span>
                  </div>
                  <div class="telemetry-row">
                    <span class="label">5. Net Payout to Co-Owner:</span>
                    {' '}
                    <span
                      class="val font-mono font-bold text-success"
                      data-testid="rental-net-payout"
                    >
                      {rentalPayout.netPayoutTry} TRY ({rentalPayout.settlementStatus})
                    </span>
                  </div>

                  <div class="key-badges-row">
                    <button
                      type="button"
                      data-action="superapp-aidat-mahsup"
                      data-owner-id={effectiveOwnerId}
                      data-gross={effectiveOwnerGrossShareTry}
                      data-aidat={aidatLedger.annualDuesDueTry}
                      class="btn btn-owner-action"
                    >
                      Generate Gider Pusulası &amp; Mahsup
                    </button>
                    <button
                      type="button"
                      data-testid="superapp-download-gider-pusulasi-pdf"
                      data-action="superapp-download-pdf"
                      data-pdf-type="GIDER_PUSULASI_041"
                      data-href="/api/superapp/documents/pdf?type=GIDER_PUSULASI_041"
                      class="btn btn-owner-action"
                    >
                      Download Gider Pusulası (Code 041) PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 6. Live Statutory Ledgers & Quick-Action Governance Cards */}
        {sessionRole !== 'guest' && (
        <section
          data-testid="superapp-live-telemetry-section"
          class="superapp-card live-records-card"
        >
          <div data-testid="superapp-live-domain-records">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">VERIFIED STAY &amp; STATUTORY CO-OWNER REGISTRY</span>
                <h3>Active Stay Credentials, Tapu Deeds &amp; Governance Statements</h3>
              </div>
              <span class="revision-badge font-mono" data-testid="superapp-live-revision">
                Statement Rev #{store.revision}
              </span>
            </div>

            <div class="card-body live-ledgers-grid">
              {/* Subpanel A: Mobile Check-Ins & BLE Keys (Staff only — never leak other guests' check-ins to Guests or Owners) */}
              {sessionRole === 'staff' && (
              <div class="live-subpanel" data-testid="superapp-live-checkins-panel">
                <h4>Mobile Check-Ins &amp; BLE Key Tokens ({store.mobileCheckIns.length})</h4>
                <div class="records-list deed-cards-grid" data-testid="superapp-live-checkins-list">
                  {store.mobileCheckIns.map((ci) => (
                    <div
                      key={ci.reservationId}
                      class="record-row deed-card"
                      data-testid={`live-checkin-${ci.reservationId}`}
                    >
                      <div class="deed-card-head">
                        <span class="font-bold">{ci.guestName}</span>
                        {' '}
                        <span class="status-pill status-checked-in">{ci.status}</span>
                      </div>
                      <div class="deed-card-meta">
                        <span class="font-mono">Unit: {ci.unitNumber}</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono text-xs">Res: {ci.reservationId}</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span
                          class="font-mono badge-token"
                          data-testid={`live-ble-token-${ci.reservationId}`}
                        >
                          BLE: {ci.bleKeyTokenId ?? 'PENDING_FRONT_DESK_ENCODER'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              )}

              {/* Subpanel B: Owner Tapu Deeds (when not promoted to /rci-exchange top) */}
              {!isRciExchangeView && liveDeedsSubpanelNode}

              {/* Subpanel C: Aidat Mahsup Statements (Owner/Staff only) */}
              <div class="live-subpanel" data-testid="superapp-live-mahsup-panel">
                <h4>
                  Law 193 GVK Art. 70 &amp; 94 Aidat Mahsup Statements ({store.aidatMahsupStatements.length})
                </h4>
                <div class="records-list deed-cards-grid" data-testid="superapp-live-mahsup-list">
                  {store.aidatMahsupStatements.map((stmt) => (
                    <div
                      key={stmt.statementId}
                      class="record-row deed-card"
                      data-testid={`live-mahsup-${stmt.statementId}`}
                    >
                      <div class="deed-card-head">
                        <span class="font-bold font-mono">{stmt.statementId}</span>
                        {' '}
                        <span class="badge font-mono">Muhtasar: {stmt.muhtasarCode}</span>
                      </div>
                      <div class="deed-card-meta">
                        <span>Owner: {stmt.ownerId}</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono">Gross: {stmt.grossRentalShareTry} TRY</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono text-warning">
                          Stopaj (20%): -{stmt.stopajWithholding20PctTry} TRY [041]
                        </span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono">Net After Tax: {stmt.netAfterTaxTry} TRY</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono">Aidat Offset: -{stmt.aidatOffsetTry} TRY</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono font-bold text-success">
                          Net Payout: {stmt.netPayoutTry} TRY
                        </span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono text-xs">
                          VUK 234 Doc: {stmt.giderPusulasiDocNo}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Subpanel D: General Assembly Ballots (Owner/Staff only) */}
              {!isGeneralAssemblyView && liveBallotsSubpanelNode}
            </div>
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
