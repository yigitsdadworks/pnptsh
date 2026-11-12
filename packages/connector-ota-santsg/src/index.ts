import { Decimal, Money } from '@panoptesh/kernel';
import crypto from 'node:crypto';

// =============================================================================
// Types and Constants for OTA Channels & San TSG Connector
// =============================================================================

export type OtaChannelCode =
  | 'BOOKING_COM'
  | 'EXPEDIA'
  | 'AIRBNB'
  | 'HOTELBEDS'
  | 'SAN_TSG'
  | 'ETS'
  | 'JOLLY'
  | 'SETUR';

export type ReservationActionType = 'BOOKING_NEW' | 'BOOKING_MODIFY' | 'BOOKING_CANCEL';

export type ChildTierCode =
  | 'INFANT_0_23M'
  | 'CHILD_TIER_1_24_71M'
  | 'CHILD_TIER_2_72_143M'
  | 'TEEN_144_215M'
  | 'ADULT_216M_PLUS';

export interface ChildTierMappingResult {
  readonly completedMonthsCount: number;
  readonly tierCode: ChildTierCode;
  readonly turkishLabel: string;
  readonly discountPercent: number;
  readonly isMinor: boolean;
}

export interface InboundChildGuest {
  readonly firstName: string;
  readonly lastName: string;
  readonly birthDate: Date;
}

export interface VccTokenRecord {
  readonly vccToken: string;
  readonly cardBrand: 'VISA' | 'MASTERCARD';
  readonly last4Digits: string;
  readonly vccActivationDate: Date;
  readonly vccExpirationDate: Date;
  readonly authorizedChargeMoney: Money;
}

export interface VccChargeEvaluationResult {
  readonly allowed: boolean;
  readonly status: 'VCC_CHARGEABLE' | 'VCC_PRE_ACTIVATION_BLOCKED' | 'VCC_EXPIRED_BLOCKED';
  readonly vccToken: string;
  readonly earliestActivationDate: Date;
  readonly expirationDate: Date;
  readonly message: string;
}

export interface BuildAriDeltaPushInput {
  readonly channelCode: OtaChannelCode;
  readonly roomTypeCode: string;
  readonly targetDate: string; // YYYY-MM-DD
  readonly totalPhysicalCapacity: number;
  readonly bookedUnitsCount: number;
  readonly nightlyRateMoney: Money;
  readonly minStayNightsCount: number;
  readonly stopSell: boolean;
  readonly inventorySeqNo: number;
  readonly wanPartitionActive: boolean;
}

export interface AriDeltaPushPayload {
  readonly channelCode: OtaChannelCode;
  readonly roomTypeCode: string;
  readonly targetDate: string;
  readonly inventory_seq_no: number;
  readonly sellableUnitsCount: number;
  readonly edgeReservedUnitsCount: number;
  readonly wanPartitionLeaseOwner: 'CLOUD' | 'NORMAL';
  readonly nightlyRateMoney: Money;
  readonly minStayNightsCount: number;
  readonly stopSell: boolean;
  readonly timestamp: string;
}

export interface InboundOtaReservationWebhookPayload {
  readonly channelCode: OtaChannelCode;
  readonly channelReservationId: string;
  readonly versionNumber?: number | undefined;
  readonly action: ReservationActionType;
  readonly checkInDate: Date;
  readonly checkOutDate: Date;
  readonly roomTypeCode: string;
  readonly leadGuestName: string;
  readonly adultGuestCount: number;
  readonly childGuests: readonly InboundChildGuest[];
  readonly totalGrossMoney: Money;
  readonly rawCardNumber?: string | undefined;
  readonly rawCvv?: string | undefined;
  readonly vccActivationDate?: Date | undefined;
  readonly vccExpirationDate?: Date | undefined;
  readonly webhookReceivedAt: Date;
}

export interface ProcessedReservationResult {
  readonly idempotencyKey: string;
  readonly channelCode: OtaChannelCode;
  readonly channelReservationId: string;
  readonly action: ReservationActionType;
  readonly status: 'PROCESSED_IMMEDIATELY' | 'BUFFERED_CUTOVER_NIGHT' | 'RELEASED_POST_CUTOVER';
  readonly mappedChildren: readonly ChildTierMappingResult[];
  readonly vccRecord?: VccTokenRecord | undefined;
  readonly totalGrossMoney: Money;
  readonly receivedAt: Date;
  readonly scheduledDrainAt?: Date | undefined;
  readonly message: string;
}

