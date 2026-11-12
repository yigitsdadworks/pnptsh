/**
 * @panoptesh/pci-tokenization-vault
 *
 * Isolated Zero-Middleman PCI-DSS Vault:
 * - Isolated envelope-encryption tokenizer issuing tok_vcc_... (OTA Virtual Credit Cards)
 *   and tok_pan_... (Guest Cards) while validating Luhn check digits and stripping CVV post-authorization.
 * - Enforces PMS-11 OTA Virtual Credit Card (VCC) charging rules:
 *   - Blocks charging before vccActivationDate
 *   - Blocks exceeding maxAuthorizedAmount
 *   - Alerts Finance on uncharged active VCCs prior to vccExpiryDate
 */

import crypto from 'node:crypto';
import { Money } from '@panoptesh/kernel';

// ============================================================================
// 1. Errors & Luhn Validator
// ============================================================================

export class InvalidPanError extends Error {
  constructor(message = 'Card PAN failed Luhn check digit validation') {
    super(message);
    this.name = 'InvalidPanError';
  }
}

export class VccChargingBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VccChargingBlockedError';
  }
}

export class VccLimitExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VccLimitExceededError';
  }
}

export function validateLuhn(pan: string): boolean {
  const cleanPan = pan.replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(cleanPan)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = cleanPan.length - 1; i >= 0; i--) {
    let digit = parseInt(cleanPan.charAt(i), 10);

    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function detectCardBrand(pan: string): string {
  const clean = pan.replace(/[\s-]/g, '');
  if (/^4/.test(clean)) return 'VISA';
  if (/^5[1-5]|^2[2-7]/.test(clean)) return 'MASTERCARD';
  if (/^3[47]/.test(clean)) return 'AMEX';
  if (/^9792/.test(clean)) return 'TROY';
  return 'OTHER';
}

// ============================================================================
// 2. Isolated Envelope-Encryption Tokenizer
// ============================================================================

export interface TokenizeCardInput {
  pan: string;
  expiryMonth: number; // 1..12
  expiryYear: number; // 2026..
  cvv?: string | undefined;
  isVirtualCreditCard: boolean;
  channelCode?: string | undefined; // e.g. BOOKING_COM_DIRECT, EXPEDIA_DIRECT
  channelReservationId?: string | undefined;
  vccActivationDate?: string | undefined; // YYYY-MM-DD
  vccExpirationDate?: string | undefined; // YYYY-MM-DD
  vccMaxChargeableAmount?: Money | undefined;
}

export interface EncryptedPayloadEnvelope {
  encryptedPanHex: string;
  ivHex: string;
  authTagHex: string;
  wrappedDekHex: string;
}

export interface VaultTokenRecord {
  token: string;
  maskedPan: string;
  cardBrand: string;
  expiryMonth: number;
  expiryYear: number;
  isVirtualCreditCard: boolean;
  channelCode?: string | undefined;
  channelReservationId?: string | undefined;
  vccActivationDate?: string | undefined;
  vccExpirationDate?: string | undefined;
  vccMaxChargeableAmount?: Money | undefined;
  remainingChargeableAmount?: Money | undefined;
  envelope: EncryptedPayloadEnvelope;
  createdAtUtc: string;
  cvvStripped: boolean;
}

export class PciTokenizationVault {
  private masterKek: Buffer;
  private tokens: Map<string, VaultTokenRecord> = new Map();

  constructor(kekSecret = 'PANOPTESH_PCI_DSS_HSM_MASTER_KEY_ENCRYPTION_KEY_2026') {
    this.masterKek = crypto.createHash('sha256').update(kekSecret).digest();
  }

  /**
   * Tokenizes card under envelope encryption.
   * Strips CVV post-authorization and zeroizes raw credentials in memory.
   */
  tokenizeCard(input: TokenizeCardInput): VaultTokenRecord {
    const cleanPan = input.pan.replace(/[\s-]/g, '');

    // 1. Luhn validation
    if (!validateLuhn(cleanPan)) {
      throw new InvalidPanError(`Card PAN fails Luhn check: ${input.pan.slice(0, 4)}...`);
    }

    // 2. Token issue: tok_vcc_ for OTAs, tok_pan_ for guest cards
    const prefix = input.isVirtualCreditCard ? 'tok_vcc_' : 'tok_pan_';
    const token = `${prefix}${crypto.randomBytes(16).toString('hex')}`;

    // 3. Masked PAN (first 6, last 4)
    const maskedPan = `${cleanPan.slice(0, 6)}******${cleanPan.slice(-4)}`;
    const cardBrand = detectCardBrand(cleanPan);

    // 4. Envelope encryption:
    // Generate ephemeral 256-bit DEK
    const dek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    let encryptedPan = cipher.update(cleanPan, 'utf-8', 'hex');
    encryptedPan += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    // Wrap DEK with master KEK using AES-256-CBC
    const wrapIv = crypto.randomBytes(16);
    const wrapCipher = crypto.createCipheriv('aes-256-cbc', this.masterKek, wrapIv);
    let wrappedDek = wrapCipher.update(dek).toString('hex');
    wrappedDek += wrapCipher.final('hex');
    const wrappedPayload = `${wrapIv.toString('hex')}:${wrappedDek}`;

    // Zeroize plaintext DEK buffer
    dek.fill(0);

    const envelope: EncryptedPayloadEnvelope = {
      encryptedPanHex: encryptedPan,
      ivHex: iv.toString('hex'),
      authTagHex: authTag,
      wrappedDekHex: wrappedPayload,
    };

    const record: VaultTokenRecord = {
      token,
      maskedPan,
      cardBrand,
      expiryMonth: input.expiryMonth,
      expiryYear: input.expiryYear,
      isVirtualCreditCard: input.isVirtualCreditCard,
      channelCode: input.channelCode,
      channelReservationId: input.channelReservationId,
      vccActivationDate: input.vccActivationDate,
      vccExpirationDate: input.vccExpirationDate,
      vccMaxChargeableAmount: input.vccMaxChargeableAmount,
      remainingChargeableAmount: input.vccMaxChargeableAmount,
      envelope,
      createdAtUtc: new Date().toISOString(),
      cvvStripped: true, // Post-authorization CVV stripping strictly enforced!
    };

    this.tokens.set(token, record);
    return record;
  }

  getTokenRecord(token: string): VaultTokenRecord | undefined {
    return this.tokens.get(token);
  }

  /**
   * Internal vault-only decrypt (never leaves PCI perimeter).
   */
  decryptPan(token: string): string {
    const record = this.tokens.get(token);
    if (!record) throw new Error(`Token ${token} not found in vault`);

    const [wrapIvHex = '', wrappedDekHex = ''] = record.envelope.wrappedDekHex.split(':');
    const wrapIv = Buffer.from(wrapIvHex, 'hex');
    const unwrapCipher = crypto.createDecipheriv('aes-256-cbc', this.masterKek, wrapIv);
    const dek = Buffer.concat([unwrapCipher.update(Buffer.from(wrappedDekHex, 'hex')), unwrapCipher.final()]);

    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, Buffer.from(record.envelope.ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(record.envelope.authTagHex, 'hex'));
    let decrypted = decipher.update(record.envelope.encryptedPanHex, 'hex', 'utf-8');
    decrypted += decipher.final('utf-8');

    // Zeroize unwrap buffer
    dek.fill(0);
    return decrypted;
  }
}

// ============================================================================
// 3. PMS-11 OTA Virtual Credit Card (VCC) Charging Rules Engine
// ============================================================================

export interface VccChargeRequest {
  token: string;
  amount: Money;
  currentDateIso: string; // YYYY-MM-DD
  merchantTransactionRef: string;
}

export interface VccChargeResult {
  success: boolean;
  token: string;
  chargedAmount: Money;
  remainingAmount: Money;
  merchantTransactionRef: string;
  timestampUtc: string;
}

export interface FinanceExpiringVccAlert {
  severity: 'URGENT';
  alertType: 'EXPIRING_UNCHARGED_VCC_ALERT';
  token: string;
  channelCode?: string | undefined;
  channelReservationId?: string | undefined;
  vccExpirationDate: string;
  daysUntilExpiry: number;
  remainingChargeableAmount: Money;
  message: string;
}

export class VccRulesEngine {
  private vault: PciTokenizationVault;
  private chargeHistory: Map<string, VccChargeResult[]> = new Map();

  constructor(vault: PciTokenizationVault) {
    this.vault = vault;
  }

  /**
   * Enforces PMS-11 VCC charging rules:
   * 1. Blocks charging before vccActivationDate
   * 2. Blocks exceeding maxAuthorizedAmount / remainingChargeableAmount
   * 3. Blocks charging after vccExpirationDate
   */
  processVccCharge(request: VccChargeRequest): VccChargeResult {
    const record = this.vault.getTokenRecord(request.token);
    if (!record) {
      throw new Error(`Token ${request.token} not found`);
    }

    if (!record.isVirtualCreditCard) {
      throw new Error(`Token ${request.token} is not an OTA Virtual Credit Card (VCC)`);
    }

    // 1. Activation date check
    if (record.vccActivationDate && request.currentDateIso < record.vccActivationDate) {
      throw new VccChargingBlockedError(
        `CHARGING_BLOCKED_BEFORE_ACTIVATION_DATE: VCC ${request.token} activates on ${record.vccActivationDate}, attempted charge on ${request.currentDateIso}`,
      );
    }

    // 2. Expiration date check
    if (record.vccExpirationDate && request.currentDateIso > record.vccExpirationDate) {
      throw new VccChargingBlockedError(
        `CHARGING_BLOCKED_EXPIRED_VCC: VCC ${request.token} expired on ${record.vccExpirationDate}`,
      );
    }

    // 3. Currency match check
    if (record.vccMaxChargeableAmount && record.vccMaxChargeableAmount.currency !== request.amount.currency) {
      throw new Error(
        `Currency mismatch: VCC is ${record.vccMaxChargeableAmount.currency}, requested ${request.amount.currency}`,
      );
    }

    // 4. Max authorized amount & remaining limit check
    const remaining = record.remainingChargeableAmount ?? record.vccMaxChargeableAmount;
    if (remaining) {
      if (request.amount.amount.greaterThan(remaining.amount)) {
        throw new VccLimitExceededError(
          `EXCEEDS_MAX_AUTHORIZED_AMOUNT: Requested charge of ${request.amount.format()} exceeds remaining authorized VCC amount ${remaining.format()}`,
        );
      }
      record.remainingChargeableAmount = remaining.subtract(request.amount);
    }

    const result: VccChargeResult = {
      success: true,
      token: request.token,
      chargedAmount: request.amount,
      remainingAmount: record.remainingChargeableAmount ?? Money.zero(request.amount.currency),
      merchantTransactionRef: request.merchantTransactionRef,
      timestampUtc: new Date().toISOString(),
    };

    const history = this.chargeHistory.get(request.token) ?? [];
    history.push(result);
    this.chargeHistory.set(request.token, history);

    return result;
  }

  /**
   * Scans all active VCC tokens in the vault and alerts Finance on uncharged active VCCs prior to expiration.
   */
  auditExpiringVccs(referenceDateIso: string, thresholdDays = 7): FinanceExpiringVccAlert[] {
    const alerts: FinanceExpiringVccAlert[] = [];
    const refDate = new Date(`${referenceDateIso}T00:00:00Z`);

    // In an isolated vault, iterate registered tokens
    // We scan tokens registered in vault
    for (const token of (this.vault as any).tokens.keys()) {
      const record = this.vault.getTokenRecord(token);
      if (!record || !record.isVirtualCreditCard || !record.vccExpirationDate) continue;

      const remaining = record.remainingChargeableAmount;
      if (!remaining || remaining.amount.isZero() || remaining.amount.isNegative()) continue;

      const expDate = new Date(`${record.vccExpirationDate}T00:00:00Z`);
      const diffMs = expDate.getTime() - refDate.getTime();
      const daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      if (daysUntilExpiry >= 0 && daysUntilExpiry <= thresholdDays) {
        alerts.push({
          severity: 'URGENT',
          alertType: 'EXPIRING_UNCHARGED_VCC_ALERT',
          token: record.token,
          channelCode: record.channelCode,
          channelReservationId: record.channelReservationId,
          vccExpirationDate: record.vccExpirationDate,
          daysUntilExpiry,
          remainingChargeableAmount: remaining,
          message: `URGENT FINANCE ALERT: VCC ${record.token} (${record.channelCode ?? 'OTA'} #${record.channelReservationId ?? ''}) expires in ${daysUntilExpiry} days on ${record.vccExpirationDate} with uncharged balance of ${remaining.format()}! Settle immediately to prevent forfeiture.`,
        });
      }
    }

    return alerts;
  }
}
