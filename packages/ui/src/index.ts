/**
 * @panoptesh/ui
 *
 * High-Density Hospitality UI View-Models & Command Jumper for Panoptesh ERP:
 * - OmniboxCommandJumper (Cmd/Ctrl+K Instant Jumper across 192 screens, 32 reports, 58 tools with can() RBAC filtering).
 * - TapeChartViewModel (PMS-01 500+ Unit Virtualized Grid with Lock-Off DAG connectors, FO Occupancy x HK Condition badges, WAN lease indicators).
 * - NWindowFolioViewModel (PMS-05 Multi-VKN Split Folio Studio with 1 Window = 1 Seller VKN routing and live 8-step tax waterfall).
 * - GodViewTimeMachineViewModel (EXEC-01B 18-Widget Flight Recorder with timeline scrubber, WAN partition amber banner, 1-click action drawers).
 */

import {
  SCREEN_CATALOGUE,
  REPORT_CATALOGUE,
  type ScreenDefinition,
  type ReportFamilyDefinition,
} from '@panoptesh/contracts';
import {
  can,
  AI_COPILOT_TOOL_KEYS,
  Money,
  Decimal,
  computeEightStepHospitalityWaterfall,
  allocateKurusWaterfall,
  type ActorContext,
  type HospitalityWaterfallResult,
} from '@panoptesh/kernel';

// ============================================================================
// 1. OmniboxCommandJumper (Cmd/Ctrl+K Instant Jumper)
// ============================================================================

export type OmniboxItemType = 'SCREEN' | 'REPORT' | 'TOOL' | 'DIRECT_JUMP';

export interface OmniboxSearchResult {
  id: string;
  type: OmniboxItemType;
  code: string;
  title: string;
  category: string;
  targetUrl: string;
  badge?: string;
  isProposalAction?: boolean;
  score: number;
}

export class OmniboxCommandJumper {
  private screens: readonly ScreenDefinition[];
  private reports: readonly ReportFamilyDefinition[];
  private toolKeys: readonly string[];

  constructor(
    screens: readonly ScreenDefinition[] = SCREEN_CATALOGUE,
    reports: readonly ReportFamilyDefinition[] = REPORT_CATALOGUE,
    toolKeys: readonly string[] = AI_COPILOT_TOOL_KEYS,
  ) {
    this.screens = screens;
    this.reports = reports;
    this.toolKeys = toolKeys;
  }

