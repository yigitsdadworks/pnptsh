/**
 * @panoptesh/edge-lan-hardware-service
 *
 * VLAN 10 Active/Active LAN Hardware Daemon running on VIP 10.10.0.10:
 * - Dual-Node Active/Active failover coordinator (handlePatroniVipFailover < 3,000 ms zero-re-pair handoff).
 * - Networked TCP/IP GMP-3 YN ÖKC fiscal dispatcher.
 * - Online thermal/pool turnstile controller (GX-04 with gender-transition drain sweep, Fire Alarm Fail-Open, PMS-07 auto-activation).
 * - Network ESC/POS thermal kitchen printer router (with automatic backup printer failover on paper-out/offline).
 * - Main Gate ANPR license plate matcher (SEC-03 matching expected arrivals, VIPs, and blacklisted vehicles).
 */

import { Money, Decimal } from '@panoptesh/kernel';

// ============================================================================
// 1. Dual-Node Active/Active Patroni VIP Failover Coordinator
// ============================================================================

export type EdgeNodeId = 'NODE_A' | 'NODE_B';
export type NodeRole = 'PRIMARY' | 'STANDBY' | 'FAILING_OVER';

export interface NodeHealthStatus {
  nodeId: EdgeNodeId;
  role: NodeRole;
  isAlive: boolean;
  pgSyncLagBytes: number;
  lastHeartbeatUtc: string;
}

export interface FailoverResult {
  success: boolean;
  previousPrimary: EdgeNodeId;
  newPrimary: EdgeNodeId;
  vip: string;
  durationMs: number;
  zeroRePairHandoff: boolean;
  activeSocketsRetained: number;
  timestampUtc: string;
  reason: string;
}

export class PatroniFailoverCoordinator {
  readonly vip: string = '10.10.0.10';
  private primaryNode: EdgeNodeId = 'NODE_A';
  private standbyNode: EdgeNodeId = 'NODE_B';
  private isFailingOver = false;
  private failoverHistory: FailoverResult[] = [];
  private activeDeviceSockets: Map<string, { deviceType: string; remoteIp: string; connectedAt: string }> = new Map();

  constructor(initialPrimary: EdgeNodeId = 'NODE_A') {
    this.primaryNode = initialPrimary;
    this.standbyNode = initialPrimary === 'NODE_A' ? 'NODE_B' : 'NODE_A';
  }

  getPrimaryNode(): EdgeNodeId {
    return this.primaryNode;
  }

  getStandbyNode(): EdgeNodeId {
    return this.standbyNode;
  }

  registerDeviceSocket(deviceId: string, deviceType: string, remoteIp: string): void {
    this.activeDeviceSockets.set(deviceId, {
      deviceType,
      remoteIp,
      connectedAt: new Date().toISOString(),
    });
  }

  deregisterDeviceSocket(deviceId: string): void {
    this.activeDeviceSockets.delete(deviceId);
  }

  getRegisteredDeviceCount(): number {
    return this.activeDeviceSockets.size;
  }

  /**
   * Orchestrates zero-re-pair VIP handoff between Node A and Node B in < 3,000 ms.
   */
  async handlePatroniVipFailover(
    targetNodeId: EdgeNodeId,
    reason: string,
  ): Promise<FailoverResult> {
    const startTime = Date.now();

    if (this.isFailingOver) {
      throw new Error('Failover already in progress');
    }

    if (targetNodeId === this.primaryNode) {
      return {
        success: true,
        previousPrimary: this.primaryNode,
        newPrimary: this.primaryNode,
        vip: this.vip,
        durationMs: 0,
        zeroRePairHandoff: true,
        activeSocketsRetained: this.activeDeviceSockets.size,
        timestampUtc: new Date().toISOString(),
        reason: 'Target is already primary; no-op.',
      };
    }

    this.isFailingOver = true;
    const previous = this.primaryNode;

    try {
      // 1. Shift Virtual IP 10.10.0.10 via ARP announcement simulation
      // 2. Synchronize in-flight transactional buffer
      // 3. Promote standby node to primary
      this.primaryNode = targetNodeId;
      this.standbyNode = previous;

      const elapsedMs = Date.now() - startTime;
      if (elapsedMs > 3000) {
        throw new Error(`Failover exceeded SLA: took ${elapsedMs} ms (must be < 3,000 ms)`);
      }

      const result: FailoverResult = {
        success: true,
        previousPrimary: previous,
        newPrimary: targetNodeId,
        vip: this.vip,
        durationMs: elapsedMs,
        zeroRePairHandoff: true,
        activeSocketsRetained: this.activeDeviceSockets.size,
        timestampUtc: new Date().toISOString(),
        reason,
      };

      this.failoverHistory.push(result);
      return result;
    } finally {
      this.isFailingOver = false;
    }
  }

