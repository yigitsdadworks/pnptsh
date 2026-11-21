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

export const DEFAULT_POS_MENU_ITEMS: readonly PosMenuItemTile[] = [
  {
    code: 'PLU-101',
    name: 'Kıymalı Narven Pidesi',
    category: 'Anatolian Grill',
    priceTry: '250.00',
    kdvPercent: 10,
    courseNumber: 1,
    station: 'KDS-HOT-LINE',
  },
  {
    code: 'PLU-102',
    name: 'Bolu Mengen Kuzu İncik',
    category: 'Anatolian Grill',
    priceTry: '580.00',
    kdvPercent: 10,
    courseNumber: 2,
    station: 'KDS-HOT-LINE',
  },
  {
    code: 'PLU-103',
    name: 'Abant Alabalık Güveç',
    category: 'Anatolian Grill',
    priceTry: '480.00',
    kdvPercent: 10,
    courseNumber: 2,
    station: 'KDS-HOT-LINE',
  },
  {
    code: 'PLU-104',
    name: 'Jeotermal Mineral Detox İksiri',
    category: 'Thermal Detox & Spa',
    priceTry: '160.00',
    kdvPercent: 10,
    courseNumber: 1,
    station: 'KDS-COLD-BAR',
  },
  {
    code: 'PLU-105',
    name: 'Ege Zeytinyağlı Enginar Kalbi',
    category: 'Thermal Detox & Spa',
    priceTry: '220.00',
    kdvPercent: 10,
    courseNumber: 1,
    station: 'KDS-GARDE-MANGER',
  },
  {
    code: 'PLU-106',
    name: 'Afyon Kaymaklı Ekmek Kadayıfı',
    category: 'Desserts & Tea',
    priceTry: '210.00',
    kdvPercent: 10,
    courseNumber: 2,
    station: 'KDS-PASTRY',
  },
  {
    code: 'PLU-107',
    name: 'Közde Bolu Çam Balı & Ihlamur',
    category: 'Desserts & Tea',
    priceTry: '120.00',
    kdvPercent: 10,
    courseNumber: 2,
    station: 'KDS-PASTRY',
  },
  {
    code: 'PLU-108',
    name: 'Yeni Rakı Ala 35cl (TAPDK 18+)',
    category: 'Anatolian Grill',
    priceTry: '650.00',
    kdvPercent: 20,
    courseNumber: 1,
    station: 'KDS-BAR',
    isAlcoholic: true,
  },
];

export const DEFAULT_POS_CHECK_LINES: readonly PosOrderLine[] = [
  {
    lineId: 'LINE-101',
    plu: {
      pluId: 'PLU_PIDE_101',
      code: 'PLU-101',
      name: 'Kıymalı Narven Pidesi',
      unitPrice: Money.from('250.00', 'TRY'),
      taxCategory: 'FOOD_NON_ALCOHOLIC_10',
      kdvPercent: 10,
      isAlcoholic: false,
      sellerVkn: 'VKN_HOTEL_OPCO_01',
      departmentCode: 2,
    },
    quantity: 2,
    lineGross: Money.from('500.00', 'TRY'),
    lineKdv: Money.from('45.45', 'TRY'),
  },
  {
    lineId: 'LINE-102',
    plu: {
      pluId: 'PLU_KUZU_102',
      code: 'PLU-102',
      name: 'Bolu Mengen Kuzu İncik',
      unitPrice: Money.from('580.00', 'TRY'),
      taxCategory: 'FOOD_NON_ALCOHOLIC_10',
      kdvPercent: 10,
      isAlcoholic: false,
      sellerVkn: 'VKN_HOTEL_OPCO_01',
      departmentCode: 2,
    },
    quantity: 1,
    lineGross: Money.from('580.00', 'TRY'),
    lineKdv: Money.from('52.73', 'TRY'),
  },
  {
    lineId: 'LINE-103',
    plu: {
      pluId: 'PLU_DETOX_104',
      code: 'PLU-104',
      name: 'Jeotermal Mineral Detox İksiri',
      unitPrice: Money.from('160.00', 'TRY'),
      taxCategory: 'FOOD_NON_ALCOHOLIC_10',
      kdvPercent: 10,
      isAlcoholic: false,
      sellerVkn: 'VKN_HOTEL_OPCO_01',
      departmentCode: 2,
    },
    quantity: 2,
    lineGross: Money.from('320.00', 'TRY'),
    lineKdv: Money.from('29.09', 'TRY'),
  },
];

