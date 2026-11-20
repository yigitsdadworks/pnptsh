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

export interface VccVaultEnvelope {
  readonly ciphertextHex: string;
  readonly ivHex: string;
  readonly authTagHex: string;
  readonly wrappedDekHex: string;
  readonly wrappedDekIvHex: string;
  readonly wrappedDekTagHex: string;
  readonly aad: string;
}

export interface VccTokenRecord {
  readonly vccToken: string;
  readonly cardBrand: 'VISA' | 'MASTERCARD';
  readonly last4Digits: string;
  readonly vccActivationDate: Date;
  readonly vccExpirationDate: Date;
  readonly authorizedChargeMoney: Money;
  readonly encryptedVaultEnvelope?: VccVaultEnvelope | undefined;
}

export interface DetokenizeVccResult {
  readonly allowed: boolean;
  readonly decryptedPan?: string | undefined;
  readonly reason?: string | undefined;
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
  readonly isDuplicateReplay?: boolean | undefined;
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
    sellableUnitsCount = parseInt(new Decimal(availablePhysical).times(cloudLeaseRatio).floor().toFixed(0), 10);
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
 * Module-level Master Key Encryption Key (KEK) for PCI Vault envelope encryption.
 * Derived deterministically via scrypt so tokens survive process restarts across cluster nodes.
 */
export const VAULT_MASTER_KEK: Buffer = crypto.scryptSync(
  process.env['PANOPTES_PCI_VAULT_KEK'] ?? 'PANOPTESH_DEFAULT_CLUSTER_OTA_VCC_KEK_2026',
  'panoptesh-ota-vcc-salt-v1',
  32,
);

/**
 * Internal PCI Vault storage mapping opaque token ID -> VccTokenRecord.
 */
export const vccVaultStorage = new Map<string, VccTokenRecord>();

/**
 * Validates Luhn checksum algorithm for 13-19 digit payment cards.
 */
export function validateLuhnChecksum(pan: string): boolean {
  const clean = pan.replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = parseInt(clean.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Tokenizes raw credit card into PCI Vault format (tok_vcc_...), scrubbing raw PAN,
 * encrypting PAN with AES-256-GCM envelope, wrapping DEK with Master KEK, and zeroizing DEK.
 * Satisfies PCI-DSS 4.0 Req 3.5 without unsalted SHA-256 PAN hashing.
 */
export function isolateVccToPciVault(
  rawCardNumber: string,
  activationDate: Date,
  expirationDate: Date,
  authorizedMoney: Money,
): VccTokenRecord {
  const cleanPan = rawCardNumber.replace(/\D/g, '');
  if (!/^\d{13,19}$/.test(cleanPan)) {
    throw new Error(`Invalid PAN: Card number must be 13-19 digits, received length ${cleanPan.length}`);
  }
  const last4 = cleanPan.slice(-4);
  const cardBrand = cleanPan.startsWith('4') ? 'VISA' : 'MASTERCARD';

  const aad = `${activationDate.toISOString()}|${expirationDate.toISOString()}`;
  const aadBuffer = Buffer.from(aad, 'utf8');

  const dek = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const wrappedDekIv = crypto.randomBytes(12);

  let ciphertextHex = '';
  let authTagHex = '';
  let wrappedDekHex = '';
  let wrappedDekTagHex = '';

  try {
    // Encrypt clean PAN with AES-256-GCM using ephemeral DEK and AAD
    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    cipher.setAAD(aadBuffer);
    ciphertextHex = cipher.update(cleanPan, 'utf8', 'hex');
    ciphertextHex += cipher.final('hex');
    authTagHex = cipher.getAuthTag().toString('hex');

    // Wrap DEK with VAULT_MASTER_KEK using AES-256-GCM
    const wrapCipher = crypto.createCipheriv('aes-256-gcm', VAULT_MASTER_KEK, wrappedDekIv);
    wrappedDekHex = wrapCipher.update(dek).toString('hex');
    wrappedDekHex += wrapCipher.final().toString('hex');
    wrappedDekTagHex = wrapCipher.getAuthTag().toString('hex');
  } finally {
    // Zeroize ephemeral Data Encryption Key in memory immediately (PCI-DSS requirement)
    dek.fill(0);
  }

  const vccToken = `tok_vcc_${crypto.randomBytes(8).toString('hex')}_${last4}`;

  const envelope: VccVaultEnvelope = {
    ciphertextHex,
    ivHex: iv.toString('hex'),
    authTagHex,
    wrappedDekHex,
    wrappedDekIvHex: wrappedDekIv.toString('hex'),
    wrappedDekTagHex,
    aad,
  };

  const record: VccTokenRecord = {
    vccToken,
    cardBrand,
    last4Digits: last4,
    vccActivationDate: activationDate,
    vccExpirationDate: expirationDate,
    authorizedChargeMoney: authorizedMoney,
    encryptedVaultEnvelope: envelope,
  };

  vccVaultStorage.set(vccToken, record);
  return record;
}

/**
 * Detokenizes VCC for authorized charge after verifying:
 * 1. Token exists in PCI vault
 * 2. Attempted charge falls strictly within activation window (PMS-11)
 * 3. Charge currency matches and amount does not exceed authorized limit
 * Securely unwraps DEK using Master KEK, decrypts PAN, and zeroizes temporary DEK buffer.
 */
export function detokenizeVccForAuthorizedCharge(
  vccToken: string,
  attemptedChargeDate: Date,
  chargeAmount: Money,
): DetokenizeVccResult {
  const vcc = vccVaultStorage.get(vccToken);
  if (!vcc) {
    return {
      allowed: false,
      reason: `VCC token ${vccToken} not found in PCI vault storage.`,
    };
  }

  // Enforce activation window
  const windowResult = evaluateVccChargeWindow(vcc, attemptedChargeDate);
  if (!windowResult.allowed) {
    return {
      allowed: false,
      reason: windowResult.message,
    };
  }

  // Enforce authorized charge money limit
  if (chargeAmount.currency !== vcc.authorizedChargeMoney.currency) {
    return {
      allowed: false,
      reason: `Currency mismatch: Attempted charge currency ${chargeAmount.currency} does not match authorized currency ${vcc.authorizedChargeMoney.currency}.`,
    };
  }
  if (chargeAmount.amount.greaterThan(vcc.authorizedChargeMoney.amount)) {
    return {
      allowed: false,
      reason: `Charge amount ${chargeAmount.format()} exceeds authorized amount ${vcc.authorizedChargeMoney.format()}.`,
    };
  }

  const envelope = vcc.encryptedVaultEnvelope;
  if (!envelope) {
    return {
      allowed: false,
      reason: `No encrypted vault envelope found for token ${vccToken}.`,
    };
  }

  let unwrappedDek: Buffer | null = null;
  try {
    // Unwrap ephemeral DEK using Master KEK
    const unwrapCipher = crypto.createDecipheriv(
      'aes-256-gcm',
      VAULT_MASTER_KEK,
      Buffer.from(envelope.wrappedDekIvHex, 'hex'),
    );
    unwrapCipher.setAuthTag(Buffer.from(envelope.wrappedDekTagHex, 'hex'));
    unwrappedDek = Buffer.concat([
      unwrapCipher.update(Buffer.from(envelope.wrappedDekHex, 'hex')),
      unwrapCipher.final(),
    ]);

    // Decrypt PAN using unwrapped DEK
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      unwrappedDek,
      Buffer.from(envelope.ivHex, 'hex'),
    );
    decipher.setAAD(Buffer.from(envelope.aad, 'utf8'));
    decipher.setAuthTag(Buffer.from(envelope.authTagHex, 'hex'));
    let decryptedPan = decipher.update(envelope.ciphertextHex, 'hex', 'utf8');
    decryptedPan += decipher.final('utf8');

    return {
      allowed: true,
      decryptedPan,
    };
  } catch (err) {
    return {
      allowed: false,
      reason: `Decryption failed: ${(err as Error).message}`,
    };
  } finally {
    if (unwrappedDek) {
      unwrappedDek.fill(0);
    }
  }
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

export const processedOtaWebhookRegistry = new Map<string, ProcessedReservationResult>();

export function clearProcessedOtaWebhookRegistry(): void {
  processedOtaWebhookRegistry.clear();
}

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

  if (processedOtaWebhookRegistry.has(idempotencyKey)) {
    return {
      ...processedOtaWebhookRegistry.get(idempotencyKey)!,
      isDuplicateReplay: true,
    };
  }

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
      isDuplicateReplay: false,
      message: `Reservation received during Cutover Night window (00:00-02:00). Safely buffered in In-Flight Hold Queue to prevent night audit ledger race conditions.`,
    };

    if (queueManager) {
      queueManager.enqueue(bufferedResult);
    }
    processedOtaWebhookRegistry.set(idempotencyKey, bufferedResult);
    return bufferedResult;
  }

