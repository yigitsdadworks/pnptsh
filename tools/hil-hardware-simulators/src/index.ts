/**
 * @panoptesh/hil-hardware-simulators
 *
 * Wave 4 Part B Hardware-in-the-Loop (HIL) Digital-Twin Simulators:
 * 1. MockLogoRestServer (STEP_5 §4.3.1): Logo Tiger / Netsis / Bordro REST API in-memory simulator
 * 2. MockKaleLockAndTurnstileHardware (STEP_5 §4.3.2): Kale Kilit desktop card encoder & online thermal turnstile
 * 3. MockGmp3YnOkcFiscalTerminal (STEP_5 §4.3.3): Wired TCP/IP GMP-3 YN ÖKC fiscal cash register / EFT-POS terminal
 */

import { Money, Quantity, Decimal, toDecimal } from '@panoptesh/kernel';
import {
  reconcileOkcReceiptsOnFinalEFatura,
  OkcFinalReconciliationInput,
  OkcFinalReconciliationResult,
  PriorOkcReceipt,
} from '@panoptesh/domain';

// =============================================================================
// 1. MockLogoRestServer (STEP_5 §4.3.1)
// =============================================================================

export interface LogoRestApiResponse<T = unknown> {
  readonly status: number;
  readonly success: boolean;
  readonly logicalRef?: number | undefined;
  readonly docNumber?: string | undefined;
  readonly docTrackNr?: string | undefined;
  readonly errorCode?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly data?: T | undefined;
}

export interface StoredLogoGlVoucher {
  readonly logicalRef: number;
  readonly type: number;
  readonly docNumber: string;
  readonly auxilCode: string;
  readonly date: string;
  readonly guid?: string | undefined;
  readonly notes1: string;
  readonly transactions: readonly Record<string, unknown>[];
  readonly committedAt: Date;
}

export interface StoredLogoSalesInvoice {
  readonly logicalRef: number;
  readonly type: number;
  readonly number: string;
  readonly docNumber: string;
  readonly docTrackNr: string;
  readonly auxilCode: string;
  readonly date: string;
  readonly arpCode?: string | undefined;
  readonly guid?: string | undefined;
  readonly einvoice: number;
  readonly estatus: number;
  readonly alreadySentToGib: boolean;
  readonly items: readonly Record<string, unknown>[];
  readonly committedAt: Date;
}

export interface StoredLogoPurchaseInvoice {
  readonly logicalRef: number;
  readonly type: number;
  readonly number: string;
  readonly docNumber: string;
  readonly docTrackNr: string;
  readonly auxilCode: string;
  readonly date: string;
  readonly arpCode?: string | undefined;
  readonly notes1: string;
  readonly items: readonly Record<string, unknown>[];
  readonly committedAt: Date;
}

export interface LogoBankWireWebhookEvent {
  readonly logoBankVoucherRef: number;
  readonly voucherDate: string;
  readonly bankGlCode: string;
  readonly cariArpCode: string;
  readonly senderTcknVkn: string;
  readonly currency: 'TRY' | 'EUR' | 'USD' | 'GBP';
  readonly amount: Money;
  readonly bankStatementDescription: string;
  readonly panopteshRoutingAction: string;
}

export class MockLogoRestServer {
  private logicalRefSeq = 410200;
  private readonly glVouchers = new Map<number, StoredLogoGlVoucher>();
  private readonly salesInvoices = new Map<number, StoredLogoSalesInvoice>();
  private readonly purchaseInvoices = new Map<number, StoredLogoPurchaseInvoice>();
  private readonly bankVouchers = new Map<number, LogoBankWireWebhookEvent>();

  // Lookup maps by 32-char hex DOC_NUMBER / DOC_TRACK_NR
  private readonly glByDocNumber = new Map<string, number>();
  private readonly salesByDocTrackNr = new Map<string, number>();
  private readonly purchaseByDocNumber = new Map<string, number>();

  // Invariant & fault injection state
  private closedPeriodUntil: Date | null = null;
  private readonly simulatedTimeouts = new Set<string>();
  private readonly webhookListeners: Array<(event: LogoBankWireWebhookEvent) => void> = [];

  /**
   * Configures e-Defter closed-period boundary.
   * Dates <= closedPeriodUntil will be rejected with 422.
   */
  setClosedPeriodUntil(date: Date | null): void {
    this.closedPeriodUntil = date;
  }

  /**
   * Configures a one-time HTTP 504 Gateway Timeout simulation for a specific DOC_NUMBER.
   * The server will commit the voucher internally, then return HTTP 504 to simulate
   * an in-flight network cut after the database commit, requiring Query-Before-Retry.
   */
  simulateTimeoutOnce(docNumber: string): void {
    this.simulatedTimeouts.add(docNumber.toLowerCase());
  }

  subscribeToBankWireWebhooks(listener: (event: LogoBankWireWebhookEvent) => void): () => void {
    this.webhookListeners.push(listener);
    return () => {
      const idx = this.webhookListeners.indexOf(listener);
      if (idx !== -1) {
        this.webhookListeners.splice(idx, 1);
      }
    };
  }