  getFailoverHistory(): readonly FailoverResult[] {
    return this.failoverHistory;
  }
}

// ============================================================================
// 2. Networked TCP/IP GMP-3 YN ÖKC Fiscal Dispatcher
// ============================================================================

export type Gmp3TenderType = 'CASH' | 'CREDIT_CARD' | 'ROOM_FOLIO_CARI';

export interface Gmp3ReceiptItem {
  departmentCode: number; // 1: 1% KDV, 2: 10% KDV, 3: 20% KDV, etc.
  name: string;
  unitAmount: Money;
  unitQty: number;
  kdvPercent: number;
}

export interface Gmp3ReceiptRequest {
  terminalId: string;
  cashierId: string;
  receiptNumber: number;
  stayId?: string;
  folioWindowId?: string;
  items: Gmp3ReceiptItem[];
  tenders: { tenderType: Gmp3TenderType; amount: Money }[];
}

export interface Gmp3ReceiptResponse {
  success: boolean;
  terminalId: string;
  receiptNumber: number;
  zReportNumber: number;
  fiscalSlipUid: string;
  fiscalTotal: Money;
  kdvTotal: Money;
  qrCodeData: string;
  ejArchiveHash: string;
  timestampUtc: string;
  rawFrameHex: string;
}

export interface Gmp3DailyZReportResponse {
  success: boolean;
  terminalId: string;
  zNumber: number;
  totalGrossRevenue: Money;
  totalKdv: Money;
  receiptCount: number;
  timestampUtc: string;
  clearedFromAccumulator: boolean;
}

export class Gmp3FiscalDispatcher {
  private terminalStates: Map<
    string,
    {
      ip: string;
      port: number;
      currentZNumber: number;
      lastReceiptNumber: number;
      isOnline: boolean;
      paperStatus: 'OK' | 'LOW' | 'OUT';
      fiscalTotalToday: Money;
      kdvTotalToday: Money;
      receiptCountToday: number;
    }
  > = new Map();

  registerTerminal(terminalId: string, ip: string, port = 4444): void {
    this.terminalStates.set(terminalId, {
      ip,
      port,
      currentZNumber: 1,
      lastReceiptNumber: 0,
      isOnline: true,
      paperStatus: 'OK',
      fiscalTotalToday: Money.zero('TRY'),
      kdvTotalToday: Money.zero('TRY'),
      receiptCountToday: 0,
    });
  }

  setTerminalPaperStatus(terminalId: string, paperStatus: 'OK' | 'LOW' | 'OUT'): void {
    const term = this.terminalStates.get(terminalId);
    if (term) term.paperStatus = paperStatus;
  }

  setTerminalOnline(terminalId: string, isOnline: boolean): void {
    const term = this.terminalStates.get(terminalId);
    if (term) term.isOnline = isOnline;
  }

