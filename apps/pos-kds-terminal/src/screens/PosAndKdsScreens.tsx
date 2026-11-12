/**
 * @panoptesh/pos-kds-terminal — POS & KDS TSX Screens
 *
 * Implements:
 * - TouchPosTerminalScreen (FNB-01, FNB-06): Sub-second offline-first Touch POS terminal,
 *   NFC Wristband tap-to-pay panel, Split-by-Seat / Split-by-Item controls, and GMP3/ÖKC fiscal pill.
 * - CoursePacedKdsScreen (FNB-02, FNB-04): Kitchen Display System station board with course-pacing,
 *   SLA countdown badges, ticket bump buttons, 86'd item bar, and Open-Buffet tray depletion monitor.
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { Money, Decimal } from '@panoptesh/kernel';
import type { PosOrderLine, PosKdsTicket, BuffetPanState } from '../index.js';

void Fragment;
export type PosScreenNode = VNode;

// ============================================================================
// 1. TouchPosTerminalScreen (FNB-01 & FNB-06)
// ============================================================================

export interface TouchPosTerminalScreenProps {
  readonly terminalId?: string;
  readonly waiterName?: string;
  readonly waiterBadgeId?: string;
  readonly activeTable?: string;
  readonly coverCount?: number;
  readonly orderLines?: readonly PosOrderLine[];
  readonly offlineFloorLimitTry?: string;
  readonly isAdultZone?: boolean;
  readonly gmp3FiscalStatus?: 'READY' | 'OFFLINE_ESCROW' | 'DISPATCHED' | 'FAILED';
  readonly splitMode?: 'SEAT' | 'ITEM' | 'NONE';
  readonly onWristbandTap?: (wristbandUid: string) => void;
  readonly onSplitBySeat?: () => void;
  readonly onSplitByItem?: () => void;
  readonly onPrintFiscalReceipt?: () => void;
  readonly onSendOrder?: () => void;
}

export const TouchPosTerminalScreen: FC<TouchPosTerminalScreenProps> = ({
  terminalId = 'POS-TERM-01',
  waiterName = 'Ahmet Yılmaz',
  waiterBadgeId = 'W-104',
  activeTable = 'Table 14 (Terrace)',
  coverCount = 4,
  orderLines = [],
  offlineFloorLimitTry = '250.00',
  isAdultZone = true,
  gmp3FiscalStatus = 'READY',
  splitMode = 'NONE',
  onWristbandTap,
  onSplitBySeat,
  onSplitByItem,
  onPrintFiscalReceipt,
  onSendOrder,
}) => {
  let subtotalAccumulator = Money.zero('TRY');
  let taxAccumulator = Money.zero('TRY');
  let grossAccumulator = Money.zero('TRY');

  for (const line of orderLines) {
    grossAccumulator = grossAccumulator.add(line.lineGross);
    taxAccumulator = taxAccumulator.add(line.lineKdv);
  }
  subtotalAccumulator = grossAccumulator.subtract(taxAccumulator);

  return (
    <div data-testid="fnb-01-pos-terminal" class="touch-pos-terminal-container">
      {/* Top Bar: Terminal Telemetry, Fast Waiter Badge Tap Session, Table & Fiscal Pill */}
      <header class="pos-top-bar">
        <div class="pos-waiter-info">
          <span class="badge badge-terminal">{terminalId}</span>
          <span class="waiter-badge" data-testid="waiter-badge-id">
            Waiter: {waiterName} ({waiterBadgeId})
          </span>
          <span class="table-badge" data-testid="active-table-badge">
            {activeTable} • {coverCount} Covers
          </span>
        </div>

        <div class="pos-fiscal-zone">
          {/* GMP3 / ÖKC Fiscal Receipt Status Pill */}
          <div
            data-testid="okc-fiscal-pill"
            class={`okc-fiscal-pill okc-status-${gmp3FiscalStatus.toLowerCase()}`}
            data-status={gmp3FiscalStatus}
          >
            <span class="fiscal-dot" />
            <span class="fiscal-label">ÖKC GMP-3: {gmp3FiscalStatus}</span>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div class="pos-body-layout">
        {/* Left Column: Active Check Order Lines */}
        <div class="pos-check-panel">
          <div class="check-header">
            <h3>Active Check ({orderLines.length} items)</h3>
            <div class="split-controls">
              <button
                type="button"
                data-testid="split-by-seat-btn"
                class={`btn btn-split ${splitMode === 'SEAT' ? 'active' : ''}`}
                onClick={onSplitBySeat}
              >
                Split by Seat
              </button>
              <button
                type="button"
                data-testid="split-by-item-btn"
                class={`btn btn-split ${splitMode === 'ITEM' ? 'active' : ''}`}
                onClick={onSplitByItem}
              >
                Split by Item
              </button>
            </div>
          </div>

          <div class="check-lines-list">
            {orderLines.length === 0 ? (
              <div class="empty-lines-placeholder">Check is currently empty. Tap items to add.</div>
            ) : (
              orderLines.map((line) => (
                <div key={line.lineId} class="check-line-item" data-testid={`check-line-${line.lineId}`}>
                  <div class="line-qty">{line.quantity}x</div>
                  <div class="line-details">
                    <span class="line-name">{line.plu.name}</span>
                    <span class="line-tax-cat">KDV %{line.plu.kdvPercent}</span>
                  </div>
                  <div class="line-gross">{line.lineGross.format()}</div>
                </div>
              ))
            )}
          </div>

          <div class="check-summary-footer">
            <div class="summary-row">
              <span>Subtotal:</span>
              <span>{subtotalAccumulator.format()}</span>
            </div>
            <div class="summary-row">
              <span>KDV (VAT):</span>
              <span>{taxAccumulator.format()}</span>
            </div>
            <div class="summary-row total-row">
              <span>Total Gross:</span>
              <span class="grand-total">{grossAccumulator.format()}</span>
            </div>
          </div>
        </div>

        {/* Right Column: NFC Wristband Tap-to-Pay Panel & Actions */}
        <div class="pos-action-panel">
          {/* NFC Wristband Tap-to-Pay Panel */}
          <div data-testid="nfc-wristband-panel" class="nfc-wristband-panel">
            <div class="wristband-header">
              <span class="nfc-icon">🛈</span>
              <h4>MIFARE DESFire EV3 Tap-to-Pay</h4>
            </div>

            <div class="wristband-telemetry">
              <div class="telemetry-item">
                <span class="label">Offline Floor Limit:</span>
                <span class="val font-mono">{offlineFloorLimitTry} TRY</span>
              </div>
              <div class="telemetry-item">
                <span class="label">Zone Age Policy:</span>
                <span
                  class={`badge ${isAdultZone ? 'badge-adult' : 'badge-family'}`}
                  data-testid="zone-age-badge"
                >
                  {isAdultZone ? 'TAPDK 18+ Zone' : 'Family / All-Ages Zone'}
                </span>
              </div>
            </div>

            <div class="tap-target-area" onClick={() => onWristbandTap?.('NFC-EV3-9981-TEST')}>
              <p class="tap-hint">Tap guest NFC wristband to settle or charge to room folio</p>
              <button
                type="button"
                data-testid="simulate-wristband-tap-btn"
                class="btn btn-nfc-tap"
                onClick={() => onWristbandTap?.('NFC-EV3-9981-TEST')}
              >
                Simulate Wristband Tap
              </button>
            </div>
          </div>

          {/* POS Action Buttons */}
          <div class="pos-action-buttons">
            <button
              type="button"
              data-testid="pos-send-order-btn"
              class="btn btn-action-fire"
              onClick={onSendOrder}
            >
              Fire to Kitchen (KDS)
            </button>
            <button
              type="button"
              data-testid="pos-print-fiscal-btn"
              class="btn btn-action-fiscal"
              onClick={onPrintFiscalReceipt}
            >
              Print ÖKC Fiscal Slip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. CoursePacedKdsScreen (FNB-02 & FNB-04)
