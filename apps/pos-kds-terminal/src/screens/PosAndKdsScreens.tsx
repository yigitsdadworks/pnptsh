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
// 0. Live In-Memory POS & KDS State Store
// ============================================================================

export type PosCheckStatus = 'OPEN' | 'FIRED' | 'SETTLED_ROOM_CHARGE' | 'SETTLED_OKC_FISCAL';
export type KdsTicketStatus = 'HOLD' | 'FIRED' | 'PLATED' | 'BUMPED';

export interface LivePosCheckItem {
  readonly lineId: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly grossTry: string;
  readonly kdvPercent: number;
}

export interface LivePosCheck {
  checkId: string;
  tableCode: string;
  outletCode: string;
  sellerVkn: string;
  covers: number;
  status: PosCheckStatus;
  totalTryFormatted: string;
  items: LivePosCheckItem[];
}

export interface LiveKdsTicketItem {
  readonly itemId: string;
  readonly name: string;
  readonly quantity: number;
  readonly courseIndex?: number;
}

export interface LiveKdsTicket {
  ticketId: string;
  checkId: string;
  tableCode: string;
  courseNumber: number;
  station: string;
  status: KdsTicketStatus;
  items: LiveKdsTicketItem[];
}

export interface LivePosKdsStore {
  openChecks: LivePosCheck[];
  kdsTickets: LiveKdsTicket[];
  revision: number;
}

function createInitialPosKdsStore(): LivePosKdsStore {
  return {
    revision: 1,
    openChecks: [
      {
        checkId: 'CHK-101',
        tableCode: 'Table 14 (Terrace)',
        outletCode: 'OUTLET_FNB_BAR_01',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        covers: 4,
        status: 'OPEN',
        totalTryFormatted: '900.00 TRY',
        items: [
          {
            lineId: 'L-1',
            name: 'Kıymalı Narven Pidesi',
            quantity: 1,
            unitPriceTry: '250.00',
            grossTry: '250.00 TRY',
            kdvPercent: 10,
          },
          {
            lineId: 'L-2',
            name: 'Yeni Rakı 35cl',
            quantity: 1,
            unitPriceTry: '650.00',
            grossTry: '650.00 TRY',
            kdvPercent: 20,
          },
        ],
      },
      {
        checkId: 'CHK-102',
        tableCode: 'Table 08 (Garden)',
        outletCode: 'OUTLET_FNB_BAR_01',
        sellerVkn: 'VKN_HOTEL_OPCO_01',
        covers: 2,
        status: 'FIRED',
        totalTryFormatted: '500.00 TRY',
        items: [
          {
            lineId: 'L-3',
            name: 'Kıymalı Narven Pidesi',
            quantity: 2,
            unitPriceTry: '250.00',
            grossTry: '500.00 TRY',
            kdvPercent: 10,
          },
        ],
      },
    ],
    kdsTickets: [
      {
        ticketId: 'TKT-101',
        checkId: 'CHK-102',
        tableCode: 'Table 08 (Garden)',
        courseNumber: 1,
        station: 'KDS-HOT-LINE',
        status: 'FIRED',
        items: [
          {
            itemId: 'ITM-1',
            name: 'Kıymalı Narven Pidesi',
            quantity: 2,
            courseIndex: 1,
          },
        ],
      },
      {
        ticketId: 'TKT-102',
        checkId: 'CHK-101',
        tableCode: 'Table 14 (Terrace)',
        courseNumber: 2,
        station: 'KDS-HOT-LINE',
        status: 'HOLD',
        items: [
          {
            itemId: 'ITM-2',
            name: 'Kuzu İncik (Lamb Shank)',
            quantity: 2,
            courseIndex: 2,
          },
        ],
      },
    ],
  };
}

const posKdsStoresByTenant = new Map<string, LivePosKdsStore>();

export function getLivePosKdsStore(tenantId: string = 'default'): LivePosKdsStore {
  let store = posKdsStoresByTenant.get(tenantId);
  if (!store) {
    store = createInitialPosKdsStore();
    posKdsStoresByTenant.set(tenantId, store);
  }
  return store;
}

export function resetLivePosKdsStore(tenantId: string = 'default'): LivePosKdsStore {
  const fresh = createInitialPosKdsStore();
  posKdsStoresByTenant.set(tenantId, fresh);
  return fresh;
}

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
  readonly liveState?: unknown;
  readonly tenantId?: string;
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
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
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

      {/* Live Telemetry & Active Checks Section */}
      <section data-testid="pos-terminal-live-checks" class="pos-live-checks-section">
        <div class="pos-live-checks-header">
          <h4>Live Active Checks &amp; Telemetry (Revision: {liveStore.revision})</h4>
          <span class="badge badge-checks-count font-mono">{liveStore.openChecks.length} checks active</span>
        </div>
        <div class="pos-live-checks-grid">
          {liveStore.openChecks.map((chk) => (
            <div
              key={chk.checkId}
              class={`pos-live-check-card status-${chk.status.toLowerCase()}`}
              data-testid={`live-check-${chk.checkId}`}
            >
              <div class="chk-hdr">
                <span class="chk-id font-mono font-bold">{chk.checkId}</span>
                <span class="chk-table">{chk.tableCode}</span>
                <span class="chk-outlet font-mono">[{chk.outletCode}]</span>
                <span class={`badge chk-status-badge status-${chk.status.toLowerCase()}`}>{chk.status}</span>
              </div>
              <div class="chk-meta">
                <span class="chk-covers">{chk.covers} Covers</span>
                <span class="chk-vkn font-mono">VKN: {chk.sellerVkn}</span>
                <span class="chk-total font-mono font-bold">{chk.totalTryFormatted}</span>
              </div>
              <div class="chk-items-preview">
                {chk.items.map((it) => (
                  <span key={it.lineId} class="chk-item-pill">
                    {it.quantity}x {it.name} ({it.grossTry})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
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
  readonly liveState?: unknown;
  readonly tenantId?: string;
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
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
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

      {/* Live KDS Expediter Queue & Kitchen Tickets Section */}
      <section data-testid="kds-screen-live-tickets" class="kds-live-tickets-section">
        <div class="kds-live-tickets-header">
          <h4>Live KDS Tickets &amp; Expediter Telemetry (Revision: {liveStore.revision})</h4>
          <span class="badge badge-tickets-count font-mono">{liveStore.kdsTickets.length} tickets on board</span>
        </div>
        <div class="kds-live-tickets-grid">
          {liveStore.kdsTickets.map((tkt) => (
            <div
              key={tkt.ticketId}
              class={`kds-live-ticket-card status-${tkt.status.toLowerCase()}`}
              data-testid={`live-ticket-${tkt.ticketId}`}
            >
              <div class="tkt-hdr">
                <span class="tkt-id font-mono font-bold">#{tkt.ticketId}</span>
                <span class="tkt-chk font-mono">Check: {tkt.checkId}</span>
                <span class="tkt-tbl">{tkt.tableCode}</span>
                <span class="tkt-station font-mono">Station: {tkt.station}</span>
                <span class="badge tkt-course-badge">Course #{tkt.courseNumber}</span>
                <span class={`badge tkt-status-badge status-${tkt.status.toLowerCase()}`}>{tkt.status}</span>
              </div>
              <div class="tkt-items-preview">
                {tkt.items.map((it, idx) => (
                  <span key={it.itemId || `it-${idx}`} class="tkt-item-pill">
                    {it.quantity}x {it.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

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