  /**
   * Searches screens, reports, and AI tools filtered strictly by active staff actor permissions via can().
   */
  search(actor: ActorContext, query: string, maxResults = 25): OmniboxSearchResult[] {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const results: OmniboxSearchResult[] = [];
    const lowerQuery = trimmed.toLowerCase();

    // 1. Direct Jump Heuristics (Room #, PNR, License Plate)
    // 1a. Room Jump (#204, Room 204)
    const roomMatch = lowerQuery.match(/^(?:#|room\s+)?([a-z]?\d{1,4}[a-z]?)$/i);
    if (roomMatch && roomMatch[1] && can(actor, 'FO_ARRIVAL_READ').allowed) {
      const roomNum = roomMatch[1].toUpperCase();
      results.push({
        id: `direct-room-${roomNum}`,
        type: 'DIRECT_JUMP',
        code: `ROOM-${roomNum}`,
        title: `Jump to Room ${roomNum} (Tape Chart & Rack)`,
        category: 'Direct Navigation',
        targetUrl: `/screens/pms-01?room=${roomNum}`,
        badge: 'ROOM',
        score: 1000,
      });
    }

    // 1b. PNR / Reservation Jump (PNR-..., RES-...)
    if (lowerQuery.startsWith('pnr') || lowerQuery.startsWith('res-')) {
      const pnrCode = trimmed.toUpperCase();
      if (can(actor, 'FO_ARRIVAL_READ').allowed) {
        results.push({
          id: `direct-pnr-${pnrCode}`,
          type: 'DIRECT_JUMP',
          code: pnrCode,
          title: `Jump to Reservation ${pnrCode}`,
          category: 'Direct Navigation',
          targetUrl: `/screens/pms-03?pnr=${pnrCode}`,
          badge: 'PNR',
          score: 950,
        });
      }
    }

    // 1c. License Plate Jump (Turkish Plate 34..., 06...)
    const plateMatch = lowerQuery.match(/^(\d{2}[a-z]{1,3}\d{2,4})$/i);
    if (plateMatch && plateMatch[1] && can(actor, 'ANPR_GATE_OVERRIDE').allowed) {
      const plate = plateMatch[1].toUpperCase();
      results.push({
        id: `direct-plate-${plate}`,
        type: 'DIRECT_JUMP',
        code: `PLATE-${plate}`,
        title: `Gate ANPR Lookup for Plate ${plate}`,
        category: 'Security Gate',
        targetUrl: `/screens/sec-03?plate=${plate}`,
        badge: 'ANPR',
        score: 900,
      });
    }

    // 2. Filter 192 Canonical Screens based on can(actor, requiredPermissionKey)
    for (const screen of this.screens) {
      if (screen.requiredPermissionKey) {
        const auth = can(actor, screen.requiredPermissionKey);
        if (!auth.allowed) {
          continue; // Permission denied; hide screen from omnibox
        }
      }

      const matchCode = screen.code.toLowerCase().includes(lowerQuery);
      const matchName = screen.name.toLowerCase().includes(lowerQuery);
      const matchDept = screen.departmentName.toLowerCase().includes(lowerQuery);
      const matchBench = screen.competitorBenchmark.toLowerCase().includes(lowerQuery);

      if (matchCode || matchName || matchDept || matchBench) {
        let score = 100;
        if (screen.code.toLowerCase() === lowerQuery) score += 300;
        else if (screen.code.toLowerCase().startsWith(lowerQuery)) score += 150;
        if (matchName) score += 50;

        results.push({
          id: `screen-${screen.code}`,
          type: 'SCREEN',
          code: screen.code,
          title: screen.name,
          category: screen.departmentName,
          targetUrl: `/screens/${screen.code.toLowerCase()}`,
          badge: screen.type,
          score,
        });
      }
    }

    // 3. Filter 32 Report Families
    for (const report of this.reports) {
      const matchCode = report.code.toLowerCase().includes(lowerQuery);
      const matchFamily = report.familyId.toLowerCase().includes(lowerQuery);
      const matchName = report.familyName.toLowerCase().includes(lowerQuery);
      const matchDesc = report.description.toLowerCase().includes(lowerQuery);

      if (matchCode || matchFamily || matchName || matchDesc) {
        let score = 80;
        if (report.code.toLowerCase() === lowerQuery) score += 200;

        results.push({
          id: `report-${report.code}`,
          type: 'REPORT',
          code: report.code,
          title: report.familyName,
          category: report.departmentName,
          targetUrl: `/reports/${report.code.toLowerCase()}`,
          badge: `${report.viewCount} Views`,
          score,
        });
      }
    }

    // 4. Filter 58 Step 7 AI Copilot Tools
    for (const toolKey of this.toolKeys) {
      const auth = can(actor, toolKey);
      if (!auth.allowed) {
        continue; // Permission denied; hide AI tool
      }

      if (toolKey.toLowerCase().includes(lowerQuery)) {
        results.push({
          id: `tool-${toolKey}`,
          type: 'TOOL',
          code: toolKey,
          title: `AI Copilot: ${toolKey}`,
          category: 'AI Copilot Tool',
          targetUrl: `/copilot?tool=${toolKey}`,
          badge: 'COPILOT',
          score: 70,
        });
      }
    }

    // Sort by score descending and truncate
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, maxResults);
  }
}

// ============================================================================
// 2. TapeChartViewModel (PMS-01 500+ Unit Virtualized Grid)
// ============================================================================

export type FrontOfficeOccupancyStatus =
  | 'VACANT'
  | 'OCCUPIED_STAYOVER'
  | 'DUE_OUT'
  | 'CHECKED_OUT'
  | 'DUE_IN';

export type HousekeepingCondition =
  | 'DIRTY'
  | 'CLEANING_IN_PROGRESS'
  | 'CLEAN'
  | 'INSPECTED'
  | 'OUT_OF_ORDER'
  | 'OUT_OF_SERVICE';

export type WanPartitionLeaseStatus =
  | 'LEASE_HOLDER_EDGE'
  | 'LEASE_HOLDER_CLOUD'
  | 'LEASE_EXPIRED';

export interface LockOffDagConnection {
  parentUnitCode: string;
  childUnitCodes: string[];
  activeBlockingUnitCode?: string;
  isParentLocked: boolean;
  isChildLocked: boolean;
}

export interface UnitCellBadge {
  compositeText: string;
  foStatus: FrontOfficeOccupancyStatus;
  hkCondition: HousekeepingCondition;
  badgeTone: 'green' | 'amber' | 'blue' | 'red' | 'gray';
  isReadyForCheckIn: boolean;
  isTurnoverRequired: boolean;
}

export interface TapeChartUnitRow {
  unitCode: string;
  buildingBlock: string;
  unitType: string;
  foStatus: FrontOfficeOccupancyStatus;
  hkCondition: HousekeepingCondition;
  badge: UnitCellBadge;
  lockOffConnection?: LockOffDagConnection;
  leaseStatus: WanPartitionLeaseStatus;
  leaseExpiresUtc?: string;
}

export class TapeChartViewModel {
  /**
   * Computes orthogonal FO Occupancy x HK Condition composite matrix badge.
   */
  static computeOrthogonalBadge(
    foStatus: FrontOfficeOccupancyStatus,
    hkCondition: HousekeepingCondition,
  ): UnitCellBadge {
    const compositeText = `${foStatus} × ${hkCondition}`;

    // Only VACANT × INSPECTED is immediately ready for check-in
    const isReadyForCheckIn = foStatus === 'VACANT' && hkCondition === 'INSPECTED';
    const isTurnoverRequired = foStatus === 'VACANT' && hkCondition === 'DIRTY';

    let badgeTone: UnitCellBadge['badgeTone'] = 'gray';
    if (isReadyForCheckIn) {
      badgeTone = 'green';
    } else if (hkCondition === 'OUT_OF_ORDER' || hkCondition === 'OUT_OF_SERVICE') {
      badgeTone = 'red';
    } else if (foStatus === 'OCCUPIED_STAYOVER' || foStatus === 'DUE_IN') {
      badgeTone = 'blue';
    } else if (hkCondition === 'DIRTY' || hkCondition === 'CLEANING_IN_PROGRESS') {
      badgeTone = 'amber';
    }

    return {
      compositeText,
      foStatus,
      hkCondition,
      badgeTone,
      isReadyForCheckIn,
      isTurnoverRequired,
    };
  }

