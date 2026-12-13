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

import { h, Fragment, humanizeEnum, formatDisplayRef, type VNode, type FC } from '@panoptesh/ui';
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
// Default Empty Guest & Co-Owner Datasets (Hydrated from PostgreSQL)
// ============================================================================

export const DEFAULT_BATH_SLOTS: readonly GuestBathSlotOption[] = [];

export const DEFAULT_FOLIO_CHARGES: readonly GuestFolioChargeItem[] = [];

export const DEFAULT_TAPU_SUMMARY: DevremulkTapuSummary = {
  periodCode: '—',
  weekNumber: 0,
  deededShare: '—',
  arsaPayi: '—',
  tapuStatus: 'VERIFIED_OFFICIAL',
};

export const DEFAULT_AIDAT_LEDGER: DevremulkAidatLedger = {
  fiscalYear: new Date().getUTCFullYear(),
  annualDuesDueTry: '0.00',
  paidDuesTry: '0.00',
  remainingBalanceTry: '0.00',
  latePenaltyPercent: '0.0%',
};

export const DEFAULT_RENTAL_PAYOUT: DevremulkRentalPayoutSummary = {
  grossIncomeTry: '0.00',
  operatorFeeTry: '0.00',
  stopajWithholdingTry: '0.00',
  netPayoutTry: '0.00',
  settlementStatus: 'PENDING_AUDIT',
};

// ============================================================================
// Live Guest & Devremülk Owner SuperApp State Store
// ============================================================================

export interface LiveMobileCheckInRecord {
  readonly reservationId: string;
  readonly guestName: string;
  readonly unitNumber: string;
  bleKeyTokenId: string | null;
  status:
    | 'PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE'
    | 'PRE_CHECKED_IN_AWAITING_ROOM'
    | 'PENDING_FRONT_DESK_ENCODER'
    | 'CHECKED_IN_BLE_ISSUED'
    | 'KEY_REVOKED'
    | 'CHECKED_OUT_EXPRESS';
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
  reservationStatus: 'CHECKED_IN_BLE_ISSUED' | 'CHECKED_OUT_EXPRESS' | 'NONE';
  maxConcurrentHeaderRefills: number;
  reset: () => void;
}

export type LiveGuestSuperAppStore = LiveGuestOwnerSuperAppStore;

const liveStoresByTenant = new Map<string, LiveGuestOwnerSuperAppStore>();

