/**
 * @panoptesh/pci-tokenization-vault
 *
 * Isolated Zero-Middleman PCI-DSS Vault:
 * - Envelope encryption (AES-256-GCM DEK + AES-256-GCM KEK from required PANOPTES_PCI_VAULT_KEK >= 32 bytes).
 * - Durable persistence via PostgreSQL `panoptesh_pci.vault_tokens` schema and/or KMS-sealed encrypted disk store.
 * - Live Bank VPOS / Acquirer Gateway authorization over TLS inside `authorizeAndChargeInVault`,
 *   with immediate plaintext PAN Buffer zeroization (`panBuf.fill(0)`) in `finally` and fail-closed 503/402 semantics.
 * - Unconditional `isPciServiceTokenAuthorized` / mTLS enforcement across ALL `/api/pci/*` routes.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import type tls from 'node:tls';
import { Money } from '@panoptesh/kernel';
import { PostgresPoolSqlDriver } from '@panoptesh/db';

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

export class VposAcquirerNotConfiguredError extends Error {
  readonly code: string;
  readonly statusCode = 503;

  constructor(code: string, message: string) {
    super(message.startsWith(code) ? message : `${code}: ${message}`);
    this.name = 'VposAcquirerNotConfiguredError';
    this.code = code;
  }
}

export class VposDeclinedError extends Error {
  readonly code = 'VPOS_DECLINED';
  readonly statusCode = 402;

  constructor(message = 'VPOS_DECLINED: Bank acquirer declined card authorization') {
    super(message.startsWith('VPOS_DECLINED') ? message : `VPOS_DECLINED: ${message}`);
    this.name = 'VposDeclinedError';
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
// 2. Durable Vault Persistence Backends (PostgreSQL `panoptesh_pci` & KMS-Sealed Store)
// ============================================================================

export interface TokenizeCardInput {
  pan: string;
  expiryMonth: number;
  expiryYear: number;
  cvv?: string | undefined;
  isVirtualCreditCard: boolean;
  channelCode?: string | undefined;
  channelReservationId?: string | undefined;
  vccActivationDate?: string | undefined;
  vccExpirationDate?: string | undefined;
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

interface SerializedVaultTokenRecord {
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
  vccMaxChargeableAmount?: { amount: string; currency: string } | undefined;
  remainingChargeableAmount?: { amount: string; currency: string } | undefined;
  envelope: EncryptedPayloadEnvelope;
  createdAtUtc: string;
  cvvStripped: boolean;
}

function serializeVaultTokenRecord(r: VaultTokenRecord): SerializedVaultTokenRecord {
  return {
    token: r.token,
    maskedPan: r.maskedPan,
    cardBrand: r.cardBrand,
    expiryMonth: r.expiryMonth,
    expiryYear: r.expiryYear,
    isVirtualCreditCard: r.isVirtualCreditCard,
    ...(r.channelCode ? { channelCode: r.channelCode } : {}),
    ...(r.channelReservationId ? { channelReservationId: r.channelReservationId } : {}),
    ...(r.vccActivationDate ? { vccActivationDate: r.vccActivationDate } : {}),
    ...(r.vccExpirationDate ? { vccExpirationDate: r.vccExpirationDate } : {}),
    ...(r.vccMaxChargeableAmount
      ? {
          vccMaxChargeableAmount: {
            amount: r.vccMaxChargeableAmount.amount.toFixed(2),
            currency: r.vccMaxChargeableAmount.currency,
          },
        }
      : {}),
    ...(r.remainingChargeableAmount
      ? {
          remainingChargeableAmount: {
            amount: r.remainingChargeableAmount.amount.toFixed(2),
            currency: r.remainingChargeableAmount.currency,
          },
        }
      : {}),
    envelope: r.envelope,
    createdAtUtc: r.createdAtUtc,
    cvvStripped: r.cvvStripped,
  };
}

function deserializeVaultTokenRecord(s: SerializedVaultTokenRecord): VaultTokenRecord {
  return {
    token: s.token,
    maskedPan: s.maskedPan,
    cardBrand: s.cardBrand,
    expiryMonth: s.expiryMonth,
    expiryYear: s.expiryYear,
    isVirtualCreditCard: s.isVirtualCreditCard,
    channelCode: s.channelCode,
    channelReservationId: s.channelReservationId,
    vccActivationDate: s.vccActivationDate,
    vccExpirationDate: s.vccExpirationDate,
    vccMaxChargeableAmount: s.vccMaxChargeableAmount
      ? Money.from(
          s.vccMaxChargeableAmount.amount,
          s.vccMaxChargeableAmount.currency as 'TRY' | 'EUR' | 'USD' | 'GBP',
        )
      : undefined,
    remainingChargeableAmount: s.remainingChargeableAmount
      ? Money.from(
          s.remainingChargeableAmount.amount,
          s.remainingChargeableAmount.currency as 'TRY' | 'EUR' | 'USD' | 'GBP',
        )
      : undefined,
    envelope: s.envelope,
    createdAtUtc: s.createdAtUtc,
    cvvStripped: s.cvvStripped,
  };
}

export class KmsSealedFilePciVaultStore {
  private readonly filePath: string;
  private readonly sealKey: Buffer;

  constructor(filePath: string, masterKek: Buffer) {
    this.filePath = filePath;
    this.sealKey = crypto
      .createHmac('sha256', masterKek)
      .update('PANOPTESH_PCI_SEALED_FILE_STORE_V1')
      .digest();
  }

  loadAllSync(): VaultTokenRecord[] {
    if (!fs.existsSync(this.filePath)) {
      return [];
    }
    const raw = fs.readFileSync(this.filePath, 'utf8').trim();
    if (!raw) return [];
    const env = JSON.parse(raw) as { ivHex: string; tagHex: string; ciphertextHex: string };
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.sealKey,
      Buffer.from(env.ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(env.tagHex, 'hex'));
    const plainJson = Buffer.concat([
      decipher.update(Buffer.from(env.ciphertextHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
    const items = JSON.parse(plainJson) as SerializedVaultTokenRecord[];
    return items.map(deserializeVaultTokenRecord);
  }

  saveAllSync(records: Iterable<VaultTokenRecord>): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const plainJson = JSON.stringify(Array.from(records, serializeVaultTokenRecord));
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.sealKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plainJson, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const sealed = JSON.stringify({
      ivHex: iv.toString('hex'),
      tagHex: tag.toString('hex'),
      ciphertextHex: ciphertext.toString('hex'),
    });
    fs.writeFileSync(this.filePath, sealed, { encoding: 'utf8', mode: 0o600 });
  }
}

export class PostgresPciVaultStore {
  private readonly pgDriver: PostgresPoolSqlDriver;
  private schemaReady = false;

  constructor(pgDriver: PostgresPoolSqlDriver) {
    this.pgDriver = pgDriver;
  }

  private async ensureSchemaAsync(): Promise<void> {
    if (this.schemaReady) return;
    await this.pgDriver.query(`CREATE SCHEMA IF NOT EXISTS panoptesh_pci`);
    await this.pgDriver.query(`
      CREATE TABLE IF NOT EXISTS panoptesh_pci.vault_tokens (
        token TEXT PRIMARY KEY,
        payload_json JSONB NOT NULL,
        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    this.schemaReady = true;
  }

  async loadAllAsync(): Promise<VaultTokenRecord[]> {
    await this.ensureSchemaAsync();
    const res = await this.pgDriver.query<{ payload_json: SerializedVaultTokenRecord }>(
      `SELECT payload_json FROM panoptesh_pci.vault_tokens ORDER BY created_at_utc ASC`,
    );
    return res.rows.map((r: { payload_json: SerializedVaultTokenRecord }) =>
      deserializeVaultTokenRecord(r.payload_json),
    );
  }

  async upsertTokenAsync(record: VaultTokenRecord): Promise<void> {
    const serialized = serializeVaultTokenRecord(record);
    await this.ensureSchemaAsync();
    await this.pgDriver.query(
      `INSERT INTO panoptesh_pci.vault_tokens (token, payload_json, created_at_utc, updated_at_utc)
       VALUES ($1, $2::jsonb, $3::timestamptz, NOW())
       ON CONFLICT (token) DO UPDATE SET
         payload_json = EXCLUDED.payload_json,
         updated_at_utc = NOW()`,
      [record.token, JSON.stringify(serialized), record.createdAtUtc],
    );
  }

  async deleteTokenAsync(token: string): Promise<void> {
    await this.ensureSchemaAsync();
    await this.pgDriver.query(`DELETE FROM panoptesh_pci.vault_tokens WHERE token = $1`, [token]);
  }
}

// ============================================================================
// 3. VPOS Bank Acquirer Gateway Client (Outbound TLS Call)
// ============================================================================

export interface VposAcquirerGatewayConfig {
  readonly gatewayUrl?: string | undefined;
  readonly apiKey?: string | undefined;
  readonly fetchFn?: typeof fetch | undefined;
  readonly timeoutMs?: number | undefined;
}

export class VposAcquirerGatewayClient {
  private readonly gatewayUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(config?: VposAcquirerGatewayConfig | undefined) {
    this.gatewayUrl =
      config?.gatewayUrl?.trim() ?? process.env['PANOPTESH_VPOS_GATEWAY_URL']?.trim() ?? '';
    this.apiKey = config?.apiKey?.trim() ?? process.env['PANOPTESH_VPOS_API_KEY']?.trim();
    this.fetchFn = config?.fetchFn ?? globalThis.fetch;
    this.timeoutMs = config?.timeoutMs ?? 5000;
  }

  isConfigured(): boolean {
    return this.gatewayUrl.length > 0;
  }

  async authorizeChargeWithPanBuffer(params: {
    panBuf: Buffer;
    expiryMonth: number;
    expiryYear: number;
    amount?: Money | undefined;
    merchantTransactionRef?: string | undefined;
  }): Promise<{ authCode: string; rrn?: string | undefined; hostRef?: string | undefined }> {
    if (!this.isConfigured()) {
      throw new VposAcquirerNotConfiguredError(
        'VPOS_ACQUIRER_NOT_CONFIGURED',
        'PANOPTESH_VPOS_GATEWAY_URL must be configured for bank VPOS authorization.',
      );
    }

    let outboundPayloadBuf: Buffer = Buffer.alloc(0);
    try {
      const panString = params.panBuf.toString('utf8');
      const jsonStr = JSON.stringify({
        pan: panString,
        expiryMonth: params.expiryMonth,
        expiryYear: params.expiryYear,
        ...(params.amount
          ? {
              amount: params.amount.amount.toFixed(2),
              currency: params.amount.currency,
            }
          : {}),
        ...(params.merchantTransactionRef
          ? { merchantTransactionRef: params.merchantTransactionRef }
          : {}),
      });
      outboundPayloadBuf = Buffer.from(jsonStr, 'utf8');

      const response = await this.fetchFn(this.gatewayUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: new Uint8Array(outboundPayloadBuf),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (response.status === 402 || (body && body['approved'] === false && response.ok)) {
        throw new VposDeclinedError(
          String(body?.['declineReason'] ?? body?.['error'] ?? 'Bank VPOS declined transaction'),
        );
      }
      if (!response.ok || !body || body['approved'] !== true || typeof body['authCode'] !== 'string') {
        throw new VposAcquirerNotConfiguredError(
          'VPOS_ACQUIRER_UNREACHABLE',
          `VPOS gateway returned HTTP ${response.status}`,
        );
      }

      return {
        authCode: body['authCode'],
        ...(typeof body['rrn'] === 'string' ? { rrn: body['rrn'] } : {}),
        ...(typeof body['hostRef'] === 'string' ? { hostRef: body['hostRef'] } : {}),
      };
    } catch (err) {
      if (err instanceof VposDeclinedError || err instanceof VposAcquirerNotConfiguredError) {
        throw err;
      }
      throw new VposAcquirerNotConfiguredError(
        'VPOS_ACQUIRER_UNREACHABLE',
        `Failed reaching VPOS gateway (${this.gatewayUrl}): ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      params.panBuf.fill(0);
      outboundPayloadBuf.fill(0);
    }
  }
}

// ============================================================================
// 4. Isolated Envelope-Encryption Tokenizer
// ============================================================================

export interface PciVaultConstructorOptions {
  readonly kekSecret?: string | Buffer | undefined;
  readonly pgDriver?: PostgresPoolSqlDriver | undefined;
  readonly pgConnectionString?: string | undefined;
  readonly sealedStorePath?: string | undefined;
  readonly disableDiskStore?: boolean | undefined;
  readonly vposConfig?: VposAcquirerGatewayConfig | undefined;
}

function resolvePciVaultKek(explicitKek?: string | Buffer | undefined): Buffer {
  const candidate = explicitKek ?? process.env['PANOPTES_PCI_VAULT_KEK'];
  if (!candidate) {
    throw new Error(
      'PCI_VAULT_KEK_NOT_CONFIGURED: PANOPTES_PCI_VAULT_KEK env var (or explicit kekSecret >= 32 bytes) is required.',
    );
  }
  if (Buffer.isBuffer(candidate)) {
    if (candidate.length < 32) {
      throw new Error(
        `PCI_VAULT_KEK_TOO_SHORT: KEK Buffer must be at least 32 bytes (received ${candidate.length}).`,
      );
    }
    return candidate.length === 32
      ? Buffer.from(candidate)
      : crypto.createHash('sha256').update(candidate).digest();
  }
  const trimmed = candidate.trim();
  if (trimmed.length < 32) {
    throw new Error(
      `PCI_VAULT_KEK_TOO_SHORT: PANOPTES_PCI_VAULT_KEK must be at least 32 characters (received ${trimmed.length}).`,
    );
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

export class PciTokenizationVault {
  private readonly masterKek: Buffer;
  private readonly tokens: Map<string, VaultTokenRecord> = new Map();
  private readonly sealedFileStore: KmsSealedFilePciVaultStore | undefined;
  private readonly pgStore: PostgresPciVaultStore | undefined;
  private readonly vposClient: VposAcquirerGatewayClient;

  constructor(secretOrOptions?: string | Buffer | PciVaultConstructorOptions | undefined) {
    const opts: PciVaultConstructorOptions =
      secretOrOptions !== undefined &&
      !Buffer.isBuffer(secretOrOptions) &&
      typeof secretOrOptions === 'object'
        ? (secretOrOptions as PciVaultConstructorOptions)
        : { kekSecret: secretOrOptions as string | Buffer | undefined };

    this.masterKek = resolvePciVaultKek(opts.kekSecret);
    this.vposClient = new VposAcquirerGatewayClient(opts.vposConfig);

    if (opts.sealedStorePath) {
      this.sealedFileStore = new KmsSealedFilePciVaultStore(opts.sealedStorePath, this.masterKek);
      for (const rec of this.sealedFileStore.loadAllSync()) {
        this.tokens.set(rec.token, rec);
      }
    } else if (!opts.disableDiskStore) {
      const envStorePath = process.env['PANOPTESH_PCI_SEALED_STORE_PATH']?.trim();
      if (envStorePath) {
        this.sealedFileStore = new KmsSealedFilePciVaultStore(envStorePath, this.masterKek);
        for (const rec of this.sealedFileStore.loadAllSync()) {
          this.tokens.set(rec.token, rec);
        }
      }
    }

    const connStr =
      opts.pgConnectionString ?? process.env['PANOPTESH_PCI_DATABASE_URL']?.trim();
    if (opts.pgDriver) {
      this.pgStore = new PostgresPciVaultStore(opts.pgDriver);
    } else if (connStr) {
      this.pgStore = new PostgresPciVaultStore(new PostgresPoolSqlDriver({ connectionString: connStr }));
    }
  }

  async hydrateFromStoreAsync(): Promise<number> {
    if (this.pgStore) {
      const pgRecords = await this.pgStore.loadAllAsync();
      for (const rec of pgRecords) {
        this.tokens.set(rec.token, rec);
      }
    }
    if (this.sealedFileStore) {
      for (const rec of this.sealedFileStore.loadAllSync()) {
        if (!this.tokens.has(rec.token)) {
          this.tokens.set(rec.token, rec);
        }
      }
    }
    return this.tokens.size;
  }

  private flushDiskStoreSync(): void {
    if (this.sealedFileStore) {
      this.sealedFileStore.saveAllSync(this.tokens.values());
    }
  }

  tokenizePan(input: TokenizeCardInput): VaultTokenRecord {
    return this.tokenizeCard(input);
  }

  async tokenizeCardAsync(input: TokenizeCardInput): Promise<VaultTokenRecord> {
    const record = this.tokenizeCard(input);
    if (this.pgStore) {
      await this.pgStore.upsertTokenAsync(record);
    }
    return record;
  }

  tokenizeCard(input: TokenizeCardInput): VaultTokenRecord {
    const cleanPan = input.pan.replace(/[\s-]/g, '');
    if (!validateLuhn(cleanPan)) {
      throw new InvalidPanError(`Card PAN fails Luhn check: ${input.pan.slice(0, 4)}...`);
    }

    const prefix = input.isVirtualCreditCard ? 'tok_vcc_' : 'tok_pan_';
    const token = `${prefix}${crypto.randomBytes(16).toString('hex')}`;
    const maskedPan = `${cleanPan.slice(0, 6)}******${cleanPan.slice(-4)}`;
    const cardBrand = detectCardBrand(cleanPan);

    const dek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    let encryptedPan = cipher.update(cleanPan, 'utf-8', 'hex');
    encryptedPan += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    const wrapIv = crypto.randomBytes(12);
    const wrapCipher = crypto.createCipheriv('aes-256-gcm', this.masterKek, wrapIv);
    let wrappedDek = wrapCipher.update(dek).toString('hex');
    wrappedDek += wrapCipher.final('hex');
    const wrapTag = wrapCipher.getAuthTag().toString('hex');
    const wrappedPayload = `${wrapIv.toString('hex')}:${wrapTag}:${wrappedDek}`;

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
      cvvStripped: true,
    };

    this.tokens.set(token, record);
    this.flushDiskStoreSync();
    return record;
  }

  getTokenRecord(token: string): VaultTokenRecord | undefined {
    return this.tokens.get(token);
  }

  listTokenKeys(): string[] {
    return Array.from(this.tokens.keys());
  }

  decryptPan(token: string): string {
    const record = this.tokens.get(token);
    if (!record) throw new Error(`Token ${token} not found in vault`);

    const parts = record.envelope.wrappedDekHex.split(':');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      throw new Error(
        `Invalid wrapped DEK envelope format for token ${token}: expected iv:authTag:ciphertext`,
      );
    }
    const [wrapIvHex, wrapTagHex, wrappedDekHex] = parts;
    const wrapIv = Buffer.from(wrapIvHex, 'hex');
    const wrapTag = Buffer.from(wrapTagHex, 'hex');
    const unwrapCipher = crypto.createDecipheriv('aes-256-gcm', this.masterKek, wrapIv);
    unwrapCipher.setAuthTag(wrapTag);
    const dek = Buffer.concat([
      unwrapCipher.update(Buffer.from(wrappedDekHex, 'hex')),
      unwrapCipher.final(),
    ]);

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      dek,
      Buffer.from(record.envelope.ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(record.envelope.authTagHex, 'hex'));
    let decrypted = decipher.update(record.envelope.encryptedPanHex, 'hex', 'utf-8');
    decrypted += decipher.final('utf-8');

    dek.fill(0);
    return decrypted;
  }

  /**
   * Executes VCC rule checks + real bank VPOS authorization over TLS inside the PCI perimeter,
   * zeroing plaintext PAN buffers immediately in `finally`.
   */
  async authorizeAndChargeInVault(params: {
    token: string;
    amount?: Money | undefined;
    currentDateIso?: string | undefined;
    merchantTransactionRef?: string | undefined;
  }): Promise<{
    success: true;
    token: string;
    maskedPan: string;
    cardBrand: string;
    expiryMonth: number;
    expiryYear: number;
    isVirtualCreditCard: boolean;
    vposAuthCode: string;
    rrn?: string | undefined;
    vccChargeResult?: VccChargeResult | undefined;
  }> {
    const record = this.tokens.get(params.token);
    if (!record) {
      throw new Error(`Token ${params.token} not found in vault`);
    }

    const rules = new VccRulesEngine(this);
    if (record.isVirtualCreditCard && params.amount) {
      rules.validateVccChargeEligibility({
        token: params.token,
        amount: params.amount,
        currentDateIso: params.currentDateIso ?? new Date().toISOString().slice(0, 10),
        merchantTransactionRef: params.merchantTransactionRef ?? `TX_${Date.now()}`,
      });
    }

    const panBuf = Buffer.from(this.decryptPan(params.token), 'utf8');
    let vposResult: { authCode: string; rrn?: string | undefined };
    try {
      vposResult = await this.vposClient.authorizeChargeWithPanBuffer({
        panBuf,
        expiryMonth: record.expiryMonth,
        expiryYear: record.expiryYear,
        amount: params.amount,
        merchantTransactionRef: params.merchantTransactionRef,
      });
    } finally {
      panBuf.fill(0);
    }

    let vccChargeResult: VccChargeResult | undefined;
    if (record.isVirtualCreditCard && params.amount) {
      vccChargeResult = rules.processVccCharge({
        token: params.token,
        amount: params.amount,
        currentDateIso: params.currentDateIso ?? new Date().toISOString().slice(0, 10),
        merchantTransactionRef: params.merchantTransactionRef ?? `TX_${Date.now()}`,
      });
    }

    this.flushDiskStoreSync();
    if (this.pgStore) {
      await this.pgStore.upsertTokenAsync(record);
    }

    return {
      success: true,
      token: params.token,
      maskedPan: record.maskedPan,
      cardBrand: record.cardBrand,
      expiryMonth: record.expiryMonth,
      expiryYear: record.expiryYear,
      isVirtualCreditCard: record.isVirtualCreditCard,
      vposAuthCode: vposResult.authCode,
      ...(vposResult.rrn ? { rrn: vposResult.rrn } : {}),
      ...(vccChargeResult ? { vccChargeResult } : {}),
    };
  }

  detokenizeForAuthorizedCharge(params: {
    token: string;
    amount?: Money | undefined;
    currentDateIso?: string | undefined;
    merchantTransactionRef?: string | undefined;
  }): {
    record: VaultTokenRecord;
    pan: string;
    maskedPan: string;
    cardBrand: string;
    expiryMonth: number;
    expiryYear: number;
    isVirtualCreditCard: boolean;
    vccChargeResult?: VccChargeResult | undefined;
  } {
    const record = this.tokens.get(params.token);
    if (!record) {
      throw new Error(`Token ${params.token} not found in vault`);
    }

    let vccChargeResult: VccChargeResult | undefined;
    if (record.isVirtualCreditCard && params.amount) {
      const rules = new VccRulesEngine(this);
      vccChargeResult = rules.processVccCharge({
        token: params.token,
        amount: params.amount,
        currentDateIso: params.currentDateIso ?? new Date().toISOString().slice(0, 10),
        merchantTransactionRef: params.merchantTransactionRef ?? `TX_${Date.now()}`,
      });
    }

    const pan = this.decryptPan(params.token);
    return {
      record,
      pan,
      maskedPan: record.maskedPan,
      cardBrand: record.cardBrand,
      expiryMonth: record.expiryMonth,
      expiryYear: record.expiryYear,
      isVirtualCreditCard: record.isVirtualCreditCard,
      vccChargeResult,
    };
  }

  async purgeExpiredTokensAsync(
    referenceDateIso: string,
  ): Promise<{ purgedCount: number; purgedTokens: string[] }> {
    const out = this.purgeExpiredTokens(referenceDateIso);
    if (this.pgStore && out.purgedTokens.length > 0) {
      for (const tok of out.purgedTokens) {
        await this.pgStore.deleteTokenAsync(tok);
      }
    }
    return out;
  }

  purgeExpiredTokens(referenceDateIso: string): { purgedCount: number; purgedTokens: string[] } {
    const purgedTokens: string[] = [];
    const [refYearStr = '2026', refMonthStr = '01'] = referenceDateIso.split('-');
    const refYear = parseInt(refYearStr, 10);
    const refMonth = parseInt(refMonthStr, 10);

    for (const [token, record] of this.tokens.entries()) {
      const isVccExpired =
        Boolean(record.vccExpirationDate) && referenceDateIso > (record.vccExpirationDate ?? '');
      const isCardExpired =
        record.expiryYear < refYear ||
        (record.expiryYear === refYear && record.expiryMonth < refMonth);

      if (isVccExpired || isCardExpired) {
        this.tokens.delete(token);
        purgedTokens.push(token);
      }
    }

    if (purgedTokens.length > 0) {
      this.flushDiskStoreSync();
    }

    return {
      purgedCount: purgedTokens.length,
      purgedTokens,
    };
  }
}

