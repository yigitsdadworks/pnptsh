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
import {
  allocateDiscountsAcrossPosLines,
  type DiscountablePosLineInput,
  type PersistedPosDiscountInput,
  type SupportedKdvRate,
} from '../pos-discount-pricing.js';
import type { PosOrderLine, PosKdsTicket, BuffetPanState } from '../index.js';

void Fragment;
export type PosScreenNode = VNode;

// ============================================================================
// 0. Live In-Memory POS & KDS State Store & Canonical Defaults
// ============================================================================

export type PosCheckStatus =
  | 'OPEN'
  | 'FIRED'
  | 'PARTIALLY_SETTLED'
  | 'SETTLED_ROOM_CHARGE'
  | 'SETTLED_OKC_FISCAL'
  | 'MERGED_CLOSED';
export type KdsTicketStatus =
  | 'HELD'
  | 'HOLD'
  | 'FIRED'
  | 'IN_PREP'
  | 'READY'
  | 'PLATED'
  | 'SERVED'
  | 'BUMPED'
  | 'VOID_ALERT';
export type PosLineFireStatus =
  | 'HELD'
  | 'FIRED'
  | 'IN_PREP'
  | 'READY'
  | 'SERVED'
  | 'BUMPED'
  | 'VOIDED';

export interface LivePosCheckItem {
  readonly lineId: string;
  readonly code?: string;
  readonly name: string;
  quantity: number;
  readonly unitPriceTry: string;
  grossTry: string;
  readonly kdvPercent: number;
  readonly seatNumber?: number;
  readonly courseNumber?: 1 | 2 | 3;
  fireStatus?: PosLineFireStatus;
  readonly modifiers?: readonly string[];
  readonly allergyNotes?: string;
  readonly dietaryFlags?: readonly string[];
  readonly kdsStationCode?: string;
  readonly requiresModifier?: boolean;
  discountTry?: string;
  voided?: boolean;
  voidReasonCode?: string;
  voidWasteTracked?: boolean;
}

export interface LivePosDiscountEntry {
  readonly discountId: string;
  readonly scope: 'CHECK' | 'ITEM';
  readonly lineId?: string;
  readonly discountType: 'PERCENT' | 'FIXED_TRY';
  readonly discountValue: string;
  readonly discountAmountTry: string;
  readonly netReductionTry: string;
  readonly vatReductionTry: string;
  readonly reason: string;
  readonly authorizedByActor?: string;
  readonly recordedAtIso: string;
}

export interface LivePosSubCheck {
  readonly subCheckId: string;
  readonly shareIndex: number;
  readonly seatLabel?: string;
  readonly amountTry: string;
  readonly amountTryFormatted?: string;
  readonly subtotalTry?: string;
  readonly vatTry?: string;
  readonly assignedLineIds?: readonly string[];
  status?: 'OPEN' | 'SETTLED';
  settlementTender?: string;
  settledAtIso?: string;
  tipAmountTry?: string;
}

export interface LivePosVoidCompEntry {
  readonly auditId: string;
  readonly lineId?: string;
  readonly itemCode?: string;
  readonly itemName: string;
  readonly deductedTry: string;
  readonly operation: 'MANAGER_VOID' | 'VIP_COMP_TREAT';
  readonly reasonCode: string;
  readonly seatNumber?: number;
  readonly modifiers?: readonly string[];
  readonly wasteTracked?: boolean;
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
  subtotalTryFormatted?: string;
  vatTryFormatted?: string;
  discountTotalTry?: string;
  discounts?: LivePosDiscountEntry[];
  waiterUserId?: string;
  serverName?: string;
  items: LivePosCheckItem[];
  splitMode?: 'EQUAL_N_WAYS' | 'BY_SEAT' | 'BY_ITEM' | 'NONE';
  subChecks?: LivePosSubCheck[];
  voidCompEntries?: LivePosVoidCompEntry[];
  lastSettlement?: {
    settlementMode: 'ONLINE_GMP3' | 'OFFLINE_ESCROW_FALLBACK';
    fiscalSyncStatus?:
      | 'SYNCED'
      | 'FISCAL_PENDING'
      | 'QUEUED_OFFLINE_RETRY'
      | 'NON_FISCAL_ROOM_TRANSFER'
      | 'OKC_ARIZA_MANUAL'
      | 'FISCAL_REJECTED';
    totalTaxableGrossTry: string;
    totalKdvTry: string;
    tipLiabilityTry: string;
    grandTotalPaidTry: string;
    fiscalReceiptNumber?: string;
    settledAtUtc: string;
  };
  mergedIntoCheckId?: string;
}

export interface LiveKdsTicketItem {
  readonly itemId: string;
  readonly name: string;
  readonly quantity: number;
  readonly courseIndex?: number;
  readonly modifiers?: readonly string[];
  readonly allergyNotes?: string;
  readonly dietaryFlags?: readonly string[];
}

export interface LiveKdsTicket {
  ticketId: string;
  checkId: string;
  tableCode: string;
  courseNumber: number;
  station: string;
  status: KdsTicketStatus;
  ticketType?: 'ORDER' | 'VOID_ALERT';
  allergyNotes?: string;
  dietaryFlags?: string[];
  items: LiveKdsTicketItem[];
  firedAtIso?: string;
  prepStartedAtIso?: string;
  expoReadyAtIso?: string;
  tableDeliveredAtIso?: string;
  recalledAtIso?: string;
  recallCount?: number;
}

export interface LivePosDiningTable {
  readonly tableId: string;
  readonly tableCode: string;
  readonly maxSeats: number;
  readonly tableState: string;
}

export interface LivePosCheckedInRoom {
  readonly roomNumber: string;
  readonly pnrCode?: string;
  readonly guestName?: string;
  readonly reservationId?: string;
}

export interface LivePosKdsStore {
  openChecks: LivePosCheck[];
  checks?: LivePosCheck[];
  kdsTickets: LiveKdsTicket[];
  tickets?: LiveKdsTicket[];
  fefoLots?: LivePosFefoLot[];
  bomDepletions?: LivePosBomDepletionRecord[];
  diningTables?: readonly LivePosDiningTable[];
  checkedInRooms?: readonly LivePosCheckedInRoom[];
  lastSplitResult?: {
    checkId: string;
    splitMode: 'EQUAL_N_WAYS' | 'BY_SEAT' | 'BY_ITEM';
    originalTotalTry: string;
    subChecks: LivePosSubCheck[];
    zeroResidualVerified: boolean;
  };
  livePgMenuItems?: ReadonlyArray<{
    readonly plu_code: string;
    readonly item_name_tr: string;
    readonly kds_station_code: string;
    readonly sale_price_try: string | number;
    readonly tax_type_code: string;
    readonly is_alcoholic_beverage?: boolean;
  }>;
  livePgDiningTables?: ReadonlyArray<{
    readonly table_id: string;
    readonly table_number: string;
    readonly max_seats: number;
    readonly table_state: string;
  }>;
  lastHydratedAtIso?: string;
  revision: number;
}