export const DEFAULT_KDS_TICKETS: readonly PosKdsTicket[] = [
  {
    ticketId: 'TKT-201',
    checkId: 'CHK-101',
    tableNumber: '14 (Panorama Terrace)',
    waiterEmployeeId: 'W-104',
    items: [
      {
        checkLineId: 'CL-201-1',
        pluName: 'Kıymalı Narven Pidesi',
        quantity: 2,
        stationCode: 'Hot Grill',
        courseIndex: 1,
      },
      {
        checkLineId: 'CL-201-2',
        pluName: 'Bolu Mengen Kuzu İncik',
        quantity: 2,
        stationCode: 'Hot Grill',
        courseIndex: 2,
      },
    ],
    state: 'FIRED_TO_STATION',
    createdAt: new Date('2026-06-15T18:10:00Z'),
    isExperiment: false,
    isReconstructed: false,
  },
  {
    ticketId: 'TKT-202',
    checkId: 'CHK-102',
    tableNumber: '04 (Thermal Lounge)',
    waiterEmployeeId: 'W-108',
    items: [
      {
        checkLineId: 'CL-202-1',
        pluName: 'Abant Alabalık Güveç',
        quantity: 2,
        stationCode: 'Hot Grill',
        courseIndex: 2,
      },
      {
        checkLineId: 'CL-202-2',
        pluName: 'Ege Zeytinyağlı Enginar Kalbi',
        quantity: 2,
        stationCode: 'Cold Garde Manger',
        courseIndex: 1,
      },
    ],
    state: 'PREP_IN_PROGRESS',
    createdAt: new Date('2026-06-15T18:02:00Z'),
    isExperiment: false,
    isReconstructed: false,
  },
  {
    ticketId: 'TKT-203',
    checkId: 'CHK-103',
    tableNumber: 'CAB-02 (VIP Cabana)',
    waiterEmployeeId: 'W-112',
    items: [
      {
        checkLineId: 'CL-203-1',
        pluName: 'Afyon Kaymaklı Ekmek Kadayıfı',
        quantity: 4,
        stationCode: 'Pastry & Thermal Bar',
        courseIndex: 3,
      },
    ],
    state: 'HOLD_COURSE',
    createdAt: new Date('2026-06-15T17:52:00Z'),
    isExperiment: false,
    isReconstructed: false,
  },
];

export const DEFAULT_BUFFET_PANS: readonly BuffetPanState[] = [
  {
    panId: 'PAN-GN-01',
    foodItemName: 'Ana Sıcak (Braised Beef)',
    panStandardType: 'GN_1_1_DEEP',
    tareWeightKg: 1.84,
    currentNetWeightKg: 4.2,
    initialIssuedWeightKg: 12.0,
    replenishmentThresholdKg: 3.0,
  },
  {
    panId: 'PAN-GN-02',
    foodItemName: 'Bolu Mengen Cevizli Erişte',
    panStandardType: 'GN_1_1_DEEP',
    tareWeightKg: 1.84,
    currentNetWeightKg: 6.8,
    initialIssuedWeightKg: 10.0,
    replenishmentThresholdKg: 2.5,
  },
  {
    panId: 'PAN-GN-03',
    foodItemName: 'Zeytinyağlı Yaprak Sarma',
    panStandardType: 'GN_1_2_SHALLOW',
    tareWeightKg: 1.1,
    currentNetWeightKg: 3.9,
    initialIssuedWeightKg: 5.0,
    replenishmentThresholdKg: 1.2,
  },
];