// ============================================================================
// 5. PMS-11 OTA Virtual Credit Card (VCC) Charging Rules Engine
// ============================================================================

export interface VccChargeRequest {
  token: string;
  amount: Money;
  currentDateIso: string;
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

  validateVccChargeEligibility(request: VccChargeRequest): VaultTokenRecord {
    const record = this.vault.getTokenRecord(request.token);
    if (!record) {
      throw new Error(`Token ${request.token} not found`);
    }
    if (!record.isVirtualCreditCard) {
      throw new Error(`Token ${request.token} is not an OTA Virtual Credit Card (VCC)`);
    }
    if (record.vccActivationDate && request.currentDateIso < record.vccActivationDate) {
      throw new VccChargingBlockedError(
        `CHARGING_BLOCKED_BEFORE_ACTIVATION_DATE: VCC ${request.token} activates on ${record.vccActivationDate}, attempted charge on ${request.currentDateIso}`,
      );
    }
    if (record.vccExpirationDate && request.currentDateIso > record.vccExpirationDate) {
      throw new VccChargingBlockedError(
        `CHARGING_BLOCKED_EXPIRED_VCC: VCC ${request.token} expired on ${record.vccExpirationDate}`,
      );
    }
    if (record.vccMaxChargeableAmount && record.vccMaxChargeableAmount.currency !== request.amount.currency) {
      throw new Error(
        `Currency mismatch: VCC is ${record.vccMaxChargeableAmount.currency}, requested ${request.amount.currency}`,
      );
    }
    const remaining = record.remainingChargeableAmount ?? record.vccMaxChargeableAmount;
    if (remaining && request.amount.amount.greaterThan(remaining.amount)) {
      throw new VccLimitExceededError(
        `EXCEEDS_MAX_AUTHORIZED_AMOUNT: Requested charge of ${request.amount.format()} exceeds remaining authorized VCC amount ${remaining.format()}`,
      );
    }
    return record;
  }

