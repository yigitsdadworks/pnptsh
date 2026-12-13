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
 * Resolves AES-256-GCM Master Key Encryption Key (KEK) for OTA VCC envelope wrapping.
 * Fails closed when PANOPTES_PCI_VAULT_KEK is absent or too short (zero default seed fallback).
 */
export function resolveOtaVaultMasterKek(kekSecret?: string | Buffer): Buffer {
  if (Buffer.isBuffer(kekSecret)) {
    if (kekSecret.byteLength < 32) {
      throw new Error('[OTA_PCI_VAULT_KEK_INVALID] Explicit KEK Buffer must be at least 32 bytes.');
    }
    return kekSecret;
  }
  const raw = (kekSecret ?? process.env['PANOPTES_PCI_VAULT_KEK'] ?? '').trim();
  if (raw.length < 16) {
    throw new Error(
      '[OTA_PCI_VAULT_KEK_NOT_CONFIGURED] PANOPTES_PCI_VAULT_KEK (min 16 chars) is required for OTA VCC Vault operations.',
    );
  }
  return crypto.scryptSync(raw, 'panoptesh-ota-vcc-salt-v1', 32);
}

export interface OtaVccStorageStore {
  put(record: VccTokenRecord): Promise<void> | void;
  get(vccToken: string): Promise<VccTokenRecord | undefined> | VccTokenRecord | undefined;
}

export interface HttpPciVaultStorageConfig {
  readonly vaultBaseUrl: string;
  readonly serviceAuthToken: string;
  readonly fetchImpl?: typeof fetch | undefined;
}

/**
 * Remote PCI Tokenization Vault HTTP storage client delegating VCC tokenization & storage
 * to @panoptesh/pci-tokenization-vault instead of process-local RAM Maps.
 */
export class HttpPciVaultOtaVccClient {
  private readonly baseUrl: string;
  private readonly serviceAuthToken: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpPciVaultStorageConfig) {
    if (!config.vaultBaseUrl.trim() || !config.serviceAuthToken.trim()) {
      throw new Error('[PCI_VAULT_CLIENT_CONFIG_REQUIRED] vaultBaseUrl and serviceAuthToken are required.');
    }
    this.baseUrl = config.vaultBaseUrl.replace(/\/+$/, '');
    this.serviceAuthToken = config.serviceAuthToken;
    this.fetchFn = config.fetchImpl ?? globalThis.fetch;
  }

  async tokenizeVccInVault(params: {
    readonly rawCardNumber: string;
    readonly vccActivationDate: Date;
    readonly vccExpirationDate: Date;
    readonly authorizedChargeMoney: Money;
  }): Promise<VccTokenRecord> {
    const response = await this.fetchFn(`${this.baseUrl}/api/pci/tokenize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-pci-service-token': this.serviceAuthToken,
      },
      body: JSON.stringify({
        pan: params.rawCardNumber,
        vccActivationDateIso: params.vccActivationDate.toISOString(),
        vccExpirationDateIso: params.vccExpirationDate.toISOString(),
        authorizedLimitTry: params.authorizedChargeMoney.amount.toFixed(2),
      }),
    });
    if (!response.ok) {
      throw new Error(`PCI Vault /api/pci/tokenize HTTP ${response.status}`);
    }
    const body = (await response.json()) as {
      token: string;
      cardBrand?: 'VISA' | 'MASTERCARD';
      last4Digits: string;
    };
    return {
      vccToken: body.token,
      cardBrand: body.cardBrand ?? (params.rawCardNumber.trim().startsWith('4') ? 'VISA' : 'MASTERCARD'),
      last4Digits: body.last4Digits,
      vccActivationDate: params.vccActivationDate,
      vccExpirationDate: params.vccExpirationDate,
      authorizedChargeMoney: params.authorizedChargeMoney,
    };
  }

  async detokenizeVccFromVault(vccToken: string): Promise<DetokenizeVccResult> {
    const response = await this.fetchFn(`${this.baseUrl}/api/pci/detokenize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-pci-service-token': this.serviceAuthToken,
      },
      body: JSON.stringify({ token: vccToken }),
    });
    if (!response.ok) {
      return {
        allowed: false,
        reason: `PCI Vault /api/pci/detokenize returned HTTP ${response.status}`,
      };
    }
    const body = (await response.json()) as { pan?: string };
    if (!body.pan) {
      return { allowed: false, reason: 'PCI Vault detokenization omitted PAN.' };
    }
    return { allowed: true, decryptedPan: body.pan };
  }
}