export interface PosMenuItemTile {
  readonly code: string;
  readonly name: string;
  readonly category: 'Anatolian Grill' | 'Thermal Detox & Spa' | 'Desserts & Tea';
  readonly priceTry: string;
  readonly kdvPercent: 0 | 1 | 10 | 20;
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
  void waiterBadgeId;
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
  const activeChecks = liveStore.openChecks ?? liveStore.checks ?? [];
  const primaryCheck = activeChecks[0];
  const primaryCheckId = primaryCheck?.checkId ?? '';

  // W3-3.1: Hydrate ALL dining tables (VACANT + OCCUPIED) from PostgreSQL and merge active open checks
  const normalizedDiningTables: LivePosDiningTable[] = (() => {
    if (Array.isArray(liveStore.diningTables) && liveStore.diningTables.length > 0) {
      return [...liveStore.diningTables].sort((a, b) => a.tableCode.localeCompare(b.tableCode));
    }
    if (Array.isArray(liveStore.livePgDiningTables) && liveStore.livePgDiningTables.length > 0) {
      return liveStore.livePgDiningTables
        .map((t) => ({
          tableId: String(t.table_id ?? t.table_number),
          tableCode: String(t.table_number ?? ''),
          maxSeats: Number(t.max_seats ?? 4) || 4,
          tableState: String(t.table_state ?? 'VACANT'),
        }))
        .filter((t) => t.tableCode.length > 0)
        .sort((a, b) => a.tableCode.localeCompare(b.tableCode));
    }
    return [];
  })();

  const activeCheckByTableCode = new Map<string, LivePosCheck>();
  for (const chk of activeChecks) {
    if (chk.tableCode && !activeCheckByTableCode.has(chk.tableCode)) {
      activeCheckByTableCode.set(chk.tableCode, chk);
    }
  }

  const floorTables: Array<{
    readonly tableId: string;
    readonly tableCode: string;
    readonly maxSeats: number;
    readonly status: 'VACANT' | 'OCCUPIED';
    readonly check?: LivePosCheck;
  }> = [];
  const seenTableCodes = new Set<string>();
  for (const dt of normalizedDiningTables) {
    const chk = activeCheckByTableCode.get(dt.tableCode);
    seenTableCodes.add(dt.tableCode);
    floorTables.push({
      tableId: dt.tableId,
      tableCode: dt.tableCode,
      maxSeats: dt.maxSeats,
      status: chk || dt.tableState.toUpperCase() === 'OCCUPIED' ? 'OCCUPIED' : 'VACANT',
      ...(chk ? { check: chk } : {}),
    });
  }
  for (const chk of activeChecks) {
    if (chk.tableCode && !seenTableCodes.has(chk.tableCode)) {
      seenTableCodes.add(chk.tableCode);
      floorTables.push({
        tableId: `check-${chk.checkId}`,
        tableCode: chk.tableCode,
        maxSeats: chk.covers || 2,
        status: 'OCCUPIED',
        check: chk,
      });
    }
  }

  const checkedInRooms: readonly LivePosCheckedInRoom[] = Array.isArray(liveStore.checkedInRooms)
    ? liveStore.checkedInRooms
    : [];
  const defaultCheckedInRoom = checkedInRooms[0]?.roomNumber ?? '';

  const activeTableCode = activeTable ?? primaryCheck?.tableCode ?? '';
  const resolvedActiveTable = activeTable ?? primaryCheck?.tableCode ?? floorTables[0]?.tableCode ?? 'No Active Table';
  const resolvedCoverCount = coverCount ?? primaryCheck?.covers ?? floorTables[0]?.maxSeats ?? 0;

  const activeLiveItems =
    primaryCheck && Array.isArray(primaryCheck.items)
      ? primaryCheck.items.filter(
          (it) => !it.voided && it.fireStatus !== 'VOIDED' && Number(it.quantity ?? 1) > 0,
        )
      : [];
  const voidedLiveItems =
    primaryCheck && Array.isArray(primaryCheck.items)
      ? primaryCheck.items.filter(
          (it) => it.voided === true || it.fireStatus === 'VOIDED' || Number(it.quantity ?? 1) <= 0,
        )
      : [];
  const liveItemMetaByLineId = new Map<string, LivePosCheckItem>();
  for (let idx = 0; idx < activeLiveItems.length; idx++) {
    const it = activeLiveItems[idx]!;
    liveItemMetaByLineId.set(it.lineId || `LINE-${idx + 1}`, it);
  }