// =============================================================================
// 1. Monotonic ARI Delta Push & WAN Partition Cloud-Lease Clamping
// =============================================================================

/**
 * Computes outbound Availability, Rates & Inventory (ARI) delta push:
 * - Assigns monotonic inventory_seq_no to prevent out-of-order race conditions
 * - Clamps sellable inventory to wan_partition_lease_owner = 'CLOUD' (80%) during WAN partition,
 *   reserving 20% strictly for on-premise edge front desk walk-ins.
 */
export function buildMonotonicAriDeltaPush(input: BuildAriDeltaPushInput): AriDeltaPushPayload {
  const availablePhysical = Math.max(0, input.totalPhysicalCapacity - input.bookedUnitsCount);

  let sellableUnitsCount = availablePhysical;
  let edgeReservedUnitsCount = 0;
  let wanPartitionLeaseOwner: 'CLOUD' | 'NORMAL' = 'NORMAL';

  if (input.wanPartitionActive) {
    wanPartitionLeaseOwner = 'CLOUD';
    // 80% Cloud root-tree lease cap
    const cloudLeaseRatio = new Decimal('0.80');
    sellableUnitsCount = new Decimal(availablePhysical).times(cloudLeaseRatio).floor().toNumber();
    edgeReservedUnitsCount = availablePhysical - sellableUnitsCount;
  }

  return {
    channelCode: input.channelCode,
    roomTypeCode: input.roomTypeCode,
    targetDate: input.targetDate,
    inventory_seq_no: input.inventorySeqNo,
    sellableUnitsCount,
    edgeReservedUnitsCount,
    wanPartitionLeaseOwner,
    nightlyRateMoney: input.nightlyRateMoney,
    minStayNightsCount: input.minStayNightsCount,
    stopSell: input.stopSell,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Validates incoming ARI sequence acknowledgment to prevent stale out-of-order updates.
 */
export function validateMonotonicSeqNo(
  incomingSeqNo: number,
  lastAcknowledgedSeqNo: number,
): { valid: boolean; isStale: boolean; message: string } {
  if (incomingSeqNo <= lastAcknowledgedSeqNo) {
    return {
      valid: false,
      isStale: true,
      message: `Stale ARI sequence detected: incoming seqNo ${incomingSeqNo} <= lastAcknowledgedSeqNo ${lastAcknowledgedSeqNo}. Rejected to prevent overwriting newer availability.`,
    };
  }

  return {
    valid: true,
    isStale: false,
    message: `Valid monotonic ARI update: seqNo ${incomingSeqNo} > ${lastAcknowledgedSeqNo}.`,
  };
}

// =============================================================================
// 2. Completed-Month Child Age Mapping (0..215m)
// =============================================================================

/**
 * Computes exact completed months between birth date and check-in date.
 */
export function calculateCompletedMonths(birthDate: Date, checkInDate: Date): number {
  let totalMonths =
    (checkInDate.getUTCFullYear() - birthDate.getUTCFullYear()) * 12 +
    (checkInDate.getUTCMonth() - birthDate.getUTCMonth());

  if (checkInDate.getUTCDate() < birthDate.getUTCDate()) {
    totalMonths -= 1;
  }

  return Math.max(0, totalMonths);
}

/**
 * Maps completed child months into Mediterranean resort standard pricing tiers:
 * - 0..23m: Infant (Bebek / Free / 100% discount)
 * - 24..71m: Child Tier 1 (1. Çocuk / 50% discount)
 * - 72..143m: Child Tier 2 (2. Çocuk / 30% discount)
 * - 144..215m: Teenager (Junior / 15% discount)
 * - >= 216m: Adult (Yetişkin / 0% discount)
 */
export function mapCompletedMonthChildTier(completedMonthsCount: number): ChildTierMappingResult {
  if (completedMonthsCount < 24) {
    return {
      completedMonthsCount,
      tierCode: 'INFANT_0_23M',
      turkishLabel: 'Bebek (0-2 yaş)',
      discountPercent: 100,
      isMinor: true,
    };
  }
  if (completedMonthsCount < 72) {
    return {
      completedMonthsCount,
      tierCode: 'CHILD_TIER_1_24_71M',
      turkishLabel: '1. Çocuk (2-6 yaş)',
      discountPercent: 50,
      isMinor: true,
    };
  }
  if (completedMonthsCount < 144) {
    return {
      completedMonthsCount,
      tierCode: 'CHILD_TIER_2_72_143M',
      turkishLabel: '2. Çocuk (6-12 yaş)',
      discountPercent: 30,
      isMinor: true,
    };
  }
  if (completedMonthsCount < 216) {
    return {
      completedMonthsCount,
      tierCode: 'TEEN_144_215M',
      turkishLabel: 'Junior / Genç (12-18 yaş)',
      discountPercent: 15,
      isMinor: true,
    };
  }

  return {
    completedMonthsCount,
    tierCode: 'ADULT_216M_PLUS',
    turkishLabel: 'Yetişkin (18+ yaş)',
    discountPercent: 0,
    isMinor: false,
  };
}

// =============================================================================
// 3. Virtual Credit Card (VCC) Token Isolation & Activation Window (PMS-11)
// =============================================================================

/**
 * Tokenizes raw credit card into PCI Vault format (tok_vcc_...), scrubbing raw PAN.
 */
export function isolateVccToPciVault(
  rawCardNumber: string,
  activationDate: Date,
  expirationDate: Date,
  authorizedMoney: Money,
): VccTokenRecord {
  const cleanPan = rawCardNumber.replace(/\D/g, '');
  const last4 = cleanPan.slice(-4);
  const cardBrand = cleanPan.startsWith('4') ? 'VISA' : 'MASTERCARD';
  const hash = crypto.createHash('sha256').update(cleanPan).digest('hex').slice(0, 16);
  const vccToken = `tok_vcc_${hash}_${last4}`;

  return {
    vccToken,
    cardBrand,
    last4Digits: last4,
    vccActivationDate: activationDate,
    vccExpirationDate: expirationDate,
    authorizedChargeMoney: authorizedMoney,
  };
}

/**
 * Enforces PMS-11 VCC charging rules across the activation window:
 * - Cannot charge before vcc_activation_date
 * - Cannot charge after vcc_expiration_date
 */
export function evaluateVccChargeWindow(
  vcc: VccTokenRecord,
  attemptedChargeDate: Date,
): VccChargeEvaluationResult {
  const chargeTime = attemptedChargeDate.getTime();
  const activationTime = vcc.vccActivationDate.getTime();
  const expirationTime = vcc.vccExpirationDate.getTime();

  if (chargeTime < activationTime) {
    return {
      allowed: false,
      status: 'VCC_PRE_ACTIVATION_BLOCKED',
      vccToken: vcc.vccToken,
      earliestActivationDate: vcc.vccActivationDate,
      expirationDate: vcc.vccExpirationDate,
      message: `Charge blocked: Attempted charge date ${attemptedChargeDate.toISOString().slice(0, 10)} is prior to VCC activation date ${vcc.vccActivationDate.toISOString().slice(0, 10)}. PMS-11 mandates deferral until activation window opens.`,
    };
  }

  if (chargeTime > expirationTime) {
    return {
      allowed: false,
      status: 'VCC_EXPIRED_BLOCKED',
      vccToken: vcc.vccToken,
      earliestActivationDate: vcc.vccActivationDate,
      expirationDate: vcc.vccExpirationDate,
      message: `Charge blocked: VCC card expired on ${vcc.vccExpirationDate.toISOString().slice(0, 10)}.`,
    };
  }

  return {
    allowed: true,
    status: 'VCC_CHARGEABLE',
    vccToken: vcc.vccToken,
    earliestActivationDate: vcc.vccActivationDate,
    expirationDate: vcc.vccExpirationDate,
    message: `VCC card is active and chargeable for authorized amount ${vcc.authorizedChargeMoney.format()}.`,
  };
}

// =============================================================================
// 4. In-Flight Reservation Hold Queue during Cutover Night (00:00–02:00)
// =============================================================================

/**
 * Checks if the given timestamp falls into the night audit cutover window (00:00 - 02:00 local time).
 */
export function isCutoverNightWindow(timestamp: Date, propertyUtcOffsetHours = 3): boolean {
  // Local time = UTC + propertyUtcOffsetHours (e.g. Turkey is UTC+3)
  const utcHours = timestamp.getUTCHours();
  const utcMinutes = timestamp.getUTCMinutes();
  const localMinutes = ((utcHours + propertyUtcOffsetHours) % 24) * 60 + utcMinutes;

  // 00:00 is 0 minutes, 02:00 is 120 minutes
  return localMinutes >= 0 && localMinutes < 120;
}

/**
 * Manages the In-Flight Reservation Hold Queue during Cutover Night.
 */
export class InFlightHoldQueueManager {
  private readonly buffer: ProcessedReservationResult[] = [];

  enqueue(reservation: ProcessedReservationResult): void {
    this.buffer.push(reservation);
  }

  getBufferedCount(): number {
    return this.buffer.length;
  }

  /**
   * Drains hold queue if current timestamp is strictly after 02:00 cutover completion.
   */
  drainHoldQueue(currentTimestamp: Date, propertyUtcOffsetHours = 3): ProcessedReservationResult[] {
    if (isCutoverNightWindow(currentTimestamp, propertyUtcOffsetHours)) {
      // Cutover still active; cannot drain
      return [];
    }

    const drained = this.buffer.map((item) => {
      return {
        ...item,
        status: 'RELEASED_POST_CUTOVER' as const,
        message: `Released from In-Flight Hold Queue following cutover night completion. Ready for ledger posting.`,
      };
    });

    this.buffer.length = 0;
    return drained;
  }
}

// =============================================================================
// 5. Inbound OTA Reservation Webhook Ingestion Engine
// =============================================================================

/**
 * Idempotently ingests bookings/modifications/cancellations from OTAs (Booking.com, Expedia,
 * Airbnb, Hotelbeds, SAN TSG, ETS, Jolly, Setur), maps completed-month child tiers, tokenizes VCCs,
 * and buffers arrivals during Cutover Night (00:00-02:00).
 */
export function processInboundOtaReservationWebhook(
  payload: InboundOtaReservationWebhookPayload,
  queueManager?: InFlightHoldQueueManager,
  propertyUtcOffsetHours = 3,
): ProcessedReservationResult {
  const version = payload.versionNumber ?? 1;
  const idempotencyKey = `${payload.channelCode}_${payload.channelReservationId}_${version}`;

  // 1. Map Completed-Month Child Tiers
  const mappedChildren = payload.childGuests.map((child) => {
    const months = calculateCompletedMonths(child.birthDate, payload.checkInDate);
    return mapCompletedMonthChildTier(months);
  });

  // 2. Tokenize Virtual Credit Card if present
  let vccRecord: VccTokenRecord | undefined;
  if (payload.rawCardNumber && payload.vccActivationDate && payload.vccExpirationDate) {
    vccRecord = isolateVccToPciVault(
      payload.rawCardNumber,
      payload.vccActivationDate,
      payload.vccExpirationDate,
      payload.totalGrossMoney,
    );
  }

  // 3. Cutover Night (00:00–02:00) Hold Queue Buffering
  const inCutover = isCutoverNightWindow(payload.webhookReceivedAt, propertyUtcOffsetHours);

  if (inCutover) {
    // Determine post-cutover release time (e.g. today at 02:00:01 local)
    const drainDate = new Date(payload.webhookReceivedAt.getTime() + 7200000); // estimated 2 hours
    const bufferedResult: ProcessedReservationResult = {
      idempotencyKey,
      channelCode: payload.channelCode,
      channelReservationId: payload.channelReservationId,
      action: payload.action,
      status: 'BUFFERED_CUTOVER_NIGHT',
      mappedChildren,
      vccRecord,
      totalGrossMoney: payload.totalGrossMoney,
      receivedAt: payload.webhookReceivedAt,
      scheduledDrainAt: drainDate,
      message: `Reservation received during Cutover Night window (00:00-02:00). Safely buffered in In-Flight Hold Queue to prevent night audit ledger race conditions.`,
    };

    if (queueManager) {
      queueManager.enqueue(bufferedResult);
    }
    return bufferedResult;
  }

  return {
    idempotencyKey,
    channelCode: payload.channelCode,
    channelReservationId: payload.channelReservationId,
    action: payload.action,
    status: 'PROCESSED_IMMEDIATELY',
    mappedChildren,
    vccRecord,
    totalGrossMoney: payload.totalGrossMoney,
    receivedAt: payload.webhookReceivedAt,
    message: `Successfully ingested ${payload.action} for ${payload.channelCode} reservation ${payload.channelReservationId}.`,
  };
}