export class OtaVccVaultManager {
  private readonly masterKek: Buffer;
  private readonly store: OtaVccStorageStore;

  constructor(config: {
    readonly store: OtaVccStorageStore;
    readonly kekSecret?: string | Buffer | undefined;
  }) {
    this.masterKek = resolveOtaVaultMasterKek(config.kekSecret);
    this.store = config.store;
  }

  encryptAndStore(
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
      const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
      cipher.setAAD(aadBuffer);
      ciphertextHex = cipher.update(cleanPan, 'utf8', 'hex');
      ciphertextHex += cipher.final('hex');
      authTagHex = cipher.getAuthTag().toString('hex');

      const wrapCipher = crypto.createCipheriv('aes-256-gcm', this.masterKek, wrappedDekIv);
      wrappedDekHex = wrapCipher.update(dek).toString('hex');
      wrappedDekHex += wrapCipher.final().toString('hex');
      wrappedDekTagHex = wrapCipher.getAuthTag().toString('hex');
    } finally {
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

    void this.store.put(record);
    return record;
  }

  decryptAndAuthorize(
    vcc: VccTokenRecord,
    attemptedChargeDate: Date,
    chargeAmount: Money,
  ): DetokenizeVccResult {
    const windowResult = evaluateVccChargeWindow(vcc, attemptedChargeDate);
    if (!windowResult.allowed) {
      return { allowed: false, reason: windowResult.message };
    }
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
      return { allowed: false, reason: `No encrypted vault envelope found for token ${vcc.vccToken}.` };
    }

    let unwrappedDek: Buffer | null = null;
    try {
      const unwrapCipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.masterKek,
        Buffer.from(envelope.wrappedDekIvHex, 'hex'),
      );
      unwrapCipher.setAuthTag(Buffer.from(envelope.wrappedDekTagHex, 'hex'));
      unwrappedDek = Buffer.concat([
        unwrapCipher.update(Buffer.from(envelope.wrappedDekHex, 'hex')),
        unwrapCipher.final(),
      ]);

      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        unwrappedDek,
        Buffer.from(envelope.ivHex, 'hex'),
      );
      decipher.setAAD(Buffer.from(envelope.aad, 'utf8'));
      decipher.setAuthTag(Buffer.from(envelope.authTagHex, 'hex'));
      let decryptedPan = decipher.update(envelope.ciphertextHex, 'hex', 'utf8');
      decryptedPan += decipher.final('utf8');

      return { allowed: true, decryptedPan };
    } catch (err) {
      return { allowed: false, reason: `Decryption failed: ${(err as Error).message}` };
    } finally {
      if (unwrappedDek) {
        unwrappedDek.fill(0);
      }
    }
  }
}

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
 * Encrypts a raw credit card into PCI Vault format (tok_vcc_...) using an injected persistent store.
 */
export function isolateVccToPciVault(
  rawCardNumber: string,
  activationDate: Date,
  expirationDate: Date,
  authorizedMoney: Money,
  store?: OtaVccStorageStore,
  kekSecret?: string | Buffer,
): VccTokenRecord {
  const effectiveStore: OtaVccStorageStore = store ?? {
    put() {
      // Stateless envelope emission when caller manages persistence externally
    },
    get() {
      return undefined;
    },
  };
  const manager = new OtaVccVaultManager({ store: effectiveStore, kekSecret });
  return manager.encryptAndStore(rawCardNumber, activationDate, expirationDate, authorizedMoney);
}

/**
 * Detokenizes a stored VccTokenRecord after verifying activation window and authorized limit.
 */