  const derivedLinesFromLiveCheck: readonly PosOrderLine[] =
    activeLiveItems.length > 0
      ? activeLiveItems.map((it, idx) => {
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
              sellerVkn: primaryCheck?.sellerVkn || 'VKN_HOTEL_OPCO_01',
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
  const voidedLineIdSet = new Set(voidedLiveItems.map((it) => it.lineId).filter(Boolean));
  if (!orderLines && primaryCheck && Array.isArray(primaryCheck.voidCompEntries)) {
    for (const v of primaryCheck.voidCompEntries) {
      if (v.lineId && voidedLineIdSet.has(v.lineId)) continue;
      const cleanDed = String(v.deductedTry || '0').replace(/[^0-9.-]/g, '') || '0';
      const dedMoney = Money.from(cleanDed, 'TRY');
      grossAccumulator =
        grossAccumulator.toKurus() >= dedMoney.toKurus()
          ? grossAccumulator.subtract(dedMoney)
          : Money.zero('TRY');
    }
  }
  if (!orderLines && primaryCheck && Array.isArray(primaryCheck.discounts) && primaryCheck.discounts.length > 0 && effectiveOrderLines.length > 0) {
    const discInputs: DiscountablePosLineInput[] = effectiveOrderLines.map((ln) => {
      const rate: SupportedKdvRate =
        ln.plu.kdvPercent === 1 ? 1 : ln.plu.kdvPercent === 20 ? 20 : 10;
      return {
        lineId: ln.lineId,
        lineCode: ln.lineId,
        itemName: ln.plu.name,
        quantity: ln.quantity,
        grossBeforeDiscountTry: ln.lineGross.amount.toFixed(2),
        kdvRatePct: rate,
      };
    });
    const persistedDiscs: PersistedPosDiscountInput[] = primaryCheck.discounts.map((d) => ({
      scope: d.scope,
      ...(d.lineId ? { checkLineId: d.lineId } : {}),
      discountType: d.discountType,
      discountValue: d.discountValue,
      discountAmountTry: d.discountAmountTry,
    }));
    const alloc = allocateDiscountsAcrossPosLines(discInputs, persistedDiscs);
    grossAccumulator = Money.from(alloc.totalDiscountedGrossTry, 'TRY');
    taxAccumulator = Money.from(alloc.totalDiscountedKdvTry, 'TRY');
    subtotalAccumulator = Money.from(alloc.totalDiscountedNetTry, 'TRY');
  } else if (!orderLines && primaryCheck?.discountTotalTry && new Decimal(primaryCheck.discountTotalTry).gt(0)) {
    const discDec = Decimal.min(grossAccumulator.amount, new Decimal(primaryCheck.discountTotalTry));
    grossAccumulator = Money.from(grossAccumulator.amount.minus(discDec).toFixed(2), 'TRY');
    if (primaryCheck.vatTryFormatted) {
      taxAccumulator = Money.from(
        String(primaryCheck.vatTryFormatted).replace(/[^0-9.-]/g, '') || '0.00',
        'TRY',
      );
    }
    subtotalAccumulator =
      grossAccumulator.toKurus() >= taxAccumulator.toKurus()
        ? grossAccumulator.subtract(taxAccumulator)
        : Money.zero('TRY');
  } else {
    subtotalAccumulator =
      grossAccumulator.toKurus() >= taxAccumulator.toKurus()
        ? grossAccumulator.subtract(taxAccumulator)
        : Money.zero('TRY');
  }
  const defaultWaterfallShares = allocateKurusWaterfall(grossAccumulator, [1, 1]);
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

  // W2-4.2: Preserve each distinct lineId, seatNumber, courseNumber, modifiers, and allergyNotes
  const groupedOrderLines = effectiveOrderLines.map((line, idx) => {
    const meta = liveItemMetaByLineId.get(line.lineId);
    const modifiers = Array.isArray(meta?.modifiers) ? meta.modifiers : [];
    const allergyNotes = meta?.allergyNotes ?? '';
    return {
      key: `${line.lineId || `LINE-${idx + 1}`}::${idx}`,
      lineId: line.lineId || `LINE-${idx + 1}`,
      code: line.plu.code,
      name: line.plu.name,
      kdvPercent: line.plu.kdvPercent,
      quantity: line.quantity,
      totalAmount: Number(line.lineGross.amount.toFixed(2)),
      currency: line.lineGross.currency || 'TRY',
      seatNumber: meta?.seatNumber,
      courseNumber: meta?.courseNumber,
      modifiers,
      allergyNotes,
    };
  });

  const firstActiveLineId = groupedOrderLines[0]?.lineId ?? '';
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
            <h1 class="editorial-serif" style="font-size:19px;font-weight:500;color:var(--text-primary);margin:0 4px 0 0;line-height:1.2;">
              Touch POS
            </h1>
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
              {activeChecks
                .filter((chk) => chk.checkId !== primaryCheckId)
                .map((chk) => (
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
                    {chk.tableCode} · {chk.covers}p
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
            Tables ({floorTables.length})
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
          {/* Pane 1 (Left): Visual Floor Plan & Open Table Checks */}
          <aside class="atelier-pos-pane" data-pos-pane="tables" style="flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h3 style="font-family:var(--font-sans);font-size:14px;font-weight:600;color:var(--text-primary);margin:0;">
                Floor &amp; Tables
              </h3>
              <span class="atelier-pill atelier-pill--ready">
                {activeChecks.length} Open / {floorTables.length} Total
              </span>
            </div>
            <div class="atelier-pos-floor-grid" data-testid="pos-floor-grid">
              {floorTables.length === 0 ? (
                <div style="grid-column:1 / -1;padding:14px;border-radius:var(--radius-sm);background:var(--bg-subtle);color:var(--text-muted);font-size:12.5px;text-align:center;">
                  No floor tables configured. Select an item to open a check.
                </div>
              ) : (
                floorTables.map((ft) => {
                  const chk = ft.check;
                  const isSelected = chk
                    ? chk.checkId === primaryCheckId
                    : !primaryCheckId && ft.tableCode === resolvedActiveTable;
                  return (
                    <button
                      key={`floor-${ft.tableId}`}
                      type="button"
                      data-testid={chk ? `pos-floor-table-${chk.checkId}` : `pos-floor-vacant-table-${ft.tableCode}`}
                      class={`atelier-pos-table-tile ${isSelected ? 'is-active' : ''} ${ft.status === 'VACANT' ? 'is-vacant' : 'is-occupied'}`}
                      data-table-select={ft.tableCode}
                      data-table-code={ft.tableCode}
                      data-table-status={ft.status}
                      data-check-id={chk?.checkId ?? ''}
                      data-covers={String(chk?.covers ?? ft.maxSeats)}
                    >
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                        <strong style="font-size:13.5px;color:var(--text-primary);">{ft.tableCode}</strong>
                        <span
                          class={ft.status === 'OCCUPIED' ? 'badge badge-amber' : 'badge badge-green'}
                          style="font-size:10px;padding:1px 6px;"
                        >
                          {ft.status}
                        </span>
                      </div>
                      {chk ? (
                        <div style="display:flex;flex-direction:column;gap:2px;width:100%;">
                          <span style="font-size:11.5px;color:var(--text-secondary);">
                            {chk.covers} covers · {chk.items.length} lines
                          </span>
                          <span class="tabular-nums" style="font-size:12.5px;font-weight:600;color:var(--accent-primary);margin-top:2px;">
                            {chk.totalTryFormatted || `${chk.totalTry ?? '0.00'} TRY`}
                          </span>
                        </div>
                      ) : (
                        <div style="display:flex;flex-direction:column;gap:2px;width:100%;">
                          <span style="font-size:11.5px;color:var(--text-muted);">
                            {ft.maxSeats} seats · Tap to open
                          </span>
                          <span style="font-size:11px;color:var(--text-secondary);margin-top:2px;">
                            VACANT
                          </span>
                        </div>
                      )}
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
              <div class="neon-scroll-chips" data-testid="pos-category-chips" style="display:flex;gap:6px;max-width:100%;">
                {[
                  'All',
                  ...Array.from(
                    new Set(
                      menuItems
                        .map((it) => (it.category || '').trim())
                        .filter((c) => c.length > 0),
                    ),
                  ),
                ].map((cat, idx) => (
                  <button
                    key={cat}
                    type="button"
                    data-pos-category={cat}
                    class={`pos-cat-chip ${idx === 0 ? 'is-active' : ''}`}
                    style={
                      idx === 0
                        ? 'padding:5px 12px;font-size:12px;font-weight:600;border-radius:9999px;background:var(--accent-primary-bg);color:var(--accent-primary);border:1px solid var(--accent-primary-bd);white-space:nowrap;flex-shrink:0;'
                        : 'padding:5px 12px;font-size:12px;font-weight:500;border-radius:9999px;background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border-hairline);white-space:nowrap;flex-shrink:0;'
                    }
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div data-testid="pos-menu-grid" class="atelier-pos-menu-grid">
              {menuItems.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  data-testid={`pos-menu-item-${item.code}`}
                  data-category={item.category}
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
                  data-station={item.station}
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
                      {item.priceTry} TRY
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Course Dispatch Bar */}
            <div style="padding:12px 14px;background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">Kitchen Course Dispatch</span>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                {Array.from(
                  new Set([
                    1,
                    2,
                    3,
                    4,
                    5,
                    ...menuItems.map((it) => Math.max(1, Math.floor(Number(it.courseNumber) || 1))),
                  ]),
                )
                  .sort((a, b) => a - b)
                  .map((courseNum) => (
                    <button
                      key={`fire-course-${courseNum}`}
                      type="button"
                      class="btn btn-secondary"
                      style="min-height:40px;"
                      data-testid={`pos-fire-course-${courseNum}-btn`}
                      data-action="pos-fire-course"
                      data-check-id={primaryCheckId}
                      data-table-code={resolvedActiveTable}
                      data-course={String(courseNum)}
                      data-course-number={String(courseNum)}
                    >
                      Fire Course {courseNum}
                    </button>
                  ))}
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
                    {Array.from(
                      {
                        length: Math.max(
                          12,
                          resolvedCoverCount,
                          ...activeLiveItems.map((it) => Math.max(1, Math.floor(Number(it.seatNumber ?? 1) || 1))),
                        ),
                      },
                      (_, idx) => idx + 1,
                    ).map((seatNum) => (
                      <option key={`seat-${seatNum}`} value={String(seatNum)} selected={seatNum === 1}>
                        Seat {seatNum}
                      </option>
                    ))}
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
                  <input
                    type="hidden"
                    data-testid="pos-void-target-line-id"
                    value={firstActiveLineId}
                  />
                  <select data-testid="pos-void-operation-select">
                    <option value="MANAGER_VOID" selected>Manager Void</option>
                    <option value="VIP_COMP_TREAT">VIP Complimentary</option>
                  </select>
                  <select data-testid="pos-void-reason-input">
                    <option value="GUEST_CHANGED_MIND" selected>Guest Changed Mind</option>
                    <option value="KITCHEN_ERROR">Kitchen Error</option>
                    <option value="WAIT_TIME">Wait Time</option>
                    <option value="COMP_VIP">VIP Comp</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    data-testid="pos-void-quantity-input"
                    value=""
                    placeholder="Void Qty (All)"
                    style="width:110px;"
                  />
                  <input
                    type="text"
                    data-testid="pos-supervisor-actor-input"
                    value=""
                    placeholder="Supervisor Actor ID"
                    style="width:140px;"
                  />
                  <input
                    type="password"
                    data-testid="pos-manager-pin-input"
                    value=""
                    placeholder="Supervisor PIN"
                    style="width:130px;"
                  />
                  <button
                    type="button"
                    data-testid="pos-manager-void-btn"
                    data-action="pos-void-or-comp-item"
                    data-check-id={primaryCheckId}
                    data-line-id={firstActiveLineId}
                    class="btn btn-secondary"
                  >
                    Apply Void / Comp
                  </button>
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">
                  <select data-testid="pos-discount-type-select">
                    <option value="PERCENT" selected>Discount (%)</option>
                    <option value="FIXED_TRY">Discount (TRY)</option>
                  </select>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    data-testid="pos-discount-value-input"
                    value=""
                    placeholder="Value (% or TRY)"
                    style="width:125px;"
                  />
                  <input
                    type="text"
                    data-testid="pos-discount-reason-input"
                    value="GUEST_RECOVERY"
                    placeholder="Discount Reason"
                    style="width:150px;"
                  />
                  <button
                    type="button"
                    data-testid="pos-apply-discount-btn"
                    data-action="pos-apply-discount"
                    data-check-id={primaryCheckId}
                    class="btn btn-secondary"
                  >
                    Apply Discount
                  </button>
                </div>
              </div>
            </details>
          </div>

          {/* Pane 3 (Right): Sticky Active Check Receipt (Grouped Lines + Pinned Totals) */}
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
                  <span
                    data-testid="pos-check-server-badge"
                    class="badge badge-blue font-mono"
                    style="margin-left:6px;font-size:10.5px;"
                  >
                    {primaryCheck?.serverName || primaryCheck?.waiterUserId || 'Floor Staff'}
                  </span>
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex-shrink:0;">
                  <input
                    type="text"
                    data-testid="pos-reassign-server-input"
                    placeholder="Server Actor ID"
                    style="width:120px;font-size:11.5px;padding:3px 6px;"
                  />
                  <button
                    type="button"
                    data-testid="pos-reassign-server-btn"
                    data-action="pos-reassign-server"
                    data-check-id={primaryCheckId}
                    class="neon-row-btn"
                  >
                    Reassign Server
                  </button>
                  <select
                    data-testid="pos-transfer-item-target-select"
                    style="font-size:11.5px;padding:3px 6px;"
                  >
                    <option value="">Move Item To...</option>
                    {activeChecks
                      .filter((chk) => chk.checkId !== primaryCheckId)
                      .map((chk) => (
                        <option key={`xfer-${chk.checkId}`} value={chk.checkId}>
                          {chk.tableCode} ({chk.checkId})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    data-testid="pos-transfer-item-btn"
                    data-action="pos-transfer-item"
                    data-check-id={primaryCheckId}
                    data-line-id={firstActiveLineId}
                    class="neon-row-btn"
                  >
                    Transfer Item
                  </button>
                  <input
                    type="text"
                    data-testid="pos-transfer-target-table-input"
                    placeholder="Target Table (e.g. T-15)"
                    style="width:120px;font-size:11.5px;padding:3px 6px;"
                  />
                  <button
                    type="button"
                    data-testid="pos-transfer-table-btn"
                    data-action="pos-transfer-table"
                    data-check-id={primaryCheckId}
                    data-table-code={activeTableCode}
                    class="neon-row-btn"
                  >
                    Transfer Table
                  </button>
                  <select
                    data-testid="pos-merge-target-check-select"
                    style="font-size:11.5px;padding:3px 6px;"
                  >
                    <option value="">Merge Target...</option>
                    {activeChecks
                      .filter((chk) => chk.checkId !== primaryCheckId)
                      .map((chk) => (
                        <option key={chk.checkId} value={chk.checkId}>
                          {chk.tableCode} ({chk.checkId})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    data-testid="pos-merge-tables-btn"
                    data-action="pos-merge-tables"
                    data-check-id={primaryCheckId}
                    data-table-code={activeTableCode}
                    class="neon-row-btn"
                  >
                    Merge Table
                  </button>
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
                  <div data-pos-empty-placeholder="true" style="padding:28px 16px;text-align:center;font-size:13px;color:var(--text-muted);">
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
                          <input
                            type="checkbox"
                            data-testid={`pos-split-item-checkbox-${line.lineId}`}
                            data-split-line-id={line.lineId}
                            title="Select item for BY_ITEM split"
                          />
                          <span
                            data-pos-line-qty="true"
                            class="font-mono"
                            style="flex-shrink:0;font-size:12px;font-weight:600;padding:2px 7px;border-radius:4px;background:var(--accent-primary-bg);color:var(--accent-primary);"
                          >
                            {line.quantity}×
                          </span>
                          <div style="min-width:0;flex:1;">
                            <div class="neon-pos-line-title">{line.name}</div>
                            <div style="font-size:11px;color:var(--text-muted);display:flex;flex-wrap:wrap;align-items:center;gap:4px;">
                              <span>VAT {line.kdvPercent}%</span>
                              {line.seatNumber !== undefined ? (
                                <span data-testid={`pos-line-seat-${line.lineId}`} class="font-mono">
                                  · Seat {line.seatNumber}
                                </span>
                              ) : null}
                              {line.courseNumber !== undefined ? (
                                <span data-testid={`pos-line-course-${line.lineId}`} class="font-mono">
                                  · C{line.courseNumber}
                                </span>
                              ) : null}
                              {line.modifiers.map((mod) => (
                                <span
                                  key={`${line.lineId}-${mod}`}
                                  data-testid={`pos-line-modifier-${line.lineId}`}
                                  style="padding:1px 5px;border-radius:4px;background:var(--surface-2);border:1px solid var(--border-hairline);font-size:10.5px;"
                                >
                                  {mod}
                                </span>
                              ))}
                              {line.allergyNotes ? (
                                <span
                                  data-testid={`pos-line-allergy-${line.lineId}`}
                                  style="padding:1px 5px;border-radius:4px;background:var(--status-danger-bg, rgba(239,68,68,0.12));color:var(--status-danger);font-size:10.5px;font-weight:600;"
                                >
                                  ALLERGY: {line.allergyNotes}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                          <div class="neon-pos-line-meta">
                            {line.totalAmount.toFixed(2)} {line.currency}
                          </div>
                          <button
                            type="button"
                            data-testid={`pos-void-line-btn-${line.lineId}`}
                            data-action="pos-void-or-comp-item"
                            data-check-id={primaryCheckId}
                            data-line-id={line.lineId}
                            data-item-code={line.code}
                            data-item-name={line.name}
                            data-amount-try={line.totalAmount.toFixed(2)}
                            class="neon-row-btn"
                            style="font-size:11px;padding:2px 7px;color:var(--status-danger);"
                          >
                            Void
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
                {voidedLiveItems.length > 0 ? (
                  <details
                    data-testid="pos-voided-lines-audit"
                    style="padding:8px 14px;border-top:1px dashed var(--border-hairline);font-size:11.5px;color:var(--text-muted);"
                  >
                    <summary style="cursor:pointer;">
                      Voided Audit ({voidedLiveItems.length})
                    </summary>
                    <div style="display:flex;flex-direction:column;gap:4px;margin-top:6px;">
                      {voidedLiveItems.map((vit, vIdx) => (
                        <div
                          key={`voided-${vit.lineId || vIdx}`}
                          data-testid={`pos-voided-line-${vit.lineId || vIdx}`}
                          style="display:flex;justify-content:space-between;text-decoration:line-through;opacity:0.65;"
                        >
                          <span>{vit.quantity || 1}× {vit.name}</span>
                          <span class="font-mono">{vit.voidReasonCode || 'VOIDED'}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>

              <div class="check-summary-footer" style="padding:14px 16px;background:var(--surface-2);border-top:1px solid var(--border-hairline);display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-secondary);">
                  <span>Subtotal</span>
                  <span data-testid="pos-check-subtotal" class="font-mono">{subtotalAccumulator.format()}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-secondary);">
                  <span>VAT (KDV)</span>
                  <span data-testid="pos-check-vat" class="font-mono">{taxAccumulator.format()}</span>
                </div>
                <div class="summary-row total-row">
                  <span>Total Gross:</span>
                  <span data-testid="pos-check-total" class="grand-total font-mono">
                    {grossAccumulator.format()}
                  </span>
                </div>
              </div>

              {/* Split-Check & Seat Allocation Panel */}
              <div
                data-testid="pos-split-check-panel"
                class="p-3 mt-3 rounded border space-y-2.5"
                style="background: var(--surface-2); border-color: var(--border-hairline); border-radius: var(--radius-sm);"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 style="font-size:12.5px;font-weight:600;color:var(--text-primary);margin:0;">
                      Check Split &amp; Seat Allocation
                    </h4>
                    <span style="font-size:11.5px;color:var(--text-muted);">
                      Mode: {activeSplitModeLabel === 'BY_SEAT' ? 'By Seat' : activeSplitModeLabel === 'BY_ITEM' ? 'By Item' : 'Equal Split'}
                    </span>
                  </div>
                  <span
                    data-testid="pos-zero-residual-badge"
                    class="atelier-pill atelier-pill--ready"
                    style="background:var(--accent-primary-bg);color:var(--accent-primary);border:1px solid var(--accent-primary-bd);font-size:11px;font-weight:600;"
                  >
                    Balanced
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <label style="color:var(--text-secondary);font-size:12px;">Split Count:</label>
                  <select
                    data-testid="pos-split-count-select"
                    class="px-2 py-1 rounded border text-xs"
                    style="background: var(--bg-surface); border-color: var(--border-subtle); color: var(--text-primary);"
                  >
                    {Array.from(
                      { length: Math.max(11, Math.max(12, resolvedCoverCount) - 1) },
                      (_, idx) => idx + 2,
                    ).map((splitWay) => (
                      <option key={`split-${splitWay}`} value={String(splitWay)} selected={splitWay === 2}>
                        {splitWay}-Way Split (Seats 1–{splitWay})
                      </option>
                    ))}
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
                    Fiscal Receipt PDF
                  </a>
                </div>

                <div
                  data-testid="pos-split-subchecks-list"
                  class="space-y-1.5 pt-2 border-t"
                  style="border-color: var(--border-hairline);"
                >
                  {activeSubChecks.map((sub) => (
                    <div
                      key={sub.subCheckId}
                      data-testid={`pos-subcheck-${sub.subCheckId}`}
                      class="flex items-center justify-between gap-2 text-xs font-mono p-2 rounded border"
                      style="background: var(--bg-surface); border-color: var(--border-hairline);"
                    >
                      <span style="color:var(--text-secondary);font-weight:600;">
                        {sub.subCheckId} ({sub.seatLabel ?? `Seat ${sub.shareIndex}`})
                      </span>
                      <div class="flex items-center gap-2">
                        <span style="color:var(--text-primary);font-weight:700;">{sub.amountTry} TRY</span>
                        {sub.status === 'SETTLED' ? (
                          <span class="badge badge-green" data-testid={`pos-subcheck-settled-${sub.subCheckId}`}>
                            SETTLED
                          </span>
                        ) : (
                          <div class="flex items-center gap-1.5">
                            <select
                              id={`pos-subcheck-tender-${sub.subCheckId}`}
                              data-testid={`pos-subcheck-tender-${sub.subCheckId}`}
                              data-subcheck-id={sub.subCheckId}
                              aria-label={`Tender method for ${sub.subCheckId}`}
                              class="px-1.5 py-0.5 rounded border text-xs"
                              style="background:var(--surface-2);border-color:var(--border-subtle);color:var(--text-primary);font-size:11px;"
                            >
                              <option value="CASH">CASH</option>
                              <option value="CARD">CARD</option>
                              <option value="ROOM_CHARGE">ROOM_CHARGE</option>
                            </select>
                            <button
                              type="button"
                              data-testid={`pos-pay-subcheck-btn-${sub.subCheckId}`}
                              data-action="pos-settle-subcheck"
                              data-check-id={primaryCheckId}
                              data-subcheck-id={sub.subCheckId}
                              data-amount-try={sub.amountTry}
                              class="neon-row-btn neon-row-btn--accent"
                              style="font-size:11px;padding:2px 8px;"
                            >
                              Pay Sub-Check
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* NFC Wristband Tap-to-Pay & Fiscal Settlement Panel */}
            <div data-testid="nfc-wristband-panel" class="nfc-wristband-panel" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
              <div class="wristband-header flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="nfc-icon text-xs font-mono font-bold badge badge-blue">NFC</span>
                  <h4 style="font-size:13.5px;font-weight:600;color:var(--text-primary);margin:0;">MIFARE NFC Wristband Tap-to-Pay</h4>
                </div>
                <span data-testid="nfc-wristband-uid" class="badge badge-blue font-mono">
                  {wristbandUid}
                </span>
              </div>

              <div class="wristband-telemetry grid grid-cols-2 gap-2 text-xs mt-2">
                <div class="telemetry-item p-2 rounded border" style="background:var(--surface-2);border-color:var(--border-hairline);">
                  <span class="label block" style="color:var(--text-muted);">Offline Floor Limit:</span>
                  <span class="val font-mono font-bold" style="color:var(--text-primary);">{offlineFloorLimitTry} TRY</span>
                </div>
                <div class="telemetry-item p-2 rounded border" style="background:var(--surface-2);border-color:var(--border-hairline);">
                  <span class="label block" style="color:var(--text-muted);">Zone Age Policy:</span>
                  <span
                    class={`badge ${isAdultZone ? 'badge-amber' : 'badge-green'}`}
                    data-testid="zone-age-badge"
                  >
                    {isAdultZone ? 'TAPDK 18+ Zone' : 'Family / All-Ages Zone'}
                  </span>
                </div>
              </div>

              <div class="mt-2">
                <label
                  for="pos-nfc-room-input"
                  style="display:block;font-size:11.5px;color:var(--text-secondary);margin-bottom:4px;font-weight:500;"
                >
                  Guest Room # / PNR / Wristband UID ({checkedInRooms.length} Checked-In)
                </label>
                <input
                  id="pos-nfc-room-input"
                  name="roomNumber"
                  type="text"
                  list="pos-checked-in-rooms-datalist"
                  data-testid="pos-nfc-room-input"
                  value={defaultCheckedInRoom}
                  placeholder="Select checked-in room #, PNR, or tap NFC wristband"
                  class="w-full px-2.5 py-1.5 rounded border text-xs font-mono"
                  style="background:var(--surface-2);border-color:var(--border-subtle);color:var(--text-primary);"
                />
                <datalist id="pos-checked-in-rooms-datalist">
                  {checkedInRooms.map((r) => (
                    <option key={r.roomNumber} value={r.roomNumber}>
                      {r.roomNumber}
                      {r.guestName ? ` — ${r.guestName}` : ''}
                      {r.pnrCode ? ` (${r.pnrCode})` : ''}
                    </option>
                  ))}
                </datalist>
                <div
                  data-testid="nfc-wristband-guest-info"
                  style="font-size:11px;color:var(--text-muted);margin-top:4px;"
                >
                  Tap wristband to resolve live room, guest VIP tier, and daily spend cap.
                </div>
                <div style="margin-top:8px;">
                  <label
                    for="pos-tip-amount-input"
                    style="display:block;font-size:11.5px;color:var(--text-secondary);margin-bottom:4px;font-weight:500;"
                  >
                    Optional Staff Tip / Bahşiş (TRY, KDV-Exempt GL 335.02.001)
                  </label>
                  <input
                    id="pos-tip-amount-input"
                    name="tipAmountTry"
                    type="number"
                    min="0"
                    step="0.01"
                    data-testid="pos-tip-amount-input"
                    value=""
                    placeholder="0.00"
                    class="w-full px-2.5 py-1.5 rounded border text-xs font-mono"
                    style="background:var(--surface-2);border-color:var(--border-subtle);color:var(--text-primary);"
                  />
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
                    data-room-source="pos-nfc-room-input"
                    data-room-number={defaultCheckedInRoom}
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
  /** Authoritative server timestamp (ISO-8601) used for KDS SLA elapsed calculation instead of browser Date.now(). */
  readonly serverNowIso?: string;
  /** Optional custom ordered course labels (1-indexed). Defaults to 6 standard courses + dynamic COURSE_N. */
  readonly courseLabels?: readonly string[];
}

const DEFAULT_KDS_COURSE_LABELS: readonly string[] = [
  'STARTER',
  'MAIN',
  'DESSERT',
  'APPETIZER',
  'SOUP_SALAD',
  'BEVERAGE',
];

export const CoursePacedKdsScreen: FC<CoursePacedKdsScreenProps> = ({
  stationCode = 'KDS-HOT-LINE',
  tickets,
  eightySixItems = [],
  buffetPans = [],
  turnstileHeadcount = 0,
  onBumpTicket,
  liveState,
  tenantId,
  serverNowIso,
  courseLabels: customCourseLabels,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
  const liveTickets = liveStore.kdsTickets ?? liveStore.tickets ?? [];
  const resolvedServerNowIso =
    serverNowIso ??
    (liveStore as { readonly serverNowIso?: string }).serverNowIso;
  const parsedServerNowMs = resolvedServerNowIso ? Date.parse(resolvedServerNowIso) : Number.NaN;
  const effectiveCourseLabels =
    customCourseLabels && customCourseLabels.length > 0
      ? customCourseLabels
      : DEFAULT_KDS_COURSE_LABELS;

  const liveTicketById = new Map<string, LiveKdsTicket>();
  for (const lt of liveTickets) {
    liveTicketById.set(lt.ticketId, lt);
  }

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
      lt.status === 'HOLD' || lt.status === 'HELD'
        ? 'HOLD_COURSE'
        : lt.status === 'IN_PREP'
          ? 'PREP_IN_PROGRESS'
          : lt.status === 'PLATED' || lt.status === 'READY'
            ? 'EXPO_READY'
            : lt.status === 'BUMPED' || lt.status === 'SERVED'
              ? 'TABLE_DELIVERED'
              : lt.status === 'VOID_ALERT'
                ? 'VOIDED_CANCELLED'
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
            <h1 class="editorial-serif" style="font-size:19px;font-weight:500;color:var(--text-primary);margin:0 6px 0 0;line-height:1.2;">
              Kitchen Display
            </h1>
            <span class="station-badge badge badge-blue font-mono" data-testid="kds-station-badge">
              Station: {stationCode}
            </span>
            <span class="active-tickets-counter badge font-mono">
              Active Tickets: {effectiveTickets.length}
            </span>
            <div class="neon-scroll-chips flex gap-1.5" style="max-width:100%;">
              {['All Stations', 'Hot Grill', 'Cold Garde Manger', 'Pastry & Thermal Bar'].map((stLabel, idx) => (
                <button
                  key={stLabel}
                  type="button"
                  data-kds-station={stLabel}
                  class={`badge ${idx === 0 ? 'badge-blue is-active' : ''}`}
                  style="cursor:pointer;white-space:nowrap;flex-shrink:0;"
                >
                  {stLabel}
                </button>
              ))}
            </div>
          </div>

          {/* 86'd Item Countdown Bar (Hidden cleanly when 0 items are low/out) */}
          {eightySixItems.length > 0 && (
            <div data-testid="eighty-six-item-bar" class="eighty-six-bar">
              <div data-testid="eighty-six-bar" class="eighty-six-bar">
                <span class="eighty-six-title text-xs font-bold text-rose-400">LOW STOCK / 86&apos;D:</span>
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
          )}
        </header>

        {/* Main KDS Grid: High-Contrast Course-Paced Ticket Cards */}
        <div data-testid="kds-tickets-grid" class="kds-tickets-grid">
          {effectiveTickets.length === 0 ? (
            <div class="kds-empty-placeholder">No pending tickets fired for this station.</div>
          ) : (
            effectiveTickets.map((ticket) => {
              const createdMs =
                ticket.createdAt instanceof Date
                  ? ticket.createdAt.getTime()
                  : new Date(ticket.createdAt).getTime();
              const referenceNowMs = Number.isFinite(parsedServerNowMs) ? parsedServerNowMs : createdMs;
              const elapsedSec =
                Number.isFinite(createdMs) && Number.isFinite(referenceNowMs)
                  ? Math.max(0, Math.floor((referenceNowMs - createdMs) / 1000))
                  : 0;
              const elapsedMinutes = Math.floor(elapsedSec / 60);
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
                  ? 'var(--status-ok)'
                  : slaStatus === 'WARNING'
                    ? 'var(--status-warn)'
                    : 'var(--status-danger)';
              const rawLiveTicket = liveTicketById.get(ticket.ticketId);
              const ticketAllergyNotes =
                rawLiveTicket?.allergyNotes ||
                rawLiveTicket?.items.map((i) => i.allergyNotes).filter(Boolean).join(' · ') ||
                '';
              const isVoidAlert = rawLiveTicket?.ticketType === 'VOID_ALERT' || ticket.state === 'VOIDED_CANCELLED';
              const pacingLabel = isVoidAlert
                ? 'VOID ALERT'
                : ticket.state === 'HOLD_COURSE'
                  ? 'HELD'
                  : ticket.state === 'PREP_IN_PROGRESS'
                    ? 'IN PREP'
                    : ticket.state === 'EXPO_READY'
                      ? 'READY'
                      : ticket.state === 'TABLE_DELIVERED'
                        ? 'SERVED'
                        : 'FIRED';

              return (
                <div
                  key={ticket.ticketId}
                  data-testid={`kds-ticket-${ticket.ticketId}`}
                  data-ticket-stations={ticket.items.map((it) => it.stationCode).join(',')}
                  class={`kds-ticket-card state-${ticket.state.toLowerCase()}`}
                  style={`background: var(--bg-surface); border: 1px solid ${isVoidAlert || ticketAllergyNotes ? 'var(--status-danger)' : 'var(--border-hairline)'}; border-top: 4px solid ${isVoidAlert ? 'var(--status-danger)' : slaBarColor}; border-radius: var(--radius-md); padding: 14px;`}
                >
                  {ticketAllergyNotes && (
                    <div
                      data-testid={`kds-allergy-alert-${ticket.ticketId}`}
                      class="mb-2 p-2 rounded text-xs font-bold"
                      style="background: var(--status-alert-bg); border: 1px solid var(--status-danger); color: var(--status-alert-text);"
                    >
                      ALLERGY ALERT: {ticketAllergyNotes}
                    </div>
                  )}
                  {isVoidAlert && (
                    <div
                      data-testid={`kds-void-alert-${ticket.ticketId}`}
                      class="mb-2 p-2 rounded text-xs font-bold"
                      style="background: var(--status-alert-bg); border: 1px solid var(--status-danger); color: var(--status-alert-text);"
                    >
                      VOID / DO NOT PREPARE
                    </div>
                  )}
                  <div class="ticket-top flex items-center justify-between gap-2">
                    <span class="ticket-table font-bold" style="color:var(--text-primary);">Table {ticket.tableNumber}</span>
                    <span class="ticket-id font-mono text-xs" style="color:var(--text-muted);">#{ticket.ticketId.slice(-6)}</span>
                    {/* SLA countdown badge */}
                    <span
                      data-testid={`sla-badge-${ticket.ticketId}`}
                      class={`sla-countdown-badge badge font-mono ${slaBadgeClass}`}
                    >
                      <span
                        data-testid={`kds-sla-badge-${ticket.ticketId}`}
                        data-clock-source={Number.isFinite(parsedServerNowMs) ? 'server' : 'ticket-origin'}
                        data-server-now-iso={resolvedServerNowIso ?? ''}
                      >
                        SLA: {(() => {
                          const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
                          const ss = String(elapsedSec % 60).padStart(2, '0');
                          return `${mm}:${ss}`;
                        })()} ({slaStatus === 'ON_TIME' ? 'On Time' : slaStatus === 'WARNING' ? 'Warning' : 'Urgent'})
                      </span>
                    </span>
                  </div>

                  <div class="ticket-state-pill flex items-center justify-between text-xs mt-2">
                    <span data-testid={`kds-ticket-status-${ticket.ticketId}`} style="color:var(--text-secondary);">
                      Status: {ticket.state === 'HOLD_COURSE' ? 'Held' : ticket.state === 'PREP_IN_PROGRESS' ? 'In Prep' : ticket.state === 'EXPO_READY' ? 'Ready' : ticket.state === 'TABLE_DELIVERED' ? 'Delivered' : 'Fired'}
                    </span>
                    <span data-testid={`kds-ticket-pacing-${ticket.ticketId}`} class="badge font-mono">
                      {pacingLabel}
                    </span>
                  </div>

                  <div class="ticket-items-list space-y-1.5 mt-2">
                    {ticket.items.map((it, idx) => {
                      const courseNum = Math.max(
                        1,
                        parseInt(new Decimal(it.courseIndex).toFixed(0), 10) || 1,
                      );
                      const courseName =
                        effectiveCourseLabels[courseNum - 1] ?? `COURSE_${courseNum}`;
                      return (
                        <div key={`item-${idx}`} class="ticket-item-row flex items-center justify-between p-2 rounded border" style="background: var(--surface-2); border-color: var(--border-hairline);">
                          <div class="flex items-center gap-2">
                            <span class="item-course-badge badge font-mono">{courseName}</span>
                            <span class="item-qty font-mono font-bold" style="color:var(--text-primary);">{it.quantity}×</span>
                            <span class="item-name font-medium" style="color:var(--text-primary);">{it.pluName}</span>
                          </div>
                          <span class="text-xs font-mono" style="color:var(--text-muted);">{it.stationCode}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div class="ticket-footer pt-2 flex flex-wrap gap-2">
                    {/* Ticket Stage Progression (START PREP -> READY -> BUMP / SERVED) & Recall Controls */}
                    {ticket.state === 'TABLE_DELIVERED' ? (
                      <button
                        type="button"
                        data-testid={`kds-recall-btn-${ticket.ticketId}`}
                        data-action="kds-recall-ticket"
                        data-ticket-id={ticket.ticketId}
                        class="btn btn-secondary w-full"
                      >
                        RECALL TICKET
                      </button>
                    ) : (
                      <div style="display:flex;flex-wrap:wrap;gap:6px;width:100%;">
                        <button
                          type="button"
                          data-testid={`kds-start-prep-btn-${ticket.ticketId}`}
                          data-action="kds-stage-ticket"
                          data-next-status="IN_PREP"
                          data-ticket-id={ticket.ticketId}
                          data-station={ticket.items[0]?.stationCode || ''}
                          class={`btn btn-sm ${ticket.state === 'PREP_IN_PROGRESS' ? 'btn-primary' : 'btn-secondary'}`}
                          style="flex:1;min-width:92px;"
                        >
                          START PREP
                        </button>
                        <button
                          type="button"
                          data-testid={`kds-ready-btn-${ticket.ticketId}`}
                          data-action="kds-stage-ticket"
                          data-next-status="READY"
                          data-ticket-id={ticket.ticketId}
                          data-station={ticket.items[0]?.stationCode || ''}
                          class={`btn btn-sm ${ticket.state === 'EXPO_READY' ? 'btn-primary' : 'btn-secondary'}`}
                          style="flex:1;min-width:82px;"
                        >
                          READY
                        </button>
                        <button
                          type="button"
                          data-testid={`kds-bump-btn-${ticket.ticketId}`}
                          data-action="kds-bump-ticket"
                          data-next-status="SERVED"
                          data-ticket-id={ticket.ticketId}
                          data-station={ticket.items[0]?.stationCode || ''}
                          class="btn btn-sm btn-primary btn-kds-bump"
                          style="flex:1;min-width:110px;"
                          onClick={() => onBumpTicket?.(ticket.ticketId)}
                        >
                          BUMP / SERVED
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Open-Buffet Stations & Guest Count Strip */}
        <footer data-testid="fnb-04-buffet-monitor" class="buffet-monitor-widget" style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:var(--radius-md);padding:14px;">
          <div data-testid="buffet-monitor-widget" class="space-y-3">
            <div class="buffet-widget-header flex flex-wrap items-center justify-between gap-2">
              <div style="min-width:0;">
                <h4 style="font-size:13.5px;font-weight:600;color:var(--text-primary);margin:0;">Buffet Stations &amp; Guest Count</h4>
                <p style="font-size:12px;color:var(--text-muted);margin:2px 0 0;">Live serving pan weights and dining room occupancy</p>
              </div>
              <div class="flex flex-wrap items-center gap-2" style="max-width:100%;">
                {buffetPans.length > 0 && (
                  <span class="pan-recommendation badge badge-amber">
                    {buffetPans.some((p) => p.currentNetWeightKg <= p.replenishmentThresholdKg)
                      ? 'Replenish Low Pan'
                      : `${buffetPans.length} Pans Active`}
                  </span>
                )}
                <span data-testid="turnstile-headcount-badge" class="headcount-badge badge badge-blue font-mono" style="white-space:normal;word-break:break-word;">
                  Guests Seated: {turnstileHeadcount}
                </span>
              </div>
            </div>

            {buffetPans.length > 0 && (
              <div class="buffet-pans-tray grid grid-cols-1 md:grid-cols-3 gap-3">
                {buffetPans.map((pan) => (
                  <div
                    key={pan.panId}
                    data-testid={`buffet-pan-${pan.panId}`}
                    class="pan-telemetry-item p-3 rounded-lg border flex flex-col gap-1"
                    style="background:var(--surface-2);border-color:var(--border-hairline);"
                  >
                    <div class="flex items-center justify-between">
                      <span class="pan-name font-bold" style="color:var(--text-primary);">{pan.foodItemName}</span>
                      <span class="pan-type badge font-mono">{pan.panStandardType}</span>
                    </div>
                    <span class="pan-status text-xs font-mono text-emerald-400">
                      Net: {pan.currentNetWeightKg} kg / {pan.initialIssuedWeightKg} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