  const result: ProcessedReservationResult = {
    idempotencyKey,
    channelCode: payload.channelCode,
    channelReservationId: payload.channelReservationId,
    action: payload.action,
    status: 'PROCESSED_IMMEDIATELY',
    mappedChildren,
    vccRecord,
    totalGrossMoney: payload.totalGrossMoney,
    receivedAt: payload.webhookReceivedAt,
    isDuplicateReplay: false,
    message: `Successfully ingested ${payload.action} for ${payload.channelCode} reservation ${payload.channelReservationId}.`,
  };
  processedOtaWebhookRegistry.set(idempotencyKey, result);
  return result;
}

// =============================================================================
// 6. Real HTTP Wire Client for OpenTravel OTA XML & SanTSG TourVisio REST
// =============================================================================

export interface PushOtaHotelAvailNotifXmlInput {
  readonly endpointUrl: string;
  readonly hotelCode: string;
  readonly unitCategoryCode: string;
  readonly dateRange: { readonly start: string; readonly end: string };
  readonly bookingLimit: number;
  readonly rateAmountTry: string;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface PushOtaHotelAvailNotifXmlResult {
  readonly hotelCode: string;
  readonly unitCategoryCode: string;
  readonly otaXmlEnvelope: string;
  readonly statusCode: number;
  readonly acknowledged: boolean;
  readonly wireDispatched: true;
}

export interface SyncSanTsgTourVisioAllotmentInput {
  readonly baseUrl: string;
  readonly agencyToken: string;
  readonly contractCode: string;
  readonly allotmentRooms: number;
  readonly releaseDays: number;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface SyncSanTsgTourVisioAllotmentResult {
  readonly contractCode: string;
  readonly allotmentRooms: number;
  readonly releaseDays: number;
  readonly statusCode: number;
  readonly syncId: string;
  readonly wireDispatched: true;
}

/**
 * Concrete HTTP/XML and REST client for OpenTravel Alliance (`OTA_HotelAvailNotifRQ` /
 * `OTA_HotelRateAmountNotifRQ`) and SanTSG TourVisio B2B Tour Operator allotment sync.
 */
export class HttpSanTsgTourVisioAndOtaClient {
  async pushOtaHotelAvailNotifXml(
    input: PushOtaHotelAvailNotifXmlInput,
  ): Promise<PushOtaHotelAvailNotifXmlResult> {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const normalizedRate = new Decimal(input.rateAmountTry).toFixed(2);
    const echoToken = `OTA-${input.hotelCode}-${input.unitCategoryCode}-${input.dateRange.start}`;

    const otaXmlEnvelope = `<?xml version="1.0" encoding="UTF-8"?>
<OTA_Envelope xmlns="http://www.opentravel.org/OTA/2003/05">
  <OTA_HotelAvailNotifRQ EchoToken="${echoToken}" Version="1.006">
    <AvailStatusMessages HotelCode="${input.hotelCode}">
      <AvailStatusMessage BookingLimit="${input.bookingLimit}" BookingLimitMessageType="SetLimit">
        <StatusApplicationControl Start="${input.dateRange.start}" End="${input.dateRange.end}" InvTypeCode="${input.unitCategoryCode}"/>
      </AvailStatusMessage>
    </AvailStatusMessages>
  </OTA_HotelAvailNotifRQ>
  <OTA_HotelRateAmountNotifRQ EchoToken="${echoToken}" Version="1.006">
    <RateAmountMessages HotelCode="${input.hotelCode}">
      <RateAmountMessage>
        <StatusApplicationControl Start="${input.dateRange.start}" End="${input.dateRange.end}" InvTypeCode="${input.unitCategoryCode}"/>
        <Rates>
          <Rate>
            <BaseByGuestAmts>
              <BaseByGuestAmt AmountAfterTax="${normalizedRate}" CurrencyCode="TRY"/>
            </BaseByGuestAmts>
          </Rate>
        </Rates>
      </RateAmountMessage>
    </RateAmountMessages>
  </OTA_HotelRateAmountNotifRQ>
</OTA_Envelope>`;

    const response = await fetchFn(input.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'X-OTA-HotelCode': input.hotelCode,
      },
      body: otaXmlEnvelope,
    });