  /**
   * Emits a simulated 102 bank wire collection webhook.
   */
  emitBankWireWebhook(event: LogoBankWireWebhookEvent): void {
    this.bankVouchers.set(event.logoBankVoucherRef, event);
    for (const listener of this.webhookListeners) {
      listener(event);
    }
  }

  /**
   * GET /api/v1/bankVouchers?since_logical_ref=...
   */
  getBankVouchers(sinceLogicalRef = 0): LogoBankWireWebhookEvent[] {
    const results: LogoBankWireWebhookEvent[] = [];
    for (const [ref, voucher] of this.bankVouchers.entries()) {
      if (ref > sinceLogicalRef) {
        results.push(voucher);
      }
    }
    return results.sort((a, b) => a.logoBankVoucherRef - b.logoBankVoucherRef);
  }

  /**
   * Enforces Logo Tiger SPECODE (AUXIL_CODE) maximum 10-character limit.
   */
  private validateAuxilCode(auxilCode?: string): string | null {
    if (!auxilCode) return null;
    if (auxilCode.length > 10) {
      return `Logo Tiger truncates AUXIL_CODE (SPECODE) to 10 usable characters. Provided '${auxilCode}' has ${auxilCode.length} characters.`;
    }
    return null;
  }

  /**
   * Checks e-Defter sealed-period lock.
   */
  private checkPeriodLock(dateStr: string): string | null {
    if (!this.closedPeriodUntil) return null;
    const docDate = new Date(dateStr);
    if (docDate.getTime() <= this.closedPeriodUntil.getTime()) {
      return `Transaction date ${dateStr} falls into closed e-Defter period (locked until ${this.closedPeriodUntil.toISOString().slice(0, 10)}).`;
    }
    return null;
  }

  /**
   * POST /api/v1/glVouchers
   */
  postGlVoucher(payload: {
    TYPE: number;
    DATE: string;
    AUXIL_CODE: string;
    DOC_NUMBER: string;
    DOC_TRACK_NR?: string | undefined;
    GUID?: string | undefined;
    NOTES1: string;
    TRANSACTIONS: { items: readonly Record<string, unknown>[] };
  }): LogoRestApiResponse<StoredLogoGlVoucher> {
    const auxilError = this.validateAuxilCode(payload.AUXIL_CODE);
    if (auxilError) {
      return {
        status: 400,
        success: false,
        errorCode: 'SPECODE_EXCEEDS_10_CHARS',
        errorMessage: auxilError,
      };
    }

    const lockError = this.checkPeriodLock(payload.DATE);
    if (lockError) {
      return {
        status: 422,
        success: false,
        errorCode: 'CLOSED_PERIOD_LOCKED',
        errorMessage: lockError,
      };
    }

    const docKey = payload.DOC_NUMBER.toLowerCase();

    // Query-Before-Retry check: if already committed, return existing without double posting
    if (this.glByDocNumber.has(docKey)) {
      const existingRef = this.glByDocNumber.get(docKey)!;
      const existing = this.glVouchers.get(existingRef)!;
      return {
        status: 200,
        success: true,
        logicalRef: existingRef,
        docNumber: existing.docNumber,
        data: existing,
      };
    }

    // Commit voucher internally
    this.logicalRefSeq++;
    const logicalRef = this.logicalRefSeq;
    const record: StoredLogoGlVoucher = {
      logicalRef,
      type: payload.TYPE,
      docNumber: payload.DOC_NUMBER,
      auxilCode: payload.AUXIL_CODE,
      date: payload.DATE,
      guid: payload.GUID,
      notes1: payload.NOTES1,
      transactions: payload.TRANSACTIONS.items,
      committedAt: new Date(),
    };

    this.glVouchers.set(logicalRef, record);
    this.glByDocNumber.set(docKey, logicalRef);

    // Simulate 504 Gateway Timeout if configured
    if (this.simulatedTimeouts.has(docKey)) {
      this.simulatedTimeouts.delete(docKey);
      return {
        status: 504,
        success: false,
        errorCode: 'HTTP_504_GATEWAY_TIMEOUT',
        errorMessage: 'HTTP 504: Gateway Timeout while receiving Logo DB acknowledgement.',
      };
    }

    return {
      status: 201,
      success: true,
      logicalRef,
      docNumber: payload.DOC_NUMBER,
      data: record,
    };
  }

  /**
   * GET /api/v1/glVouchers?q=DOC_NUMBER eq '...'
   */
  queryGlVouchers(query: { docNumber?: string; q?: string }): LogoRestApiResponse<StoredLogoGlVoucher[]> {
    let targetDoc = query.docNumber;
    if (!targetDoc && query.q) {
      const match = query.q.match(/DOC_NUMBER eq '([^']+)'/i);
      if (match && match[1]) {
        targetDoc = match[1];
      }
    }