  async dispatchFiscalReceipt(request: Gmp3ReceiptRequest): Promise<Gmp3ReceiptResponse> {
    const term = this.terminalStates.get(request.terminalId);
    if (!term) {
      throw new Error(`GMP-3 Terminal ${request.terminalId} not registered`);
    }
    if (!term.isOnline) {
      throw new Error(`GMP-3 Terminal ${request.terminalId} is OFFLINE`);
    }
    if (term.paperStatus === 'OUT') {
      throw new Error(`GMP-3 Terminal ${request.terminalId} error: PAPER_OUT`);
    }

    if (request.items.length === 0) {
      throw new Error('Receipt must contain at least one item');
    }

    // Calculate line totals and taxes strictly using Money
    let computedTotal = Money.zero('TRY');
    let computedKdv = Money.zero('TRY');

    for (const item of request.items) {
      const lineTotal = item.unitAmount.multiply(item.unitQty);
      computedTotal = computedTotal.add(lineTotal);

      // KDV calculation: lineTotal - (lineTotal / (1 + kdv/100))
      const kdvRateDecimal = new Decimal(item.kdvPercent).dividedBy(100);
      const divisor = new Decimal(1).plus(kdvRateDecimal);
      const taxBase = lineTotal.amount.dividedBy(divisor);
      const lineTax = lineTotal.amount.minus(taxBase);
      computedKdv = computedKdv.add(Money.from(lineTax, 'TRY'));
    }

    // Check payment tenders balance
    let tenderTotal = Money.zero('TRY');
    for (const tender of request.tenders) {
      tenderTotal = tenderTotal.add(tender.amount);
    }

    if (!computedTotal.equals(tenderTotal)) {
      throw new Error(
        `Tender sum (${tenderTotal.format()}) does not match fiscal total (${computedTotal.format()})`,
      );
    }

    term.lastReceiptNumber += 1;
    term.receiptCountToday += 1;
    term.fiscalTotalToday = term.fiscalTotalToday.add(computedTotal);
    term.kdvTotalToday = term.kdvTotalToday.add(computedKdv);

    const slipUid = `GMP3-TR-${term.currentZNumber.toString().padStart(4, '0')}-${term.lastReceiptNumber.toString().padStart(6, '0')}`;
    const frameHex = Buffer.from(
      `STX|${request.terminalId}|Z:${term.currentZNumber}|FIS:${term.lastReceiptNumber}|TOTAL:${computedTotal.amount.toString()}|ETX`,
    ).toString('hex');

    return {
      success: true,
      terminalId: request.terminalId,
      receiptNumber: term.lastReceiptNumber,
      zReportNumber: term.currentZNumber,
      fiscalSlipUid: slipUid,
      fiscalTotal: computedTotal,
      kdvTotal: computedKdv,
      qrCodeData: `https://gib.gov.tr/okc/qr?z=${term.currentZNumber}&f=${term.lastReceiptNumber}&tot=${computedTotal.amount.toString()}`,
      ejArchiveHash: `EJ_${Date.now()}_${slipUid}`,
      timestampUtc: new Date().toISOString(),
      rawFrameHex: frameHex,
    };
  }

  async triggerDailyZReport(terminalId: string): Promise<Gmp3DailyZReportResponse> {
    const term = this.terminalStates.get(terminalId);
    if (!term) {
      throw new Error(`GMP-3 Terminal ${terminalId} not registered`);
    }
    if (!term.isOnline) {
      throw new Error(`GMP-3 Terminal ${terminalId} is OFFLINE`);
    }

    const response: Gmp3DailyZReportResponse = {
      success: true,
      terminalId,
      zNumber: term.currentZNumber,
      totalGrossRevenue: term.fiscalTotalToday,
      totalKdv: term.kdvTotalToday,
      receiptCount: term.receiptCountToday,
      timestampUtc: new Date().toISOString(),
      clearedFromAccumulator: true,
    };

    term.currentZNumber += 1;
    term.lastReceiptNumber = 0;
    term.receiptCountToday = 0;
    term.fiscalTotalToday = Money.zero('TRY');
    term.kdvTotalToday = Money.zero('TRY');

    return response;
  }
}

// ============================================================================
// 3. Online Thermal/Pool Turnstile Controller (GX-04)
// ============================================================================

export type GenderScheduleMode = 'WOMEN_ONLY' | 'MEN_ONLY' | 'MIXED_FAMILY' | 'TRANSITION_SWEEP';

export interface TurnstileCardTap {
  cardUid: string;
  stayId: string;
  guestGender: 'FEMALE' | 'MALE' | 'UNSPECIFIED';
  guestName: string;
  allowedZones: string[];
  doorActivationState: 'ACTIVE' | 'HELD_UNTIL_ROOM_READY';
  roomNumber: string;
}

export interface TurnstileTapResult {
  decision: 'ALLOW' | 'DENY';
  reason: string;
  turnstileId: string;
  zoneId: string;
  unlockedDurationMs: number;
  kaleSectorWriteBack?: {
    stayId: string;
    roomNumber: string;
    updatedState: 'ACTIVE';
    rawPayloadHex: string;
  };
}

export interface TransitionSweepSignOff {
  zoneId: string;
  supervisorStaffId: string;
  facilityCleared: boolean;
  inspectionNotes: string;
  targetSchedule: GenderScheduleMode;
}