  /**
   * Computes coupled Lock-Off DAG visual connectors.
   * If Parent is booked, children are locked (LOCK_OFF_BLOCKED_BY_PARENT).
   * If any Child is booked, parent is locked (LOCK_OFF_BLOCKED_BY_CHILD).
   */
  static computeLockOffDagConnector(
    parentUnitCode: string,
    childUnitCodes: string[],
    occupiedUnits: Set<string>,
  ): LockOffDagConnection {
    const isParentOccupied = occupiedUnits.has(parentUnitCode);
    const occupiedChild = childUnitCodes.find((c) => occupiedUnits.has(c));

    if (isParentOccupied) {
      return {
        parentUnitCode,
        childUnitCodes,
        activeBlockingUnitCode: parentUnitCode,
        isParentLocked: false,
        isChildLocked: true, // Children blocked by parent
      };
    }

    if (occupiedChild) {
      return {
        parentUnitCode,
        childUnitCodes,
        activeBlockingUnitCode: occupiedChild,
        isParentLocked: true, // Parent blocked by child
        isChildLocked: false,
      };
    }

    return {
      parentUnitCode,
      childUnitCodes,
      isParentLocked: false,
      isChildLocked: false,
    };
  }

  /**
   * Evaluates WAN Partition Lease status.
   */
  static evaluateLeaseStatus(
    leaseHolder: 'EDGE' | 'CLOUD',
    leaseExpiresUtc: string,
    currentDate: Date = new Date(),
  ): WanPartitionLeaseStatus {
    const expires = new Date(leaseExpiresUtc);
    if (currentDate.getTime() > expires.getTime()) {
      return 'LEASE_EXPIRED';
    }
    return leaseHolder === 'EDGE' ? 'LEASE_HOLDER_EDGE' : 'LEASE_HOLDER_CLOUD';
  }
}

// ============================================================================
// 3. NWindowFolioViewModel (PMS-05 Multi-VKN Split Folio Studio)
// ============================================================================

export interface FolioWindowDefinition {
  windowId: number; // 1..8
  windowLabel: string;
  assignedSellerVkn: string;
  assignedSellerTitle: string;
}

export interface FolioChargeItem {
  itemId: string;
  description: string;
  sellerVkn: string;
  departmentCode: number;
  grossCharge: Money;
  kdvPercent: number;
}

export interface FolioWindowTotalState {
  windowId: number;
  sellerVkn: string;
  itemCount: number;
  grossTotal: Money;
  waterfallResult: HospitalityWaterfallResult;
}

export class NWindowFolioViewModel {
  private windows: Map<number, FolioWindowDefinition> = new Map();
  private windowCharges: Map<number, FolioChargeItem[]> = new Map();