    if (!targetDoc) {
      return {
        status: 200,
        success: true,
        data: Array.from(this.glVouchers.values()),
      };
    }

    const docKey = targetDoc.toLowerCase();
    const ref = this.glByDocNumber.get(docKey);
    if (!ref) {
      return {
        status: 200,
        success: true,
        data: [],
      };
    }

    const item = this.glVouchers.get(ref);
    return {
      status: 200,
      success: true,
      logicalRef: ref,
      docNumber: item?.docNumber,
      data: item ? [item] : [],
    };
  }

  /**
   * POST /api/v1/salesInvoices
   */
  postSalesInvoice(payload: {
    TYPE: number;
    NUMBER: string;
    DATE: string;
    DOC_NUMBER?: string | undefined;
    DOC_TRACK_NR: string;
    AUXIL_CODE: string;
    ARP_CODE?: string | undefined;
    GUID?: string | undefined;
    EINVOICE?: number | undefined;
    ESTATUS?: number | undefined;
    ALREADY_SENT_TO_GIB?: boolean | undefined;
    TRANSACTIONS: { items: readonly Record<string, unknown>[] };
  }): LogoRestApiResponse<StoredLogoSalesInvoice> {
    const auxilError = this.validateAuxilCode(payload.AUXIL_CODE);
    if (auxilError) {
      return {
        status: 400,
        success: false,
        errorCode: 'SPECODE_EXCEEDS_10_CHARS',
        errorMessage: auxilError,
      };
    }

    const lockError = this.checkPeriodLock(payload.DATE);
    if (lockError) {
      return {
        status: 422,
        success: false,
        errorCode: 'CLOSED_PERIOD_LOCKED',
        errorMessage: lockError,
      };
    }

    // Validate statutory 0059_KONAKLAMA tax code on accommodation lines
    for (const item of payload.TRANSACTIONS.items) {
      const desc = String(item['DESCRIPTION'] ?? '');
      const masterCode = String(item['MASTER_CODE'] ?? '');
      const isAccommodation = masterCode.includes('KONAKLAMA') || desc.includes('Accommodation') || desc.includes('Konaklama');
      if (isAccommodation) {
        const addTaxCode = String(item['ADD_TAX_CODE'] ?? '');
        if (addTaxCode !== '0059_KONAKLAMA') {
          return {
            status: 400,
            success: false,
            errorCode: 'INVALID_ADD_TAX_CODE',
            errorMessage: `Accommodation transaction requires ADD_TAX_CODE '0059_KONAKLAMA'. Received '${addTaxCode}'.`,
          };
        }
      }
    }

    const docKey = payload.DOC_TRACK_NR.toLowerCase();

    // Query-Before-Retry check
    if (this.salesByDocTrackNr.has(docKey)) {
      const existingRef = this.salesByDocTrackNr.get(docKey)!;
      const existing = this.salesInvoices.get(existingRef)!;
      return {
        status: 200,
        success: true,
        logicalRef: existingRef,
        docTrackNr: existing.docTrackNr,
        data: existing,
      };
    }

    this.logicalRefSeq++;
    const logicalRef = this.logicalRefSeq;
    const record: StoredLogoSalesInvoice = {
      logicalRef,
      type: payload.TYPE,
      number: payload.NUMBER,
      docNumber: payload.DOC_NUMBER ?? payload.DOC_TRACK_NR,
      docTrackNr: payload.DOC_TRACK_NR,
      auxilCode: payload.AUXIL_CODE,
      date: payload.DATE,
      arpCode: payload.ARP_CODE,
      guid: payload.GUID,
      einvoice: payload.EINVOICE ?? 1,
      estatus: payload.ESTATUS ?? 10,
      alreadySentToGib: payload.ALREADY_SENT_TO_GIB ?? true,
      items: payload.TRANSACTIONS.items,
      committedAt: new Date(),
    };

    this.salesInvoices.set(logicalRef, record);
    this.salesByDocTrackNr.set(docKey, logicalRef);

    if (this.simulatedTimeouts.has(docKey)) {
      this.simulatedTimeouts.delete(docKey);
      return {
        status: 504,
        success: false,
        errorCode: 'HTTP_504_GATEWAY_TIMEOUT',
        errorMessage: 'HTTP 504: Gateway Timeout while receiving Logo Sales Invoice acknowledgement.',
      };
    }

    return {
      status: 201,
      success: true,
      logicalRef,
      docTrackNr: payload.DOC_TRACK_NR,
      data: record,
    };
  }

  /**
   * GET /api/v1/salesInvoices?q=DOC_TRACK_NR eq '...'
   */
  querySalesInvoices(query: { docTrackNr?: string; q?: string }): LogoRestApiResponse<StoredLogoSalesInvoice[]> {
    let targetDoc = query.docTrackNr;
    if (!targetDoc && query.q) {
      const match = query.q.match(/DOC_TRACK_NR eq '([^']+)'/i);
      if (match && match[1]) {
        targetDoc = match[1];
      }
    }

    if (!targetDoc) {
      return {
        status: 200,
        success: true,
        data: Array.from(this.salesInvoices.values()),
      };
    }

    const docKey = targetDoc.toLowerCase();
    const ref = this.salesByDocTrackNr.get(docKey);
    if (!ref) {
      return {
        status: 200,
        success: true,
        data: [],
      };
    }

    const item = this.salesInvoices.get(ref);
    return {
      status: 200,
      success: true,
      logicalRef: ref,
      docTrackNr: item?.docTrackNr,
      data: item ? [item] : [],
    };
  }

  /**
   * POST /api/v1/purchaseInvoices (TYPE = 4 Foreign OTA KDV-2 Reverse-Charge)
   */
  postPurchaseInvoice(payload: {
    TYPE: number;
    NUMBER: string;
    DATE: string;
    DOC_NUMBER: string;
    DOC_TRACK_NR?: string | undefined;
    ARP_CODE?: string | undefined;
    AUXIL_CODE: string;
    NOTES1: string;
    TRANSACTIONS: { items: readonly Record<string, unknown>[] };
  }): LogoRestApiResponse<StoredLogoPurchaseInvoice> {
    const auxilError = this.validateAuxilCode(payload.AUXIL_CODE);
    if (auxilError) {
      return {
        status: 400,
        success: false,
        errorCode: 'SPECODE_EXCEEDS_10_CHARS',
        errorMessage: auxilError,
      };
    }

    const lockError = this.checkPeriodLock(payload.DATE);
    if (lockError) {
      return {
        status: 422,
        success: false,
        errorCode: 'CLOSED_PERIOD_LOCKED',
        errorMessage: lockError,
      };
    }

    // Verify TYPE = 4 (Alınan Hizmet Faturası)
    if (payload.TYPE !== 4) {
      return {
        status: 400,
        success: false,
        errorCode: 'INVALID_PURCHASE_TYPE',
        errorMessage: `Foreign OTA reverse-charge invoice must have TYPE = 4. Received TYPE = ${payload.TYPE}.`,
      };
    }

    // Verify reverse-charge KDV-2 withholding structure (10/10 withholding for non-resident OTA)
    for (const item of payload.TRANSACTIONS.items) {
      const canDeduct = item['CANDEDUCT'] ?? item['CAN_DEDUCT'];
      const part1 = item['DEDUCTION_PART1'];
      const part2 = item['DEDUCTION_PART2'];
      const dedGl = String(item['DEDUCTION_GL_CODE'] ?? '');

      if (canDeduct !== 1 || part1 !== 1 || part2 !== 1) {
        return {
          status: 400,
          success: false,
          errorCode: 'INVALID_KDV2_DEDUCTION_FRACTION',
          errorMessage: `Foreign non-resident OTA commission requires 10/10 full withholding (CANDEDUCT=1, DEDUCTION_PART1=1, DEDUCTION_PART2=1).`,
        };
      }
      if (!dedGl.includes('360.02')) {
        return {
          status: 400,
          success: false,
          errorCode: 'INVALID_KDV2_GL_CODE',
          errorMessage: `Reverse-charge KDV-2 deduction must route to 360.02. Received '${dedGl}'.`,
        };
      }
    }

    const docKey = payload.DOC_NUMBER.toLowerCase();

    // Query-Before-Retry check
    if (this.purchaseByDocNumber.has(docKey)) {
      const existingRef = this.purchaseByDocNumber.get(docKey)!;
      const existing = this.purchaseInvoices.get(existingRef)!;
      return {
        status: 200,
        success: true,
        logicalRef: existingRef,
        docNumber: existing.docNumber,
        data: existing,
      };
    }

    this.logicalRefSeq++;
    const logicalRef = this.logicalRefSeq;
    const record: StoredLogoPurchaseInvoice = {
      logicalRef,
      type: payload.TYPE,
      number: payload.NUMBER,
      docNumber: payload.DOC_NUMBER,
      docTrackNr: payload.DOC_TRACK_NR ?? payload.DOC_NUMBER,
      auxilCode: payload.AUXIL_CODE,
      date: payload.DATE,
      arpCode: payload.ARP_CODE,
      notes1: payload.NOTES1,
      items: payload.TRANSACTIONS.items,
      committedAt: new Date(),
    };

    this.purchaseInvoices.set(logicalRef, record);
    this.purchaseByDocNumber.set(docKey, logicalRef);

    if (this.simulatedTimeouts.has(docKey)) {
      this.simulatedTimeouts.delete(docKey);
      return {
        status: 504,
        success: false,
        errorCode: 'HTTP_504_GATEWAY_TIMEOUT',
        errorMessage: 'HTTP 504: Gateway Timeout while receiving Logo Purchase Invoice acknowledgement.',
      };
    }

    return {
      status: 201,
      success: true,
      logicalRef,
      docNumber: payload.DOC_NUMBER,
      data: record,
    };
  }

  /**
   * GET /api/v1/purchaseInvoices?q=DOC_NUMBER eq '...'
   */
  queryPurchaseInvoices(query: { docNumber?: string; q?: string }): LogoRestApiResponse<StoredLogoPurchaseInvoice[]> {
    let targetDoc = query.docNumber;
    if (!targetDoc && query.q) {
      const match = query.q.match(/DOC_NUMBER eq '([^']+)'/i);
      if (match && match[1]) {
        targetDoc = match[1];
      }
    }

    if (!targetDoc) {
      return {
        status: 200,
        success: true,
        data: Array.from(this.purchaseInvoices.values()),
      };
    }

    const docKey = targetDoc.toLowerCase();
    const ref = this.purchaseByDocNumber.get(docKey);
    if (!ref) {
      return {
        status: 200,
        success: true,
        data: [],
      };
    }

    const item = this.purchaseInvoices.get(ref);
    return {
      status: 200,
      success: true,
      logicalRef: ref,
      docNumber: item?.docNumber,
      data: item ? [item] : [],
    };
  }
}