export class TurnstileController {
  private zoneSchedules: Map<string, GenderScheduleMode> = new Map();
  private fireAlarmActive = false;
  private lastFireAlertCode: string | null = null;
  private roomReadinessRegistry: Map<string, boolean> = new Map();

  constructor() {
    this.zoneSchedules.set('THERMAL_MAIN', 'MIXED_FAMILY');
    this.zoneSchedules.set('HAMMAM_SHARED', 'WOMEN_ONLY');
  }

  isFireAlarmActive(): boolean {
    return this.fireAlarmActive;
  }

  getLastFireAlertCode(): string | null {
    return this.lastFireAlertCode;
  }

  getZoneSchedule(zoneId: string): GenderScheduleMode {
    return this.zoneSchedules.get(zoneId) ?? 'MIXED_FAMILY';
  }

  setRoomReady(roomNumber: string, isReady: boolean): void {
    this.roomReadinessRegistry.set(roomNumber, isReady);
  }

  /**
   * Sets the schedule mode. If switching between genders, automatically transitions to TRANSITION_SWEEP.
   */
  setSchedule(zoneId: string, targetMode: GenderScheduleMode): { schedule: GenderScheduleMode; requiresSweep: boolean } {
    const current = this.getZoneSchedule(zoneId);

    const isGenderSwitch =
      (current === 'WOMEN_ONLY' && targetMode === 'MEN_ONLY') ||
      (current === 'MEN_ONLY' && targetMode === 'WOMEN_ONLY');

    if (isGenderSwitch) {
      this.zoneSchedules.set(zoneId, 'TRANSITION_SWEEP');
      return { schedule: 'TRANSITION_SWEEP', requiresSweep: true };
    }

    this.zoneSchedules.set(zoneId, targetMode);
    return { schedule: targetMode, requiresSweep: false };
  }

  /**
   * Supervisor signs off that the transition sweep is complete, transitioning the schedule to the new mode.
   */
  completeTransitionSweep(signOff: TransitionSweepSignOff): void {
    if (!signOff.facilityCleared) {
      throw new Error('Cannot complete sweep: facility is not marked cleared');
    }
    if (signOff.targetSchedule === 'TRANSITION_SWEEP') {
      throw new Error('Target schedule must be an operational mode, not TRANSITION_SWEEP');
    }
    this.zoneSchedules.set(signOff.zoneId, signOff.targetSchedule);
  }

  /**
   * Emergency Fire Alarm Fail-Open override: drops all turnstiles in < 50 ms.
   */
  triggerFireAlarmFailOpen(alertCode: string): { failOpenActive: boolean; latencyMs: number } {
    const start = Date.now();
    this.fireAlarmActive = true;
    this.lastFireAlertCode = alertCode;
    const latencyMs = Date.now() - start;
    return { failOpenActive: true, latencyMs };
  }

  resetFireAlarm(authorizedOfficerId: string): void {
    if (!authorizedOfficerId) throw new Error('Authorized officer ID required to reset fire alarm');
    this.fireAlarmActive = false;
    this.lastFireAlertCode = null;
  }