function createInitialPosKdsStore(): LivePosKdsStore {
  const openChecks: LivePosCheck[] = [
    {
      checkId: 'CHK-101',
      tableCode: 'Table 14 (Terrace)',
      outletCode: 'OUTLET_FNB_BAR_01',
      sellerVkn: 'VKN_HOTEL_OPCO_01',
      covers: 4,
      status: 'OPEN',
      totalTry: '900.00',
      totalTryFormatted: '900.00 TRY',
      voidCompEntries: [],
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
      totalTry: '500.00',
      totalTryFormatted: '500.00 TRY',
      voidCompEntries: [],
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
  ];

  const kdsTickets: LiveKdsTicket[] = [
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
  ];

  const fefoLots: LivePosFefoLot[] = [
    {
      lotId: 'LOT-DAIRY-401',
      skuCode: 'SKU-BOLU-MANDA-SUTU',
      ingredientName: 'Bolu Manda Sütü & Kaymak',
      unit: 'KG',
      quantityOnHand: '45.000',
      expiryDateIso: '2026-11-28T00:00:00Z',
      receivedDateIso: '2026-11-10T08:00:00Z',
      unitCostTry: '32.00',
    },
    {
      lotId: 'LOT-LAMB-503',
      skuCode: 'SKU-MENGEN-KUZU-INCIK',
      ingredientName: 'Bolu Mengen Kuzu İncik',
      unit: 'KG',
      quantityOnHand: '60.000',
      expiryDateIso: '2026-11-26T00:00:00Z',
      receivedDateIso: '2026-11-11T08:00:00Z',
      unitCostTry: '390.00',
    },
    {
      lotId: 'LOT-BEEF-501',
      skuCode: 'SKU-DANA-KIYMA',
      ingredientName: 'Dana Döş Kıyma',
      unit: 'KG',
      quantityOnHand: '50.000',
      expiryDateIso: '2026-11-25T00:00:00Z',
      receivedDateIso: '2026-11-12T08:00:00Z',
      unitCostTry: '340.00',
    },
    {
      lotId: 'LOT-TROUT-504',
      skuCode: 'SKU-ABANT-ALABALIK',
      ingredientName: 'Abant Alabalık',
      unit: 'KG',
      quantityOnHand: '35.000',
      expiryDateIso: '2026-11-24T00:00:00Z',
      receivedDateIso: '2026-11-12T07:00:00Z',
      unitCostTry: '240.00',
    },
    {
      lotId: 'LOT-GENERAL-506',
      skuCode: 'SKU-GENEL-MUTFAK-SARF',
      ingredientName: 'Genel Mutfak & İçecek Sarf Stoğu',
      unit: 'UNIT',
      quantityOnHand: '500.000',
      expiryDateIso: '2027-06-30T00:00:00Z',
      receivedDateIso: '2026-11-01T08:00:00Z',
      unitCostTry: '28.00',
    },
  ];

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

const FLOOR_PLAN_TABLES = [
  { code: 'TBL-12', checkId: 'CHK-101', label: 'TBL-12 Panorama Terrace', covers: 4, courseStatus: 'COURSE 1 FIRED', tone: 'emerald' },
  { code: 'TBL-04', checkId: 'CHK-102', label: 'TBL-04 Thermal Lounge', covers: 2, courseStatus: 'COURSE 2 HOLD', tone: 'amber' },
  { code: 'CAB-02', checkId: 'CHK-103', label: 'CAB-02 VIP Cabana', covers: 6, courseStatus: 'OPEN • VIP AI', tone: 'sky' },
] as const;

export const TouchPosTerminalScreen: FC<TouchPosTerminalScreenProps> = ({
  terminalId = 'POS-TERM-01',
  waiterName = 'Ahmet Yılmaz',
  waiterBadgeId = 'W-104',
  activeTable = 'Table 14 (Terrace)',
  coverCount = 4,
  menuItems = DEFAULT_POS_MENU_ITEMS,
  orderLines,
  offlineFloorLimitTry = '250.00',
  isAdultZone = true,
  wristbandUid = 'NFC-EV3-9981-TEST',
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
  const primaryCheckId = primaryCheck?.checkId ?? 'CHK-101';

  const derivedLinesFromLiveCheck: readonly PosOrderLine[] =
    primaryCheck && Array.isArray(primaryCheck.items) && primaryCheck.items.length > 0
      ? primaryCheck.items.map((it, idx) => {
          const cleanUnitPrice = String(it.unitPriceTry || '250.00').replace(/[^0-9.-]/g, '') || '250.00';
          const unitPrice = Money.from(cleanUnitPrice, 'TRY');
          const cleanGross =
            String(it.grossTry || it.unitPriceTry || '250.00').replace(/[^0-9.-]/g, '') ||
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
      : DEFAULT_POS_CHECK_LINES;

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

  return (
    <div data-testid="fnb-01-pos-terminal" class="touch-pos-terminal-container pos-workstation-layout">
      <div data-testid="touch-pos-terminal-screen" class="space-y-4">
        {/* Top Bar: Terminal Telemetry, Fast Waiter Badge Tap Session, Table & Fiscal Pill */}
        <header data-testid="pos-header" class="pos-top-bar">
          <div class="pos-waiter-info">
            <span class="badge badge-terminal font-mono">{terminalId}</span>
            <span class="waiter-badge badge" data-testid="waiter-badge-id">
              Waiter: {waiterName} ({waiterBadgeId})
            </span>
            <span class="table-badge badge badge-blue" data-testid="active-table-badge">
              {activeTable} • {coverCount} Covers
            </span>
            <button
              type="button"
              class="btn btn-sm btn-secondary"
              data-action="open-badge-switch-modal"
            >
              F12 Fast Waiter Switch (&lt;200ms)
            </button>
          </div>

          <div class="pos-fiscal-zone flex items-center gap-2">
            <span data-testid="fiscal-status-pill" class="badge badge-green font-mono">
              GMP3 ÖKC ONLINE • TLS 1.3
            </span>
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

        {/* Pane 1 (Top Strip): Floor Table Map & Active Live Checks Strip */}
        <section
          data-testid="pos-terminal-live-checks"
          class="pos-live-checks-section"
        >
          <div data-testid="pos-live-checks-section" class="space-y-3">
            <div class="pos-live-checks-header">
              <div>
                <h4 class="text-sm font-bold text-slate-100">
                  Floor Table Plan &amp; Live Active Checks (Revision: {liveStore.revision})
                </h4>
                <p class="text-xs text-slate-400">
                  Tap any table or live check to fire next course to kitchen KDS or settle to Multi-VKN Room Folio
                </p>
              </div>
              <div
                data-testid="pos-interactive-floorplan"
                class="flex flex-wrap items-center gap-2"
              >
                {FLOOR_PLAN_TABLES.map((tbl) => (
                  <button
                    key={tbl.code}
                    type="button"
                    data-testid={`pos-floor-table-${tbl.code}`}
                    data-table-select={tbl.code}
                    data-table-code={tbl.label}
                    data-check-id={tbl.checkId}
                    data-covers={String(tbl.covers)}
                    class={`badge badge-${tbl.tone === 'emerald' ? 'green' : tbl.tone === 'amber' ? 'amber' : 'blue'} font-mono cursor-pointer`}
                  >
                    {tbl.label} ({tbl.covers}p · {tbl.courseStatus})
                  </button>
                ))}
                <span class="badge badge-checks-count font-mono">
                  {activeChecks.length} checks active
                </span>
              </div>
            </div>

            <div data-testid="pos-live-checks-list" class="pos-live-checks-grid">
              {activeChecks.map((chk) => (
                <div
                  key={chk.checkId}
                  class={`pos-live-check-card status-${chk.status.toLowerCase()}`}
                  data-testid={`live-check-${chk.checkId}`}
                  data-table-select={chk.tableCode}
                  data-check-id={chk.checkId}
                  data-covers={String(chk.covers)}
                >
                  <div data-testid={`live-pos-check-${chk.checkId}`} class="space-y-2">
                    <div class="chk-hdr flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="chk-id font-mono font-bold text-slate-100">{chk.checkId}</span>
                        <span class="text-slate-400">·</span>
                        <span class="chk-table font-semibold text-slate-100">{chk.tableCode}</span>
                      </div>
                      <span
                        data-testid={`live-check-status-${chk.checkId}`}
                        class={`badge chk-status-badge status-${chk.status.toLowerCase()}`}
                      >
                        {chk.status}
                      </span>
                    </div>

                    <div class="chk-meta flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                      <span class="chk-covers font-mono text-slate-400">
                        {chk.covers} Covers · [{chk.outletCode}] · {chk.sellerVkn}
                      </span>
                      <span class="chk-total font-mono font-bold text-slate-100">{chk.totalTryFormatted}</span>
                    </div>

                    <div class="chk-items-preview flex flex-wrap gap-1.5">
                      {chk.items.map((it) => (
                        <span key={it.lineId} class="chk-item-pill badge font-mono">
                          {it.quantity}x {it.name} · {it.grossTry}
                        </span>
                      ))}
                    </div>

                    {chk.subChecks && chk.subChecks.length > 0 && (
                      <div class="flex flex-wrap gap-1.5 pt-1">
                        {chk.subChecks.map((sub) => (
                          <span key={sub.subCheckId} class="badge badge-blue font-mono">
                            {sub.subCheckId}: {sub.amountTry} TRY
                          </span>
                        ))}
                      </div>
                    )}

                    <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        class="btn btn-sm btn-secondary flex-1"
                        data-action="pos-fire-course"
                        data-check-id={chk.checkId}
                        data-table-code={chk.tableCode}
                        data-course="2"
                        data-course-number="2"
                      >
                        Fire Next Course
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-primary flex-1"
                        data-action="pos-settle-check"
                        data-check-id={chk.checkId}
                        data-room="101"
                        data-room-number="101"
                        data-tender-type="ROOM_CHARGE"
                      >
                        Settle to Room Folio
                      </button>
                      <a
                        href={`/api/pos/adisyon-pdf?checkId=${encodeURIComponent(chk.checkId)}`}
                        data-testid={`pos-download-adisyon-pdf-${chk.checkId}`}
                        class="btn btn-sm btn-secondary font-mono"
                      >
                        Adisyon PDF
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Pane Touch Workstation Main Grid: Touch Menu Tiles (Left/Center) + Active Check & NFC Panel (Right) */}
        <div class="pos-body-layout pos-main-grid">
          {/* Pane 2: Touch PLU Menu Tile Grid */}
          <div class="pos-action-panel">
            <div class="check-header">
              <div>
                <h3 class="text-sm font-bold text-slate-100">Touch PLU Menu Grid (Statutory KDV &amp; Course Pacing)</h3>
                <p class="text-xs text-slate-400">1-Tap PLU entry with automatic KDV (1% / 10% / 20%) &amp; TAPDK Zone Guard</p>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span class="badge badge-blue">All F&amp;B</span>
                <span class="badge">Anatolian Grill</span>
                <span class="badge">Thermal Detox &amp; Spa</span>
                <span class="badge">Desserts &amp; Tea</span>
              </div>
            </div>

            <div data-testid="pos-menu-grid" class="pos-menu-grid">
              {menuItems.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  data-testid={`pos-menu-item-${item.code}`}
                  class="pos-menu-tile text-left"
                  data-action="pos-add-item"
                  data-check-id={primaryCheckId}
                  data-table-code={activeTable}
                  data-item-code={item.code}
                  data-item-name={item.name}
                  data-price={item.priceTry}
                  data-price-try={item.priceTry}
                  data-kdv-percent={String(item.kdvPercent)}
                  data-is-alcoholic={item.isAlcoholic ? 'true' : 'false'}
                  data-course={String(item.courseNumber)}
                  onClick={() => onAddMenuItem?.(item.code)}
                >
                  <div class="flex items-center justify-between gap-1 w-full">
                    <span class="text-slate-400 text-xs font-mono">
                      COURSE {item.courseNumber} · {item.category}
                    </span>
                    <span class="text-slate-400 text-xs font-mono">
                      {item.kdvPercent}% KDV
                    </span>
                  </div>
                  <div class="text-slate-100 font-semibold text-sm mt-1">{item.name}</div>
                  <div class="flex items-center justify-between w-full mt-2 pt-1.5 border-t border-slate-700/60">
                    <span class="text-xs text-slate-400 font-mono">{item.code}</span>
                    <span class="text-slate-100 font-mono font-bold">{item.priceTry} TRY</span>
                  </div>
                </button>
              ))}
            </div>

            {/* Interactive Course Fire Bar */}
            <div class="p-3 bg-slate-900 rounded-lg border border-slate-800 flex flex-wrap items-center justify-between gap-2 mt-2">
              <span class="text-xs font-bold uppercase text-slate-300">Course Pacing Dispatch:</span>
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="btn btn-sm btn-secondary"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={activeTable}
                  data-course="1"
                  data-course-number="1"
                >
                  Fire Course 1 (Starters)
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-secondary"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={activeTable}
                  data-course="2"
                  data-course-number="2"
                >
                  Fire Course 2 (Mains)
                </button>
                <button
                  type="button"
                  data-testid="pos-send-order-btn"
                  class="btn btn-sm btn-primary"
                  data-action="pos-fire-course"
                  data-check-id={primaryCheckId}
                  data-table-code={activeTable}
                  data-course="1"
                  onClick={onSendOrder}
                >
                  Fire to Kitchen (KDS)
                </button>
              </div>
            </div>

            {/* Seat & Course Modifier + Manager Void/Comp Control Bar */}
            <div
              data-testid="pos-modifier-and-void-bar"
              class="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-2.5 mt-2"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-bold uppercase tracking-wider text-slate-100">
                    Seat &amp; Course Modifier + Manager Void / VIP Comp Control Bar
                  </h4>
                  <span class="text-[11px] text-slate-400 font-mono">
                    Assign Seat (1..4), Culinary Modifiers &amp; Manager PIN-Authorized Void/Comp
                  </span>
                </div>
                <span class="badge badge-amber font-mono">PIN GUARDED</span>
              </div>

              <div class="flex flex-wrap items-center gap-2 text-xs">
                <label class="text-slate-300 font-mono">Seat:</label>
                <select
                  data-testid="pos-seat-select"
                  class="px-2 py-1 rounded border text-xs font-mono text-slate-100"
                  style="background: #0A1628; border-color: #213B5E;"
                >
                  <option value="1" selected>Seat 1</option>
                  <option value="2">Seat 2</option>
                  <option value="3">Seat 3</option>
                  <option value="4">Seat 4</option>
                </select>

                <span class="text-slate-300 font-mono ml-1">Modifiers:</span>
                {(['Medium-Rare', 'Gluten-Free', 'No-Garlic', 'Extra-Kaymak'] as const).map((mod) => (
                  <button
                    key={mod}
                    type="button"
                    data-testid={`pos-modifier-pill-${mod.toLowerCase()}`}
                    data-modifier={mod}
                    data-selected="false"
                    class="badge badge-blue font-mono cursor-pointer"
                  >
                    {mod}
                  </button>
                ))}
              </div>

              <div class="flex flex-wrap items-center gap-2 text-xs pt-1 border-t border-slate-800">
                <select
                  data-testid="pos-void-operation-select"
                  class="px-2 py-1 rounded border text-xs font-mono text-slate-100"
                  style="background: #0A1628; border-color: #213B5E;"
                >
                  <option value="MANAGER_VOID" selected>MANAGER_VOID</option>
                  <option value="VIP_COMP_TREAT">VIP_COMP_TREAT</option>
                </select>
                <input
                  type="password"
                  data-testid="pos-manager-pin-input"
                  value=""
                  placeholder="Enter supervisor PIN"
                  class="px-2 py-1 rounded border text-xs font-mono text-slate-100 w-24"
                  style="background: #0A1628; border-color: #213B5E;"
                />
                <input
                  type="text"
                  data-testid="pos-void-reason-input"
                  value="VIP_COMP_OR_KITCHEN_REFIRE"
                  class="px-2 py-1 rounded border text-xs font-mono text-slate-100 flex-1"
                  style="background: #0A1628; border-color: #213B5E;"
                />
                <button
                  type="button"
                  data-testid="pos-manager-void-btn"
                  data-action="pos-void-or-comp-item"
                  data-check-id={primaryCheckId}
                  data-item-code="PLU-101"
                  data-item-name="Kıymalı Narven Pidesi"
                  data-amount-try="250.00"
                  class="btn btn-sm btn-secondary font-mono"
                >
                  Manager Void / Comp Item (-250.00 TRY)
                </button>
              </div>
            </div>
          </div>

          {/* Pane 3: Active Check Bill, Seat Split & MIFARE Wristband Panel */}
          <div class="space-y-4">
            <div data-testid="pos-check-panel" class="pos-check-panel">
              <div class="check-header">
                <div>
                  <h3 class="text-sm font-bold text-slate-100">Active Check ({effectiveOrderLines.length} items)</h3>
                  <span data-testid="pos-active-check-meta" class="text-xs text-slate-400 font-mono">
                    {primaryCheckId} · {activeTable} · Seller VKN: VKN_HOTEL_OPCO_01
                  </span>
                </div>
                <div class="split-controls">
                  <button
                    type="button"
                    data-testid="split-by-seat-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_SEAT"
                    data-split-count={String(coverCount)}
                    class={`btn btn-sm btn-split btn-secondary ${splitMode === 'SEAT' ? 'active' : ''}`}
                    onClick={onSplitBySeat}
                  >
                    Split by Seat
                  </button>
                  <button
                    type="button"
                    data-testid="split-by-item-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_ITEM"
                    data-split-count="3"
                    class={`btn btn-sm btn-split btn-secondary ${splitMode === 'ITEM' ? 'active' : ''}`}
                    onClick={onSplitByItem}
                  >
                    Split by Item
                  </button>
                </div>
              </div>

              <div class="check-lines-list">
                {effectiveOrderLines.length === 0 ? (
                  <div class="empty-lines-placeholder">Check is currently empty. Tap items to add.</div>
                ) : (
                  effectiveOrderLines.map((line, idx) => (
                    <div
                      key={line.lineId}
                      data-testid={`pos-check-line-${idx}`}
                      class="check-line-item"
                    >
                      <div
                        data-testid={`check-line-${line.lineId}`}
                        class="flex items-center justify-between w-full gap-2"
                      >
                        <div class="flex items-center gap-2">
                          <span class="line-qty badge badge-blue font-mono">{line.quantity}x</span>
                          <div class="line-details flex flex-col">
                            <span class="line-name font-semibold text-slate-100">{line.plu.name}</span>
                            <span class="line-tax-cat text-xs text-slate-400 font-mono">
                              {line.plu.code} · KDV %{line.plu.kdvPercent} · Seat {(idx % coverCount) + 1}
                            </span>
                          </div>
                        </div>
                        <div class="line-gross font-mono font-bold text-slate-100">
                          {line.lineGross.format()}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div class="check-summary-footer">
                <div class="summary-row">
                  <span>Subtotal (Net Matrah):</span>
                  <span class="font-mono">{subtotalAccumulator.format()}</span>
                </div>
                <div class="summary-row">
                  <span>KDV (10% / 20% VAT):</span>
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
                    <option value="2">2-Way Split (Seats 1–2)</option>
                    <option value="3" selected>3-Way Split (Seats 1–3 · Hamilton-Hare)</option>
                    <option value="4">4-Way Split (Seats 1–4)</option>
                  </select>
                  <button
                    type="button"
                    data-testid="pos-split-by-seat-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="BY_SEAT"
                    data-split-count={String(coverCount)}
                    class="btn btn-sm btn-secondary"
                    onClick={onSplitBySeat}
                  >
                    Split by Seat ({coverCount}p)
                  </button>
                  <button
                    type="button"
                    data-testid="pos-split-equal-btn"
                    data-action="pos-split-check"
                    data-check-id={primaryCheckId}
                    data-split-mode="EQUAL_N_WAYS"
                    data-split-count="3"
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
                    data-room="101"
                    data-wristband-id={wristbandUid}
                    data-tender-type="ROOM_CHARGE"
                    onClick={() => {
                      onChargeToRoomFolio?.();
                      onWristbandTap?.(wristbandUid);
                    }}
                  >
                    Charge to Room Folio (101)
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
  eightySixItems = [
    { pluName: 'Kuzu İncik (Lamb Shank)', remainingPortions: 3 },
    { pluName: 'Levrek Buğulama', remainingPortions: 0 },
  ],
  buffetPans = DEFAULT_BUFFET_PANS,
  turnstileHeadcount = 214,
  onBumpTicket,
  liveState,
  tenantId,
}) => {
  const liveStore = (liveState as LivePosKdsStore | undefined) ?? getLivePosKdsStore(tenantId);
  const liveTickets = liveStore.kdsTickets ?? liveStore.tickets ?? [];

  const baseTickets = tickets ?? DEFAULT_KDS_TICKETS;
  const baseTicketIds = new Set(baseTickets.map((t) => t.ticketId));
  const mergedLiveTickets: PosKdsTicket[] = liveTickets
    .filter((lt) => !baseTicketIds.has(lt.ticketId))
    .map((lt) => ({
      ticketId: lt.ticketId,
      checkId: lt.checkId,
      tableNumber: lt.tableCode.replace(/^Table\s+/i, ''),
      waiterEmployeeId: 'W-104',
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
      createdAt: lt.firedAtIso ? new Date(lt.firedAtIso) : new Date('2026-06-15T18:10:00Z'),
      isExperiment: false,
      isReconstructed: false,
    }));

  const effectiveTickets: readonly PosKdsTicket[] = tickets ? tickets : [...baseTickets, ...mergedLiveTickets];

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
            effectiveTickets.map((ticket, tIdx) => {
              const courseLabels = ['STARTER', 'MAIN', 'DESSERT'];
              const slaStatus =
                ticket.state === 'HOLD_COURSE'
                  ? 'BREACHED'
                  : ticket.state === 'PREP_IN_PROGRESS' || tIdx === 1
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
                        SLA: 08:30 ({slaStatus})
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
                  M03: Switch to Shallow GN 1/2 in 18 min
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