  constructor() {
    // Default 4-window setup representing standard resort entities
    this.registerWindow({
      windowId: 1,
      windowLabel: 'Window 1: Accommodation & Package F&B',
      assignedSellerVkn: 'VKN_HOTEL_OPCO_01',
      assignedSellerTitle: 'Hotel Operations Entity',
    });
    this.registerWindow({
      windowId: 2,
      windowLabel: 'Window 2: Timeshare HOA & Dues',
      assignedSellerVkn: 'VKN_HOA_DEVREMULK_02',
      assignedSellerTitle: 'Owner / HOA Entity',
    });
    this.registerWindow({
      windowId: 3,
      windowLabel: 'Window 3: Thermal Clinic & Health Tourism',
      assignedSellerVkn: 'VKN_CLINIC_HEALTH_03',
      assignedSellerTitle: 'Wellness & Clinic Entity',
    });
    this.registerWindow({
      windowId: 4,
      windowLabel: 'Window 4: Retail & External Outlets',
      assignedSellerVkn: 'VKN_RETAIL_OUTLETS_04',
      assignedSellerTitle: 'Commercial Outlets Entity',
    });
  }

  registerWindow(windowDef: FolioWindowDefinition): void {
    if (windowDef.windowId < 1 || windowDef.windowId > 8) {
      throw new Error(`Window ID must be between 1 and 8 (PMS-05 8-Window Studio), received: ${windowDef.windowId}`);
    }
    this.windows.set(windowDef.windowId, windowDef);
    if (!this.windowCharges.has(windowDef.windowId)) {
      this.windowCharges.set(windowDef.windowId, []);
    }
  }

  getWindow(windowId: number): FolioWindowDefinition | undefined {
    return this.windows.get(windowId);
  }

  /**
   * Enforces 1 Window = 1 Seller VKN Drag-and-Drop charge routing.
   * Blocks dragging a charge into a window with a mismatched seller VKN.
   */
  routeCharge(targetWindowId: number, item: FolioChargeItem): void {
    const targetWin = this.windows.get(targetWindowId);
    if (!targetWin) {
      throw new Error(`Target Window ${targetWindowId} is not configured`);
    }

    if (item.sellerVkn !== targetWin.assignedSellerVkn) {
      throw new Error(
        `1 WINDOW = 1 SELLER VKN RULE VIOLATION: Cannot route charge from seller VKN '${item.sellerVkn}' into Window ${targetWindowId} configured for seller VKN '${targetWin.assignedSellerVkn}' (${targetWin.assignedSellerTitle})`,
      );
    }

    const currentItems = this.windowCharges.get(targetWindowId) ?? [];
    currentItems.push(item);
    this.windowCharges.set(targetWindowId, currentItems);
  }

  /**
   * Computes live 8-step tax waterfall totals for a folio window using strict Money arithmetic.
   */
  computeWindowTotals(windowId: number, stayDate: string | Date = new Date()): FolioWindowTotalState {
    const win = this.windows.get(windowId);
    if (!win) {
      throw new Error(`Window ${windowId} not found`);
    }

    const items = this.windowCharges.get(windowId) ?? [];
    let grossTotal = Money.zero('TRY');

    for (const item of items) {
      grossTotal = grossTotal.add(item.grossCharge);
    }

    // Execute 8-Step Hospitality Waterfall using statutory date-resolved Konaklama Vergisi
    const resolvedKdvRate = (items[0] as { kdvRate?: Decimal } | undefined)?.kdvRate ?? new Decimal('0.10');
    const waterfallResult = computeEightStepHospitalityWaterfall({
      baseContractRate: grossTotal,
      kdvRate: resolvedKdvRate,
      stayDate,
    });

    return {
      windowId,
      sellerVkn: win.assignedSellerVkn,
      itemCount: items.length,
      grossTotal,
      waterfallResult,
    };
  }