// =============================================================================
// 2. MockKaleLockAndTurnstileHardware (STEP_5 §4.3.2)
// =============================================================================

export type DoorActivationState = 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface KaleSectorPayload {
  readonly lockMode: 'HYBRID_DATA_ON_CARD_AND_ONLINE_UPDATER' | 'OFFLINE_DATA_ON_CARD' | 'ONLINE_LAN';
  readonly buildingBlock: string;
  readonly primaryDoorAddr: string;
  readonly lockOffConnectingDoors: readonly string[];
  readonly validFromLocal: string;
  readonly validUntilLocal: string;
  readonly keySequenceCounter: number;
  readonly overridePreviousGuestKeys: boolean;
  readonly doorActivationState: DoorActivationState;
}

export interface PanopteshMifareScopes {
  readonly scope1TurnstileZones: readonly string[];
  readonly scope2Wallet: {
    readonly mode: 'POST_PAID_FOLIO' | 'PRE_PAID';
    readonly dailySpendCapTry: Money;
    readonly offlineKioskPocketCapTry: Money;
    readonly alcoholAllowed: boolean;
  };
  readonly scope3KidsClubGuardianOf: readonly string[];
  readonly scope4BoardEntitlement: string;
}

export interface KaleEncodeCardRequest {
  readonly encoderStationId: string;
  readonly cardUid: string;
  readonly stayId: string;
  readonly folioWindowId: string;
  readonly mediaType: 'MIFARE_DESFIRE_WRISTBAND_AND_KALE_CARD' | 'KALE_KEYCARD';
  readonly kaleLockPayload: KaleSectorPayload;
  readonly panopteshMifareScopes: PanopteshMifareScopes;
}

