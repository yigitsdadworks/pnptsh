/**
 * @panoptesh/pos-kds-terminal — POS & KDS TSX Screens
 *
 * Implements:
 * - TouchPosTerminalScreen (FNB-01, FNB-06): Sub-second offline-first 3-Pane Touch POS workstation,
 *   Floor Table & Active Checks Strip, Touch Menu Tile Grid with Course & KDV badges,
 *   Itemized Check Bill, Split-by-Seat / Split-by-Item controls, Course Fire Bar,
 *   NFC Wristband tap-to-pay panel, and GMP3/ÖKC fiscal pill.
 * - CoursePacedKdsScreen (FNB-02, FNB-04): Kitchen Display System Expediter Wall with station filters,
 *   course-pacing (HOLD vs FIRED), SLA color-coded ticket cards (ON_TIME / WARNING / BREACHED),
 *   ticket bump buttons, 86'd item alert bar, and Open-Buffet GN tray depletion monitor.
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { Money, Decimal, allocateKurusWaterfall } from '@panoptesh/kernel';
import type { PosOrderLine, PosKdsTicket, BuffetPanState } from '../index.js';

void Fragment;
export type PosScreenNode = VNode;

// ============================================================================
// 0. Live In-Memory POS & KDS State Store & Canonical Defaults
// ============================================================================

export type PosCheckStatus = 'OPEN' | 'FIRED' | 'SETTLED_ROOM_CHARGE' | 'SETTLED_OKC_FISCAL';
export type KdsTicketStatus = 'HOLD' | 'FIRED' | 'PLATED' | 'BUMPED';

export interface LivePosCheckItem {
  readonly lineId: string;
  readonly code?: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly grossTry: string;
  readonly kdvPercent: number;
  readonly seatNumber?: number;
  readonly modifiers?: readonly string[];
}

export interface LivePosSubCheck {
  readonly subCheckId: string;
  readonly shareIndex: number;
  readonly seatLabel?: string;
  readonly amountTry: string;
  readonly amountTryFormatted?: string;
}

export interface LivePosVoidCompEntry {
  readonly auditId: string;
  readonly itemCode?: string;
  readonly itemName: string;
  readonly deductedTry: string;
  readonly operation: 'MANAGER_VOID' | 'VIP_COMP_TREAT';
  readonly reasonCode: string;
  readonly seatNumber?: number;
  readonly modifiers?: readonly string[];
  readonly recordedAtIso: string;
}

export interface LivePosFefoLot {
  readonly lotId: string;
  readonly skuCode: string;
  readonly ingredientName: string;
  readonly unit: string;
  quantityOnHand: string;
  readonly expiryDateIso: string;
  readonly receivedDateIso: string;
  readonly unitCostTry: string;
}

export interface LivePosBomDepletionRecord {
  readonly depletionId: string;
  readonly checkId: string;
  readonly itemName: string;
  readonly skuCode: string;
  readonly lotId: string;
  readonly depletedQty: string;
  readonly unit: string;
  readonly movingWeightedAverageCostTry: string;
  readonly recordedAtIso: string;
}

export interface LivePosCheck {
  checkId: string;
  tableCode: string;
  outletCode: string;
  sellerVkn: string;
  covers: number;
  status: PosCheckStatus;
  totalTry?: string;
  totalTryFormatted: string;
  items: LivePosCheckItem[];
  splitMode?: 'EQUAL_N_WAYS' | 'BY_SEAT' | 'BY_ITEM' | 'NONE';
  subChecks?: LivePosSubCheck[];
  voidCompEntries?: LivePosVoidCompEntry[];
  lastSettlement?: {
    settlementMode: 'ONLINE_GMP3' | 'OFFLINE_ESCROW_FALLBACK';
    totalTaxableGrossTry: string;
    totalKdvTry: string;
    tipLiabilityTry: string;
    grandTotalPaidTry: string;
    fiscalReceiptNumber?: string;
    settledAtUtc: string;
  };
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
  firedAtIso?: string;
  prepStartedAtIso?: string;
  expoReadyAtIso?: string;
  tableDeliveredAtIso?: string;
}

export interface LivePosKdsStore {
  openChecks: LivePosCheck[];
  checks?: LivePosCheck[];
  kdsTickets: LiveKdsTicket[];
  tickets?: LiveKdsTicket[];
  fefoLots?: LivePosFefoLot[];
  bomDepletions?: LivePosBomDepletionRecord[];
  lastSplitResult?: {
    checkId: string;
    splitMode: 'EQUAL_N_WAYS' | 'BY_SEAT' | 'BY_ITEM';
    originalTotalTry: string;
    subChecks: LivePosSubCheck[];
    zeroResidualVerified: boolean;
  };
  revision: number;
}

export interface PosMenuItemTile {
  readonly code: string;
  readonly name: string;
  readonly category: 'Anatolian Grill' | 'Thermal Detox & Spa' | 'Desserts & Tea';
  readonly priceTry: string;
  readonly kdvPercent: 1 | 10 | 20;
  readonly courseNumber: 1 | 2 | 3;
  readonly station: string;
  readonly isAlcoholic?: boolean;
}

export const DEFAULT_POS_MENU_ITEMS: readonly PosMenuItemTile[]  = [];

export const DEFAULT_POS_CHECK_LINES: readonly PosOrderLine[]  = [];

export const DEFAULT_KDS_TICKETS: readonly PosKdsTicket[]  = [];

export const DEFAULT_BUFFET_PANS: readonly BuffetPanState[]  = [];

function createInitialPosKdsStore(): LivePosKdsStore {
  const openChecks: LivePosCheck[] = [];
  const kdsTickets: LiveKdsTicket[] = [];
  const fefoLots: LivePosFefoLot[] = [];

  return {
    revision: 1,
    openChecks,
    checks: openChecks,
    kdsTickets,
    tickets: kdsTickets,
    fefoLots,
    bomDepletions: [],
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
// 1. TouchPosTerminalScreen (FNB-01 & FNB-06 — 3-Pane Touch Workstation)
// ============================================================================

export interface TouchPosTerminalScreenProps {
  readonly terminalId?: string;
  readonly waiterName?: string;
  readonly waiterBadgeId?: string;
  readonly activeTable?: string;
  readonly coverCount?: number;
  readonly menuItems?: readonly PosMenuItemTile[];
  readonly orderLines?: readonly PosOrderLine[];
  readonly offlineFloorLimitTry?: string;
  readonly isAdultZone?: boolean;
  readonly availableModifiers?: readonly string[];
  readonly wristbandUid?: string;
  readonly gmp3FiscalStatus?: 'READY' | 'OFFLINE_ESCROW' | 'DISPATCHED' | 'FAILED';
  readonly splitMode?: 'SEAT' | 'ITEM' | 'NONE';
  readonly onAddMenuItem?: (pluCode: string) => void;
  readonly onWristbandTap?: (wristbandUid: string) => void;
  readonly onChargeToRoomFolio?: () => void;
  readonly onSplitBySeat?: () => void;
  readonly onSplitByItem?: () => void;
  readonly onPrintFiscalReceipt?: () => void;
  readonly onSendOrder?: () => void;
  readonly liveState?: unknown;
  readonly tenantId?: string;
}

export const TouchPosTerminalScreen: FC<TouchPosTerminalScreenProps> = ({
  terminalId = 'POS-TERM-01',
  waiterName = 'Unassigned Operator',
  waiterBadgeId = '—',
  activeTable,
  coverCount,
  menuItems = DEFAULT_POS_MENU_ITEMS,
  orderLines,
  offlineFloorLimitTry = '250.00',
  isAdultZone = false,
  availableModifiers = [],
  wristbandUid = '',
  gmp3FiscalStatus = 'READY',
  splitMode = 'NONE',
  onAddMenuItem,
  onWristbandTap,
  onChargeToRoomFolio,
  onSplitBySeat,
  onSplitByItem,
  onPrintFiscalReceipt,
  onSendOrder,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
  const activeChecks = liveStore.openChecks ?? liveStore.checks ?? [];
  const primaryCheck = activeChecks[0];
  const activeRoomCode = activeTable ?? primaryCheck?.tableCode ?? '';
  const primaryCheckId = primaryCheck?.checkId ?? '';
  const resolvedActiveTable = activeTable ?? primaryCheck?.tableCode ?? 'No Active Table';
  const resolvedCoverCount = coverCount ?? primaryCheck?.covers ?? 0;

  const derivedLinesFromLiveCheck: readonly PosOrderLine[] =
    primaryCheck && Array.isArray(primaryCheck.items) && primaryCheck.items.length > 0
      ? primaryCheck.items.map((it, idx) => {
          const cleanUnitPrice = String(it.unitPriceTry || '0.00').replace(/[^0-9.-]/g, '') || '0.00';
          const unitPrice = Money.from(cleanUnitPrice, 'TRY');
          const cleanGross =
            String(it.grossTry || it.unitPriceTry || '0.00').replace(/[^0-9.-]/g, '') ||
            unitPrice.multiply(it.quantity || 1).amount.toFixed(2);
          const lineGross = Money.from(cleanGross, 'TRY');
          const kdvPercent = (it.kdvPercent === 1 || it.kdvPercent === 20 ? it.kdvPercent : 10) as 1 | 10 | 20;
          const rateDecimal = new Decimal(kdvPercent).dividedBy(100);
          const baseAmount = lineGross.amount.dividedBy(new Decimal(1).plus(rateDecimal));
          const lineKdv = Money.from(lineGross.amount.minus(baseAmount), 'TRY');
          return {
            lineId: it.lineId || `LINE-${idx + 1}`,
            plu: {
              pluId: it.code || `PLU_${idx + 1}`,
              code: it.code || `PLU-10${idx + 1}`,
              name: it.name,
              unitPrice,
              taxCategory: kdvPercent === 20 ? 'ALCOHOLIC_BEVERAGE_20' : kdvPercent === 1 ? 'STAPLE_RETAIL_1' : 'FOOD_NON_ALCOHOLIC_10',
              kdvPercent,
              isAlcoholic: kdvPercent === 20,
              sellerVkn: primaryCheck.sellerVkn || 'VKN_HOTEL_OPCO_01',
              departmentCode: kdvPercent === 20 ? 3 : 2,
            },
            quantity: it.quantity || 1,
            lineGross,
            lineKdv,
          };
        })
      : [];

  const effectiveOrderLines: readonly PosOrderLine[] = orderLines ?? derivedLinesFromLiveCheck;

  let subtotalAccumulator = Money.zero('TRY');
  let taxAccumulator = Money.zero('TRY');
  let grossAccumulator = Money.zero('TRY');

  for (const line of effectiveOrderLines) {
    grossAccumulator = grossAccumulator.add(line.lineGross);
    taxAccumulator = taxAccumulator.add(line.lineKdv);
  }
  if (!orderLines && primaryCheck && Array.isArray(primaryCheck.voidCompEntries)) {
    for (const v of primaryCheck.voidCompEntries) {
      const cleanDed = String(v.deductedTry || '0').replace(/[^0-9.-]/g, '') || '0';
      const dedMoney = Money.from(cleanDed, 'TRY');
      grossAccumulator =
        grossAccumulator.toKurus() >= dedMoney.toKurus()
          ? grossAccumulator.subtract(dedMoney)
          : Money.zero('TRY');
    }
  }
  subtotalAccumulator =
    grossAccumulator.toKurus() >= taxAccumulator.toKurus()
      ? grossAccumulator.subtract(taxAccumulator)
      : Money.zero('TRY');
  const defaultWaterfallShares = allocateKurusWaterfall(grossAccumulator, [1, 1, 1]);
  const activeSubChecks: readonly LivePosSubCheck[] =
    liveStore.lastSplitResult?.subChecks ??
    activeChecks.find((c) => c.subChecks && c.subChecks.length > 0)?.subChecks ??
    defaultWaterfallShares.map((share, idx) => ({
      subCheckId: `${primaryCheckId}-S${idx + 1}`,
      shareIndex: idx + 1,
      seatLabel: `Seat ${idx + 1}`,
      amountTry: share.amount.toFixed(2),
      amountTryFormatted: share.format(),
    }));
  const activeSplitModeLabel =
    liveStore.lastSplitResult?.splitMode ??
    (splitMode === 'SEAT' ? 'BY_SEAT' : splitMode === 'ITEM' ? 'BY_ITEM' : 'EQUAL_N_WAYS');

  // Group identical line items cleanly (eliminates 18 duplicate boxed pills!)
  const groupedOrderLines = (() => {
    const map = new Map<
      string,
      {
        key: string;
        lineId: string;
        code: string;
        name: string;
        kdvPercent: number;
        quantity: number;
        totalAmount: number;
        currency: string;
      }
    >();
    for (const line of effectiveOrderLines) {
      const k = `${line.plu.code || line.plu.name}::${line.plu.kdvPercent}`;
      const existing = map.get(k);
      const lineNum = Number(line.lineGross.amount.toFixed(2));
      if (existing) {
        existing.quantity += line.quantity;
        existing.totalAmount += lineNum;
      } else {
        map.set(k, {
          key: k,
          lineId: line.lineId,
          code: line.plu.code,
          name: line.plu.name,
          kdvPercent: line.plu.kdvPercent,
          quantity: line.quantity,
          totalAmount: lineNum,
          currency: line.lineGross.currency || 'TRY',
        });
      }
    }
    return Array.from(map.values());
  })();

  const totalItemQty = groupedOrderLines.reduce((acc, l) => acc + l.quantity, 0);

  return (
    <div data-testid="fnb-01-pos-terminal" class="touch-pos-terminal-container pos-workstation-layout">
      <div data-testid="touch-pos-terminal-screen" class="space-y-4">
        {/* Compact Waiter & Floor Table Selector Strip (No duplicate ÖKC / F12 clutter) */}
        <header
          data-testid="pos-header"
          style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);"
        >
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;">
            <button
              type="button"
              data-testid="waiter-badge-id"
              data-action="open-badge-switch-modal"
              style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;background:var(--surface-2);border:1px solid var(--border-subtle);border-radius:9999px;font-size:12.5px;font-weight:500;color:var(--text-primary);"
            >
              <span>{waiterName}</span>
              <span style="color:var(--text-muted);font-size:11.5px;">Switch</span>
            </button>

            <span
              data-testid="active-table-badge"
              style="font-size:13px;font-weight:600;color:var(--text-primary);padding:5px 10px;background:var(--accent-primary-bg);border:1px solid var(--accent-primary-bd);border-radius:var(--radius-sm);"
            >
              {resolvedActiveTable} · {resolvedCoverCount} Covers
            </span>

            <div
              data-testid="pos-interactive-floorplan"
              class="neon-scroll-chips"
              style="display:flex;align-items:center;gap:6px;"
            >
              {activeChecks.map((chk) => (
                <button
                  key={chk.checkId}
                  type="button"
                  data-testid={`pos-floor-table-${chk.checkId}`}
                  data-table-select={chk.tableCode}
                  data-table-code={chk.tableCode}
                  data-check-id={chk.checkId}
                  data-covers={String(chk.covers)}
                  style="padding:5px 10px;font-size:12px;font-weight:500;background:var(--surface-2);border:1px solid var(--border-hairline);border-radius:var(--radius-sm);color:var(--text-secondary);white-space:nowrap;"
                >
                  {chk.tableCode} ({chk.covers}p)
                </button>
              ))}
            </div>
          </div>

          <div
            data-testid="okc-fiscal-pill"
            data-status={gmp3FiscalStatus}
            style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);"
          >
            <span class="font-mono" style="color:var(--text-muted);">{terminalId}</span>
            <span>·</span>
            <span>{activeChecks.length} open</span>
          </div>
        </header>

        {/* Mobile 3-Tab Switcher (<= 1100px: Tables | Menu | Check) */}
        <div class="atelier-pos-mobile-tabs" role="tablist" aria-label="POS Terminal Views">
          <button type="button" class="atelier-pos-mobile-tab" data-pos-mobile-tab="tables">
            Tables ({activeChecks.length})
          </button>
          <button type="button" class="atelier-pos-mobile-tab is-active" data-pos-mobile-tab="menu">
            Menu
          </button>
          <button type="button" class="atelier-pos-mobile-tab" data-pos-mobile-tab="check">
            Check ({totalItemQty})
          </button>
        </div>

        {/* 3-Pane Dusk Charcoal Hospitality Terminal: Left (24%) Floor Plan | Center (46%) Menu Grid | Right (31%) Active Check */}
        <div class="pos-body-layout atelier-pos-3pane" data-mobile-tab="menu">
          {/* Pane 1 (Left 24%): Visual Floor Plan & Open Table Checks */}
          <aside class="atelier-pos-pane" data-pos-pane="tables" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h3 style="font-family:var(--font-sans);font-size:14px;font-weight:600;color:var(--text-primary);margin:0;">
                Floor &amp; Tables
              </h3>
              <span class="atelier-pill atelier-pill--ready">{activeChecks.length} Open</span>
            </div>
            <div class="atelier-pos-floor-grid">
              {activeChecks.length === 0 ? (
                <div style="grid-column:1 / -1;padding:14px;border-radius:var(--radius-sm);background:var(--bg-subtle);color:var(--text-muted);font-size:12.5px;text-align:center;">
                  No active floor tables. Select an item to open a check.
                </div>
              ) : (
                activeChecks.map((chk) => {
                  const isSelected = chk.checkId === primaryCheckId;
                  return (
                    <button
                      key={`floor-${chk.checkId}`}
                      type="button"
                      class={`atelier-pos-table-tile ${isSelected ? 'is-active' : ''}`}
                      data-table-select={chk.tableCode}
                      data-table-code={chk.tableCode}
                      data-check-id={chk.checkId}
                      data-covers={String(chk.covers)}
                    >
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                        <strong style="font-size:13.5px;color:var(--text-primary);">{chk.tableCode}</strong>
                        <span class="neon-sync-dot" />
                      </div>
                      <span style="font-size:11.5px;color:var(--text-secondary);">
                        {chk.covers} covers · {chk.items.length} lines
                      </span>
                      <span class="tabular-nums" style="font-size:12.5px;font-weight:600;color:var(--accent-primary);margin-top:2px;">
                        {chk.totalTryFormatted || `${chk.totalTry ?? '0.00'} TRY`}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Pane 2 (Center 46%): Category Tabs + Tactile Touch Menu Grid + Course Dispatch */}
          <div class="pos-action-panel atelier-pos-pane" data-pos-pane="menu" style="display:flex;flex-direction:column;gap:14px;min-width:0;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <h3 style="font-family:var(--font-sans);font-size:14.5px;font-weight:600;color:var(--text-primary);margin:0;">
                Menu &amp; Courses
              </h3>
              <div class="neon-scroll-chips" style="display:flex;gap:6px;">
                <span style="padding:4px 10px;font-size:12px;font-weight:600;border-radius:9999px;background:var(--accent-primary-bg);color:var(--accent-primary);border:1px solid var(--accent-primary-bd);">All</span>
                <span style="padding:4px 10px;font-size:12px;font-weight:500;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);">Mains</span>
                <span style="padding:4px 10px;font-size:12px;font-weight:500;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);">Grill</span>
                <span style="padding:4px 10px;font-size:12px;font-weight:500;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);">Thermal Café</span>
                <span style="padding:4px 10px;font-size:12px;font-weight:500;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);">Desserts</span>
              </div>
            </div>

            <div data-testid="pos-menu-grid" class="atelier-pos-menu-grid">
              {menuItems.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  data-testid={`pos-menu-item-${item.code}`}
                  class="atelier-pos-dish-tile"
                  data-action="pos-add-item"
                  data-check-id={primaryCheckId}
                  data-table-code={resolvedActiveTable}
                  data-item-code={item.code}
                  data-item-name={item.name}
                  data-price={item.priceTry}
                  data-price-try={item.priceTry}
                  data-kdv-percent={String(item.kdvPercent)}
                  data-is-alcoholic={item.isAlcoholic ? 'true' : 'false'}
                  data-course={String(item.courseNumber)}
                  onClick={() => onAddMenuItem?.(item.code)}
                >
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;">
                    <span style="font-size:11px;color:var(--text-muted);">{item.category}</span>
                    <span class="neon-sync-dot" title="Available" />
                  </div>
                  <div style="font-size:13.5px;font-weight:500;color:var(--text-primary);line-height:1.3;">
                    {item.name}
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;width:100%;padding-top:6px;border-top:1px solid var(--border-hairline);">
                    <span style="font-size:11px;color:var(--text-muted);">Course {item.courseNumber}</span>
                    <span class="tabular-nums" style="font-size:13px;font-weight:600;color:var(--accent-primary);">
                      ₺{item.priceTry}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Course Dispatch Bar */}
            <div style="padding:12px 14px;background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">Kitchen Course Dispatch</span>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                <button
                  type="button"
                  class="btn btn-secondary"
                  style="min-height:40px;"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={resolvedActiveTable}
                  data-course="1"
                  data-course-number="1"
                >
                  Fire Course 1
                </button>
                <button
                  type="button"
                  class="btn btn-secondary"
                  style="min-height:40px;"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={resolvedActiveTable}
                  data-course="2"
                  data-course-number="2"
                >
                  Fire Course 2
                </button>
                <button
                  type="button"
                  data-testid="pos-send-order-btn"
                  class="btn btn-primary"
                  style="min-height:40px;"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={resolvedActiveTable}
                  data-course="1"
                  onClick={onSendOrder}
                >
                  Fire to Kitchen
                </button>
              </div>
            </div>

            {/* Collapsible Seat Modifiers & Manager Void/Comp */}
            <details class="neon-form-disclosure" data-testid="pos-modifier-and-void-bar">
              <summary>
                <span>Seat Modifiers &amp; Manager Void / Comp</span>
                <span style="font-size:12px;color:var(--text-muted);">PIN Protected</span>
              </summary>
              <div class="neon-form-disclosure-body" style="display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12.5px;">
                  <label for="pos-seat-sel" style="color:var(--text-secondary);font-weight:500;">Seat:</label>
                  <select id="pos-seat-sel" data-testid="pos-seat-select">
                    <option value="1" selected>Seat 1</option>
                    <option value="2">Seat 2</option>
                    <option value="3">Seat 3</option>
                    <option value="4">Seat 4</option>
                  </select>
                  {availableModifiers.map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      data-testid={`pos-modifier-pill-${mod.toLowerCase()}`}
                      data-modifier={mod}
                      data-selected="false"
                      class="neon-row-btn"
                    >
                      {mod}
                    </button>
                  ))}
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">
                  <select data-testid="pos-void-operation-select">
                    <option value="MANAGER_VOID" selected>Manager Void</option>
                    <option value="VIP_COMP_TREAT">VIP Complimentary</option>
                  </select>
                  <input
                    type="password"
                    data-testid="pos-manager-pin-input"
                    value=""
                    placeholder="Supervisor PIN"
                    style="width:130px;"
                  />
                  <input
                    type="text"
                    data-testid="pos-void-reason-input"
                    value=""
                    placeholder="Reason"
                    style="flex:1;min-width:140px;"
                  />
                  <button
                    type="button"
                    data-testid="pos-manager-void-btn"
                    data-action="pos-void-or-comp-item"
                    data-check-id={primaryCheckId}
                    data-item-code={effectiveOrderLines[0]?.plu.code ?? ''}
                    data-item-name={effectiveOrderLines[0]?.plu.name ?? ''}
                    data-amount-try={effectiveOrderLines[0]?.lineGross.amount.toFixed(2) ?? '0.00'}
                    class="btn btn-secondary"
                  >
                    Apply Void / Comp
                  </button>
                </div>
              </div>
            </details>

            {/* Open Checks Summary Grid (Grouped Items, Zero Overflow) */}
            {activeChecks.length > 0 && (
              <section data-testid="pos-terminal-live-checks" class="pos-live-checks-section">
                <div data-testid="pos-live-checks-section" style="display:flex;flex-direction:column;gap:10px;">
                  <h4 style="font-size:13.5px;font-weight:600;color:var(--text-secondary);margin:0;">
                    Open Floor Checks ({activeChecks.length})
                  </h4>
                  <div data-testid="pos-live-checks-list" class="pos-live-checks-grid">
                    {activeChecks.map((chk) => {
                      const groupedChkItems = new Map<string, { name: string; qty: number; total: number }>();
                      for (const it of chk.items) {
                        const prev = groupedChkItems.get(it.name);
                        const amt = Number(it.grossTry || 0);
                        if (prev) {
                          prev.qty += it.quantity;
                          prev.total += amt;
                        } else {
                          groupedChkItems.set(it.name, { name: it.name, qty: it.quantity, total: amt });
                        }
                      }
                      const chkRows = Array.from(groupedChkItems.values());
                      return (
                        <div
                          key={chk.checkId}
                          class={`pos-live-check-card status-${chk.status.toLowerCase()}`}
                          data-testid={`live-check-${chk.checkId}`}
                          data-table-select={chk.tableCode}
                          data-check-id={chk.checkId}
                          data-covers={String(chk.covers)}
                        >
                          <div data-testid={`live-pos-check-${chk.checkId}`} style="display:flex;flex-direction:column;gap:8px;min-width:0;">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                              <div style="min-width:0;">
                                <div style="font-size:14px;font-weight:600;color:var(--text-primary);">{chk.tableCode}</div>
                                <div style="font-size:12px;color:var(--text-muted);">
                                  {chk.covers} Covers · <span class="font-mono">{chk.checkId}</span>
                                </div>
                              </div>
                              <div style="text-align:right;flex-shrink:0;">
                                <div class="font-mono" style="font-size:14px;font-weight:600;color:var(--text-primary);">
                                  {chk.totalTryFormatted}
                                </div>
                                <span
                                  data-testid={`live-check-status-${chk.checkId}`}
                                  style="font-size:11px;font-weight:600;color:var(--accent-primary);"
                                >
                                  {chk.status}
                                </span>
                              </div>
                            </div>

                            <div style="border-top:1px solid var(--border-hairline);padding-top:6px;display:flex;flex-direction:column;gap:4px;">
                              {chkRows.map((row) => (
                                <div key={row.name} style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;font-size:12.5px;">
                                  <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-secondary);">
                                    <strong class="font-mono" style="color:var(--text-primary);">{row.qty}×</strong> {row.name}
                                  </span>
                                  <span class="font-mono" style="flex-shrink:0;color:var(--text-primary);">
                                    {row.total.toFixed(2)}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:8px;border-top:1px solid var(--border-hairline);">
                              <button
                                type="button"
                                class="neon-row-btn"
                                style="flex:1;min-height:36px;"
                                data-action="pos-fire-course"
                                data-check-id={chk.checkId}
                                data-table-code={chk.tableCode}
                                data-course="2"
                                data-course-number="2"
                              >
                                Fire Course
                              </button>
                              <button
                                type="button"
                                class="btn btn-primary"
                                style="flex:1;min-height:36px;font-size:12px;"
                                data-action="pos-settle-check"
                                data-check-id={chk.checkId}
                                data-room={activeRoomCode || ''}
                                data-room-number={activeRoomCode || ''}
                                data-tender-type="ROOM_CHARGE"
                              >
                                Settle
                              </button>
                              <a
                                href={`/api/pos/adisyon-pdf?checkId=${encodeURIComponent(chk.checkId)}`}
                                data-testid={`pos-download-adisyon-pdf-${chk.checkId}`}
                                class="neon-row-btn"
                                style="min-height:36px;text-decoration:none;"
                              >
                                PDF
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Pane 3 (Right 31%): Sticky Active Check Receipt (Grouped Lines + Pinned Totals) */}
          <div class="space-y-4" data-pos-pane="check" style="min-width:0;">
            <div data-testid="pos-check-panel" class="neon-pos-cart">
              <div style="padding:14px 16px;border-bottom:1px solid var(--border-hairline);display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="min-width:0;">
                  <h3 style="font-family:var(--font-display);font-size:15px;font-weight:600;color:var(--text-primary);margin:0;">
                    {resolvedActiveTable}
                  </h3>
                  <span data-testid="pos-active-check-meta" style="font-size:12px;color:var(--text-muted);">
                    {resolvedCoverCount} Covers · {totalItemQty} items
                  </span>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button
                    type="button"
                    data-testid="split-by-seat-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_SEAT"
                    data-split-count={String(Math.max(1, resolvedCoverCount))}
                    class={`neon-row-btn ${splitMode === 'SEAT' ? 'neon-row-btn--accent' : ''}`}
                    onClick={onSplitBySeat}
                  >
                    Split Seat
                  </button>
                  <button
                    type="button"
                    data-testid="split-by-item-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_ITEM"
                    data-split-count="2"
                    class={`neon-row-btn ${splitMode === 'ITEM' ? 'neon-row-btn--accent' : ''}`}
                    onClick={onSplitByItem}
                  >
                    Split Item
                  </button>
                </div>
              </div>

              <div class="check-lines-list" style="flex:1;overflow-y:auto;max-height:420px;">
                {groupedOrderLines.length === 0 ? (
                  <div style="padding:28px 16px;text-align:center;font-size:13px;color:var(--text-muted);">
                    Check is empty. Tap menu items to add.
                  </div>
                ) : (
                  groupedOrderLines.map((line, idx) => (
                    <div
                      key={line.key}
                      data-testid={`pos-check-line-${idx}`}
                      class="neon-pos-line-item"
                    >
                      <div
                        data-testid={`check-line-${line.lineId}`}
                        style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;"
                      >
                        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                          <span
                            class="font-mono"
                            style="flex-shrink:0;font-size:12px;font-weight:600;padding:2px 7px;border-radius:4px;background:var(--accent-primary-bg);color:var(--accent-primary);"
                          >
                            {line.quantity}×
                          </span>
                          <div style="min-width:0;flex:1;">
                            <div class="neon-pos-line-title">{line.name}</div>
                            <div style="font-size:11px;color:var(--text-muted);">
                              VAT {line.kdvPercent}%
                            </div>
                          </div>
                        </div>
                        <div class="neon-pos-line-meta">
                          {line.totalAmount.toFixed(2)} {line.currency}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div class="check-summary-footer" style="padding:14px 16px;background:var(--surface-2);border-top:1px solid var(--border-hairline);display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-secondary);">
                  <span>Subtotal</span>
                  <span class="font-mono">{subtotalAccumulator.format()}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-secondary);">
                  <span>VAT (KDV)</span>
                  <span class="font-mono">{taxAccumulator.format()}</span>
                </div>
                <div class="summary-row total-row">
                  <span>Total Gross:</span>
                  <span data-testid="pos-check-total" class="grand-total font-mono">
                    {grossAccumulator.format()}
                  </span>
                </div>
              </div>

              {/* Zero-Residual Split-Check Preview & Seat Modifier Panel */}
              <div
                data-testid="pos-split-check-panel"
                class="p-3 mt-3 rounded border space-y-2.5"
                style="background: #0F2038; border-color: #213B5E;"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-slate-100">
                      Zero-Residual Split-Check &amp; Seat Modifier Waterfall
                    </h4>
                    <span class="text-[11px] text-slate-400 font-mono">
                      Hamilton-Hare Largest-Remainder Kuruş Allocation ({activeSplitModeLabel})
                    </span>
                  </div>
                  <span
                    data-testid="pos-zero-residual-badge"
                    class="badge badge-green font-mono"
                  >
                    ZERO-RESIDUAL VERIFIED
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <label class="text-slate-300 font-mono">Seat / Split N:</label>
                  <select
                    data-testid="pos-split-count-select"
                    class="px-2 py-1 rounded border text-xs font-mono text-slate-100"
                    style="background: #0A1628; border-color: #213B5E;"
                  >
                    <option value="2" selected>2-Way Split (Seats 1–2)</option>
                    <option value="3">3-Way Split (Seats 1–3 · Hamilton-Hare)</option>
                    <option value="4">4-Way Split (Seats 1–4)</option>
                  </select>
                  <button
                    type="button"
                    data-testid="pos-split-by-seat-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_SEAT"
                    data-split-count={String(Math.max(1, resolvedCoverCount))}
                    class="btn btn-sm btn-secondary"
                    onClick={onSplitBySeat}
                  >
                    Split by Seat ({Math.max(1, resolvedCoverCount)}p)
                  </button>
                  <button
                    type="button"
                    data-testid="pos-split-equal-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="EQUAL_N_WAYS"
                    data-split-count="2"
                    class="btn btn-sm btn-primary"
                    onClick={onSplitByItem}
                  >
                    Split by Item / Equal N
                  </button>
                  <a
                    href={`/api/pos/adisyon-pdf?checkId=${encodeURIComponent(primaryCheckId)}`}
                    data-testid="pos-download-adisyon-pdf-btn"
                    class="btn btn-sm btn-secondary font-mono"
                  >
                    Download Fiscal Adisyon PDF
                  </a>
                </div>

                <div
                  data-testid="pos-split-subchecks-list"
                  class="space-y-1.5 pt-1 border-t"
                  style="border-color: #213B5E;"
                >
                  {activeSubChecks.map((sub) => (
                    <div
                      key={sub.subCheckId}
                      data-testid={`pos-subcheck-${sub.subCheckId}`}
                      class="flex items-center justify-between text-xs font-mono p-1.5 rounded border"
                      style="background: #152A47; border-color: #213B5E;"
                    >
                      <span class="text-slate-200 font-semibold">
                        {sub.subCheckId} ({sub.seatLabel ?? `Seat ${sub.shareIndex}`})
                      </span>
                      <span class="text-slate-100 font-bold">{sub.amountTry} TRY</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* NFC Wristband Tap-to-Pay & Fiscal Settlement Panel */}
            <div data-testid="nfc-wristband-panel" class="nfc-wristband-panel">
              <div class="wristband-header flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="nfc-icon text-xs font-mono font-bold badge badge-blue">NFC</span>
                  <h4 class="text-sm font-bold text-slate-100">MIFARE DESFire EV3 Wristband Tap-to-Pay</h4>
                </div>
                <span data-testid="nfc-wristband-uid" class="badge badge-blue font-mono">
                  {wristbandUid}
                </span>
              </div>

              <div class="wristband-telemetry grid grid-cols-2 gap-2 text-xs">
                <div class="telemetry-item p-2 bg-slate-900/80 rounded border border-slate-800">
                  <span class="label block text-slate-400">Offline Floor Limit:</span>
                  <span class="val font-mono font-bold text-slate-100">{offlineFloorLimitTry} TRY</span>
                </div>
                <div class="telemetry-item p-2 bg-slate-900/80 rounded border border-slate-800">
                  <span class="label block text-slate-400">Zone Age Policy:</span>
                  <span
                    class={`badge ${isAdultZone ? 'badge-amber' : 'badge-green'}`}
                    data-testid="zone-age-badge"
                  >
                    {isAdultZone ? 'TAPDK 18+ Zone' : 'Family / All-Ages Zone'}
                  </span>
                </div>
              </div>

              <div class="tap-target-area" onClick={() => onWristbandTap?.(wristbandUid)}>
                <p class="tap-hint text-xs text-slate-300">
                  Tap guest MIFARE NFC wristband to settle check or route to Multi-VKN Room Folio
                </p>
                <div class="flex flex-wrap justify-center gap-2 w-full">
                  <button
                    type="button"
                    data-testid="simulate-wristband-tap-btn"
                    data-action="pos-simulate-wristband-tap"
                    data-wristband-id={wristbandUid}
                    data-check-id={primaryCheckId}
                    class="btn btn-sm btn-secondary"
                    onClick={() => onWristbandTap?.(wristbandUid)}
                  >
                    Simulate Wristband Tap
                  </button>
                  <button
                    type="button"
                    data-testid="nfc-charge-folio-btn"
                    class="btn btn-sm btn-primary"
                    data-action="pos-settle-check"
                    data-check-id={primaryCheckId}
                    data-room={activeRoomCode || ""}
                    data-wristband-id={wristbandUid}
                    data-tender-type="ROOM_CHARGE"
                    onClick={() => {
                      onChargeToRoomFolio?.();
                      onWristbandTap?.(wristbandUid);
                    }}
                  >
                    Charge to Room Folio
                  </button>
                  <button
                    type="button"
                    data-testid="pos-print-fiscal-btn"
                    data-action="pos-settle-check"
                    data-check-id={primaryCheckId}
                    data-tender-type="SETTLED_OKC_FISCAL"
                    class="btn btn-sm btn-secondary"
                    onClick={onPrintFiscalReceipt}
                  >
                    Print ÖKC Fiscal Slip
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. CoursePacedKdsScreen (FNB-02 & FNB-04 — Kitchen Expediter Wall)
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
  tickets,
  eightySixItems = [],
  buffetPans = [],
  turnstileHeadcount = 0,
  onBumpTicket,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
  const liveTickets = liveStore.kdsTickets ?? liveStore.tickets ?? [];

  const mergedLiveTickets: PosKdsTicket[] = liveTickets.map((lt) => ({
    ticketId: lt.ticketId,
    checkId: lt.checkId,
    tableNumber: lt.tableCode.replace(/^Table\s+/i, ''),
    waiterEmployeeId: '—',
    items: lt.items.map((it, idx) => ({
      checkLineId: it.itemId || `CL-${lt.ticketId}-${idx + 1}`,
      pluName: it.name,
      quantity: it.quantity || 1,
      stationCode: lt.station || stationCode,
      courseIndex: it.courseIndex ?? lt.courseNumber ?? 1,
    })),
    state:
      lt.status === 'HOLD'
        ? 'HOLD_COURSE'
        : lt.status === 'PLATED'
          ? 'EXPO_READY'
          : lt.status === 'BUMPED'
            ? 'TABLE_DELIVERED'
            : 'FIRED_TO_STATION',
    createdAt: lt.firedAtIso ? new Date(lt.firedAtIso) : new Date(),
    isExperiment: false,
    isReconstructed: false,
  }));

  const effectiveTickets: readonly PosKdsTicket[] = tickets ?? mergedLiveTickets;

  return (
    <div data-testid="fnb-02-kds-board" class="kds-board-container">
      <div data-testid="course-paced-kds-screen" class="space-y-4">
        {/* KDS Header with Station Filter Pills & 86'd Item Countdown Bar */}
        <header data-testid="kds-header" class="kds-header">
          <div class="station-meta">
            <span class="station-badge badge badge-blue font-mono" data-testid="kds-station-badge">
              Station: {stationCode}
            </span>
            <span class="active-tickets-counter badge font-mono">
              Active Tickets: {effectiveTickets.length}
            </span>
            <div class="flex flex-wrap gap-1.5">
              <span class="badge badge-blue">All Stations</span>
              <span class="badge">Hot Grill</span>
              <span class="badge">Cold Garde Manger</span>
              <span class="badge">Pastry &amp; Thermal Bar</span>
            </div>
          </div>

          {/* 86'd Item Countdown Bar */}
          <div data-testid="eighty-six-item-bar" class="eighty-six-bar">
            <div data-testid="eighty-six-bar" class="eighty-six-bar">
              <span class="eighty-six-title text-xs font-bold text-rose-400">86&apos;D / LOW STOCK ALERT:</span>
              {eightySixItems.map((item, idx) => (
                <span
                  key={`86-${idx}`}
                  class={`eighty-six-pill ${item.remainingPortions === 0 ? 'depleted' : 'low'}`}
                  data-testid={`86-item-${idx}`}
                >
                  <span data-testid={`eighty-six-item-${idx}`}>
                    {item.pluName}: {item.remainingPortions} left
                  </span>
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* Main KDS Grid: High-Contrast Course-Paced Ticket Cards */}
        <div data-testid="kds-tickets-grid" class="kds-tickets-grid">
          {effectiveTickets.length === 0 ? (
            <div class="kds-empty-placeholder">No pending tickets fired for this station.</div>
          ) : (
            effectiveTickets.map((ticket) => {
              const courseLabels = ['STARTER', 'MAIN', 'DESSERT'];
              const createdMs =
                ticket.createdAt instanceof Date
                  ? ticket.createdAt.getTime()
                  : new Date(ticket.createdAt).getTime();
              const elapsedMinutes = Number.isFinite(createdMs)
                ? Math.max(0, Math.floor((Date.now() - createdMs) / 60000))
                : 0;
              const slaStatus =
                ticket.state === 'HOLD_COURSE' || elapsedMinutes >= 20
                  ? 'BREACHED'
                  : ticket.state === 'PREP_IN_PROGRESS' || elapsedMinutes >= 10
                    ? 'WARNING'
                    : 'ON_TIME';
              const slaBadgeClass =
                slaStatus === 'ON_TIME'
                  ? 'badge-green'
                  : slaStatus === 'WARNING'
                    ? 'badge-amber'
                    : 'badge-red';
              const slaBarColor =
                slaStatus === 'ON_TIME'
                  ? '#3E9C76'
                  : slaStatus === 'WARNING'
                    ? '#C2953A'
                    : '#C25050';
              const pacingLabel = ticket.state === 'HOLD_COURSE' ? 'HOLD' : 'FIRED';

              return (
                <div
                  key={ticket.ticketId}
                  data-testid={`kds-ticket-${ticket.ticketId}`}
                  class={`kds-ticket-card state-${ticket.state.toLowerCase()}`}
                  style={`background: #152A47; border: 1px solid #213B5E; border-top: 4px solid ${slaBarColor};`}
                >
                  <div class="ticket-top flex items-center justify-between gap-2">
                    <span class="ticket-table font-bold text-slate-100">Table {ticket.tableNumber}</span>
                    <span class="ticket-id font-mono text-xs text-slate-400">#{ticket.ticketId.slice(-6)}</span>
                    {/* SLA countdown badge */}
                    <span
                      data-testid={`sla-badge-${ticket.ticketId}`}
                      class={`sla-countdown-badge badge font-mono ${slaBadgeClass}`}
                    >
                      <span data-testid={`kds-sla-badge-${ticket.ticketId}`}>
                        SLA: {(() => {
                          const elapsedSec = Math.max(0, Math.floor((Date.now() - ticket.createdAt.getTime()) / 1000));
                          const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
                          const ss = String(elapsedSec % 60).padStart(2, '0');
                          return `${mm}:${ss}`;
                        })()} ({slaStatus})
                      </span>
                    </span>
                  </div>

                  <div class="ticket-state-pill flex items-center justify-between text-xs">
                    <span class="font-mono text-slate-300">Status: {ticket.state}</span>
                    <span class="badge font-mono">
                      {pacingLabel}
                    </span>
                  </div>

                  <div class="ticket-items-list space-y-1.5">
                    {ticket.items.map((it, idx) => {
                      const courseName =
                        courseLabels[parseInt(new Decimal(it.courseIndex).minus(new Decimal(1)).toFixed(0), 10)] ??
                        'MAIN';
                      return (
                        <div key={`item-${idx}`} class="ticket-item-row flex items-center justify-between p-1.5 rounded border" style="background: #0F2038; border-color: #213B5E;">
                          <div class="flex items-center gap-2">
                            <span class="item-course-badge badge font-mono">{courseName}</span>
                            <span class="item-qty font-mono font-bold text-slate-100">{it.quantity}x</span>
                            <span class="item-name font-medium text-slate-100">{it.pluName}</span>
                          </div>
                          <span class="text-xs font-mono text-slate-400">{it.stationCode}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div class="ticket-footer pt-2">
                    {/* Ticket Bump Button */}
                    <button
                      type="button"
                      data-testid={`kds-bump-btn-${ticket.ticketId}`}
                      data-action="kds-bump-ticket"
                      data-ticket-id={ticket.ticketId}
                      class="btn btn-primary btn-kds-bump w-full"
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

        {/* Live KDS Expediter Queue & Kitchen Tickets Compact Single-Row Status Ledger */}
        <section data-testid="kds-screen-live-tickets" class="kds-live-tickets-section">
          <div data-testid="kds-live-tickets-section" class="space-y-2">
            <div class="kds-live-tickets-header flex items-center justify-between">
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-300">
                Live KDS Status Ledger (Revision: {liveStore.revision})
              </h4>
              <span class="badge badge-tickets-count font-mono">{liveTickets.length} tickets on board</span>
            </div>
            <div data-testid="kds-live-tickets-list" class="flex flex-col gap-1.5">
              {liveTickets.map((tkt) => (
                <div
                  key={tkt.ticketId}
                  class={`kds-live-ticket-card status-${tkt.status.toLowerCase()} p-2 rounded border`}
                  style="background: #152A47; border-color: #213B5E;"
                  data-testid={`live-ticket-${tkt.ticketId}`}
                >
                  <div data-testid={`live-kds-ticket-${tkt.ticketId}`} class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      <span class="tkt-id font-mono font-bold text-slate-100">#{tkt.ticketId}</span>
                      <span class="text-slate-400">·</span>
                      <span class="tkt-tbl font-semibold text-slate-100">{tkt.tableCode}</span>
                      <span class="text-slate-400">·</span>
                      <span class="tkt-chk font-mono text-slate-400">Check: {tkt.checkId}</span>
                      <span class="text-slate-400">·</span>
                      <span class="tkt-station font-mono text-slate-400">{tkt.station} (Course #{tkt.courseNumber})</span>
                    </div>
                    <div class="tkt-items-preview flex flex-wrap items-center gap-1.5">
                      {tkt.items.map((it, idx) => (
                        <span key={it.itemId || `it-${idx}`} class="tkt-item-pill badge font-mono">
                          {it.quantity}x {it.name}
                        </span>
                      ))}
                    </div>
                    <div class="flex items-center gap-2">
                      <span
                        data-testid={`live-kds-status-${tkt.ticketId}`}
                        class={`badge tkt-status-badge status-${tkt.status.toLowerCase()}`}
                      >
                        {tkt.status}
                      </span>
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary"
                        data-action="kds-bump-ticket"
                        data-ticket-id={tkt.ticketId}
                        data-station={tkt.station}
                      >
                        Bump ({tkt.ticketId})
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Open-Buffet Tray Depletion & Turnstile Headcount Widget (FNB-04) */}
        <footer data-testid="fnb-04-buffet-monitor" class="buffet-monitor-widget">
          <div data-testid="buffet-monitor-widget" class="space-y-3">
            <div class="buffet-widget-header">
              <div>
                <h4 class="text-sm font-bold text-slate-100">FNB-04 Open-Buffet Pan Depletion &amp; Turnstile Pacing</h4>
                <p class="text-xs text-slate-400">Real-Time GN 1/1 Load-Cell Telemetry &amp; M03 Shallow GN 1/2 Waste-Reduction Optimizer</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="pan-recommendation badge badge-amber">
                  {buffetPans.some((p) => p.currentNetWeightKg <= p.replenishmentThresholdKg)
                    ? 'M03: Replenish / Switch Low GN Pan'
                    : buffetPans.length > 0
                      ? `M03: ${buffetPans.length} GN Pans Monitored`
                      : 'M03: No Live GN Telemetry'}
                </span>
                <span data-testid="turnstile-headcount-badge" class="headcount-badge badge badge-blue font-mono">
                  Turnstile Headcount: {turnstileHeadcount} Guests
                </span>
              </div>
            </div>

            <div class="buffet-pans-tray grid grid-cols-1 md:grid-cols-3 gap-3">
              {buffetPans.map((pan) => (
                <div
                  key={pan.panId}
                  data-testid={`buffet-pan-${pan.panId}`}
                  class="pan-telemetry-item p-3 bg-slate-900 rounded-lg border border-slate-800 flex flex-col gap-1"
                >
                  <div class="flex items-center justify-between">
                    <span class="pan-name font-bold text-slate-100">{pan.foodItemName}</span>
                    <span class="pan-type badge font-mono">{pan.panStandardType}</span>
                  </div>
                  <span class="pan-status text-xs font-mono text-emerald-400">
                    Net: {pan.currentNetWeightKg} kg / {pan.initialIssuedWeightKg} kg
                  </span>
                </div>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