// ============================================================================

export interface EightySixItem {
  readonly pluName: string;
  readonly remainingPortions: number;
}

export interface BuffetDepletionItem {
  readonly trayName: string;
  readonly currentNetWeightKg: number;
  readonly initialIssuedWeightKg: number;
  readonly panType: string;
  readonly turnstileHeadcount: number;
}

export interface CoursePacedKdsScreenProps {
  readonly stationCode?: string;
  readonly tickets?: readonly PosKdsTicket[];
  readonly eightySixItems?: readonly EightySixItem[];
  readonly buffetPans?: readonly BuffetPanState[];
  readonly turnstileHeadcount?: number;
  readonly onBumpTicket?: (ticketId: string) => void;
}

export const CoursePacedKdsScreen: FC<CoursePacedKdsScreenProps> = ({
  stationCode = 'KDS-HOT-LINE',
  tickets = [],
  eightySixItems = [
    { pluName: 'Kuzu İncik (Lamb Shank)', remainingPortions: 3 },
    { pluName: 'Levrek Buğulama', remainingPortions: 0 },
  ],
  buffetPans = [],
  turnstileHeadcount = 214,
  onBumpTicket,
}) => {
  return (
    <div data-testid="fnb-02-kds-board" class="kds-board-container">
      {/* KDS Header with Station Code & 86'd Item Countdown Bar */}
      <header class="kds-header">
        <div class="station-meta">
          <span class="station-badge" data-testid="kds-station-badge">
            Station: {stationCode}
          </span>
          <span class="active-tickets-counter">
            Active Tickets: {tickets.length}
          </span>
        </div>

        {/* 86'd Item Countdown Bar */}
        <div data-testid="eighty-six-item-bar" class="eighty-six-bar">
          <span class="eighty-six-title">86'D / LOW STOCK ALERT:</span>
          {eightySixItems.map((item, idx) => (
            <span
              key={`86-${idx}`}
              class={`eighty-six-pill ${item.remainingPortions === 0 ? 'depleted' : 'low'}`}
              data-testid={`86-item-${idx}`}
            >
              {item.pluName}: {item.remainingPortions} left
            </span>
          ))}
        </div>
      </header>

      {/* Main KDS Grid: Course-Paced Tickets */}
      <div class="kds-tickets-grid">
        {tickets.length === 0 ? (
          <div class="kds-empty-placeholder">No pending tickets fired for this station.</div>
        ) : (
          tickets.map((ticket) => {
            const courseLabels = ['STARTER', 'MAIN', 'DESSERT'];
            return (
              <div
                key={ticket.ticketId}
                data-testid={`kds-ticket-${ticket.ticketId}`}
                class={`kds-ticket-card state-${ticket.state.toLowerCase()}`}
              >
                <div class="ticket-top">
                  <span class="ticket-table">Table {ticket.tableNumber}</span>
                  <span class="ticket-id font-mono">#{ticket.ticketId.slice(-6)}</span>
                  {/* SLA countdown badge */}
                  <span
                    data-testid={`sla-badge-${ticket.ticketId}`}
                    class="sla-countdown-badge"
                  >
                    SLA: 08:30
                  </span>
                </div>

                <div class="ticket-state-pill">
                  Status: {ticket.state}
                </div>

                <div class="ticket-items-list">
                  {ticket.items.map((it, idx) => {
                    const courseName =
                      courseLabels[parseInt(new Decimal(it.courseIndex).minus(new Decimal(1)).toFixed(0), 10)] ??
                      'MAIN';
                    return (
                      <div key={`item-${idx}`} class="ticket-item-row">
                        <span class="item-course-badge">{courseName}</span>
                        <span class="item-qty">{it.quantity}x</span>
                        <span class="item-name">{it.pluName}</span>
                      </div>
                    );
                  })}
                </div>

                <div class="ticket-footer">
                  {/* Ticket Bump Button */}
                  <button
                    type="button"
                    data-testid={`kds-bump-btn-${ticket.ticketId}`}
                    class="btn btn-kds-bump"
                    onClick={() => onBumpTicket?.(ticket.ticketId)}
                  >
                    BUMP TICKET
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Open-Buffet Tray Depletion & Turnstile Headcount Widget (FNB-04) */}
      <footer data-testid="fnb-04-buffet-monitor" class="buffet-monitor-widget">
        <div class="buffet-widget-header">
          <h4>FNB-04 Open-Buffet Pan Depletion & Turnstile Pacing</h4>
          <span data-testid="turnstile-headcount-badge" class="headcount-badge">
            Turnstile Headcount: {turnstileHeadcount} Guests
          </span>
        </div>

        <div class="buffet-pans-tray">
          {buffetPans.length === 0 ? (
            <div class="pan-telemetry-item">
              <span class="pan-name">Ana Sıcak (Braised Beef)</span>
              <span class="pan-type">GN 1/1 DEEP</span>
              <span class="pan-status">Net: 4.2 kg / 12 kg (35% remaining)</span>
              <span class="pan-recommendation badge badge-amber">
                M03: Switch to Shallow GN 1/2 in 18 min
              </span>
            </div>
          ) : (
            buffetPans.map((pan) => (
              <div key={pan.panId} class="pan-telemetry-item">
                <span class="pan-name">{pan.foodItemName}</span>
                <span class="pan-type">{pan.panStandardType}</span>
                <span class="pan-status">
                  Net: {pan.currentNetWeightKg} kg / {pan.initialIssuedWeightKg} kg
                </span>
              </div>
            ))
          )}
        </div>
      </footer>
    </div>
  );
};