export interface EncodedCardState {
  readonly cardUid: string;
  readonly stayId: string;
  readonly folioWindowId: string;
  readonly mediaType: 'MIFARE_DESFIRE_WRISTBAND_AND_KALE_CARD' | 'KALE_KEYCARD';
  kaleLockPayload: KaleSectorPayload;
  readonly panopteshMifareScopes: PanopteshMifareScopes;
  readonly encodedAt: Date;
  lastSectorWriteBackAt?: Date | undefined;
}

export interface TurnstileTapRequest {
  readonly turnstileId: string;
  readonly zoneCode: string;
  readonly cardUid: string;
}

export interface TurnstileTapResponse {
  readonly accessGranted: boolean;
  readonly reason: string;
  readonly failOpenOverride: boolean;
  readonly kaleSectorWriteBack?: {
    readonly cardUid: string;
    readonly primaryDoorAddr: string;
    readonly doorActivationState: DoorActivationState;
    readonly writtenInMs: number;
  } | undefined;
}

export interface DoorLockTapResponse {
  readonly accessGranted: boolean;
  readonly reason: 'DOOR_UNLOCKED' | 'DOOR_LOCKED_ROOM_NOT_READY' | 'KEY_COUNTER_OBSOLETE_INVALIDATED' | 'CARD_EXPIRED' | 'WRONG_DOOR';
  readonly activeKeySequenceCounter: number;
}

export class MockKaleLockAndTurnstileHardware {
  // Card database indexed by card UID
  private readonly cards = new Map<string, EncodedCardState>();

  // Door lock state indexed by door address (e.g. 'B-204')
  private readonly doorLocks = new Map<
    string,
    {
      currentKeySequenceCounter: number;
      isOnline: boolean;
    }
  >();

  // Room readiness state (Housekeeping OPS-02)
  private readonly unitReadiness = new Map<string, 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED'>();

  // Fire alarm state
  private fireAlarmFailOpen = false;

  /**
   * Initializes or updates a physical door lock's stored sequence counter.
   */
  setDoorLockState(doorAddr: string, state: { currentKeySequenceCounter: number; isOnline: boolean }): void {
    this.doorLocks.set(doorAddr, state);
  }

  /**
   * Housekeeping (OPS-02) updates room inspection state.
   */
  setUnitStatus(unitAddr: string, status: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED'): void {
    this.unitReadiness.set(unitAddr, status);
  }