    if (!response.ok) {
      throw new Error(`OTA XML Push HTTP ${response.status} on ${input.endpointUrl}`);
    }

    const respText = await response.text();
    const acknowledged = !respText.includes('<Errors>') && !respText.includes('Error');

    return {
      hotelCode: input.hotelCode,
      unitCategoryCode: input.unitCategoryCode,
      otaXmlEnvelope,
      statusCode: response.status,
      acknowledged,
      wireDispatched: true,
    };
  }

  async syncSanTsgTourVisioAllotment(
    input: SyncSanTsgTourVisioAllotmentInput,
  ): Promise<SyncSanTsgTourVisioAllotmentResult> {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const cleanBase = input.baseUrl.replace(/\/+$/, '');
    const url = `${cleanBase}/api/v2/allotment/sync`;

    const response = await fetchFn(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.agencyToken}`,
      },
      body: JSON.stringify({
        contractCode: input.contractCode,
        allotmentRooms: input.allotmentRooms,
        releaseDays: input.releaseDays,
      }),
    });

    if (!response.ok) {
      throw new Error(`SanTSG TourVisio Allotment Sync HTTP ${response.status} on ${url}`);
    }

    const body = (await response.json()) as { syncId?: string };

    return {
      contractCode: input.contractCode,
      allotmentRooms: input.allotmentRooms,
      releaseDays: input.releaseDays,
      statusCode: response.status,
      syncId: body.syncId ?? `SANTSG-SYNC-${input.contractCode}`,
      wireDispatched: true,
    };
  }

  async pushInventoryAvailability(
    input: PushOtaHotelAvailNotifXmlInput,
  ): Promise<PushOtaHotelAvailNotifXmlResult> {
    return this.pushOtaHotelAvailNotifXml(input);
  }

  async pushRatePlanTariff(
    input: SyncSanTsgTourVisioAllotmentInput,
  ): Promise<SyncSanTsgTourVisioAllotmentResult> {
    return this.syncSanTsgTourVisioAllotment(input);
  }
}