  processVccCharge(request: VccChargeRequest): VccChargeResult {
    const record = this.validateVccChargeEligibility(request);
    const remaining = record.remainingChargeableAmount ?? record.vccMaxChargeableAmount;
    if (remaining) {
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

  auditExpiringVccs(referenceDateIso: string, thresholdDays = 7): FinanceExpiringVccAlert[] {
    const alerts: FinanceExpiringVccAlert[] = [];
    const refDate = new Date(`${referenceDateIso}T00:00:00Z`);

    for (const token of this.vault.listTokenKeys()) {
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

// ============================================================================
// 6. Live Isolated HTTP/mTLS PCI Tokenization Vault Daemon
// ============================================================================

export interface PciVaultTlsOptions {
  readonly key: string | Buffer;
  readonly cert: string | Buffer;
  readonly ca?: string | Buffer | undefined;
  readonly requestCert?: boolean | undefined;
  readonly rejectUnauthorized?: boolean | undefined;
}

export interface PciTokenizationVaultDaemonOptions {
  port?: number | undefined;
  host?: string | undefined;
  masterKek?: string | Buffer | undefined;
  serviceAuthToken?: string | undefined;
  pgDriver?: PostgresPoolSqlDriver | undefined;
  pgConnectionString?: string | undefined;
  sealedStorePath?: string | undefined;
  disableDiskStore?: boolean | undefined;
  vposConfig?: VposAcquirerGatewayConfig | undefined;
  tls?: PciVaultTlsOptions | undefined;
}

export interface PciTokenizationVaultDaemonHandle {
  server: http.Server | https.Server;
  port: number;
  url: string;
  vault: PciTokenizationVault;
  stop(): Promise<void>;
}

/**
 * Verifies mTLS peer identity or constant-time `x-pci-service-token` / Bearer auth
 * for `/api/pci/tokenize`, `/api/pci/authorize-and-charge`, `/api/pci/detokenize`,
 * `/api/pci/audit-expiring-vccs`, and `/api/pci/purge-expired`.
 */
export function isPciServiceTokenAuthorized(
  req: http.IncomingMessage,
  expectedToken: string,
): boolean {
  const maybeTlsSocket = req.socket as Partial<tls.TLSSocket>;
  if (maybeTlsSocket.encrypted && maybeTlsSocket.authorized === true) {
    return true;
  }
  if (!expectedToken) return false;
  const headerToken = req.headers['x-pci-service-token'];
  const authHeader = req.headers['authorization'];
  const candidate =
    typeof headerToken === 'string' && headerToken.length > 0
      ? headerToken.trim()
      : typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
  if (!candidate) return false;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expectedToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function formatVccChargeResult(vccChargeResult: VccChargeResult) {
  return {
    success: vccChargeResult.success,
    token: vccChargeResult.token,
    chargedAmount: vccChargeResult.chargedAmount.format(),
    remainingAmount: vccChargeResult.remainingAmount.format(),
    merchantTransactionRef: vccChargeResult.merchantTransactionRef,
    timestampUtc: vccChargeResult.timestampUtc,
  };
}

function readVaultJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export async function startPciTokenizationVaultDaemon(
  options?: PciTokenizationVaultDaemonOptions | number,
): Promise<PciTokenizationVaultDaemonHandle> {
  const normalizedOptions: PciTokenizationVaultDaemonOptions =
    typeof options === 'number' ? { port: options } : (options ?? {});
  const host = normalizedOptions.host ?? '127.0.0.1';
  const requestedPort = normalizedOptions.port ?? 0;

  const serviceAuthToken =
    normalizedOptions.serviceAuthToken ?? process.env['PANOPTESH_PCI_SERVICE_TOKEN'] ?? '';

  const vault = new PciTokenizationVault({
    kekSecret: normalizedOptions.masterKek,
    pgDriver: normalizedOptions.pgDriver,
    pgConnectionString: normalizedOptions.pgConnectionString,
    sealedStorePath: normalizedOptions.sealedStorePath,
    disableDiskStore: normalizedOptions.disableDiskStore,
    vposConfig: normalizedOptions.vposConfig,
  });
  await vault.hydrateFromStoreAsync();

  const requestListener: http.RequestListener = async (req, res) => {
    const method = req.method ?? 'GET';
    const urlPath = (req.url ?? '/').split('?')[0];

    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    try {
      if (method === 'GET' && urlPath === '/healthz') {
        res.writeHead(200);
        res.end(
          JSON.stringify({
            status: 'ok',
            service: 'pci-tokenization-vault',
            envelopeEncryption: 'AES-256-GCM+AES-256-GCM-KEK',
            requireServiceAuth: true,
          }),
        );
        return;
      }

      if (urlPath !== '/healthz') {
        if (!isPciServiceTokenAuthorized(req, serviceAuthToken)) {
          res.writeHead(401);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED_PCI_SERVICE_TOKEN',
              message:
                'Authenticated vault service token (x-pci-service-token or Authorization Bearer) or mTLS client cert is required for all /api/pci/* routes.',
            }),
          );
          return;
        }
      }

      if (method === 'POST' && urlPath === '/api/pci/tokenize') {
        const body = await readVaultJsonBody(req);
        const pan = typeof body.pan === 'string' ? body.pan : '';
        const expiryMonth = typeof body.expiryMonth === 'number' ? body.expiryMonth : 12;
        const expiryYear = typeof body.expiryYear === 'number' ? body.expiryYear : 2028;
        const cvv = typeof body.cvv === 'string' ? body.cvv : undefined;
        const isVirtualCreditCard = Boolean(body.isVirtualCreditCard);
        const channelCode = typeof body.channelCode === 'string' ? body.channelCode : undefined;
        const channelReservationId =
          typeof body.channelReservationId === 'string' ? body.channelReservationId : undefined;
        const vccActivationDate =
          typeof body.vccActivationDate === 'string' ? body.vccActivationDate : undefined;
        const vccExpirationDate =
          typeof body.vccExpirationDate === 'string' ? body.vccExpirationDate : undefined;

        let vccMaxChargeableAmount: Money | undefined;
        if (typeof body.vccMaxChargeableAmount === 'string') {
          const curr =
            typeof body.vccCurrency === 'string'
              ? (body.vccCurrency as 'TRY' | 'EUR' | 'USD' | 'GBP')
              : 'EUR';
          vccMaxChargeableAmount = Money.from(body.vccMaxChargeableAmount, curr);
        }

        const record = await vault.tokenizeCardAsync({
          pan,
          expiryMonth,
          expiryYear,
          cvv,
          isVirtualCreditCard,
          channelCode,
          channelReservationId,
          vccActivationDate,
          vccExpirationDate,
          vccMaxChargeableAmount,
        });

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            token: record.token,
            maskedPan: record.maskedPan,
            cardBrand: record.cardBrand,
            expiryMonth: record.expiryMonth,
            expiryYear: record.expiryYear,
            isVirtualCreditCard: record.isVirtualCreditCard,
            cvvStripped: record.cvvStripped,
            envelope: record.envelope,
            createdAtUtc: record.createdAtUtc,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/authorize-and-charge') {
        if (!isPciServiceTokenAuthorized(req, serviceAuthToken)) {
          res.writeHead(401);
          res.end(JSON.stringify({ ok: false, error: 'UNAUTHORIZED_PCI_SERVICE_TOKEN' }));
          return;
        }
        const body = await readVaultJsonBody(req);
        const token = typeof body.token === 'string' ? body.token : '';
        const currentDateIso =
          typeof body.currentDateIso === 'string' ? body.currentDateIso : undefined;
        const merchantTransactionRef =
          typeof body.merchantTransactionRef === 'string' ? body.merchantTransactionRef : undefined;

        let amount: Money | undefined;
        if (typeof body.amount === 'string') {
          const curr =
            typeof body.currency === 'string'
              ? (body.currency as 'TRY' | 'EUR' | 'USD' | 'GBP')
              : 'EUR';
          amount = Money.from(body.amount, curr);
        }

        const chargeOut = await vault.authorizeAndChargeInVault({
          token,
          amount,
          currentDateIso,
          merchantTransactionRef,
        });

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: chargeOut.success,
            token: chargeOut.token,
            maskedPan: chargeOut.maskedPan,
            cardBrand: chargeOut.cardBrand,
            expiryMonth: chargeOut.expiryMonth,
            expiryYear: chargeOut.expiryYear,
            isVirtualCreditCard: chargeOut.isVirtualCreditCard,
            vposAuthCode: chargeOut.vposAuthCode,
            ...(chargeOut.rrn ? { rrn: chargeOut.rrn } : {}),
            ...(chargeOut.vccChargeResult
              ? { vccChargeResult: formatVccChargeResult(chargeOut.vccChargeResult) }
              : {}),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/detokenize') {
        if (!isPciServiceTokenAuthorized(req, serviceAuthToken)) {
          res.writeHead(401);
          res.end(JSON.stringify({ ok: false, error: 'UNAUTHORIZED_PCI_SERVICE_TOKEN' }));
          return;
        }
        const body = await readVaultJsonBody(req);
        const token = typeof body.token === 'string' ? body.token : '';
        const currentDateIso =
          typeof body.currentDateIso === 'string' ? body.currentDateIso : undefined;
        const merchantTransactionRef =
          typeof body.merchantTransactionRef === 'string' ? body.merchantTransactionRef : undefined;

        let amount: Money | undefined;
        if (typeof body.amount === 'string') {
          const curr =
            typeof body.currency === 'string'
              ? (body.currency as 'TRY' | 'EUR' | 'USD' | 'GBP')
              : 'EUR';
          amount = Money.from(body.amount, curr);
        }

        const detok = vault.detokenizeForAuthorizedCharge({
          token,
          amount,
          currentDateIso,
          merchantTransactionRef,
        });

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            token,
            pan: detok.pan,
            maskedPan: detok.record.maskedPan,
            cardBrand: detok.cardBrand,
            expiryMonth: detok.expiryMonth,
            expiryYear: detok.expiryYear,
            isVirtualCreditCard: detok.isVirtualCreditCard,
            ...(detok.vccChargeResult
              ? { vccChargeResult: formatVccChargeResult(detok.vccChargeResult) }
              : {}),
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/audit-expiring-vccs') {
        const body = await readVaultJsonBody(req);
        const referenceDateIso =
          typeof body.referenceDateIso === 'string'
            ? body.referenceDateIso.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
        const thresholdDays =
          typeof body.thresholdDays === 'number' || typeof body.thresholdDays === 'string'
            ? Number(body.thresholdDays)
            : 3;

        const alerts = new VccRulesEngine(vault)
          .auditExpiringVccs(referenceDateIso, thresholdDays)
          .map((a) => ({
            ...a,
            remainingChargeableAmountFormatted: a.remainingChargeableAmount.format(),
          }));

        res.writeHead(200);
        res.end(
          JSON.stringify({
            ok: true,
            success: true,
            referenceDateIso,
            thresholdDays,
            alertCount: alerts.length,
            alerts,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/purge-expired') {
        const body = await readVaultJsonBody(req);
        const referenceDateIso =
          typeof body.referenceDateIso === 'string'
            ? body.referenceDateIso
            : new Date().toISOString().slice(0, 10);
        const purged = await vault.purgeExpiredTokensAsync(referenceDateIso);

        res.writeHead(200);
        res.end(
          JSON.stringify({
            success: true,
            purgedCount: purged.purgedCount,
            purgedTokens: purged.purgedTokens,
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err) {
      if (err instanceof VposAcquirerNotConfiguredError) {
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, success: false, error: err.code, message: err.message }));
        return;
      }
      if (err instanceof VposDeclinedError) {
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, success: false, error: err.code, message: err.message }));
        return;
      }
      if (err instanceof VccChargingBlockedError || err instanceof VccLimitExceededError) {
        res.writeHead(422);
        res.end(JSON.stringify({ ok: false, success: false, error: err.name, message: err.message }));
        return;
      }
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) }));
    }
  };

  const server: http.Server | https.Server = normalizedOptions.tls
    ? https.createServer(
        {
          key: normalizedOptions.tls.key,
          cert: normalizedOptions.tls.cert,
          ...(normalizedOptions.tls.ca ? { ca: normalizedOptions.tls.ca } : {}),
          requestCert: normalizedOptions.tls.requestCert ?? Boolean(normalizedOptions.tls.ca),
          rejectUnauthorized:
            normalizedOptions.tls.rejectUnauthorized ?? Boolean(normalizedOptions.tls.ca),
        },
        requestListener,
      )
    : http.createServer(requestListener);

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr !== null ? addr.port : requestedPort;
  const scheme = normalizedOptions.tls ? 'https' : 'http';
  const url = `${scheme}://${host}:${port}`;

  return {
    server,
    port,
    url,
    vault,
    stop: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