  /**
   * Triggers emergency fire alarm interlock (all turnstiles unlock immediately).
   */
  triggerFireAlarmFailOpen(): void {
    this.fireAlarmFailOpen = true;
  }

  /**
   * Resets emergency fire alarm interlock.
   */
  resetFireAlarm(): void {
    this.fireAlarmFailOpen = false;
  }

  isFireAlarmActive(): boolean {
    return this.fireAlarmFailOpen;
  }

  /**
   * Emulates desktop encoder (station-usb-bridge) encoding a card or wristband.
   */
  encodeCard(request: KaleEncodeCardRequest): EncodedCardState {
    const cardState: EncodedCardState = {
      cardUid: request.cardUid,
      stayId: request.stayId,
      folioWindowId: request.folioWindowId,
      mediaType: request.mediaType,
      kaleLockPayload: { ...request.kaleLockPayload },
      panopteshMifareScopes: { ...request.panopteshMifareScopes },
      encodedAt: new Date(),
    };

    this.cards.set(request.cardUid, cardState);

    // If lock doesn't exist, initialize with counter 1
    const door = request.kaleLockPayload.primaryDoorAddr;
    if (!this.doorLocks.has(door)) {
      this.doorLocks.set(door, {
        currentKeySequenceCounter: 1,
        isOnline: true,
      });
    }

    return cardState;
  }

  getCard(cardUid: string): EncodedCardState | undefined {
    return this.cards.get(cardUid);
  }

  /**
   * Emulates online thermal turnstile (GX-04 / edge-lan-hardware-service) tap.
   */
  tapTurnstile(request: TurnstileTapRequest): TurnstileTapResponse {
    // 1. Fire alarm fail-open emergency interlock
    if (this.fireAlarmFailOpen) {
      return {
        accessGranted: true,
        reason: 'FIRE_ALARM_FAIL_OPEN_INTERLOCK_ACTIVE',
        failOpenOverride: true,
      };
    }

    const card = this.cards.get(request.cardUid);
    if (!card) {
      return {
        accessGranted: false,
        reason: 'UNREGISTERED_CARD_MEDIA',
        failOpenOverride: false,
      };
    }

    // 2. Turnstile zone authorization check
    const isZoneAllowed = card.panopteshMifareScopes.scope1TurnstileZones.includes(request.zoneCode);
    if (!isZoneAllowed) {
      return {
        accessGranted: false,
        reason: `ZONE_ACCESS_DENIED: Zone ${request.zoneCode} not in authorized turnstile scopes.`,
        failOpenOverride: false,
      };
    }

    // 3. PMS-07 Queue Room auto-activation check via kale_sector_write_back
    let sectorWriteBack: TurnstileTapResponse['kaleSectorWriteBack'] | undefined;
    const doorAddr = card.kaleLockPayload.primaryDoorAddr;
    const unitState = this.unitReadiness.get(doorAddr);

    if (
      card.kaleLockPayload.doorActivationState === 'HELD_UNTIL_ROOM_READY' &&
      unitState === 'VACANT_INSPECTED'
    ) {
      // Room is ready! Emit sector write-back frame and activate card sector in 180ms
      card.kaleLockPayload = {
        ...card.kaleLockPayload,
        doorActivationState: 'ACTIVE',
      };
      card.lastSectorWriteBackAt = new Date();

      sectorWriteBack = {
        cardUid: card.cardUid,
        primaryDoorAddr: doorAddr,
        doorActivationState: 'ACTIVE',
        writtenInMs: 180,
      };
    }

    return {
      accessGranted: true,
      reason: 'TURNSTILE_ACCESS_GRANTED',
      failOpenOverride: false,
      kaleSectorWriteBack: sectorWriteBack,
    };
  }

