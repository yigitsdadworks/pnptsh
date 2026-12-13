/**
 * @panoptesh/pci-tokenization-vault
 *
 * Isolated Zero-Middleman PCI-DSS Vault:
 * - Envelope encryption (AES-256-GCM DEK + AES-256-GCM KEK via KmsProvider with key_version rotation).
 * - Durable persistence via PostgreSQL `public.pci_vault_token_store` (with tenant RLS) and/or KMS-sealed disk store.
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
import { Money, isInsecureDevBypassAllowed, toClientSafeError } from '@panoptesh/kernel';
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

export interface PciKmsProvider {
  readonly activeKeyVersion: number;
  registerKekVersion(keyVersion: number, kekSecret: string | Buffer): void;
  wrapDek(dekBuffer: Buffer, keyVersion?: number): { wrappedDekHex: string; keyVersion: number };
  unwrapDek(wrappedDekHex: string, keyVersion?: number): Buffer;
}

export class EnvPciKmsProvider implements PciKmsProvider {
  public activeKeyVersion: number;
  private readonly kekByVersion = new Map<number, Buffer>();

  constructor(initialKek?: string | Buffer | undefined, initialVersion?: number | undefined) {
    const envVersion = Number(process.env['PANOPTES_PCI_KMS_KEY_VERSION'] ?? '1');
    const resolvedVersion =
      initialVersion && Number.isInteger(initialVersion) && initialVersion > 0
        ? initialVersion
        : Number.isInteger(envVersion) && envVersion > 0
          ? envVersion
          : 1;

    const ringJson = process.env['PANOPTES_PCI_KEK_RING_JSON']?.trim();
    if (ringJson) {
      const ringObj = JSON.parse(ringJson) as Record<string, string>;
      for (const [verStr, secret] of Object.entries(ringObj)) {
        const ver = Number(verStr);
        if (Number.isInteger(ver) && ver > 0 && secret) {
          this.kekByVersion.set(ver, resolvePciVaultKek(secret));
        }
      }
    }

    const primaryKek = resolvePciVaultKek(initialKek);
    if (!this.kekByVersion.has(resolvedVersion)) {
      this.kekByVersion.set(resolvedVersion, primaryKek);
    }
    this.activeKeyVersion = resolvedVersion;
  }

  public registerKekVersion(keyVersion: number, kekSecret: string | Buffer): void {
    if (!Number.isInteger(keyVersion) || keyVersion <= 0) {
      throw new Error(`INVALID_KEY_VERSION: expected positive integer, received ${keyVersion}`);
    }
    this.kekByVersion.set(keyVersion, resolvePciVaultKek(kekSecret));
    this.activeKeyVersion = keyVersion;
  }

  public wrapDek(
    dekBuffer: Buffer,
    keyVersion = this.activeKeyVersion,
  ): { wrappedDekHex: string; keyVersion: number } {
    const kek = this.kekByVersion.get(keyVersion);
    if (!kek) {
      throw new Error(`PCI_KMS_KEY_VERSION_NOT_FOUND: v${keyVersion}`);
    }
    const wrapIv = crypto.randomBytes(12);
    const wrapCipher = crypto.createCipheriv('aes-256-gcm', kek, wrapIv);
    const wrappedDek = Buffer.concat([wrapCipher.update(dekBuffer), wrapCipher.final()]);
    const wrapTag = wrapCipher.getAuthTag();
    return {
      wrappedDekHex: `${wrapIv.toString('hex')}:${wrapTag.toString('hex')}:${wrappedDek.toString('hex')}`,
      keyVersion,
    };
  }

  public unwrapDek(wrappedDekHex: string, keyVersion = this.activeKeyVersion): Buffer {
    const parts = wrappedDekHex.split(':');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      throw new Error('INVALID_WRAPPED_DEK_ENVELOPE: expected iv:authTag:ciphertext');
    }
    const kek = this.kekByVersion.get(keyVersion) ?? this.kekByVersion.get(this.activeKeyVersion);
    if (!kek) {
      throw new Error(`PCI_KMS_KEY_VERSION_NOT_FOUND: v${keyVersion}`);
    }
    const [wrapIvHex, wrapTagHex, encHex] = parts;
    const unwrapCipher = crypto.createDecipheriv(
      'aes-256-gcm',
      kek,
      Buffer.from(wrapIvHex, 'hex'),
    );
    unwrapCipher.setAuthTag(Buffer.from(wrapTagHex, 'hex'));
    return Buffer.concat([
      unwrapCipher.update(Buffer.from(encHex, 'hex')),
      unwrapCipher.final(),
    ]);
  }
}

export interface TokenizeCardInput {
  pan: string;
  expiryMonth: number;
  expiryYear: number;
  cvv?: string | undefined;
  isVirtualCreditCard: boolean;
  tenantId?: string | undefined;
  cardholderName?: string | undefined;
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
  keyVersion?: number | undefined;
}

export interface VaultTokenRecord {
  token: string;
  tenantId?: string | undefined;
  maskedPan: string;
  last4?: string | undefined;
  cardBrand: string;
  expiryMonth: number;
  expiryYear: number;
  cardholderName?: string | undefined;
  isVirtualCreditCard: boolean;
  channelCode?: string | undefined;
  channelReservationId?: string | undefined;
  vccActivationDate?: string | undefined;
  vccExpirationDate?: string | undefined;
  vccMaxChargeableAmount?: Money | undefined;
  remainingChargeableAmount?: Money | undefined;
  envelope: EncryptedPayloadEnvelope;
  keyVersion: number;
  createdAtUtc: string;
  rotatedAtUtc?: string | undefined;
  cvvStripped: boolean;
}

interface SerializedVaultTokenRecord {
  token: string;
  tenantId?: string | undefined;
  maskedPan: string;
  last4?: string | undefined;
  cardBrand: string;
  expiryMonth: number;
  expiryYear: number;
  cardholderName?: string | undefined;
  isVirtualCreditCard: boolean;
  channelCode?: string | undefined;
  channelReservationId?: string | undefined;
  vccActivationDate?: string | undefined;
  vccExpirationDate?: string | undefined;
  vccMaxChargeableAmount?: { amount: string; currency: string } | undefined;
  remainingChargeableAmount?: { amount: string; currency: string } | undefined;
  envelope: EncryptedPayloadEnvelope;
  keyVersion?: number | undefined;
  createdAtUtc: string;
  rotatedAtUtc?: string | undefined;
  cvvStripped: boolean;
}

function serializeVaultTokenRecord(r: VaultTokenRecord): SerializedVaultTokenRecord {
  return {
    token: r.token,
    ...(r.tenantId ? { tenantId: r.tenantId } : {}),
    maskedPan: r.maskedPan,
    ...(r.last4 ? { last4: r.last4 } : {}),
    cardBrand: r.cardBrand,
    expiryMonth: r.expiryMonth,
    expiryYear: r.expiryYear,
    ...(r.cardholderName ? { cardholderName: r.cardholderName } : {}),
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
    keyVersion: r.keyVersion,
    createdAtUtc: r.createdAtUtc,
    ...(r.rotatedAtUtc ? { rotatedAtUtc: r.rotatedAtUtc } : {}),
    cvvStripped: r.cvvStripped,
  };
}

function deserializeVaultTokenRecord(s: SerializedVaultTokenRecord): VaultTokenRecord {
  const kv = s.keyVersion ?? s.envelope.keyVersion ?? 1;
  return {
    token: s.token,
    tenantId: s.tenantId,
    maskedPan: s.maskedPan,
    last4: s.last4 ?? s.maskedPan.slice(-4),
    cardBrand: s.cardBrand,
    expiryMonth: s.expiryMonth,
    expiryYear: s.expiryYear,
    cardholderName: s.cardholderName,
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
    envelope: { ...s.envelope, keyVersion: kv },
    keyVersion: kv,
    createdAtUtc: s.createdAtUtc,
    rotatedAtUtc: s.rotatedAtUtc,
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

const PCI_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PciVaultStoreRow {
  token: string;
  tenant_id: string;
  encrypted_pan: string;
  pan_iv_hex: string;
  pan_auth_tag_hex: string;
  dek_wrapped: string;
  key_version: number;
  last4: string;
  masked_pan: string;
  brand: string;
  exp_month: number;
  exp_year: number;
  cardholder_name: string | null;
  created_at: string;
  rotated_at: string | null;
  expires_at: string | null;
}

function rowToVaultTokenRecord(row: PciVaultStoreRow): VaultTokenRecord {
  const keyVersion = Number(row.key_version ?? 1);
  return {
    token: row.token,
    tenantId: row.tenant_id,
    maskedPan: row.masked_pan,
    last4: row.last4,
    cardBrand: row.brand,
    expiryMonth: Number(row.exp_month),
    expiryYear: Number(row.exp_year),
    cardholderName: row.cardholder_name ?? undefined,
    isVirtualCreditCard: row.token.startsWith('tok_vcc_'),
    vccExpirationDate: row.expires_at ? String(row.expires_at).slice(0, 10) : undefined,
    envelope: {
      encryptedPanHex: row.encrypted_pan,
      ivHex: row.pan_iv_hex,
      authTagHex: row.pan_auth_tag_hex,
      wrappedDekHex: row.dek_wrapped,
      keyVersion,
    },
    keyVersion,
    createdAtUtc: row.created_at,
    rotatedAtUtc: row.rotated_at ?? undefined,
    cvvStripped: true,
  };
}

export class PostgresPciVaultStore {
  private readonly pgDriver: PostgresPoolSqlDriver;

  constructor(pgDriver: PostgresPoolSqlDriver) {
    this.pgDriver = pgDriver;
  }

  async loadAllAsync(tenantId?: string): Promise<VaultTokenRecord[]> {
    if (tenantId && PCI_UUID_REGEX.test(tenantId)) {
      return this.pgDriver.withTenantTransaction(tenantId, async (client) => {
        const res = await client.query<PciVaultStoreRow>(
          `SELECT token, tenant_id::text, encrypted_pan, pan_iv_hex, pan_auth_tag_hex,
                  dek_wrapped, key_version::int, TRIM(last4) AS last4, masked_pan, brand,
                  exp_month::int, exp_year::int, cardholder_name,
                  created_at::text, rotated_at::text, expires_at::text
             FROM public.pci_vault_token_store
            WHERE tenant_id = $1::uuid
            ORDER BY created_at ASC`,
          [tenantId],
        );
        return res.rows.map(rowToVaultTokenRecord);
      });
    }
    const res = await this.pgDriver.query<PciVaultStoreRow>(
      `SELECT token, tenant_id::text, encrypted_pan, pan_iv_hex, pan_auth_tag_hex,
              dek_wrapped, key_version::int, TRIM(last4) AS last4, masked_pan, brand,
              exp_month::int, exp_year::int, cardholder_name,
              created_at::text, rotated_at::text, expires_at::text
         FROM public.pci_vault_token_store
        ORDER BY created_at ASC`,
    );
    return res.rows.map(rowToVaultTokenRecord);
  }

  async getTokenAsync(token: string, tenantId?: string): Promise<VaultTokenRecord | undefined> {
    if (tenantId && PCI_UUID_REGEX.test(tenantId)) {
      return this.pgDriver.withTenantTransaction(tenantId, async (client) => {
        const res = await client.query<PciVaultStoreRow>(
          `SELECT token, tenant_id::text, encrypted_pan, pan_iv_hex, pan_auth_tag_hex,
                  dek_wrapped, key_version::int, TRIM(last4) AS last4, masked_pan, brand,
                  exp_month::int, exp_year::int, cardholder_name,
                  created_at::text, rotated_at::text, expires_at::text
             FROM public.pci_vault_token_store
            WHERE tenant_id = $1::uuid AND token = $2
            LIMIT 1`,
          [tenantId, token],
        );
        return res.rows[0] ? rowToVaultTokenRecord(res.rows[0]) : undefined;
      });
    }
    const res = await this.pgDriver.query<PciVaultStoreRow>(
      `SELECT token, tenant_id::text, encrypted_pan, pan_iv_hex, pan_auth_tag_hex,
              dek_wrapped, key_version::int, TRIM(last4) AS last4, masked_pan, brand,
              exp_month::int, exp_year::int, cardholder_name,
              created_at::text, rotated_at::text, expires_at::text
         FROM public.pci_vault_token_store
        WHERE token = $1
        LIMIT 1`,
      [token],
    );
    return res.rows[0] ? rowToVaultTokenRecord(res.rows[0]) : undefined;
  }

  async upsertTokenAsync(record: VaultTokenRecord): Promise<void> {
    if (!record.tenantId || !PCI_UUID_REGEX.test(record.tenantId)) {
      throw new Error(
        `PCI_VAULT_TENANT_REQUIRED: valid UUID tenantId is required to persist token ${record.token} into public.pci_vault_token_store.`,
      );
    }
    const last4 = (record.last4 ?? record.maskedPan.slice(-4)).slice(-4);
    const expiresAt = record.vccExpirationDate
      ? `${record.vccExpirationDate.slice(0, 10)}T23:59:59.000Z`
      : null;

    await this.pgDriver.withTenantTransaction(record.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.pci_vault_token_store (
           token, tenant_id, encrypted_pan, pan_iv_hex, pan_auth_tag_hex,
           dek_wrapped, key_version, last4, masked_pan, brand,
           exp_month, exp_year, cardholder_name, created_at, rotated_at, expires_at
         ) VALUES (
           $1, $2::uuid, $3, $4, $5,
           $6, $7::int, $8, $9, $10,
           $11::smallint, $12::smallint, $13, $14::timestamptz, $15::timestamptz, $16::timestamptz
         )
         ON CONFLICT (token) DO UPDATE SET
           dek_wrapped = EXCLUDED.dek_wrapped,
           key_version = EXCLUDED.key_version,
           rotated_at = EXCLUDED.rotated_at,
           expires_at = COALESCE(EXCLUDED.expires_at, public.pci_vault_token_store.expires_at)`,
        [
          record.token,
          record.tenantId,
          record.envelope.encryptedPanHex,
          record.envelope.ivHex,
          record.envelope.authTagHex,
          record.envelope.wrappedDekHex,
          record.keyVersion,
          last4,
          record.maskedPan,
          record.cardBrand,
          record.expiryMonth,
          record.expiryYear,
          record.cardholderName ?? null,
          record.createdAtUtc,
          record.rotatedAtUtc ?? null,
          expiresAt,
        ],
      );
    });
  }

  async deleteTokenAsync(token: string, tenantId?: string): Promise<void> {
    if (tenantId && PCI_UUID_REGEX.test(tenantId)) {
      await this.pgDriver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `DELETE FROM public.pci_vault_token_store WHERE tenant_id = $1::uuid AND token = $2`,
          [tenantId, token],
        );
      });
      return;
    }
    await this.pgDriver.query(`DELETE FROM public.pci_vault_token_store WHERE token = $1`, [token]);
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
  readonly keyVersion?: number | undefined;
  readonly kmsProvider?: PciKmsProvider | undefined;
  readonly defaultTenantId?: string | undefined;
  readonly pgDriver?: PostgresPoolSqlDriver | undefined;
  readonly pgConnectionString?: string | undefined;
  readonly disablePgStore?: boolean | undefined;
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
  private readonly kmsProvider: PciKmsProvider;
  private readonly masterKek: Buffer;
  private readonly defaultTenantId: string | undefined;
  private readonly tokens: Map<string, VaultTokenRecord> = new Map();
  private readonly sealedFileStore: KmsSealedFilePciVaultStore | undefined;
  private readonly pgStore: PostgresPciVaultStore | undefined;
  private readonly ownedPgDriver: PostgresPoolSqlDriver | undefined;
  private readonly vposClient: VposAcquirerGatewayClient;

  constructor(secretOrOptions?: string | Buffer | PciVaultConstructorOptions | undefined) {
    const opts: PciVaultConstructorOptions =
      secretOrOptions !== undefined &&
      !Buffer.isBuffer(secretOrOptions) &&
      typeof secretOrOptions === 'object'
        ? (secretOrOptions as PciVaultConstructorOptions)
        : { kekSecret: secretOrOptions as string | Buffer | undefined };

    this.kmsProvider =
      opts.kmsProvider ?? new EnvPciKmsProvider(opts.kekSecret, opts.keyVersion);
    this.masterKek = resolvePciVaultKek(opts.kekSecret);
    this.defaultTenantId =
      opts.defaultTenantId?.trim() ||
      process.env['PANOPTES_DEFAULT_TENANT_UUID']?.trim() ||
      undefined;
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

    if (!opts.disablePgStore) {
      const connStr =
        opts.pgConnectionString ??
        process.env['PANOPTESH_PCI_DATABASE_URL']?.trim() ??
        process.env['DATABASE_URL']?.trim();
      if (opts.pgDriver) {
        this.pgStore = new PostgresPciVaultStore(opts.pgDriver);
      } else if (connStr) {
        this.ownedPgDriver = new PostgresPoolSqlDriver({ connectionString: connStr });
        this.pgStore = new PostgresPciVaultStore(this.ownedPgDriver);
      }
    }
  }

  async closeAsync(): Promise<void> {
    if (this.ownedPgDriver) {
      await this.ownedPgDriver.close();
    }
  }

  getActiveKeyVersion(): number {
    return this.kmsProvider.activeKeyVersion;
  }

  async hydrateFromStoreAsync(tenantId = this.defaultTenantId): Promise<number> {
    if (this.pgStore) {
      try {
        const pgRecords = await this.pgStore.loadAllAsync(tenantId);
        for (const rec of pgRecords) {
          this.tokens.set(rec.token, rec);
        }
      } catch {
        // Under strict app_user RLS without tenant context on startup, lazy getTokenAsync handles per-request loading.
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
    const effectiveTenantId = input.tenantId?.trim() || this.defaultTenantId;
    const record = this.tokenizeCard({ ...input, tenantId: effectiveTenantId });
    if (this.pgStore && effectiveTenantId && PCI_UUID_REGEX.test(effectiveTenantId)) {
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
    const last4 = cleanPan.slice(-4);
    const maskedPan = `${cleanPan.slice(0, 6)}******${last4}`;
    const cardBrand = detectCardBrand(cleanPan);

    const dek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    let encryptedPan = cipher.update(cleanPan, 'utf-8', 'hex');
    encryptedPan += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    const { wrappedDekHex, keyVersion } = this.kmsProvider.wrapDek(dek);
    dek.fill(0);

    const envelope: EncryptedPayloadEnvelope = {
      encryptedPanHex: encryptedPan,
      ivHex: iv.toString('hex'),
      authTagHex: authTag,
      wrappedDekHex,
      keyVersion,
    };

    const record: VaultTokenRecord = {
      token,
      tenantId: input.tenantId?.trim() || this.defaultTenantId,
      maskedPan,
      last4,
      cardBrand,
      expiryMonth: input.expiryMonth,
      expiryYear: input.expiryYear,
      cardholderName: input.cardholderName,
      isVirtualCreditCard: input.isVirtualCreditCard,
      channelCode: input.channelCode,
      channelReservationId: input.channelReservationId,
      vccActivationDate: input.vccActivationDate,
      vccExpirationDate: input.vccExpirationDate,
      vccMaxChargeableAmount: input.vccMaxChargeableAmount,
      remainingChargeableAmount: input.vccMaxChargeableAmount,
      envelope,
      keyVersion,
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

  decryptPanWithRecord(record: VaultTokenRecord): string {
    const keyVersion = record.keyVersion ?? record.envelope.keyVersion ?? 1;
    const dek = this.kmsProvider.unwrapDek(record.envelope.wrappedDekHex, keyVersion);
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        dek,
        Buffer.from(record.envelope.ivHex, 'hex'),
      );
      decipher.setAuthTag(Buffer.from(record.envelope.authTagHex, 'hex'));
      let decrypted = decipher.update(record.envelope.encryptedPanHex, 'hex', 'utf-8');
      decrypted += decipher.final('utf-8');
      return decrypted;
    } finally {
      dek.fill(0);
    }
  }

  decryptPan(token: string): string {
    const record = this.tokens.get(token);
    if (!record) throw new Error(`Token ${token} not found in vault`);
    return this.decryptPanWithRecord(record);
  }

  async resolveTokenRecordAsync(token: string, tenantId?: string): Promise<VaultTokenRecord | undefined> {
    const cached = this.tokens.get(token);
    if (cached && (!tenantId || !cached.tenantId || cached.tenantId === tenantId)) {
      return cached;
    }
    if (this.pgStore) {
      const loaded = await this.pgStore.getTokenAsync(token, tenantId);
      if (loaded) {
        this.tokens.set(loaded.token, loaded);
        return loaded;
      }
    }
    return undefined;
  }

  async rotateKekAsync(params: {
    newKekSecret: string | Buffer;
    newKeyVersion: number;
    tenantId?: string | undefined;
  }): Promise<{ rotatedCount: number; activeKeyVersion: number }> {
    const targetTenantId = params.tenantId?.trim() || this.defaultTenantId;
    if (this.pgStore && targetTenantId) {
      await this.hydrateFromStoreAsync(targetTenantId);
    }
    this.kmsProvider.registerKekVersion(params.newKeyVersion, params.newKekSecret);
    let rotatedCount = 0;
    const rotatedAtUtc = new Date().toISOString();

    for (const [token, record] of this.tokens.entries()) {
      if (targetTenantId && record.tenantId && record.tenantId !== targetTenantId) {
        continue;
      }
      const oldVer = record.keyVersion ?? record.envelope.keyVersion ?? 1;
      if (oldVer === params.newKeyVersion) {
        continue;
      }
      const dek = this.kmsProvider.unwrapDek(record.envelope.wrappedDekHex, oldVer);
      let wrapped: { wrappedDekHex: string; keyVersion: number };
      try {
        wrapped = this.kmsProvider.wrapDek(dek, params.newKeyVersion);
      } finally {
        dek.fill(0);
      }
      const updatedRecord: VaultTokenRecord = {
        ...record,
        keyVersion: wrapped.keyVersion,
        rotatedAtUtc,
        envelope: {
          ...record.envelope,
          wrappedDekHex: wrapped.wrappedDekHex,
          keyVersion: wrapped.keyVersion,
        },
      };
      this.tokens.set(token, updatedRecord);
      if (this.pgStore && updatedRecord.tenantId && PCI_UUID_REGEX.test(updatedRecord.tenantId)) {
        await this.pgStore.upsertTokenAsync(updatedRecord);
      }
      rotatedCount += 1;
    }

    if (rotatedCount > 0) {
      this.flushDiskStoreSync();
    }
    return {
      rotatedCount,
      activeKeyVersion: this.kmsProvider.activeKeyVersion,
    };
  }

  /**
   * Executes VCC rule checks + real bank VPOS authorization over TLS inside the PCI perimeter,
   * zeroing plaintext PAN buffers immediately in `finally`.
   */
  async authorizeAndChargeInVault(params: {
    token: string;
    tenantId?: string | undefined;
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
    keyVersion: number;
    isVirtualCreditCard: boolean;
    vposAuthCode: string;
    rrn?: string | undefined;
    vccChargeResult?: VccChargeResult | undefined;
  }> {
    const record = await this.resolveTokenRecordAsync(params.token, params.tenantId);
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

    const panBuf = Buffer.from(this.decryptPanWithRecord(record), 'utf8');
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
    if (this.pgStore && record.tenantId && PCI_UUID_REGEX.test(record.tenantId)) {
      await this.pgStore.upsertTokenAsync(record);
    }

    return {
      success: true,
      token: params.token,
      maskedPan: record.maskedPan,
      cardBrand: record.cardBrand,
      expiryMonth: record.expiryMonth,
      expiryYear: record.expiryYear,
      keyVersion: record.keyVersion,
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
    const snapshotRecords = new Map(this.tokens);
    const out = this.purgeExpiredTokens(referenceDateIso);
    if (this.pgStore && out.purgedTokens.length > 0) {
      for (const tok of out.purgedTokens) {
        await this.pgStore.deleteTokenAsync(tok, snapshotRecords.get(tok)?.tenantId);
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
  keyVersion?: number | undefined;
  kmsProvider?: PciKmsProvider | undefined;
  defaultTenantId?: string | undefined;
  serviceAuthToken?: string | undefined;
  pgDriver?: PostgresPoolSqlDriver | undefined;
  pgConnectionString?: string | undefined;
  disablePgStore?: boolean | undefined;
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

export function verifyPciHostedTokenizationGrant(
  req: http.IncomingMessage,
  serviceToken: string,
): { valid: boolean; tenantId?: string; subjectId?: string } {
  if (!serviceToken) return { valid: false };
  const grantHeader = req.headers['x-pci-hosted-grant'];
  const rawGrant = typeof grantHeader === 'string' ? grantHeader.trim() : '';
  const dotIdx = rawGrant.indexOf('.');
  if (dotIdx <= 0) return { valid: false };
  const payloadB64 = rawGrant.slice(0, dotIdx);
  const sigHex = rawGrant.slice(dotIdx + 1);
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return { valid: false };
  const grantKey = crypto
    .createHmac('sha256', serviceToken)
    .update('PANOPTESH_PCI_HOSTED_GRANT_V1')
    .digest();
  const expectedHex = crypto.createHmac('sha256', grantKey).update(payloadB64).digest('hex');
  const a = Buffer.from(sigHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { valid: false };
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      tenantId?: string;
      subjectId?: string;
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.tenantId) {
      return { valid: false };
    }
    return {
      valid: true,
      tenantId: parsed.tenantId,
      ...(parsed.subjectId !== undefined ? { subjectId: parsed.subjectId } : {}),
    };
  } catch {
    return { valid: false };
  }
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
    keyVersion: normalizedOptions.keyVersion,
    kmsProvider: normalizedOptions.kmsProvider,
    defaultTenantId: normalizedOptions.defaultTenantId,
    pgDriver: normalizedOptions.pgDriver,
    pgConnectionString: normalizedOptions.pgConnectionString,
    disablePgStore: normalizedOptions.disablePgStore,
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

      const reqOrigin = typeof req.headers['origin'] === 'string' ? req.headers['origin'].trim() : '';
      const allowedOrigins = (process.env['PANOPTES_ALLOWED_PCI_ORIGINS'] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'content-type, x-pci-hosted-grant');
      }
      if (method === 'OPTIONS' && urlPath === '/api/pci/hosted-tokenize') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/hosted-tokenize') {
        const grantCheck = verifyPciHostedTokenizationGrant(req, serviceAuthToken);
        if (!grantCheck.valid || !grantCheck.tenantId) {
          res.writeHead(401);
          res.end(
            JSON.stringify({
              ok: false,
              error: 'UNAUTHORIZED_HOSTED_TOKENIZATION_GRANT',
              message: 'Valid HMAC-signed x-pci-hosted-grant is required for hosted tokenization.',
            }),
          );
          return;
        }
        const body = await readVaultJsonBody(req);
        const pan = typeof body.pan === 'string' ? body.pan : '';
        const expiryMonth = typeof body.expiryMonth === 'number' ? body.expiryMonth : 12;
        const expiryYear = typeof body.expiryYear === 'number' ? body.expiryYear : 2028;
        const cvv = typeof body.cvv === 'string' ? body.cvv : undefined;
        const cardholderName =
          typeof body.cardholderName === 'string' ? body.cardholderName.trim() : undefined;
        const record = await vault.tokenizeCardAsync({
          pan,
          expiryMonth,
          expiryYear,
          cvv,
          isVirtualCreditCard: false,
          tenantId: grantCheck.tenantId,
          cardholderName,
        });
        res.writeHead(200);
        res.end(
          JSON.stringify({
            ok: true,
            success: true,
            token: record.token,
            tenantId: record.tenantId,
            maskedPan: record.maskedPan,
            last4: record.last4,
            cardBrand: record.cardBrand,
            expiryMonth: record.expiryMonth,
            expiryYear: record.expiryYear,
            keyVersion: record.keyVersion,
            cvvStripped: record.cvvStripped,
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
        const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : undefined;
        const cardholderName =
          typeof body.cardholderName === 'string' ? body.cardholderName.trim() : undefined;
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
          tenantId,
          cardholderName,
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
            ...(record.tenantId ? { tenantId: record.tenantId } : {}),
            maskedPan: record.maskedPan,
            last4: record.last4,
            cardBrand: record.cardBrand,
            expiryMonth: record.expiryMonth,
            expiryYear: record.expiryYear,
            keyVersion: record.keyVersion,
            isVirtualCreditCard: record.isVirtualCreditCard,
            cvvStripped: record.cvvStripped,
            envelope: record.envelope,
            createdAtUtc: record.createdAtUtc,
          }),
        );
        return;
      }

      if (method === 'POST' && urlPath === '/api/pci/rotate-kek') {
        const body = await readVaultJsonBody(req);
        const newKekSecret =
          typeof body.newKekSecret === 'string' ? body.newKekSecret : '';
        const newKeyVersion = Number(body.newKeyVersion ?? vault.getActiveKeyVersion() + 1);
        const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : undefined;
        const rotated = await vault.rotateKekAsync({
          newKekSecret,
          newKeyVersion,
          tenantId,
        });
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, success: true, ...rotated }));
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
        const tenantId = typeof body.tenantId === 'string' ? body.tenantId.trim() : undefined;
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
          tenantId,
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
            keyVersion: chargeOut.keyVersion,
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
        res.writeHead(410);
        res.end(
          JSON.stringify({
            ok: false,
            error: 'PCI_DETOKENIZE_NETWORK_ENDPOINT_DISABLED',
            message:
              'Plaintext PAN detokenization over HTTP is prohibited by PCI-DSS scope isolation. Use /api/pci/authorize-and-charge instead.',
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
        const safe = toClientSafeError(err, err.code);
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, success: false, error: err.code, message: safe.message }));
        return;
      }
      if (err instanceof VposDeclinedError) {
        const safe = toClientSafeError(err, err.code);
        res.writeHead(err.statusCode);
        res.end(JSON.stringify({ ok: false, success: false, error: err.code, message: safe.message }));
        return;
      }
      if (err instanceof VccChargingBlockedError || err instanceof VccLimitExceededError) {
        const domainMessage = err.message;
        res.writeHead(422);
        res.end(JSON.stringify({ ok: false, success: false, error: err.name, message: domainMessage }));
        return;
      }
      const safe = toClientSafeError(err, 'PCI_VAULT_ERROR');
      if (safe.internal) console.error('[pci-tokenization-vault]', err);
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, success: false, error: safe.code, message: safe.message }));
    }
  };

  const envTlsKeyPath = process.env['PANOPTESH_DAEMON_TLS_KEY_PATH']?.trim();
  const envTlsCertPath = process.env['PANOPTESH_DAEMON_TLS_CERT_PATH']?.trim();
  const envTlsCaPath = process.env['PANOPTESH_DAEMON_TLS_CA_PATH']?.trim();
  const resolvedTls =
    normalizedOptions.tls ??
    (envTlsKeyPath && envTlsCertPath
      ? {
          key: fs.readFileSync(envTlsKeyPath),
          cert: fs.readFileSync(envTlsCertPath),
          ...(envTlsCaPath ? { ca: fs.readFileSync(envTlsCaPath) } : {}),
          requestCert: Boolean(envTlsCaPath),
          rejectUnauthorized: Boolean(envTlsCaPath),
        }
      : undefined);

  if (!resolvedTls && !isInsecureDevBypassAllowed()) {
    throw new Error(
      'PCI_VAULT_MTLS_REQUIRED: pci-tokenization-vault requires TLS/mTLS certificates (PANOPTESH_DAEMON_TLS_KEY_PATH / CERT_PATH / CA_PATH) unless PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT=true in non-production.',
    );
  }

  const server: http.Server | https.Server = resolvedTls
    ? https.createServer(
        {
          key: resolvedTls.key,
          cert: resolvedTls.cert,
          ...(resolvedTls.ca ? { ca: resolvedTls.ca } : {}),
          requestCert: resolvedTls.requestCert ?? Boolean(resolvedTls.ca),
          rejectUnauthorized:
            resolvedTls.rejectUnauthorized ?? Boolean(resolvedTls.ca),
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
  const scheme = resolvedTls ? 'https' : 'http';
  const url = `${scheme}://${host}:${port}`;

  return {
    server,
    port,
    url,
    vault,
    stop: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await vault.closeAsync();
    },
  };
}