function createInitialStore(tenantId: string): LiveGuestOwnerSuperAppStore {
  const store: LiveGuestOwnerSuperAppStore = {
    tenantId,
    revision: 0,
    mobileCheckIns: [],
    ownerTapuDeeds: [],
    aidatMahsupStatements: [],
    assemblyBallots: [],
    bathBookings: [],
    outboxEvents: [],
    folioBalanceTry: '0.00',
    folioItems: [],
    reservationStatus: 'NONE',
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
  readonly ownerDeeds?: readonly {
    readonly contractId: string;
    readonly contractNo: string;
    readonly unitNumber: string;
    readonly periodCode: string;
    readonly weekNumber: number;
    readonly periodNights: number;
    readonly deededShare: string;
    readonly arsaPayi: string;
    readonly tapuStatus: string;
  }[];
  readonly aidatLedger?: DevremulkAidatLedger;
  readonly rciExchangeStatus?: string;
  readonly rentalPayout?: DevremulkRentalPayoutSummary;
  readonly agendaItems?: readonly {
    readonly agendaCode: string;
    readonly resolutionTitle: string;
    readonly quorumRequirement: string;
    readonly resolutionStatus: string;
  }[];
  readonly savedCardTokens?: readonly {
    readonly tokenRef: string;
    readonly label: string;
  }[];
  readonly selectedContractId?: string | undefined;
  readonly pciVaultPublicUrl?: string | undefined;
  readonly inRoomMenuItems?: readonly {
    readonly pluId: string;
    readonly pluCode: string;
    readonly itemName: string;
    readonly salePriceTry: string;
    readonly kdsStationCode: string;
    readonly remaining86Portions: number | null;
  }[];
  readonly defaultBookingDate?: string | undefined;
  readonly liveState?: unknown | undefined;
  readonly tenantId?: string | undefined;
  readonly embeddedInErp?: boolean | undefined;
  readonly onUnlockKaleKilit?: () => void;
  readonly onBookBathSlot?: (slotId: string) => void;
  readonly onExpressCheckout?: () => void;
}

export const GuestAndOwnerSuperAppScreen: FC<GuestAndOwnerSuperAppScreenProps> = ({
  guestName = 'Guest',
  roomUnitCode = 'Unassigned',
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
  ownerDeeds = [],
  aidatLedger = DEFAULT_AIDAT_LEDGER,
  rciExchangeStatus = 'No Active Exchange',
  rentalPayout = DEFAULT_RENTAL_PAYOUT,
  agendaItems = [],
  savedCardTokens = [],
  selectedContractId,
  pciVaultPublicUrl,
  inRoomMenuItems = [],
  defaultBookingDate,
  liveState,
  tenantId,
  embeddedInErp = false,
  onUnlockKaleKilit,
  onBookBathSlot,
  onExpressCheckout,
}) => {
  void bleUnlockStatus;
  const showAll = activeTab === 'ALL';
  const isGeneralAssemblyView = activeSubView === 'GENERAL_ASSEMBLY';
  const isRciExchangeView = activeSubView === 'RCI_EXCHANGE';
  const store = (liveState as LiveGuestOwnerSuperAppStore | undefined) ?? getLiveGuestOwnerSuperAppStore(tenantId);

  const effectiveRoom = roomNumber ?? roomUnitCode;
  const effectiveFolioCharges = folioCharges ?? store.folioItems ?? DEFAULT_FOLIO_CHARGES;
  const effectiveFolioBalanceTry = folioBalanceTry ?? folioOutstandingBalanceTry ?? store.folioBalanceTry ?? '0.00';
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
      : (latestCheckIn?.reservationId ?? '');
  const effectiveOwnerId =
    sessionRole === 'owner' && authenticatedSubjectId
      ? authenticatedSubjectId
      : '';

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
      ? 'Thermal Wellness Resort · Digital Suite Key, Private Baths & Stay Concierge'
      : isGeneralAssemblyView
        ? 'Co-Owner General Assembly · Agenda Resolutions & Shareholder Voting'
        : isRciExchangeView
          ? 'RCI Exchange Network · Seasonal Week Deposits & Trading Power'
          : 'Thermal Wellness Resort & Co-Owner Concierge · Digital Key, Spa & Ownership';

  const humanKeyStatus =
    activeBleToken === 'PENDING_FRONT_DESK_ENCODER' ? 'Check-In Activation Required' : 'Key Active · Ready';
  const cleanPeriodLabel = String(tapuSummary.periodCode || `Period ${tapuSummary.weekNumber}`)
    .replace(/\s*\([A-Z0-9-]*TEST[A-Z0-9-]*\)/gi, '')
    .replace(/^PERIOD-(\d+)/i, 'Period $1');

  const formatRciStatus = (raw: string): string => {
    if (raw === 'DEPOSITED_RCI') return 'Deposited in RCI';
    if (raw === 'HOME_RESORT') return 'Home Resort';
    if (raw === 'OWNED_ACTIVE') return 'Active Deed';
    return humanizeEnum(raw);
  };

  const primaryOwnerDeed =
    (selectedContractId
      ? store.ownerTapuDeeds.find(
          (d) =>
            (d.ownerId === effectiveOwnerId || !effectiveOwnerId) &&
            (d.deedId === selectedContractId),
        )
      : undefined) ??
    ownerDeeds.find((d) => !selectedContractId || d.contractId === selectedContractId || d.contractNo === selectedContractId) ??
    store.ownerTapuDeeds.find((d) => d.ownerId === effectiveOwnerId) ?? {
      deedId: '—',
      contractId: '—',
      contractNo: '—',
      unitNumber: '—',
      annualPeriodNumber: 0,
      periodDurationDays: 0,
    };
  const resolvedPrimaryDeedRef =
    'deedId' in primaryOwnerDeed ? primaryOwnerDeed.deedId : primaryOwnerDeed.contractNo;
  const resolvedPrimaryPeriod =
    'annualPeriodNumber' in primaryOwnerDeed
      ? primaryOwnerDeed.annualPeriodNumber
      : primaryOwnerDeed.weekNumber;
  const resolvedPrimaryNights =
    'periodDurationDays' in primaryOwnerDeed
      ? primaryOwnerDeed.periodDurationDays
      : primaryOwnerDeed.periodNights;

  // Reusable RCI Spacebank Card (promoted on /rci-exchange, embedded in Owner Portal grid otherwise)
  const rciSpacebankPanelNode: VNode = (
    <div class="owner-grid-panel rci-exchange-card" data-testid="rci-panel">
      <div class="panel-header-row">
        <span class="tkgm-crest">RCI GLOBAL SPACEBANK NETWORK</span>
        <span class="badge badge-verified" data-testid="rci-quota-badge">
          {rciExchangeStatus}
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
        <span class="val font-mono">
          {resolvedPrimaryNights > 0
            ? `KMK Art. 59 (${resolvedPrimaryNights}-Day Tier)`
            : 'Pending Deed Allocation'}
        </span>
      </div>
      <div class="telemetry-row">
        <span class="label">Eligible Deed Contract:</span>
        {' '}
        <span class="val font-mono">
          {resolvedPrimaryDeedRef === '—'
            ? 'Pending Deed Assignment'
            : `${resolvedPrimaryDeedRef} (${primaryOwnerDeed.unitNumber})`}
        </span>
      </div>

      <button
        type="button"
        data-testid="rci-deposit-btn"
        data-action="superapp-rci-deposit"
        data-deed-id={resolvedPrimaryDeedRef}
        data-owner-id={effectiveOwnerId}
        data-unit={primaryOwnerDeed.unitNumber}
        data-unit-number={primaryOwnerDeed.unitNumber}
        data-period={String(resolvedPrimaryPeriod ?? 0)}
        data-days={String(resolvedPrimaryNights ?? 0)}
        class="btn btn-owner-action"
      >
        Deposit Period into RCI Spacebank
      </button>
    </div>
  );

  // Reusable Live Tapu Deeds Subpanel (promoted on /rci-exchange, embedded in Live Registry otherwise)
  const liveDeedsSubpanelNode: VNode = (
    <div class="live-subpanel" data-testid="superapp-live-deeds-panel">
      <h4>Villa Ownership Deeds ({store.ownerTapuDeeds.length})</h4>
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
                    {formatRciStatus(deed.rciSpacebankStatus)}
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

  const primaryAgendaCode = agendaItems[0]?.agendaCode ?? '';

  // Reusable General Assembly Ballots Subpanel (promoted on /general-assembly, embedded in Live Registry otherwise)
  const liveBallotsSubpanelNode: VNode = (
    <div class="live-subpanel" data-testid="superapp-live-ballots-panel">
      <h4>
        Co-Owner Assembly Ballots ({store.assemblyBallots.length})
      </h4>

      {/* Quick 1-Click General Assembly Voting Bar */}
      <div class="assembly-quick-vote-bar" data-testid="assembly-quick-vote-bar">
        <span class="quick-vote-label font-mono">
          Quick Vote ({primaryAgendaCode ? `${primaryAgendaCode} · ` : ''}Deed Share Weight):
        </span>
        <div class="quick-vote-buttons">
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="KABUL"
            data-resolution={primaryAgendaCode}
            data-resolution-id={primaryAgendaCode}
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi={tapuSummary.arsaPayi}
            class="btn btn-vote-kabul"
          >
            ✓ KABUL
          </button>
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="RED"
            data-resolution={primaryAgendaCode}
            data-resolution-id={primaryAgendaCode}
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi={tapuSummary.arsaPayi}
            class="btn btn-vote-red"
          >
            ✕ RED
          </button>
          <button
            type="button"
            data-action="superapp-assembly-vote"
            data-vote="CEKIMSER"
            data-resolution={primaryAgendaCode}
            data-resolution-id={primaryAgendaCode}
            data-voter={effectiveOwnerId}
            data-owner-id={effectiveOwnerId}
            data-arsa-payi={tapuSummary.arsaPayi}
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

  const isStayLanding = showAll;
  const isDoorKeyPage = activeTab === 'DIGITAL_KEY';
  const contextualHeaderTitle = isDoorKeyPage
    ? 'Digital Suite Key'
    : isGeneralAssemblyView
      ? 'Co-Owner General Assembly'
      : isRciExchangeView
        ? 'RCI Week Exchange'
        : activeTab === 'THERMAL_SPA'
          ? 'Thermal Spa & Private Baths'
          : activeTab === 'FOLIO_CHECKOUT'
            ? 'Live Folio & Express Checkout'
            : activeTab === 'OWNER_PORTAL'
              ? 'Devremülk Co-Owner Portal'
              : heroTitleText;

  return (
    <div
      class="superapp-container"
      data-testid="guest-owner-superapp-root"
      {...(pciVaultPublicUrl ? { 'data-pci-vault-public-url': pciVaultPublicUrl } : {})}
    >
      <div class="superapp-screen-shell" data-testid="guest-owner-superapp-screen">
        {/* 1. Hero + 4-KPI Bento strictly on My Stay (/); compact 64px contextual header on secondary views */}
        {isStayLanding ? (
          <section
            class="superapp-header"
            data-testid="superapp-header"
            style="display:grid;grid-template-columns:repeat(auto-fit, minmax(300px, 1fr));gap:18px;align-items:stretch;"
          >
            {/* Left Hero Card: Apple-Wallet Style Deep Cypress Digital Room Key */}
            <div class="atelier-wallet-key" data-testid="app-02-digital-key">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
                  <span style="font-size:12px;font-weight:500;color:#E6F0EC;background:rgba(255,255,255,0.12);padding:4px 11px;border-radius:9999px;">
                    {effectiveRoom}
                  </span>
                  <span
                    data-testid="ble-status-pill"
                    style="font-size:12px;font-weight:500;color:rgba(247,245,240,0.86);"
                  >
                    {humanKeyStatus}
                  </span>
                </div>
                {embeddedInErp ? (
                  <h2 class="brand-title editorial-serif" style="font-size:26px;color:#F7F5F0 !important;margin:0;">
                    {heroTitleText}
                  </h2>
                ) : (
                  <h1 class="brand-title editorial-serif" style="font-size:30px;color:#F7F5F0 !important;margin:0;">
                    {heroTitleText}
                  </h1>
                )}
                <p class="user-greeting" style="font-size:14px;color:rgba(247,245,240,0.82);margin:6px 0 0;">
                  {heroSubtitleText}
                </p>
              </div>

              <div style="display:flex;flex-direction:column;gap:10px;">
                <button
                  type="button"
                  data-testid="ble-unlock-btn"
                  data-action="superapp-ble-unlock"
                  data-room={effectiveRoom}
                  data-guest={effectiveGuestName}
                  data-reservation={effectiveReservationId}
                  data-reservation-id={effectiveReservationId}
                  data-ble-token={activeBleToken}
                  class="atelier-unlock-cta"
                  onClick={onUnlockKaleKilit}
                >
                  <span>Tap to Unlock {effectiveRoom}</span>
                </button>
                <button
                  type="button"
                  data-testid="revoke-digital-key-btn"
                  data-action="superapp-revoke-digital-key"
                  data-reservation-id={effectiveReservationId}
                  data-room={effectiveRoom}
                  style="padding:7px 12px;font-size:12px;font-weight:500;color:#FDE8E8;background:rgba(185,28,28,0.28);border:1px solid rgba(252,165,165,0.4);border-radius:8px;cursor:pointer;"
                >
                  Report Lost Phone / Revoke Key
                </button>
                <div style="display:flex;flex-wrap:wrap;gap:8px;">
                  <a
                    href="/thermal-spa"
                    style="flex:1;min-width:120px;text-align:center;padding:8px 12px;font-size:12.5px;font-weight:500;color:#F7F5F0;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.16);border-radius:8px;text-decoration:none;"
                  >
                    Book Aile Banyosu
                  </a>
                  <a
                    href="/folio-checkout"
                    style="flex:1;min-width:120px;text-align:center;padding:8px 12px;font-size:12.5px;font-weight:500;color:#F7F5F0;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.16);border-radius:8px;text-decoration:none;"
                  >
                    Live Stay Folio
                  </a>
                  {sessionRole !== 'guest' && (
                    <a
                      href="/owner-portal"
                      style="flex:1;min-width:120px;text-align:center;padding:8px 12px;font-size:12.5px;font-weight:500;color:#F7F5F0;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.16);border-radius:8px;text-decoration:none;"
                    >
                      Owner Portal
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Right Summary Bento: 4-Tile Concierge Grid */}
            <div class="hero-metrics-grid" style="align-content:stretch;">
              <div class="hero-metric-box">
                <span class="metric-label">Live Stay Folio</span>
                <span class="metric-value tabular-nums" data-testid="folio-total-value">
                  {effectiveFolioBalanceTry} TRY
                </span>
                <span class="metric-sub">Taxes &amp; resort fees included</span>
              </div>
              <div class="hero-metric-box">
                <span class="metric-label">Assigned Suite</span>
                <span class="metric-value tabular-nums">{effectiveRoom}</span>
                <span class="metric-sub">{humanKeyStatus}</span>
              </div>
              {sessionRole !== 'guest' ? (
                <div class="hero-metric-box">
                  <span class="metric-label">Ownership Period</span>
                  <span class="metric-value">{cleanPeriodLabel} · Week {tapuSummary.weekNumber}</span>
                  <span class="metric-sub">{tapuSummary.deededShare}</span>
                </div>
              ) : (
                <div class="hero-metric-box">
                  <span class="metric-label">Thermal Springs</span>
                  <span class="metric-value">Open Daily</span>
                  <span class="metric-sub" data-testid="geothermal-spring-pill">Mineral spring active</span>
                </div>
              )}
              {sessionRole !== 'guest' ? (
                <div class="hero-metric-box">
                  <span class="metric-label">Deed Share</span>
                  <span class="metric-value font-mono">{tapuSummary.arsaPayi}</span>
                  <span class="metric-sub">Co-Owner Ownership &amp; Periods</span>
                </div>
              ) : (
                <div class="hero-metric-box">
                  <span class="metric-label">Concierge</span>
                  <span class="metric-value">24/7 Desk</span>
                  <span class="metric-sub">Housekeeping &amp; room service</span>
                </div>
              )}
            </div>
          </section>
        ) : (
          <div style="display:contents;">
            <header
              class="superapp-card"
              data-testid="superapp-header"
              style="padding:12px 18px;min-height:64px;display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;"
            >
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span class="font-mono" style="font-size:12px;font-weight:600;padding:3px 9px;border-radius:9999px;background:var(--surface-2);border:1px solid var(--border-hairline);color:var(--text-secondary);">
                  {effectiveRoom}
                </span>
                {embeddedInErp ? (
                  <h2 class="editorial-serif" style="font-size:18px;font-weight:500;color:var(--text-primary);margin:0;">
                    {contextualHeaderTitle}
                  </h2>
                ) : (
                  <h1 class="editorial-serif" style="font-size:20px;font-weight:500;color:var(--text-primary);margin:0;">
                    {contextualHeaderTitle}
                  </h1>
                )}
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                {sessionRole !== 'guest' && activeTab === 'OWNER_PORTAL' && !isRciExchangeView && !isGeneralAssemblyView && (
                  <div style="display:contents;">
                    <a href="/rci-exchange" class="btn btn-sm btn-secondary" style="text-decoration:none;">
                      RCI Spacebank
                    </a>
                    <a href="/general-assembly" class="btn btn-sm btn-secondary" style="text-decoration:none;">
                      General Assembly
                    </a>
                  </div>
                )}
                <span class="atelier-pill atelier-pill--ready">
                  {effectiveFolioBalanceTry} TRY Balance
                </span>
              </div>
            </header>

            {isDoorKeyPage && (
              <section class="atelier-wallet-key" data-testid="app-02-digital-key">
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
                    <span style="font-size:12px;font-weight:500;color:#E6F0EC;background:rgba(255,255,255,0.12);padding:4px 11px;border-radius:9999px;">
                      {effectiveRoom}
                    </span>
                    <span data-testid="ble-status-pill" style="font-size:12px;font-weight:500;color:rgba(247,245,240,0.86);">
                      {humanKeyStatus}
                    </span>
                  </div>
                  <h2 class="editorial-serif" style="font-size:26px;color:#F7F5F0 !important;margin:0;">
                    {effectiveGuestName}
                  </h2>
                  <p style="font-size:13.5px;color:rgba(247,245,240,0.82);margin:4px 0 0;">
                    Bluetooth v5.2 room lock &amp; NFC thermal access key
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="ble-unlock-btn"
                  data-action="superapp-ble-unlock"
                  data-room={effectiveRoom}
                  data-guest={effectiveGuestName}
                  data-reservation={effectiveReservationId}
                  data-reservation-id={effectiveReservationId}
                  data-ble-token={activeBleToken}
                  class="atelier-unlock-cta"
                  onClick={onUnlockKaleKilit}
                >
                  <span>Tap to Unlock {effectiveRoom}</span>
                </button>
                <button
                  type="button"
                  data-testid="revoke-digital-key-btn"
                  data-action="superapp-revoke-digital-key"
                  data-reservation-id={effectiveReservationId}
                  data-room={effectiveRoom}
                  style="padding:7px 12px;font-size:12px;font-weight:500;color:#FDE8E8;background:rgba(185,28,28,0.28);border:1px solid rgba(252,165,165,0.4);border-radius:8px;cursor:pointer;"
                >
                  Report Lost Phone / Revoke Key
                </button>
              </section>
            )}
          </div>
        )}

        {/* PROMOTED SUBVIEW A: /general-assembly — Co-Owner General Assembly Voting */}
        {sessionRole !== 'guest' && isGeneralAssemblyView && (
          <section
            data-testid="general-assembly-promoted-console"
            class="superapp-card assembly-promoted-card"
          >
            <div class="card-header">
              <div>
                <span class="section-eyebrow">General Assembly</span>
                <h3>Co-Owner Resolutions &amp; Proxy Voting</h3>
              </div>
              <span class="badge" style="background:var(--status-ok-bg);color:var(--status-ok);padding:4px 10px;border-radius:9999px;font-size:12px;">
                Quorum Active
              </span>
            </div>

            <div class="card-body">
              <div class="folio-table-container">
                <table class="folio-table" data-testid="assembly-proxy-ballot-table">
                  <thead>
                    <tr>
                      <th>Resolution</th>
                      <th>Governance Rule</th>
                      <th>Quorum</th>
                      <th class="text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agendaItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} style="color:var(--text-muted);">
                          No active General Assembly resolutions scheduled.
                        </td>
                      </tr>
                    ) : (
                      agendaItems.map((item) => (
                        <tr key={item.agendaCode}>
                          <td class="font-medium">
                            {item.agendaCode} — {item.resolutionTitle}
                          </td>
                          <td>Co-Owner Assembly Resolution</td>
                          <td class="font-mono">{item.quorumRequirement}</td>
                          <td class="text-right">{item.resolutionStatus}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {liveBallotsSubpanelNode}

              {/* General Assembly Arsa Payı & Proxy Voting Ballot Form */}
              <div class="owner-grid-panel assembly-vote-form-card" data-testid="owner-assembly-vote-card" style="margin-top:1rem;">
                <div class="panel-header-row">
                  <span class="tkgm-crest">LAW 634 KMK ART. 31 · ARSA PAYI &amp; PROXY BALLOT</span>
                  <span class="badge badge-gold">5% (1/20) Proxy Cap Enforced</span>
                </div>
                <h4>Cast General Assembly Vote</h4>
                <form
                  data-testid="owner-assembly-vote-form"
                  class="owner-inline-form"
                  style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0.5rem;margin-top:0.5rem;"
                >
                  <input
                    id="owner-assembly-resolution-id"
                    name="resolutionId"
                    type="text"
                    data-testid="owner-assembly-resolution-id"
                    value={agendaItems[0]?.agendaCode ?? 'GA-2026-RES-01'}
                    placeholder="Resolution / Agenda Code"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <select
                    id="owner-assembly-vote-choice"
                    name="vote"
                    data-testid="owner-assembly-vote-choice"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  >
                    <option value="KABUL">KABUL (Approve)</option>
                    <option value="RED">RED (Reject)</option>
                    <option value="CEKIMSER">ÇEKİMSER (Abstain)</option>
                  </select>
                  <select
                    id="owner-assembly-agenda-type"
                    name="agendaType"
                    data-testid="owner-assembly-agenda-type"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  >
                    <option value="STANDARD">Standard Resolution</option>
                    <option value="BOARD_DISCHARGE_IBRA">Board Discharge (İbra)</option>
                    <option value="MANAGER_AUDIT_DISPUTE">Manager Audit Dispute</option>
                  </select>
                  <input
                    id="owner-assembly-proxy-id"
                    name="proxyRepresentativeId"
                    type="text"
                    data-testid="owner-assembly-proxy-id"
                    value=""
                    placeholder="Proxy Holder Profile ID (Optional)"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <button
                    type="button"
                    data-testid="owner-assembly-vote-submit"
                    data-action="superapp-assembly-vote"
                    data-owner-id={effectiveOwnerId}
                    data-arsa-payi={tapuSummary.arsaPayi}
                    class="btn btn-owner-action"
                  >
                    Submit KMK Art. 31 Vote
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {/* PROMOTED SUBVIEW B: /rci-exchange — RCI Spacebank & Deeded Weeks Exchange */}
        {sessionRole !== 'guest' && isRciExchangeView && (
          <section
            data-testid="rci-exchange-promoted-console"
            class="superapp-card rci-promoted-card"
          >
            <div class="card-header">
              <div>
                <span class="section-eyebrow">Week Exchange</span>
                <h3>RCI Spacebank &amp; Seasonal Trading</h3>
              </div>
              <span class="badge" style="background:var(--accent-primary-bg);color:var(--accent-primary);padding:4px 10px;border-radius:9999px;font-size:12px;">
                {rciExchangeStatus}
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

        {/* 3. APP-03: Thermal Aile Banyosu & Private Cabana Slot Booker */}
        {(showAll || activeTab === 'THERMAL_SPA') && (
          <section data-testid="app-03-bath-booker" class="superapp-card bath-booker-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">Thermal Spa &amp; Private Baths</span>
                <h3>Private Family Baths &amp; Thermal Suites</h3>
              </div>
              <span style="font-size:12px;font-weight:500;color:var(--accent-primary);background:var(--accent-primary-bg);padding:4px 10px;border-radius:9999px;">
                Geothermal Mineral Spring
              </span>
            </div>

            <div class="card-body">
              <div
                class="thermal-booking-date-bar"
                style="display:flex;flex-wrap:wrap;align-items:center;gap:0.6rem;margin-bottom:0.85rem;padding:0.65rem 0.85rem;border-radius:8px;border:1px solid var(--border-subtle);background:var(--surface-2);"
              >
                <label
                  htmlFor="thermal-bath-booking-date"
                  style="font-size:0.82rem;font-weight:600;color:var(--text-secondary);"
                >
                  Reservation Date (Within Stay · Europe/Istanbul):
                </label>
                <input
                  id="thermal-bath-booking-date"
                  name="bookingDate"
                  type="date"
                  data-testid="thermal-bath-booking-date"
                  value={defaultBookingDate ?? new Date().toISOString().slice(0, 10)}
                  style="padding:0.4rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-1);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                />
                <span style="font-size:0.78rem;color:var(--text-muted);">
                  25-min hydro-sanitization turnaround &amp; medical contraindication clearance enforced.
                </span>
              </div>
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
                        style="max-width:280px;width:100%;"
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

        {/* 3b. APP-04: Live In-Room Dining Menu & Room Charge Ordering */}
        {(showAll || activeTab === 'DIGITAL_KEY' || activeTab === 'FOLIO_CHECKOUT') && (
          <section data-testid="app-04-in-room-dining" class="superapp-card inroom-dining-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">IN-ROOM DINING &amp; KDS KITCHEN DISPATCH</span>
                <h3>Order to Suite {effectiveRoom} (POS Check + Folio Room Charge)</h3>
              </div>
              <span class="badge badge-verified">Live Menu ({inRoomMenuItems.length} PLUs)</span>
            </div>
            <div class="card-body">
              <form
                data-testid="inroom-order-form"
                style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:flex-end;"
              >
                <div style="flex:1.5;min-width:220px;">
                  <label for="inroom-plu-select" style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
                    Menu Item (Live PostgreSQL PLU Pricing)
                  </label>
                  <select
                    id="inroom-plu-select"
                    name="pluId"
                    data-testid="inroom-plu-select"
                    style="width:100%;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  >
                    {inRoomMenuItems.length === 0 ? (
                      <option value="">No Active Menu PLUs Available</option>
                    ) : (
                      inRoomMenuItems.map((item) => (
                        <option key={item.pluId} value={item.pluId} data-price-try={item.salePriceTry}>
                          {item.itemName} ({item.pluCode}) — {item.salePriceTry} TRY [{item.kdsStationCode}]
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div style="width:90px;">
                  <label for="inroom-qty-input" style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
                    Qty
                  </label>
                  <input
                    id="inroom-qty-input"
                    name="quantity"
                    type="number"
                    min="1"
                    max="20"
                    value="1"
                    data-testid="inroom-qty-input"
                    style="width:100%;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  />
                </div>
                <div style="flex:1;min-width:180px;">
                  <label for="inroom-allergy-notes" style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
                    Dietary / Delivery Notes
                  </label>
                  <input
                    id="inroom-allergy-notes"
                    name="notes"
                    type="text"
                    placeholder="No nuts, deliver to suite..."
                    data-testid="inroom-allergy-notes"
                    style="width:100%;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  />
                </div>
                <button
                  type="button"
                  data-testid="inroom-order-submit-btn"
                  data-action="superapp-inroom-order"
                  data-reservation-id={effectiveReservationId}
                  class="btn btn-primary"
                >
                  Place In-Room Order
                </button>
              </form>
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
                <div class="checkout-token-row" style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin:0.5rem 0;">
                  <select
                    id="express-checkout-payment-method"
                    data-testid="express-checkout-payment-method"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                  >
                    <option value="3DS_CREDIT_CARD">3D-Secure Credit Card</option>
                    <option value="SAVED_VCC_TOKEN">Saved Card on File</option>
                    <option value="APPLE_GOOGLE_PAY">Apple Pay / Google Pay</option>
                    <option value="EFT_IBAN_REF">Bank Transfer / IBAN</option>
                  </select>
                  <select
                    id="express-checkout-saved-token"
                    name="savedCardToken"
                    data-testid="express-checkout-saved-token"
                    style="padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);min-width:190px;"
                  >
                    {savedCardTokens.length === 0 ? (
                      <option value="">No Saved Card Token on File</option>
                    ) : (
                      savedCardTokens.map((tok) => (
                        <option key={tok.tokenRef} value={tok.tokenRef}>
                          {tok.label}
                        </option>
                      ))
                    )}
                  </select>
                  <input
                    id="express-checkout-card-pan"
                    name="cardPan"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    data-testid="express-checkout-card-pan"
                    value=""
                    placeholder="Card Number (PCI Vault Tokenized)"
                    style="flex:1.4;min-width:190px;padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <input
                    id="express-checkout-card-expiry"
                    name="cardExpiry"
                    type="text"
                    autoComplete="cc-exp"
                    data-testid="express-checkout-card-expiry"
                    value=""
                    placeholder="MM/YY"
                    style="width:76px;padding:0.45rem 0.55rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <input
                    id="express-checkout-card-cvv"
                    name="cardCvv"
                    type="password"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    data-testid="express-checkout-card-cvv"
                    value=""
                    placeholder="CVV"
                    style="width:68px;padding:0.45rem 0.55rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <input
                    id="express-checkout-iban-ref"
                    name="ibanReference"
                    type="text"
                    data-testid="express-checkout-iban-ref"
                    value=""
                    placeholder="IBAN / EFT Reference (for Bank Transfer)"
                    style="flex:1;min-width:190px;padding:0.45rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                  />
                  <input
                    id="express-checkout-payment-token"
                    name="paymentToken"
                    type="hidden"
                    data-testid="express-checkout-payment-token"
                    value=""
                  />
                </div>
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

        {/* 5. APP-06..08: Devremülk Co-Owner Portal (hidden when promoted RCI / Assembly dedicated route is active) */}
        {sessionRole !== 'guest' && !isRciExchangeView && !isGeneralAssemblyView && (showAll || activeTab === 'OWNER_PORTAL') && (
          <section data-testid="app-06-owner-portal" class="superapp-card owner-portal-card">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">CO-OWNER DEED &amp; FINANCIAL STATEMENT</span>
                <h3>Devremülk Co-Owner Portal &amp; Statutory Tapu Governance</h3>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                {ownerDeeds.length > 0 && (
                  <select
                    id="owner-contract-filter-select"
                    data-testid="owner-contract-filter-select"
                    data-action="superapp-contract-filter"
                    style="padding:0.4rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.82rem;font-family:var(--font-mono);"
                  >
                    <option value="" selected={!selectedContractId}>All Deeds ({ownerDeeds.length})</option>
                    {ownerDeeds.map((deed) => (
                      <option
                        key={`filter-${deed.contractId}`}
                        value={deed.contractId}
                        selected={selectedContractId === deed.contractId || selectedContractId === deed.contractNo}
                      >
                        {deed.contractNo} · {deed.unitNumber} ({deed.periodCode})
                      </option>
                    ))}
                  </select>
                )}
                <span class="badge badge-gold">Law 634 · KMK Governance</span>
              </div>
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
                    ✓ Verified Deeded Period (&gt;= 15 Days)
                  </div>
                  {ownerDeeds.length > 0 && (
                    <div
                      data-testid="owner-deeds-list"
                      style="margin-top:0.75rem;display:flex;flex-direction:column;gap:0.45rem;"
                    >
                      <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em;">
                        Registered Deeds ({ownerDeeds.length})
                      </div>
                      {ownerDeeds.map((deed) => (
                        <div
                          key={deed.contractId}
                          data-testid={`owner-deed-item-${deed.contractNo}`}
                          data-contract-id={deed.contractId}
                          style="padding:0.5rem 0.65rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);font-size:0.82rem;display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.35rem;"
                        >
                          <span class="font-mono font-bold">{deed.contractNo}</span>
                          <span>{deed.unitNumber} · {deed.periodCode} (Week {deed.weekNumber})</span>
                          <span class="font-mono">{deed.arsaPayi} · {deed.periodNights}N</span>
                          <span class="badge badge-verified">{deed.tapuStatus}</span>
                        </div>
                      ))}
                    </div>
                  )}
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
                      <div class="aidat-progress-fill" style={`width: ${Number(aidatLedger.annualDuesDueTry || 0) > 0 ? Math.min(100, Math.round((Number(aidatLedger.paidDuesTry || 0) / Number(aidatLedger.annualDuesDueTry || 1)) * 100)) : 0}%;`} />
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

                  {/* Direct Aidat Payment Form (/api/superapp/pay-aidat -> FIFO Interest-First + Balanced GL) */}
                  <form
                    data-testid="owner-pay-aidat-form"
                    class="owner-inline-form"
                    style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin:0.75rem 0 0.5rem;"
                  >
                    {ownerDeeds.length > 0 && (
                      <select
                        id="owner-pay-aidat-contract"
                        name="contractId"
                        data-testid="owner-pay-aidat-contract"
                        style="padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);min-width:190px;"
                      >
                        {ownerDeeds.map((deed) => (
                          <option key={`pay-aidat-${deed.contractId}`} value={deed.contractId}>
                            {deed.contractNo} · {deed.unitNumber} ({deed.periodCode})
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      id="owner-pay-aidat-amount"
                      name="amountTry"
                      type="text"
                      inputMode="decimal"
                      data-testid="owner-pay-aidat-amount"
                      value={aidatLedger.remainingBalanceTry}
                      placeholder="Amount (TRY)"
                      style="width:110px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <select
                      id="owner-pay-aidat-method"
                      name="paymentMethod"
                      data-testid="owner-pay-aidat-method"
                      style="padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                    >
                      <option value="CARD_3DS">3D-Secure Card (PCI Vault)</option>
                      <option value="SAVED_VCC_TOKEN">Saved Card on File</option>
                      <option value="EFT_IBAN">Bank Transfer / EFT IBAN</option>
                    </select>
                    <select
                      id="owner-pay-aidat-saved-token"
                      name="savedCardToken"
                      data-testid="owner-pay-aidat-saved-token"
                      style="padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);min-width:165px;"
                    >
                      {savedCardTokens.length === 0 ? (
                        <option value="">Saved Card (None)</option>
                      ) : (
                        savedCardTokens.map((tok) => (
                          <option key={`aidat-${tok.tokenRef}`} value={tok.tokenRef}>
                            {tok.label}
                          </option>
                        ))
                      )}
                    </select>
                    <input
                      id="owner-pay-aidat-card-pan"
                      name="cardPan"
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      data-testid="owner-pay-aidat-card-pan"
                      value=""
                      placeholder="Card Number (PCI Vault Tokenized)"
                      style="flex:1.2;min-width:170px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <input
                      id="owner-pay-aidat-card-expiry"
                      name="cardExpiry"
                      type="text"
                      autoComplete="cc-exp"
                      data-testid="owner-pay-aidat-card-expiry"
                      value=""
                      placeholder="MM/YY"
                      style="width:74px;padding:0.45rem 0.55rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <input
                      id="owner-pay-aidat-card-cvv"
                      name="cardCvv"
                      type="password"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      data-testid="owner-pay-aidat-card-cvv"
                      value=""
                      placeholder="CVV"
                      style="width:66px;padding:0.45rem 0.55rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <input
                      id="owner-pay-aidat-ref"
                      name="paymentRef"
                      type="text"
                      data-testid="owner-pay-aidat-ref"
                      value=""
                      placeholder="EFT / IBAN Reference (or Vault Token)"
                      style="flex:1;min-width:150px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <button
                      type="button"
                      data-testid="owner-pay-aidat-submit"
                      data-action="superapp-pay-aidat"
                      data-owner-id={effectiveOwnerId}
                      data-contract-id={ownerDeeds[0]?.contractId ?? ''}
                      class="btn btn-owner-action"
                    >
                      Pay Aidat Direct (FIFO)
                    </button>
                  </form>
                  <div
                    data-testid="aidat-payment-status"
                    style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:0.5rem;"
                  />

                  <form
                    data-testid="owner-mahsup-form"
                    class="owner-inline-form"
                    style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin:0.35rem 0 0;"
                  >
                    {ownerDeeds.length > 0 && (
                      <select
                        id="owner-mahsup-contract"
                        name="contractId"
                        data-testid="owner-mahsup-contract"
                        style="padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);min-width:190px;"
                      >
                        {ownerDeeds.map((deed) => (
                          <option key={`mahsup-${deed.contractId}`} value={deed.contractId}>
                            {deed.contractNo} · {deed.unitNumber} ({deed.periodCode})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      data-action="superapp-aidat-mahsup"
                      data-owner-id={effectiveOwnerId}
                      data-contract-id={ownerDeeds[0]?.contractId ?? ''}
                      data-gross-try={effectiveOwnerGrossShareTry}
                      data-aidat-try={aidatLedger.remainingBalanceTry}
                      class="btn btn-owner-action"
                    >
                      Offset Aidat via Rental Pool (Mahsup)
                    </button>
                  </form>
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
                    <span class="label">2. Operator Management Share:</span>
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
                      {rentalPayout.netPayoutTry} TRY ({humanizeEnum(rentalPayout.settlementStatus)})
                    </span>
                  </div>

                  <div class="key-badges-row">
                    <button
                      type="button"
                      data-action="superapp-aidat-mahsup"
                      data-owner-id={effectiveOwnerId}
                      data-contract-id={ownerDeeds[0]?.contractId ?? ''}
                      data-gross-try={effectiveOwnerGrossShareTry}
                      data-aidat-try={aidatLedger.annualDuesDueTry}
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

              {/* Card 5: General Assembly Arsa Payı & Proxy Voting Card (/api/superapp/assembly-vote) */}
              <div class="owner-grid-panel assembly-vote-card" data-testid="owner-portal-assembly-vote-card">
                <div class="panel-header-row">
                  <span class="tkgm-crest">LAW 634 KMK ART. 31 · GENERAL ASSEMBLY</span>
                  <span class="badge badge-gold">1/3 Share &amp; 5% Proxy Cap</span>
                </div>
                <h4>General Assembly Arsa Payı &amp; Proxy Voting</h4>
                <form
                  data-testid="owner-assembly-vote-form"
                  class="owner-inline-form"
                  style="display:flex;flex-direction:column;gap:0.5rem;margin-top:0.5rem;"
                >
                  <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                    <input
                      name="resolutionId"
                      type="text"
                      data-testid="owner-assembly-resolution-id"
                      value={agendaItems[0]?.agendaCode ?? 'GA-2026-RES-01'}
                      placeholder="Resolution / Agenda Code"
                      style="flex:1;min-width:140px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                    <select
                      name="vote"
                      data-testid="owner-assembly-vote-choice"
                      style="padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                    >
                      <option value="KABUL">KABUL (Approve)</option>
                      <option value="RED">RED (Reject)</option>
                      <option value="CEKIMSER">ÇEKİMSER (Abstain)</option>
                    </select>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                    <select
                      name="agendaType"
                      data-testid="owner-assembly-agenda-type"
                      style="flex:1;min-width:140px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;"
                    >
                      <option value="STANDARD">Standard Resolution</option>
                      <option value="BOARD_DISCHARGE_IBRA">Board Discharge (İbra)</option>
                      <option value="MANAGER_AUDIT_DISPUTE">Manager Audit Dispute</option>
                    </select>
                    <input
                      name="proxyRepresentativeId"
                      type="text"
                      data-testid="owner-assembly-proxy-id"
                      value=""
                      placeholder="Proxy Holder Profile ID (Optional)"
                      style="flex:1;min-width:160px;padding:0.45rem 0.6rem;border-radius:6px;border:1px solid var(--border-subtle);background:var(--surface-2);color:var(--text-primary);font-size:0.85rem;font-family:var(--font-mono);"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="owner-assembly-vote-submit"
                    data-action="superapp-assembly-vote"
                    data-owner-id={effectiveOwnerId}
                    data-arsa-payi={tapuSummary.arsaPayi}
                    class="btn btn-owner-action"
                  >
                    Submit KMK Art. 31 Vote
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {/* 6. Live Statutory Ledgers & Quick-Action Governance Cards (strictly scoped to Overview / Owner Portal) */}
        {sessionRole !== 'guest' && !isRciExchangeView && !isGeneralAssemblyView && (activeTab === 'ALL' || activeTab === 'OWNER_PORTAL') && (
        <section
          data-testid="superapp-live-telemetry-section"
          class="superapp-card live-records-card"
        >
          <div data-testid="superapp-live-domain-records">
            <div class="card-header">
              <div>
                <span class="section-eyebrow">STATUTORY OWNERSHIP &amp; CREDENTIAL REGISTRY</span>
                <h3>Active Stay Credentials, Tapu Deeds &amp; Governance Statements</h3>
              </div>
              <span class="atelier-pill atelier-pill--neutral" data-testid="superapp-live-revision">
                Updated Statement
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
                        <span class="status-pill status-checked-in">{humanizeEnum(ci.status)}</span>
                      </div>
                      <div class="deed-card-meta">
                        <span class="font-mono">Unit: {ci.unitNumber}</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span class="font-mono text-xs">Res: {formatDisplayRef(ci.reservationId, 'PNR')}</span>
                        <span class="meta-sep" aria-hidden="true"> · </span>
                        <span
                          class="font-mono badge-token"
                          data-testid={`live-ble-token-${ci.reservationId}`}
                        >
                          Key: {ci.bleKeyTokenId ?? 'Front Desk Key Encoding Pending'}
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