  /**
   * Emulates guest tapping card at physical door lock.
   */
  tapDoorLock(doorAddr: string, cardUid: string): DoorLockTapResponse {
    const card = this.cards.get(cardUid);
    if (!card) {
      return {
        accessGranted: false,
        reason: 'WRONG_DOOR',
        activeKeySequenceCounter: 0,
      };
    }

    const lockPayload = card.kaleLockPayload;

    // Check if card matches door or connecting doors
    const isMatchingDoor =
      lockPayload.primaryDoorAddr === doorAddr ||
      lockPayload.lockOffConnectingDoors.includes(doorAddr);

    if (!isMatchingDoor) {
      return {
        accessGranted: false,
        reason: 'WRONG_DOOR',
        activeKeySequenceCounter: 0,
      };
    }

    // Check Queue-Room lock: HELD_UNTIL_ROOM_READY blocks door entry!
    if (lockPayload.doorActivationState === 'HELD_UNTIL_ROOM_READY') {
      return {
        accessGranted: false,
        reason: 'DOOR_LOCKED_ROOM_NOT_READY',
        activeKeySequenceCounter: lockPayload.keySequenceCounter,
      };
    }

    if (lockPayload.doorActivationState !== 'ACTIVE') {
      return {
        accessGranted: false,
        reason: 'CARD_EXPIRED',
        activeKeySequenceCounter: lockPayload.keySequenceCounter,
      };
    }

    // Check key_sequence_counter invalidation
    const door = this.doorLocks.get(doorAddr) ?? {
      currentKeySequenceCounter: 1,
      isOnline: true,
    };

    if (lockPayload.keySequenceCounter < door.currentKeySequenceCounter) {
      // Obsolete counter: card has been invalidated by a newer replacement card!
      return {
        accessGranted: false,
        reason: 'KEY_COUNTER_OBSOLETE_INVALIDATED',
        activeKeySequenceCounter: door.currentKeySequenceCounter,
      };
    }

    if (lockPayload.keySequenceCounter > door.currentKeySequenceCounter) {
      // New replacement card: advance lock's counter to match and unlock
      door.currentKeySequenceCounter = lockPayload.keySequenceCounter;
      this.doorLocks.set(doorAddr, door);
    }

    return {
      accessGranted: true,
      reason: 'DOOR_UNLOCKED',
      activeKeySequenceCounter: door.currentKeySequenceCounter,
    };
  }
}

// =============================================================================
// 3. MockGmp3YnOkcFiscalTerminal (STEP_5 §4.3.3)
// =============================================================================

export interface Gmp3CheckLineItem {
  readonly pluCode: string;
  readonly name: string;
  readonly quantity: Quantity;
  readonly unitPrice: Money;
  readonly taxDepartment: 1 | 2 | 3; // 1 = 1% KDV (Retail staple), 2 = 10% KDV (F&B services), 3 = 20% KDV (Alcohol / general)
  readonly kdvRatePercent: 1 | 10 | 20;
  readonly isAlcohol: boolean;
  readonly isTip?: boolean | undefined;
}

export type Gmp3TenderType =
  | 'CASH'
  | 'CREDIT_CARD'
  | 'PREPAID_WRISTBAND_WALLET'
  | 'ROOM_FOLIO_CHARGE';

export interface Gmp3Tender {
  readonly tenderType: Gmp3TenderType;
  readonly amount: Money;
  readonly cardAuthData?: {
    readonly maskedPan: string;
  } | undefined;
}

export interface Gmp3SettlementInput {
  readonly checkId: string;
  readonly tableOrOutletId: string;
  readonly posTerminalId: string;
  readonly items: readonly Gmp3CheckLineItem[];
  readonly voluntaryTipAmount?: Money | undefined;
  readonly tenders: readonly Gmp3Tender[];
  readonly fiscalDate?: Date | undefined;
}

export interface Gmp3DepartmentTaxBreakdown {
  readonly department: 1 | 2 | 3;
  readonly kdvRatePercent: 1 | 10 | 20;
  readonly netMatrahMoney: Money;
  readonly kdvAmountMoney: Money;
  readonly grossTotalMoney: Money;
}

export interface Gmp3SettlementResult {
  readonly success: boolean;
  readonly fiscalReceiptNo: string;
  readonly zNo: string;
  readonly priorOkcReceiptRef: string;
  readonly gibReceiptEttn: string;
  readonly fiscalDate: Date;
  readonly grossFolioCheckTotalMoney: Money;
  readonly tipLiabilityMoney: Money;
  readonly nonTaxableTipAmountMoney: Money;
  readonly taxableMatrahMoney: Money;
  readonly totalKdvMoney: Money;
  readonly departmentBreakdown: readonly Gmp3DepartmentTaxBreakdown[];
  readonly tenderSlips: readonly {
    readonly tenderType: Gmp3TenderType;
    readonly amountMoney: Money;
    readonly authCode?: string | undefined;
    readonly rrn?: string | undefined;
    readonly batchNo?: number | undefined;
  }[];
}

export class MockGmp3YnOkcFiscalTerminal {
  private receiptCounter = 1480;
  private zCounter = 42;
  private batchCounter = 101;

