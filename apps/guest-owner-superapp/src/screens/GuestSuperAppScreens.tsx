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
  onUnlockKaleKilit,
  onBookBathSlot,
  onExpressCheckout,
}) => {
  const showAll = activeTab === 'ALL';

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
    </div>
  );
};