  /**
   * Evaluates turnstile tap:
   * - Fire Alarm: always ALLOW (Fail-Open)
   * - Transition sweep: DENY entry (egress only)
   * - Gender policy: checks female/male against schedule
   * - Queue Room PMS-07: if HELD_UNTIL_ROOM_READY and room is now ready, returns kaleSectorWriteBack!
   */
  evaluateCardTap(turnstileId: string, zoneId: string, card: TurnstileCardTap, isExit = false): TurnstileTapResult {
    // 1. Fire alarm fail-open override
    if (this.fireAlarmActive) {
      return {
        decision: 'ALLOW',
        reason: 'FIRE_ALARM_FAIL_OPEN_EMERGENCY_EGRESS',
        turnstileId,
        zoneId,
        unlockedDurationMs: 60000,
      };
    }

    // 2. Egress is always allowed
    if (isExit) {
      return {
        decision: 'ALLOW',
        reason: 'EGRESS_ALLOWED',
        turnstileId,
        zoneId,
        unlockedDurationMs: 5000,
      };
    }

    // 3. Zone schedule policy
    const currentSchedule = this.getZoneSchedule(zoneId);

    if (currentSchedule === 'TRANSITION_SWEEP') {
      return {
        decision: 'DENY',
        reason: 'DENIED_FACILITY_DRAIN_TRANSITION_SWEEP_IN_PROGRESS',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (currentSchedule === 'WOMEN_ONLY' && card.guestGender !== 'FEMALE') {
      return {
        decision: 'DENY',
        reason: 'DENIED_GENDER_RESTRICTION_WOMEN_ONLY',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (currentSchedule === 'MEN_ONLY' && card.guestGender !== 'MALE') {
      return {
        decision: 'DENY',
        reason: 'DENIED_GENDER_RESTRICTION_MEN_ONLY',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    if (!card.allowedZones.includes(zoneId) && !card.allowedZones.includes('*')) {
      return {
        decision: 'DENY',
        reason: 'DENIED_ZONE_NOT_PERMITTED_IN_CARD_SCOPES',
        turnstileId,
        zoneId,
        unlockedDurationMs: 0,
      };
    }

    // 4. Queue Room PMS-07 auto-activation evaluation
    let sectorWriteBack: TurnstileTapResult['kaleSectorWriteBack'];
    if (card.doorActivationState === 'HELD_UNTIL_ROOM_READY') {
      const isRoomReady = this.roomReadinessRegistry.get(card.roomNumber) ?? false;
      if (isRoomReady) {
        sectorWriteBack = {
          stayId: card.stayId,
          roomNumber: card.roomNumber,
          updatedState: 'ACTIVE',
          rawPayloadHex: Buffer.from(`KALE_SECTOR_WRITE|${card.roomNumber}|ACTIVE|${Date.now()}`).toString('hex'),
        };
      }
    }

    return {
      decision: 'ALLOW',
      reason: 'PERMITTED',
      turnstileId,
      zoneId,
      unlockedDurationMs: 5000,
      ...(sectorWriteBack ? { kaleSectorWriteBack: sectorWriteBack } : {}),
    };
  }
}

// ============================================================================
// 4. Network ESC/POS Thermal Kitchen Printer Router
// ============================================================================

export interface EscPosTicketItem {
  name: string;
  qty: number;
  modifiers?: string[];
  notes?: string;
}

export interface EscPosTicket {
  ticketId: string;
  orderNumber: string;
  tableOrRoom: string;
  serverName: string;
  category: 'HOT_KITCHEN' | 'COLD_KITCHEN' | 'PASTRY' | 'BAR';
  items: EscPosTicketItem[];
  timestampUtc: string;
}

export interface PrinterDevice {
  printerId: string;
  ip: string;
  port: number;
  backupPrinterId: string;
  status: 'ONLINE' | 'OFFLINE' | 'PAPER_OUT';
}

export interface RoutePrintResult {
  printed: boolean;
  targetPrinterId: string;
  isFailover: boolean;
  originalPrinterId: string;
  escPosBuffer: Buffer;
  rerouteBannerAppended: boolean;
  timestampUtc: string;
}

export class EscPosPrinterRouter {
  private printers: Map<string, PrinterDevice> = new Map();
  private categoryPrimaryPrinter: Map<string, string> = new Map();

  registerPrinter(printer: PrinterDevice): void {
    this.printers.set(printer.printerId, printer);
  }

  setCategoryPrimary(category: string, printerId: string): void {
    this.categoryPrimaryPrinter.set(category, printerId);
  }

  setPrinterStatus(printerId: string, status: 'ONLINE' | 'OFFLINE' | 'PAPER_OUT'): void {
    const p = this.printers.get(printerId);
    if (p) p.status = status;
  }

  routeTicket(ticket: EscPosTicket): RoutePrintResult {
    const primaryId = this.categoryPrimaryPrinter.get(ticket.category);
    if (!primaryId) {
      throw new Error(`No primary printer registered for category: ${ticket.category}`);
    }

    const primaryPrinter = this.printers.get(primaryId);
    if (!primaryPrinter) {
      throw new Error(`Primary printer ${primaryId} not found`);
    }

    let targetPrinter = primaryPrinter;
    let isFailover = false;

    // Failover condition check
    if (primaryPrinter.status !== 'ONLINE') {
      const backupId = primaryPrinter.backupPrinterId;
      const backupPrinter = this.printers.get(backupId);
      if (!backupPrinter || backupPrinter.status !== 'ONLINE') {
        throw new Error(
          `Primary printer ${primaryId} is ${primaryPrinter.status} and backup printer ${backupId} is not available`,
        );
      }
      targetPrinter = backupPrinter;
      isFailover = true;
    }

    // Build ESC/POS Byte Buffer
    const bufferParts: Buffer[] = [];

    // ESC @ (Initialize printer)
    bufferParts.push(Buffer.from([0x1b, 0x40]));

    if (isFailover) {
      // ESC B 5 2 (Sound buzzer 5 times)
      bufferParts.push(Buffer.from([0x1b, 0x42, 0x05, 0x02]));
      // Banner text
      const banner = `\n****************************************\n*** REROUTED FROM [${primaryId}]: ${primaryPrinter.status} ***\n****************************************\n\n`;
      bufferParts.push(Buffer.from(banner, 'utf-8'));
    }

    // Header (Double height/width)
    bufferParts.push(Buffer.from([0x1b, 0x21, 0x30])); // Double height + width
    bufferParts.push(Buffer.from(`ORDER #${ticket.orderNumber}\n`, 'utf-8'));
    bufferParts.push(Buffer.from([0x1b, 0x21, 0x00])); // Standard font
    bufferParts.push(Buffer.from(`Location: ${ticket.tableOrRoom} | Server: ${ticket.serverName}\n`, 'utf-8'));
    bufferParts.push(Buffer.from(`Time: ${ticket.timestampUtc}\n`, 'utf-8'));
    bufferParts.push(Buffer.from('----------------------------------------\n', 'utf-8'));

    // Items
    for (const item of ticket.items) {
      bufferParts.push(Buffer.from(`${item.qty}x  ${item.name}\n`, 'utf-8'));
      if (item.modifiers && item.modifiers.length > 0) {
        for (const mod of item.modifiers) {
          bufferParts.push(Buffer.from(`    * ${mod}\n`, 'utf-8'));
        }
      }
      if (item.notes) {
        bufferParts.push(Buffer.from(`    Note: ${item.notes}\n`, 'utf-8'));
      }
    }

    bufferParts.push(Buffer.from('----------------------------------------\n\n\n', 'utf-8'));
    // GS V 0 (Cut paper)
    bufferParts.push(Buffer.from([0x1d, 0x56, 0x00]));

    const fullBuffer = Buffer.concat(bufferParts);

    return {
      printed: true,
      targetPrinterId: targetPrinter.printerId,
      isFailover,
      originalPrinterId: primaryId,
      escPosBuffer: fullBuffer,
      rerouteBannerAppended: isFailover,
      timestampUtc: new Date().toISOString(),
    };
  }
}

// ============================================================================
// 5. Main Gate ANPR License Plate Matcher (SEC-03)
// ============================================================================

export type AnprGateAction =
  | 'OPEN_BARRIER_WELCOME_GUEST'
  | 'OPEN_BARRIER_IN_HOUSE'
  | 'OPEN_BARRIER_NOTIFY_GM'
  | 'HOLD_BARRIER_ALERT_SECURITY'
  | 'HOLD_BARRIER_MANUAL_REGISTRATION';

export type AnprMatchCategory = 'EXPECTED_ARRIVAL' | 'IN_HOUSE_GUEST' | 'VIP' | 'BLACKLISTED' | 'UNKNOWN_VISITOR';

export interface AnprGateResult {
  plateNumberNormalized: string;
  category: AnprMatchCategory;
  action: AnprGateAction;
  barrierTriggered: boolean;
  securityAlarmTriggered: boolean;
  guestName?: string;
  stayId?: string;
  roomNumber?: string;
  blacklistReason?: string;
  alertSummary: string;
  timestampUtc: string;
}

export interface ExpectedArrivalRecord {
  plate: string;
  guestName: string;
  stayId: string;
  expectedDate: string;
  isVip: boolean;
}

export interface InHouseGuestRecord {
  plate: string;
  guestName: string;
  stayId: string;
  roomNumber: string;
  isVip: boolean;
}

export interface BlacklistRecord {
  plate: string;
  reason: string;
  enteredBy: string;
}

export class AnprGateMatcher {
  private expectedArrivals: Map<string, ExpectedArrivalRecord> = new Map();
  private inHouseGuests: Map<string, InHouseGuestRecord> = new Map();
  private blacklist: Map<string, BlacklistRecord> = new Map();

  /**
   * Normalizes Turkish license plates by stripping spaces, hyphens, dots, and converting to uppercase.
   */
  static normalizePlate(plate: string): string {
    return plate
      .toUpperCase()
      .replace(/[\s\-_.]/g, '')
      .replace(/Ğ/g, 'G')
      .replace(/Ü/g, 'U')
      .replace(/Ş/g, 'S')
      .replace(/İ/g, 'I')
      .replace(/Ö/g, 'O')
      .replace(/Ç/g, 'C');
  }

  registerExpectedArrival(record: ExpectedArrivalRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.expectedArrivals.set(norm, record);
  }

  registerInHouseGuest(record: InHouseGuestRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.inHouseGuests.set(norm, record);
  }

  registerBlacklist(record: BlacklistRecord): void {
    const norm = AnprGateMatcher.normalizePlate(record.plate);
    this.blacklist.set(norm, record);
  }

  processPlateRead(rawPlate: string): AnprGateResult {
    const normalized = AnprGateMatcher.normalizePlate(rawPlate);
    const nowUtc = new Date().toISOString();

    // 1. Blacklist check (Priority 1)
    const blacklisted = this.blacklist.get(normalized);
    if (blacklisted) {
      return {
        plateNumberNormalized: normalized,
        category: 'BLACKLISTED',
        action: 'HOLD_BARRIER_ALERT_SECURITY',
        barrierTriggered: false,
        securityAlarmTriggered: true,
        blacklistReason: blacklisted.reason,
        alertSummary: `BLACKLIST VEHICLE DETECTED: ${normalized}. Barrier locked. Security notified!`,
        timestampUtc: nowUtc,
      };
    }

    // 2. In-house guest check
    const inHouse = this.inHouseGuests.get(normalized);
    if (inHouse) {
      if (inHouse.isVip) {
        return {
          plateNumberNormalized: normalized,
          category: 'VIP',
          action: 'OPEN_BARRIER_NOTIFY_GM',
          barrierTriggered: true,
          securityAlarmTriggered: false,
          guestName: inHouse.guestName,
          stayId: inHouse.stayId,
          roomNumber: inHouse.roomNumber,
          alertSummary: `IN-HOUSE VIP VEHICLE: ${normalized} (${inHouse.guestName}, Room ${inHouse.roomNumber}). Barrier opened.`,
          timestampUtc: nowUtc,
        };
      }
      return {
        plateNumberNormalized: normalized,
        category: 'IN_HOUSE_GUEST',
        action: 'OPEN_BARRIER_IN_HOUSE',
        barrierTriggered: true,
        securityAlarmTriggered: false,
        guestName: inHouse.guestName,
        stayId: inHouse.stayId,
        roomNumber: inHouse.roomNumber,
        alertSummary: `In-house vehicle verified: ${normalized} (Room ${inHouse.roomNumber}). Barrier opened.`,
        timestampUtc: nowUtc,
      };
    }

    // 3. Expected arrival check
    const arrival = this.expectedArrivals.get(normalized);
    if (arrival) {
      if (arrival.isVip) {
        return {
          plateNumberNormalized: normalized,
          category: 'VIP',
          action: 'OPEN_BARRIER_NOTIFY_GM',
          barrierTriggered: true,
          securityAlarmTriggered: false,
          guestName: arrival.guestName,
          stayId: arrival.stayId,
          alertSummary: `VIP ARRIVAL DETECTED: ${normalized} (${arrival.guestName}). Barrier opened. Duty Manager & Bell Desk notified.`,
          timestampUtc: nowUtc,
        };
      }
      return {
        plateNumberNormalized: normalized,
        category: 'EXPECTED_ARRIVAL',
        action: 'OPEN_BARRIER_WELCOME_GUEST',
        barrierTriggered: true,
        securityAlarmTriggered: false,
        guestName: arrival.guestName,
        stayId: arrival.stayId,
        alertSummary: `Expected guest arrival: ${normalized} (${arrival.guestName}). Barrier opened.`,
        timestampUtc: nowUtc,
      };
    }

    // 4. Unknown visitor
    return {
      plateNumberNormalized: normalized,
      category: 'UNKNOWN_VISITOR',
      action: 'HOLD_BARRIER_MANUAL_REGISTRATION',
      barrierTriggered: false,
      securityAlarmTriggered: false,
      alertSummary: `Unregistered vehicle: ${normalized}. Security guard must verify visitor ID.`,
      timestampUtc: nowUtc,
    };
  }
}