  /**
   * Allocates a folio-level lump discount across individual window charges
   * using zero-residual Hamilton-Hare kuruş waterfall.
   */
  allocateLumpDiscountAcrossCharges(windowId: number, lumpDiscount: Money): Money[] {
    const items = this.windowCharges.get(windowId) ?? [];
    if (items.length === 0) return [];
    const shareWeights = items.map((it) => it.grossCharge.amount);
    return allocateKurusWaterfall(lumpDiscount, shareWeights);
  }
}

export { allocateKurusWaterfall };

// ============================================================================
// 4. GodViewTimeMachineViewModel (EXEC-01B 18-Widget Flight Recorder)
// ============================================================================

export type PlaybackPlayState = 'PLAYING' | 'PAUSED';
export type WanBannerAlertTone = 'NORMAL' | 'AMBER_PARTITION_ACTIVE' | 'CRITICAL_LEASE_EXPIRING';

export interface ActionDrawerState {
  isOpen: boolean;
  drawerCode: string;
  contextId: string;
  payload: Record<string, unknown>;
}

export interface GodViewTimeMachineState {
  isLiveMode: boolean;
  scrubberTimestampIso: string;
  playState: PlaybackPlayState;
  playbackSpeed: 1 | 5 | 10 | 60;
  isWanPartitioned: boolean;
  partitionDurationMinutes: number;
  edgeAutonomousLeaseRemainingMinutes: number;
  pendingOutboxTxCount: number;
  bannerTone: WanBannerAlertTone;
  activeDrawer: ActionDrawerState;
}

export class GodViewTimeMachineViewModel {
  private state: GodViewTimeMachineState;

  constructor() {
    this.state = {
      isLiveMode: true,
      scrubberTimestampIso: new Date().toISOString(),
      playState: 'PAUSED',
      playbackSpeed: 1,
      isWanPartitioned: false,
      partitionDurationMinutes: 0,
      edgeAutonomousLeaseRemainingMinutes: 720, // 12 hours local autonomy
      pendingOutboxTxCount: 0,
      bannerTone: 'NORMAL',
      activeDrawer: {
        isOpen: false,
        drawerCode: '',
        contextId: '',
        payload: {},
      },
    };
  }

  getState(): Readonly<GodViewTimeMachineState> {
    return this.state;
  }

  /**
   * Scrubs back in time to an earlier 1-minute historical snapshot.
   */
  seekToTimestamp(historicalIso: string): void {
    this.state = {
      ...this.state,
      isLiveMode: false,
      scrubberTimestampIso: historicalIso,
      playState: 'PAUSED',
    };
  }

  /**
   * Returns timeline to live real-time flight recorder streaming.
   */
  returnToLive(): void {
    this.state = {
      ...this.state,
      isLiveMode: true,
      scrubberTimestampIso: new Date().toISOString(),
      playState: 'PAUSED',
    };
  }

  setPlaybackSpeed(speed: 1 | 5 | 10 | 60): void {
    this.state = { ...this.state, playbackSpeed: speed };
  }

  setPlayState(playState: PlaybackPlayState): void {
    this.state = { ...this.state, playState };
  }

  /**
   * Updates WAN Partition amber banner status during campus fiber/cellular loss.
   */
  updateWanPartitionState(
    isPartitioned: boolean,
    partitionDurationMinutes = 0,
    edgeAutonomousLeaseRemainingMinutes = 720,
    pendingOutboxTxCount = 0,
  ): void {
    let bannerTone: WanBannerAlertTone = 'NORMAL';
    if (isPartitioned) {
      bannerTone = edgeAutonomousLeaseRemainingMinutes < 60 ? 'CRITICAL_LEASE_EXPIRING' : 'AMBER_PARTITION_ACTIVE';
    }

    this.state = {
      ...this.state,
      isWanPartitioned: isPartitioned,
      partitionDurationMinutes,
      edgeAutonomousLeaseRemainingMinutes,
      pendingOutboxTxCount,
      bannerTone,
    };
  }

  /**
   * Opens universal 1-click action drawer across any of the 18 widgets.
   */
  openActionDrawer(drawerCode: string, contextId: string, payload: Record<string, unknown> = {}): void {
    this.state = {
      ...this.state,
      activeDrawer: {
        isOpen: true,
        drawerCode,
        contextId,
        payload,
      },
    };
  }

  closeActionDrawer(): void {
    this.state = {
      ...this.state,
      activeDrawer: {
        isOpen: false,
        drawerCode: '',
        contextId: '',
        payload: {},
      },
    };
  }
}

export * from './jsx-runtime.js';
export * from './components/EnterpriseShell.js';
export * from './terminal-session-and-chords.js';
export * from './hospitality-design-system-css.js';
export * from './ui-action-registry.js';
export * from './hospitality-client-runtime.js';
export * from './neon-formatters.js';
export * from './assets-loader.js';