export function detokenizeVccForAuthorizedCharge(
  vccOrStore: VccTokenRecord | { readonly record: VccTokenRecord },
  attemptedChargeDate: Date,
  chargeAmount: Money,
  kekSecret?: string | Buffer,
): DetokenizeVccResult {
  const vcc = 'record' in vccOrStore ? vccOrStore.record : vccOrStore;
  const manager = new OtaVccVaultManager({
    store: {
      put() {},
      get: () => vcc,
    },
    kekSecret,
  });
  return manager.decryptAndAuthorize(vcc, attemptedChargeDate, chargeAmount);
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
// 5. Inbound OTA Reservation Webhook Ingestion Engine + Persistent Idempotency
// =============================================================================

export interface OtaSqlClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface OtaSqlDriver {
  withTenantTransaction<T>(tenantId: string, fn: (client: OtaSqlClient) => Promise<T>): Promise<T>;
}

export interface OtaWebhookIdempotencyStore {
  claimOrGetReplay(
    idempotencyKey: string,
    payload: InboundOtaReservationWebhookPayload,
    resultBuilder: () => ProcessedReservationResult,
  ): Promise<{ result: ProcessedReservationResult; isReplay: boolean }>;
}

/**
 * PostgreSQL-backed OTA webhook idempotency store persisting webhook receipts in
 * public.external_ingest_source_config (ON CONFLICT DO NOTHING) and updating
 * public.channel_manager_connection heartbeats.
 */
export class PgOtaWebhookIdempotencyRepository implements OtaWebhookIdempotencyStore {
  constructor(
    private readonly driver: OtaSqlDriver,
    private readonly tenantUuid: string,
  ) {}

  async claimOrGetReplay(
    idempotencyKey: string,
    payload: InboundOtaReservationWebhookPayload,
    resultBuilder: () => ProcessedReservationResult,
  ): Promise<{ result: ProcessedReservationResult; isReplay: boolean }> {
    const sourceKey = `ota_wh_${crypto.createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 56)}`;
    const built = resultBuilder();
    const serializedFieldMap = {
      idempotencyKey,
      channelCode: payload.channelCode,
      channelReservationId: payload.channelReservationId,
      status: built.status,
      totalGrossTry: built.totalGrossMoney.amount.toFixed(2),
      vccToken: built.vccRecord?.vccToken ?? null,
    };

    return this.driver.withTenantTransaction(this.tenantUuid, async (client) => {
      const insertRes = await client.query<{ source_key: string }>(
        `INSERT INTO public.external_ingest_source_config (
           tenant_id, source_key, display_name, endpoint_uri, source_kind,
           poll_cadence, field_mapping_jsonb, high_water_mark_cursor, is_enabled
         ) VALUES ($1::uuid, $2, $3, $4, 'OTA_WEBHOOK', 'REALTIME', $5::jsonb, $6, true)
         ON CONFLICT (tenant_id, source_key) DO NOTHING
         RETURNING source_key`,
        [
          this.tenantUuid,
          sourceKey,
          `OTA Webhook ${payload.channelCode} ${payload.channelReservationId}`,
          `/webhooks/ota/${payload.channelCode.toLowerCase()}`,
          JSON.stringify(serializedFieldMap),
          idempotencyKey,
        ],
      );

      if (insertRes.rows.length === 0) {
        return {
          isReplay: true,
          result: {
            ...built,
            isDuplicateReplay: true,
          },
        };
      }

      await client.query(
        `UPDATE public.channel_manager_connection
         SET last_heartbeat_at = NOW()
         WHERE tenant_id = $1::uuid AND channel_code = $2`,
        [this.tenantUuid, payload.channelCode],
      );

      return { isReplay: false, result: built };
    });
  }
}

export function processInboundOtaReservationWebhook(
  payload: InboundOtaReservationWebhookPayload,
  queueManager?: InFlightHoldQueueManager,
  propertyUtcOffsetHours = 3,
  options?: {
    readonly vccStore?: OtaVccStorageStore | undefined;
    readonly kekSecret?: string | Buffer | undefined;
    readonly priorResult?: ProcessedReservationResult | undefined;
  },
): ProcessedReservationResult {
  const version = payload.versionNumber ?? 1;
  const idempotencyKey = `${payload.channelCode}_${payload.channelReservationId}_${version}`;

  if (options?.priorResult) {
    return {
      ...options.priorResult,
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
      options?.vccStore,
      options?.kekSecret,
    );
  }

  // 3. Cutover Night (00:00–02:00) Hold Queue Buffering
  const inCutover = isCutoverNightWindow(payload.webhookReceivedAt, propertyUtcOffsetHours);

  if (inCutover) {
    const drainDate = new Date(payload.webhookReceivedAt.getTime() + 7200000);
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
    isDuplicateReplay: false,
    message: `Successfully ingested ${payload.action} for ${payload.channelCode} reservation ${payload.channelReservationId}.`,
  };
}

export async function processInboundOtaReservationWebhookAsync(
  payload: InboundOtaReservationWebhookPayload,
  idempotencyStore: OtaWebhookIdempotencyStore,
  queueManager?: InFlightHoldQueueManager,
  propertyUtcOffsetHours = 3,
  options?: {
    readonly vccStore?: OtaVccStorageStore | undefined;
    readonly kekSecret?: string | Buffer | undefined;
  },
): Promise<ProcessedReservationResult> {
  const version = payload.versionNumber ?? 1;
  const idempotencyKey = `${payload.channelCode}_${payload.channelReservationId}_${version}`;
  const { result } = await idempotencyStore.claimOrGetReplay(idempotencyKey, payload, () =>
    processInboundOtaReservationWebhook(payload, queueManager, propertyUtcOffsetHours, options),
  );
  return result;
}

// =============================================================================
// 6. Real HTTP Wire Client for OpenTravel OTA XML & SanTSG TourVisio REST
// =============================================================================

export interface PushOtaHotelAvailNotifXmlInput {
  readonly endpointUrl: string;
  readonly rateEndpointUrl?: string | undefined;
  readonly pushRateNotif?: boolean | undefined;
  readonly hotelCode: string;
  readonly unitCategoryCode: string;
  readonly ratePlanCode?: string | undefined;
  readonly currencyCode?: string | undefined;
  readonly dateRange: { readonly start: string; readonly end: string };
  readonly bookingLimit: number;
  readonly rateAmountTry: string;
  readonly apiKey?: string | undefined;
  readonly authHeaderName?: string | undefined;
  readonly bearerToken?: string | undefined;
  readonly username?: string | undefined;
  readonly password?: string | undefined;
  readonly endpointHeaders?: Readonly<Record<string, string>> | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface OtaParsedResponseError {
  readonly code?: string | undefined;
  readonly type?: string | undefined;
  readonly message: string;
}

export interface PushOtaHotelAvailNotifXmlResult {
  readonly hotelCode: string;
  readonly unitCategoryCode: string;
  readonly otaXmlEnvelope: string;
  readonly rateXmlEnvelope: string;
  readonly statusCode: number;
  readonly acknowledged: boolean;
  readonly errors: readonly OtaParsedResponseError[];
  readonly wireDispatched: true;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function extractXmlAttr(attrs: string, attrName: string): string | undefined {
  const match = new RegExp(`\\b${attrName}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(attrs);
  return (match?.[2] ?? match?.[3])?.trim() || undefined;
}

export function parseOtaResponsePayload(rawBody: string): {
  readonly acknowledged: boolean;
  readonly errors: readonly OtaParsedResponseError[];
} {
  const trimmed = (rawBody ?? '').trim();
  if (!trimmed) {
    return {
      acknowledged: false,
      errors: [{ message: 'EMPTY_OTA_RESPONSE' }],
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const statusVal = typeof parsed['status'] === 'string' ? parsed['status'].trim().toUpperCase() : '';
      const errorsList: OtaParsedResponseError[] = [];
      if (Array.isArray(parsed['errors'])) {
        for (const item of parsed['errors']) {
          if (typeof item === 'string' && item.trim()) {
            errorsList.push({ message: item.trim() });
          } else if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            errorsList.push({
              code: obj['code'] !== undefined ? String(obj['code']) : undefined,
              type: obj['type'] !== undefined ? String(obj['type']) : undefined,
              message: String(obj['message'] ?? obj['shortText'] ?? obj['error'] ?? 'OTA_JSON_ERROR'),
            });
          }
        }
      } else if (parsed['error'] && typeof parsed['error'] === 'string') {
        errorsList.push({ message: parsed['error'] });
      }
      const explicitlyFailed =
        parsed['success'] === false ||
        parsed['ok'] === false ||
        statusVal === 'ERROR' ||
        statusVal === 'FAILED' ||
        statusVal === 'REJECTED' ||
        errorsList.length > 0;
      if (explicitlyFailed) {
        return {
          acknowledged: false,
          errors: errorsList.length > 0 ? errorsList : [{ message: `OTA_STATUS_${statusVal || 'FAILED'}` }],
        };
      }
      return { acknowledged: true, errors: [] };
    } catch {
      return {
        acknowledged: false,
        errors: [{ message: 'INVALID_JSON_OTA_RESPONSE' }],
      };
    }
  }

  const errors: OtaParsedResponseError[] = [];
  const errorsBlocks: string[] = [];
  const errorsContainerRe = /<(?:[a-z0-9_]+:)?Errors\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_]+:)?Errors>/gi;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = errorsContainerRe.exec(trimmed)) !== null) {
    if (blockMatch[1]) errorsBlocks.push(blockMatch[1]);
  }
  const searchSource = errorsBlocks.length > 0 ? errorsBlocks.join('\n') : trimmed;
  const errorNodeRe = /<(?:[a-z0-9_]+:)?Error\b([^>]*)(?:\/>|>([\s\S]*?)<\/(?:[a-z0-9_]+:)?Error>)/gi;
  let errMatch: RegExpExecArray | null;
  while ((errMatch = errorNodeRe.exec(searchSource)) !== null) {
    const attrs = errMatch[1] ?? '';
    const innerText = (errMatch[2] ?? '').replace(/<[^>]+>/g, '').trim();
    const code = extractXmlAttr(attrs, 'Code');
    const type = extractXmlAttr(attrs, 'Type');
    const shortText = extractXmlAttr(attrs, 'ShortText');
    errors.push({
      code,
      type,
      message: shortText || innerText || (code ? `OTA_ERROR_${code}` : 'OTA_XML_ERROR'),
    });
  }

  if (errors.length > 0) {
    return { acknowledged: false, errors };
  }

  // Also check explicit <Status>FAILED|ERROR</Status> node if non-OpenTravel SOAP/XML wrapper used
  const statusNodeMatch = /<(?:[a-z0-9_]+:)?(?:Status|ResultCode)\b[^>]*>([^<]+)<\/(?:[a-z0-9_]+:)?(?:Status|ResultCode)>/i.exec(trimmed);
  if (statusNodeMatch?.[1]) {
    const statusText = statusNodeMatch[1].trim().toUpperCase();
    if (statusText === 'ERROR' || statusText === 'FAILED' || statusText === 'REJECTED') {
      return {
        acknowledged: false,
        errors: [{ message: `OTA_STATUS_${statusText}` }],
      };
    }
  }

  const hasSuccessNode = /<(?:[a-z0-9_]+:)?Success\b(?:\s*\/?>|\s+[^>]*>)/i.test(trimmed);
  const hasRootRs = /<(?:[a-z0-9_]+:)?OTA_Hotel(?:Avail|RateAmount)NotifRS\b/i.test(trimmed);
  if (hasSuccessNode) {
    return { acknowledged: true, errors: [] };
  }
  if (hasRootRs) {
    // OpenTravel RS present without <Success/> or <Errors> -> reject unacknowledged RS
    return {
      acknowledged: false,
      errors: [{ message: 'OTA_RS_MISSING_SUCCESS_ELEMENT' }],
    };
  }

  return {
    acknowledged: false,
    errors: [{ message: 'UNRECOGNIZED_OTA_RESPONSE_FORMAT' }],
  };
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
  private buildAuthHeaders(input: PushOtaHotelAvailNotifXmlInput): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/xml; charset=utf-8',
      'X-OTA-HotelCode': input.hotelCode,
      ...(input.endpointHeaders ?? {}),
    };

    const bearer = input.bearerToken?.trim();
    const apiKey = input.apiKey?.trim();
    const username = input.username?.trim();
    const password = input.password?.trim();
    const hasExplicitHeaderAuth = Boolean(
      headers['Authorization'] ||
        headers['authorization'] ||
        headers['X-API-Key'] ||
        headers['x-api-key'],
    );

    if (bearer) {
      headers['Authorization'] = `Bearer ${bearer}`;
    } else if (username && password) {
      const encoded = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
      headers['Authorization'] = `Basic ${encoded}`;
    }

    if (apiKey) {
      const hdrName = input.authHeaderName?.trim() || 'X-API-Key';
      headers[hdrName] = apiKey;
    }

    if (!bearer && !apiKey && !(username && password) && !hasExplicitHeaderAuth) {
      throw new Error(
        'OTA_AUTH_CREDENTIAL_REQUIRED: Authentication credential (bearerToken, apiKey, or username/password) is required for OpenTravel OTA XML dispatch.',
      );
    }

    return headers;
  }

  async pushOtaHotelAvailNotifXml(
    input: PushOtaHotelAvailNotifXmlInput,
  ): Promise<PushOtaHotelAvailNotifXmlResult> {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const headers = this.buildAuthHeaders(input);
    const normalizedRate = new Decimal(input.rateAmountTry).toFixed(2);
    const currencyCode = (input.currencyCode || 'TRY').trim().toUpperCase().slice(0, 3);
    const echoToken = `OTA-${input.hotelCode}-${input.unitCategoryCode}-${input.dateRange.start}`;
    const timeStampIso = new Date().toISOString();

    const availNotifXml = `<?xml version="1.0" encoding="UTF-8"?>
<OTA_HotelAvailNotifRQ xmlns="http://www.opentravel.org/OTA/2003/05" EchoToken="${escapeXmlAttr(echoToken)}" TimeStamp="${timeStampIso}" Target="Production" Version="1.006">
  <AvailStatusMessages HotelCode="${escapeXmlAttr(input.hotelCode)}">
    <AvailStatusMessage BookingLimit="${Math.max(0, Math.trunc(input.bookingLimit))}" BookingLimitMessageType="SetLimit">
      <StatusApplicationControl Start="${escapeXmlAttr(input.dateRange.start)}" End="${escapeXmlAttr(input.dateRange.end)}" InvTypeCode="${escapeXmlAttr(input.unitCategoryCode)}"${input.ratePlanCode ? ` RatePlanCode="${escapeXmlAttr(input.ratePlanCode)}"` : ''}/>
    </AvailStatusMessage>
  </AvailStatusMessages>
</OTA_HotelAvailNotifRQ>`;

    const rateNotifXml = `<?xml version="1.0" encoding="UTF-8"?>
<OTA_HotelRateAmountNotifRQ xmlns="http://www.opentravel.org/OTA/2003/05" EchoToken="${escapeXmlAttr(echoToken)}-RATE" TimeStamp="${timeStampIso}" Target="Production" Version="1.006">
  <RateAmountMessages HotelCode="${escapeXmlAttr(input.hotelCode)}">
    <RateAmountMessage>
      <StatusApplicationControl Start="${escapeXmlAttr(input.dateRange.start)}" End="${escapeXmlAttr(input.dateRange.end)}" InvTypeCode="${escapeXmlAttr(input.unitCategoryCode)}"${input.ratePlanCode ? ` RatePlanCode="${escapeXmlAttr(input.ratePlanCode)}"` : ''}/>
      <Rates>
        <Rate CurrencyCode="${escapeXmlAttr(currencyCode)}">
          <BaseByGuestAmts>
            <BaseByGuestAmt AmountAfterTax="${normalizedRate}" CurrencyCode="${escapeXmlAttr(currencyCode)}"/>
          </BaseByGuestAmts>
        </Rate>
      </Rates>
    </RateAmountMessage>
  </RateAmountMessages>
</OTA_HotelRateAmountNotifRQ>`;

    const response = await fetchFn(input.endpointUrl, {
      method: 'POST',
      headers,
      body: availNotifXml,
    });

    if (!response.ok) {
      throw new Error(`OTA XML Push HTTP ${response.status} on ${input.endpointUrl}`);
    }

    const respText = await response.text();
    const parsedAvail = parseOtaResponsePayload(respText);
    const collectedErrors: OtaParsedResponseError[] = [...parsedAvail.errors];
    let acknowledged = parsedAvail.acknowledged;

    if (input.pushRateNotif === true || input.rateEndpointUrl) {
      const rateUrl = input.rateEndpointUrl ?? input.endpointUrl;
      const rateResp = await fetchFn(rateUrl, {
        method: 'POST',
        headers,
        body: rateNotifXml,
      });
      if (!rateResp.ok) {
        throw new Error(`OTA Rate XML Push HTTP ${rateResp.status} on ${rateUrl}`);
      }
      const rateText = await rateResp.text();
      const parsedRate = parseOtaResponsePayload(rateText);
      if (!parsedRate.acknowledged) {
        acknowledged = false;
        collectedErrors.push(...parsedRate.errors);
      }
    }

    return {
      hotelCode: input.hotelCode,
      unitCategoryCode: input.unitCategoryCode,
      otaXmlEnvelope: availNotifXml,
      rateXmlEnvelope: rateNotifXml,
      statusCode: response.status,
      acknowledged,
      errors: collectedErrors,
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

// =============================================================================
// 7. Booking.com B.XML / OTA & Expedia EQC Adapters + PostgreSQL Polling Coordinator
// =============================================================================

export interface BookingComAriPushInput {
  readonly baseUrl: string;
  readonly hotelId: string;
  readonly roomId: string;
  readonly ratePlanId: string;
  readonly stayDate: string;
  readonly roomsToSell: number;
  readonly singlePriceTry: string;
  readonly doublePriceTry: string;
  readonly closed?: boolean | undefined;
  readonly username: string;
  readonly password: string;
  readonly fetchImpl?: typeof fetch | undefined;
}

export class BookingComOtaAdapter {
  async pushAvailabilityAndRateBxml(input: BookingComAriPushInput): Promise<{ ok: boolean; statusCode: number }> {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const auth = Buffer.from(`${input.username}:${input.password}`, 'utf8').toString('base64');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<request>
  <hotel_id>${input.hotelId}</hotel_id>
  <room id="${input.roomId}">
    <date value="${input.stayDate}">
      <rate id="${input.ratePlanId}"/>
      <roomstosell>${input.roomsToSell}</roomstosell>
      <price>${new Decimal(input.doublePriceTry).toFixed(2)}</price>
      <price1>${new Decimal(input.singlePriceTry).toFixed(2)}</price1>
      <closed>${input.closed ? 1 : 0}</closed>
    </date>
  </room>
</request>`;
    const res = await fetchFn(`${input.baseUrl.replace(/\/+$/, '')}/xml/availability`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        Authorization: `Basic ${auth}`,
      },
      body: xml,
    });
    return { ok: res.ok, statusCode: res.status };
  }

  async pullReservationsXml(params: {
    readonly baseUrl: string;
    readonly hotelId: string;
    readonly username: string;
    readonly password: string;
    readonly fetchImpl?: typeof fetch | undefined;
  }): Promise<{ statusCode: number; xmlBody: string }> {
    const fetchFn = params.fetchImpl ?? globalThis.fetch;
    const auth = Buffer.from(`${params.username}:${params.password}`, 'utf8').toString('base64');
    const res = await fetchFn(
      `${params.baseUrl.replace(/\/+$/, '')}/xml/reservations?hotel_ids=${encodeURIComponent(params.hotelId)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/xml', Authorization: `Basic ${auth}` },
      },
    );
    if (!res.ok) {
      throw new Error(`Booking.com pull reservations failed HTTP ${res.status}`);
    }
    return { statusCode: res.status, xmlBody: await res.text() };
  }
}

export interface ExpediaEqcAriPushInput {
  readonly baseUrl: string;
  readonly propertyId: string;
  readonly roomTypeId: string;
  readonly ratePlanId: string;
  readonly stayDate: string;
  readonly totalInventoryAvailable: number;
  readonly baseRateTry: string;
  readonly closed?: boolean | undefined;
  readonly bearerToken: string;
  readonly fetchImpl?: typeof fetch | undefined;
}

export class ExpediaEqcAdapter {
  async pushAvailAndRatesJson(input: ExpediaEqcAriPushInput): Promise<{ ok: boolean; statusCode: number }> {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const payload = [
      {
        roomTypeId: input.roomTypeId,
        dates: [{ from: input.stayDate, to: input.stayDate }],
        totalInventoryAvailable: input.totalInventoryAvailable,
        ratePlans: [
          {
            ratePlanId: input.ratePlanId,
            closed: Boolean(input.closed),
            pricing: { baseRate: new Decimal(input.baseRateTry).toFixed(2), currency: 'TRY' },
          },
        ],
      },
    ];
    const res = await fetchFn(
      `${input.baseUrl.replace(/\/+$/, '')}/products/properties/${encodeURIComponent(input.propertyId)}/availabilities`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${input.bearerToken}`,
        },
        body: JSON.stringify(payload),
      },
    );
    return { ok: res.ok, statusCode: res.status };
  }

  async pullReservationsJson(params: {
    readonly baseUrl: string;
    readonly propertyId: string;
    readonly bearerToken: string;
    readonly fetchImpl?: typeof fetch | undefined;
  }): Promise<{ statusCode: number; reservations: readonly Record<string, unknown>[] }> {
    const fetchFn = params.fetchImpl ?? globalThis.fetch;
    const res = await fetchFn(
      `${params.baseUrl.replace(/\/+$/, '')}/reservations/properties/${encodeURIComponent(params.propertyId)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: `Bearer ${params.bearerToken}` },
      },
    );
    if (!res.ok) {
      throw new Error(`Expedia EQC pull reservations failed HTTP ${res.status}`);
    }
    const body = (await res.json()) as { reservations?: Record<string, unknown>[] };
    return { statusCode: res.status, reservations: body.reservations ?? [] };
  }
}

export interface ChannelPollRateUpdate {
  readonly channelCode: OtaChannelCode;
  readonly stayDate: string;
  readonly categoryId: string;
  readonly ratePlanId: string;
  readonly doubleRateTry: string;
  readonly singleRateTry?: string | undefined;
  readonly stopSell?: boolean | undefined;
  readonly contractId?: string | undefined;
  readonly allotmentRooms?: number | undefined;
}

/**
 * Coordinates Booking.com / Expedia EQC / SanTSG polling & ARI sync backed by PostgreSQL
 * channel_sku_mapping, rms_daily_rate_restriction_grid, and b2b_allotment_daily_block.
 */
export class OtaChannelPollingCoordinator {
  readonly bookingAdapter = new BookingComOtaAdapter();
  readonly expediaAdapter = new ExpediaEqcAdapter();

  constructor(
    private readonly sqlDriver: OtaSqlDriver,
    private readonly tenantUuid: string,
  ) {}

  async persistPolledRatesAndAllotments(updates: readonly ChannelPollRateUpdate[]): Promise<{
    updatedRateCells: number;
    updatedAllotments: number;
    mappedSkusCount: number;
  }> {
    let updatedRateCells = 0;
    let updatedAllotments = 0;
    let mappedSkusCount = 0;

    await this.sqlDriver.withTenantTransaction(this.tenantUuid, async (client) => {
      const skuRes = await client.query<{ mapping_id: string }>(
        `SELECT mapping_id::text FROM public.channel_sku_mapping WHERE tenant_id = $1::uuid`,
        [this.tenantUuid],
      );
      mappedSkusCount = skuRes.rows.length;

      for (const u of updates) {
        const dbl = new Decimal(u.doubleRateTry).toFixed(2);
        const sgl =
          u.singleRateTry !== undefined && u.singleRateTry !== null && String(u.singleRateTry).trim() !== ''
            ? new Decimal(u.singleRateTry).toFixed(2)
            : new Decimal(u.doubleRateTry).times('0.85').toFixed(2);
        const extra = new Decimal(u.doubleRateTry).times('0.35').toFixed(2);
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date,
             single_rate, double_rate, extra_adult_rate, stop_sell
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, $5::numeric, $6::numeric, $7::numeric, $8)
           ON CONFLICT (rate_plan_id, category_id, stay_date) DO UPDATE SET
             single_rate = EXCLUDED.single_rate,
             double_rate = EXCLUDED.double_rate,
             stop_sell = EXCLUDED.stop_sell,
             updated_at = NOW()`,
          [this.tenantUuid, u.ratePlanId, u.categoryId, u.stayDate, sgl, dbl, extra, Boolean(u.stopSell)],
        );
        updatedRateCells += 1;

        if (u.contractId && typeof u.allotmentRooms === 'number') {
          await client.query(
            `INSERT INTO public.b2b_allotment_daily_block (
               tenant_id, to_contract_id, category_id, stay_date,
               allotment_type, allocated_rooms
             ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 'GUARANTEE', $5)
             ON CONFLICT (to_contract_id, category_id, stay_date) DO UPDATE SET
               allocated_rooms = EXCLUDED.allocated_rooms`,
            [this.tenantUuid, u.contractId, u.categoryId, u.stayDate, u.allotmentRooms],
          );
          updatedAllotments += 1;
        }
      }
    });

    return { updatedRateCells, updatedAllotments, mappedSkusCount };
  }
}