  /**
   * Executes split-tender check settlement across Cash, Credit Card, and Wristband,
   * enforcing strict kuruş equality, tip liability separation, and tax routing.
   */
  settleCheck(input: Gmp3SettlementInput): Gmp3SettlementResult {
    const currency = input.items[0]?.unitPrice.currency ?? 'TRY';
    const fiscalDate = input.fiscalDate ?? new Date();

    // 1. Calculate check item totals and department breakdowns
    let totalItemsGross = Money.zero(currency);
    const deptTotals = new Map<
      1 | 2 | 3,
      {
        kdvRate: 1 | 10 | 20;
        gross: Money;
      }
    >([
      [1, { kdvRate: 1, gross: Money.zero(currency) }],
      [2, { kdvRate: 10, gross: Money.zero(currency) }],
      [3, { kdvRate: 20, gross: Money.zero(currency) }],
    ]);

    for (const item of input.items) {
      // Line gross = unitPrice * quantity
      const lineGross = item.unitPrice.multiply(item.quantity.amount);
      totalItemsGross = totalItemsGross.add(lineGross);

      const dept = deptTotals.get(item.taxDepartment);
      if (dept) {
        dept.gross = dept.gross.add(lineGross);
      }
    }

    // 2. Process voluntary tip: Tip is non-taxable stored-value liability (GL 335.09.001)
    // NEVER taxed as hotel revenue (0% KDV)
    const voluntaryTip = input.voluntaryTipAmount ?? Money.zero(currency);
    const overallCheckTotal = totalItemsGross.add(voluntaryTip);

    // 3. Verify tender sum equals overall check total to the exact kuruş
    let tenderSum = Money.zero(currency);
    for (const tender of input.tenders) {
      tenderSum = tenderSum.add(tender.amount);
    }

    if (tenderSum.toKurus() !== overallCheckTotal.toKurus()) {
      throw new Error(
        `Split-tender settlement mismatch: Sum of tenders (${tenderSum.format()}) does not match check total (${overallCheckTotal.format()}).`,
      );
    }

    // 4. Compute Tax Matrah & KDV for each department
    let taxableMatrahTotal = Money.zero(currency);
    let kdvTotal = Money.zero(currency);
    const departmentBreakdown: Gmp3DepartmentTaxBreakdown[] = [];

    for (const [deptId, data] of deptTotals.entries()) {
      if (data.gross.toKurus() === 0n) {
        departmentBreakdown.push({
          department: deptId,
          kdvRatePercent: data.kdvRate,
          netMatrahMoney: Money.zero(currency),
          kdvAmountMoney: Money.zero(currency),
          grossTotalMoney: Money.zero(currency),
        });
        continue;
      }

      // Net Matrah = Gross / (1 + rate)
      const rateDecimal = toDecimal(data.kdvRate).dividedBy(100);
      const divisor = new Decimal(1).plus(rateDecimal);
      const netMatrahDec = data.gross.amount.dividedBy(divisor);
      const netMatrah = new Money(netMatrahDec, currency);
      const kdvAmount = data.gross.subtract(netMatrah);

      taxableMatrahTotal = taxableMatrahTotal.add(netMatrah);
      kdvTotal = kdvTotal.add(kdvAmount);

      departmentBreakdown.push({
        department: deptId,
        kdvRatePercent: data.kdvRate,
        netMatrahMoney: netMatrah,
        kdvAmountMoney: kdvAmount,
        grossTotalMoney: data.gross,
      });
    }

    // 5. Generate fiscal receipt reference
    this.receiptCounter++;
    const receiptNo = `ÖKC-${String(this.receiptCounter).padStart(5, '0')}`;
    const zNo = `Z-${String(this.zCounter).padStart(4, '0')}`;
    const priorOkcReceiptRef = `${receiptNo}/${zNo}`;
    const gibReceiptEttn = `fbc0${this.receiptCounter.toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`;

    // 6. Generate tender slips
    const tenderSlips = input.tenders.map((tender, idx) => {
      if (tender.tenderType === 'CREDIT_CARD') {
        const batchNo = this.batchCounter;
        const authCode = `A${(820000 + idx).toString()}`;
        const rrn = `61200000${(1000 + idx).toString()}`;
        return {
          tenderType: tender.tenderType,
          amountMoney: tender.amount,
          authCode,
          rrn,
          batchNo,
        };
      }
      return {
        tenderType: tender.tenderType,
        amountMoney: tender.amount,
      };
    });

    return {
      success: true,
      fiscalReceiptNo: receiptNo,
      zNo,
      priorOkcReceiptRef,
      gibReceiptEttn,
      fiscalDate,
      grossFolioCheckTotalMoney: overallCheckTotal,
      tipLiabilityMoney: voluntaryTip,
      nonTaxableTipAmountMoney: voluntaryTip,
      taxableMatrahMoney: taxableMatrahTotal,
      totalKdvMoney: kdvTotal,
      departmentBreakdown,
      tenderSlips,
    };
  }

  /**
   * Deducts prior interim ÖKC receipts on the final folio checkout e-Fatura,
   * eliminating duplicate KDV and revenue inflation.
   */
  deductPriorOkcReceiptOnFinalCheckout(input: {
    folioId: string;
    grossFolioBaseMatrah: Money;
    statutoryKdvRate: number | Decimal;
    statutoryKvRate: number | Decimal;
    priorOkcReceipts: readonly PriorOkcReceipt[];
  }): OkcFinalReconciliationResult {
    const reconInput: OkcFinalReconciliationInput = {
      folioId: input.folioId,
      grossFolioBaseMatrah: input.grossFolioBaseMatrah,
      statutoryKdvRate: input.statutoryKdvRate,
      statutoryKvRate: input.statutoryKvRate,
      priorOkcReceipts: input.priorOkcReceipts,
    };
    return reconcileOkcReceiptsOnFinalEFatura(reconInput);
  }
}

export * from './external-wire-mock.js';
export * from './hardware-daemon-simulators.js';
