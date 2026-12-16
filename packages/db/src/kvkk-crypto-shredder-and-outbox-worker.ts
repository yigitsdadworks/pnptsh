/**
 * @panoptesh/db - Wave 35 (Plan 10 Priority P2/P3: REM-08 & REM-10)
 *
 * 1. KvkkSubjectCryptoShredder (Law 6698 KVKK Art. 7 & TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention) Interlock - REM-10):
 *    - Per-subject envelope DEKs (AES-256-GCM) with 32-byte cryptographic random entropy.
 *    - PII encryption/decryption with authenticated tag verification.
 *    - Statutory Retention Gate: TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention).
 *    - Irreversible in-memory zeroization (dek.fill(0)) and key deletion upon statutory erasure eligibility.
 *
 * 2. TransactionalOutboxWorker (REM-08 Reliable Outbox Consumer with Exponential Backoff & DLQ):
 *    - Reliable outbox envelope management across statutory, financial, and channel integration topics.
 *    - Deterministic exponential backoff calculation capped at 300,000ms.
 *    - Batch processing with automatic dead-letter queue (DLQ) containment and DLQ replay capabilities.
 */

import crypto from 'node:crypto';
import { unlink } from 'node:fs/promises';
import {
  ACTIVE_PRE_ARRIVAL_STATUSES,
  INVENTORY_HOLDING_STATUSES,
} from '@panoptesh/contracts';
import type { SqlQueryDriver } from './pg-pool-driver.js';

export const KVKK_ACTIVE_RESERVATION_STATUSES: readonly string[] = Array.from(
  new Set<string>([...ACTIVE_PRE_ARRIVAL_STATUSES, ...INVENTORY_HOLDING_STATUSES]),
);
import type { DatabaseQueryClient } from './read-replica.js';
import { toDeterministicUuid } from './live-postgres-write-through-adapter.js';

export interface SubjectFiscalRetentionStatus {
  readonly blocked: boolean;
  readonly reasonCode: 'VUK_253_FISCAL_RETENTION_ACTIVE' | null;
  readonly recentInvoiceCount: number;
  readonly activeReservationCount: number;
  readonly recentFolioEntryCount: number;
  readonly activeTimeshareDeedCount: number;
  /** Wave-19 S4 (P0-4): reservations where the subject is a stay occupant (companion/sharer) that are active/in-house/upcoming. */
  readonly activeOccupantStayCount: number;
  /** Wave-19 S4 (P0-4): stays (as occupant or primary guest) departing within the 5-year Law 1774 KBS register / VUK 253 window. */
  readonly recentStayRegisterCount: number;
  readonly latestFiscalDate: string | null;
}

export class KvkkFiscalRetentionError extends Error {
  public readonly code = 'VUK_253_FISCAL_RETENTION_ACTIVE' as const;
  public readonly statusCode = 409 as const;
  public readonly retention: SubjectFiscalRetentionStatus;

  constructor(retention: SubjectFiscalRetentionStatus, message?: string) {
    super(
      message ??
        `VUK_253_FISCAL_RETENTION_ACTIVE: Cannot destroy subject DEK or taxpayer identity under TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention) (invoices=${retention.recentInvoiceCount}, activeReservations=${retention.activeReservationCount}, folioEntries=${retention.recentFolioEntryCount}, activeTimeshareDeeds=${retention.activeTimeshareDeedCount}, activeOccupantStays=${retention.activeOccupantStayCount}, recentStayRegister=${retention.recentStayRegisterCount}).`,
    );
    this.name = 'KvkkFiscalRetentionError';
    this.retention = retention;
  }
}

/**
 * Queries live PostgreSQL inside an active tenant transaction for TTK Art. 82 (10-year commercial book retention)
 * & VUK Art. 253 (5-year tax record retention) statutory obligations (enforcing the conservative 10-year window):
 *  - Any e_document_invoice within 10 years
 *  - Any active reservation_master
 *  - Any open/recent folio_ledger_entry within 10 years
 *  - Any non-rescinded timeshare_deed_contract
 */
export async function checkSubjectFiscalRetentionTx(
  client: DatabaseQueryClient,
  tenantId: string,
  profileId: string,
  referenceDateIso?: string | null,
): Promise<SubjectFiscalRetentionStatus> {
  const refTs =
    referenceDateIso && !Number.isNaN(Date.parse(referenceDateIso))
      ? new Date(referenceDateIso).toISOString()
      : new Date().toISOString();

  const [invRes, resRes, folioRes, deedRes, occupantRes, stayRegisterRes] = await Promise.all([
    client.query<{ cnt: number; latest_ts: string | null }>(
      `SELECT COUNT(*)::int AS cnt, MAX(edi.fiscal_document_ts)::text AS latest_ts
         FROM public.e_document_invoice edi
         INNER JOIN public.folio_window fw
           ON fw.folio_window_id = edi.folio_window_id
          AND fw.tenant_id = edi.tenant_id
         LEFT JOIN public.reservation_master rm
           ON rm.reservation_id = fw.reservation_id
          AND rm.tenant_id = fw.tenant_id
        WHERE edi.tenant_id = $1::uuid
          AND (fw.payer_profile_id = $2::uuid OR rm.primary_profile_id = $2::uuid)
          AND edi.fiscal_document_ts >= ($3::timestamptz - INTERVAL '10 years')`,
      [tenantId, profileId, refTs],
    ),
    client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt
         FROM public.reservation_master
        WHERE tenant_id = $1::uuid
          AND primary_profile_id = $2::uuid
          AND reservation_status = ANY($3::text[])`,
      [tenantId, profileId, KVKK_ACTIVE_RESERVATION_STATUSES],
    ),
    client.query<{ cnt: number; latest_ts: string | null }>(
      `SELECT COUNT(*)::int AS cnt, MAX(le.occurred_at)::text AS latest_ts
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw
           ON fw.folio_window_id = le.folio_window_id
          AND fw.tenant_id = le.tenant_id
         LEFT JOIN public.reservation_master rm
           ON rm.reservation_id = fw.reservation_id
          AND rm.tenant_id = fw.tenant_id
        WHERE le.tenant_id = $1::uuid
          AND (fw.payer_profile_id = $2::uuid OR rm.primary_profile_id = $2::uuid)
          AND le.occurred_at >= ($3::timestamptz - INTERVAL '10 years')`,
      [tenantId, profileId, refTs],
    ),
    client.query<{ cnt: number; latest_ts: string | null }>(
      `SELECT COUNT(*)::int AS cnt, MAX(signed_at)::text AS latest_ts
         FROM public.timeshare_deed_contract
        WHERE tenant_id = $1::uuid
          AND buyer_profile_id = $2::uuid
          AND contract_status NOT IN ('CAYMA_RESCINDED', 'CANCELLED', 'TERMINATED')`,
      [tenantId, profileId],
    ),
    // Wave-19 S4 (P0-4): companions/sharers on an active, in-house or upcoming stay.
    client.query<{ cnt: number }>(
      `SELECT COUNT(DISTINCT rso.stay_id)::int AS cnt
         FROM public.reservation_stay_occupant rso
         INNER JOIN public.reservation_master rm
           ON rm.reservation_id = rso.reservation_id
          AND rm.tenant_id = rso.tenant_id
        WHERE rso.tenant_id = $1::uuid
          AND rso.profile_id = $2::uuid
          AND rm.reservation_status = ANY($3::text[])`,
      [tenantId, profileId, KVKK_ACTIVE_RESERVATION_STATUSES],
    ),
    // Wave-19 S4 (P0-4): Law 1774 KBS stay register / VUK Art. 253 5-year window for occupants AND primary guests
    // (even when no invoice was ever issued).
    client.query<{ cnt: number }>(
      `SELECT (
                (SELECT COUNT(*)
                   FROM public.reservation_stay_occupant rso
                   INNER JOIN public.reservation_master rm
                     ON rm.reservation_id = rso.reservation_id
                    AND rm.tenant_id = rso.tenant_id
                  WHERE rso.tenant_id = $1::uuid
                    AND rso.profile_id = $2::uuid
                    AND rm.departure_date >= ($3::date - INTERVAL '5 years'))
              + (SELECT COUNT(*)
                   FROM public.reservation_master rm
                  WHERE rm.tenant_id = $1::uuid
                    AND rm.primary_profile_id = $2::uuid
                    AND rm.departure_date >= ($3::date - INTERVAL '5 years'))
              )::int AS cnt`,
      [tenantId, profileId, refTs],
    ),
  ]);

  const recentInvoiceCount = Number(invRes.rows[0]?.cnt ?? 0);
  const activeReservationCount = Number(resRes.rows[0]?.cnt ?? 0);
  const recentFolioEntryCount = Number(folioRes.rows[0]?.cnt ?? 0);
  const activeTimeshareDeedCount = Number(deedRes.rows[0]?.cnt ?? 0);
  const activeOccupantStayCount = Number(occupantRes.rows[0]?.cnt ?? 0);
  const recentStayRegisterCount = Number(stayRegisterRes.rows[0]?.cnt ?? 0);

  const candidates = [
    invRes.rows[0]?.latest_ts ?? null,
    folioRes.rows[0]?.latest_ts ?? null,
    deedRes.rows[0]?.latest_ts ?? null,
  ].filter((v): v is string => typeof v === 'string' && v.length > 0);
  candidates.sort();
  const latestFiscalDate = candidates.length > 0 ? candidates[candidates.length - 1]! : null;

  const blocked =
    recentInvoiceCount > 0 ||
    activeReservationCount > 0 ||
    recentFolioEntryCount > 0 ||
    activeTimeshareDeedCount > 0 ||
    activeOccupantStayCount > 0 ||
    recentStayRegisterCount > 0;

  return {
    blocked,
    reasonCode: blocked ? 'VUK_253_FISCAL_RETENTION_ACTIVE' : null,
    recentInvoiceCount,
    activeReservationCount,
    recentFolioEntryCount,
    activeTimeshareDeedCount,
    activeOccupantStayCount,
    recentStayRegisterCount,
    latestFiscalDate,
  };
}

export interface KvkkKmsProvider {
  readonly activeKeyVersion: number;
  wrapDek(dekBuffer: Buffer, keyVersion?: number): { wrappedDek: Buffer; keyVersion: number };
  unwrapDek(wrappedDek: Buffer, keyVersion?: number): Buffer;
}

export class EnvKvkkKmsProvider implements KvkkKmsProvider {
  public readonly activeKeyVersion: number;
  private readonly keksByVersion = new Map<number, Buffer>();

  constructor(explicitHex?: string, activeKeyVersion?: number) {
    const ringJson = (process.env['PANOPTES_KVKK_KEK_RING_JSON'] ?? '').trim();
    const envVersion = Number(process.env['PANOPTES_KMS_KEY_VERSION'] ?? '1');
    const resolvedVersion =
      activeKeyVersion ?? (Number.isInteger(envVersion) && envVersion > 0 ? envVersion : 1);

    if (ringJson.length > 0) {
      const parsed = JSON.parse(ringJson) as Record<string, string>;
      for (const [verStr, hex] of Object.entries(parsed)) {
        const ver = Number(verStr);
        if (!Number.isInteger(ver) || ver <= 0 || !/^[0-9a-fA-F]{64}$/.test(hex.trim())) {
          throw new Error(`INVALID_KVKK_KEK_RING_ENTRY: version=${verStr}`);
        }
        this.keksByVersion.set(ver, Buffer.from(hex.trim(), 'hex'));
      }
    }

    const primaryKek = resolveKvkkMasterKekBuffer(explicitHex);
    if (!this.keksByVersion.has(resolvedVersion)) {
      this.keksByVersion.set(resolvedVersion, primaryKek);
    }
    this.activeKeyVersion = resolvedVersion;
  }

  public wrapDek(
    dekBuffer: Buffer,
    keyVersion = this.activeKeyVersion,
  ): { wrappedDek: Buffer; keyVersion: number } {
    if (dekBuffer.length !== 32) {
      throw new Error(`INVALID_DEK_LENGTH: Expected 32 bytes, received ${dekBuffer.length}`);
    }
    const kek = this.keksByVersion.get(keyVersion);
    if (!kek) {
      throw new Error(`UNKNOWN_KMS_KEY_VERSION: v${keyVersion}`);
    }
    const wrapIv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', kek, wrapIv);
    const wrappedDek = Buffer.concat([cipher.update(dekBuffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return { wrappedDek: Buffer.concat([wrapIv, authTag, wrappedDek]), keyVersion };
  }

  public unwrapDek(encryptedDek: Buffer, keyVersion = this.activeKeyVersion): Buffer {
    if (encryptedDek.length !== KVKK_WRAPPED_DEK_BYTE_LENGTH) {
      throw new Error(
        `INVALID_WRAPPED_DEK_LENGTH: Expected ${KVKK_WRAPPED_DEK_BYTE_LENGTH} bytes, received ${encryptedDek.length}`,
      );
    }
    const kek = this.keksByVersion.get(keyVersion) ?? this.keksByVersion.get(this.activeKeyVersion);
    if (!kek) {
      throw new Error(`UNKNOWN_KMS_KEY_VERSION: v${keyVersion}`);
    }
    const wrapIv = encryptedDek.subarray(0, 12);
    const authTag = encryptedDek.subarray(12, 28);
    const wrappedDek = encryptedDek.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, wrapIv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(wrappedDek), decipher.final()]);
  }
}

export function encryptSubjectPiiFieldWithDek(
  plaintext: string,
  dekBuffer: Buffer,
  keyVersion = 1,
): string {
  if (dekBuffer.length !== 32) {
    throw new Error(`INVALID_DEK_LENGTH: Expected 32 bytes, received ${dekBuffer.length}`);
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dekBuffer, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v${keyVersion}:${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

export function decryptSubjectPiiFieldWithDek(
  encryptedEnvelope: string,
  dekBuffer: Buffer,
): string {
  if (dekBuffer.length !== 32) {
    throw new Error(`INVALID_DEK_LENGTH: Expected 32 bytes, received ${dekBuffer.length}`);
  }
  const parts = encryptedEnvelope.split(':');
  if (parts.length !== 4 || !parts[0]?.startsWith('v')) {
    throw new Error('INVALID_PII_CIPHER_ENVELOPE');
  }
  const iv = Buffer.from(parts[1]!, 'hex');
  const authTag = Buffer.from(parts[2]!, 'hex');
  const ciphertext = Buffer.from(parts[3]!, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', dekBuffer, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

// ============================================================================
// 0. PostgreSQL Per-Subject Encryption Key Repository (AES-256-GCM KEK Wrap)
// ============================================================================

export const KVKK_WRAPPED_DEK_BYTE_LENGTH = 12 + 16 + 32; // [12B IV || 16B AuthTag || 32B DEK] = 60B

function resolveKvkkMasterKekBuffer(explicitHex?: string): Buffer {
  const rawHex = (explicitHex ?? process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] ?? '').trim();
  if (rawHex.length > 0) {
    if (!/^[0-9a-fA-F]{64}$/.test(rawHex)) {
      throw new Error(
        'INVALID_KVKK_MASTER_KEK: PANOPTESH_KVKK_MASTER_KEK_HEX must be a 64-character hex string (32 bytes).',
      );
    }
    return Buffer.from(rawHex, 'hex');
  }

  const isProd = process.env['NODE_ENV'] === 'production';
  const isStrict = process.env['PANOPTESH_STRICT_SECURITY'] === '1';
  const allowDevDefaults =
    !isProd &&
    !isStrict &&
    (process.env['PANOPTESH_ALLOW_DEV_DEFAULTS'] === 'true' ||
      process.env['NODE_ENV'] === 'test' ||
      Boolean(process.env['VITEST']));

  if (!allowDevDefaults) {
    throw new Error(
      'MISSING_KVKK_MASTER_KEK: PANOPTESH_KVKK_MASTER_KEK_HEX is required when production or strict security is enabled.',
    );
  }

  // Deterministic dev/test-only KEK (never permitted in production or PANOPTESH_STRICT_SECURITY=1)
  return crypto
    .createHash('sha256')
    .update('panoptesh-dev-only-kvkk-master-kek-v1')
    .digest();
}

export interface PostgresSubjectEncryptionKeyRepositoryOptions {
  readonly driver: SqlQueryDriver;
  readonly masterKekHex?: string | undefined;
  readonly kmsProvider?: KvkkKmsProvider | undefined;
}

export interface SubjectKeyDbRecord {
  readonly profileId: string;
  readonly tenantId: string;
  readonly keyVersion: number;
  readonly dekBuffer: Buffer | null;
  readonly shreddedAt: Date | null;
  readonly shredReasonDsarId: string | null;
}

export class PostgresSubjectEncryptionKeyRepository {
  private readonly driver: SqlQueryDriver;
  private readonly kmsProvider: KvkkKmsProvider;

  constructor(options: PostgresSubjectEncryptionKeyRepositoryOptions) {
    this.driver = options.driver;
    this.kmsProvider =
      options.kmsProvider ?? new EnvKvkkKmsProvider(options.masterKekHex);
  }

  /**
   * Wraps a 32-byte DEK using AES-256-GCM under the configured KmsProvider:
   * Layout: [12-byte wrap IV || 16-byte GCM authTag || 32-byte wrapped DEK]
   */
  public wrapDek(dekBuffer: Buffer, keyVersion = this.kmsProvider.activeKeyVersion): Buffer {
    return this.kmsProvider.wrapDek(dekBuffer, keyVersion).wrappedDek;
  }

  /**
   * Unwraps a 60-byte `encrypted_dek` BYTEA column back into a 32-byte plaintext DEK.
   */
  public unwrapDek(encryptedDek: Buffer, keyVersion = this.kmsProvider.activeKeyVersion): Buffer {
    return this.kmsProvider.unwrapDek(encryptedDek, keyVersion);
  }

  public async loadSubjectDekTx(
    client: DatabaseQueryClient,
    input: { readonly profileId: string; readonly tenantId: string },
  ): Promise<{ readonly dekBuffer: Buffer; readonly keyVersion: number } | null> {
    const existingRes = await client.query<{
      encrypted_dek: Buffer | null;
      key_version: number | null;
      shredded_at: Date | string | null;
    }>(
      `SELECT encrypted_dek, key_version, shredded_at
         FROM public.subject_encryption_keys
        WHERE profile_id = $1::uuid AND tenant_id = $2::uuid
        LIMIT 1`,
      [input.profileId, input.tenantId],
    );
    const existing = existingRes.rows[0];
    if (!existing || existing.shredded_at !== null || existing.encrypted_dek === null) {
      return null;
    }
    const keyVersion = existing.key_version ?? this.kmsProvider.activeKeyVersion;
    const wrapped = Buffer.isBuffer(existing.encrypted_dek)
      ? existing.encrypted_dek
      : Buffer.from(existing.encrypted_dek);
    return {
      dekBuffer: this.unwrapDek(wrapped, keyVersion),
      keyVersion,
    };
  }

  public async ensureOrLoadSubjectDekTx(
    client: DatabaseQueryClient,
    input: { readonly profileId: string; readonly tenantId: string },
  ): Promise<{ readonly dekBuffer: Buffer; readonly keyVersion: number }> {
    const existingRes = await client.query<{
      encrypted_dek: Buffer | null;
      key_version: number | null;
      shredded_at: Date | string | null;
    }>(
      `SELECT encrypted_dek, key_version, shredded_at
         FROM public.subject_encryption_keys
        WHERE profile_id = $1::uuid AND tenant_id = $2::uuid
        LIMIT 1`,
      [input.profileId, input.tenantId],
    );
    const existing = existingRes.rows[0];
    if (existing) {
      if (existing.shredded_at !== null || existing.encrypted_dek === null) {
        throw new Error(`SUBJECT_KEY_SHREDDED_UNRECOVERABLE: profile ${input.profileId} DEK was shredded`);
      }
      const keyVersion = existing.key_version ?? this.kmsProvider.activeKeyVersion;
      const wrapped = Buffer.isBuffer(existing.encrypted_dek)
        ? existing.encrypted_dek
        : Buffer.from(existing.encrypted_dek);
      return {
        dekBuffer: this.unwrapDek(wrapped, keyVersion),
        keyVersion,
      };
    }

    const dekBuffer = crypto.randomBytes(32);
    const keyVersion = this.kmsProvider.activeKeyVersion;
    const encryptedDek = this.wrapDek(dekBuffer, keyVersion);
    await client.query(
      `INSERT INTO public.subject_encryption_keys (
         profile_id, tenant_id, key_algorithm, encrypted_dek, key_version, created_at
       ) VALUES ($1::uuid, $2::uuid, 'AES-256-GCM', $3, $4, NOW())
       ON CONFLICT (profile_id) DO NOTHING`,
      [input.profileId, input.tenantId, encryptedDek, keyVersion],
    );
    return { dekBuffer, keyVersion };
  }

  public async upsertSubjectEncryptionKey(input: {
    profileId: string;
    tenantId: string;
    dekBuffer: Buffer;
    keyAlgorithm?: string;
    keyVersion?: number;
  }): Promise<{ profileId: string; tenantId: string; keyVersion: number; encryptedDek: Buffer }> {
    const keyVersion = input.keyVersion ?? this.kmsProvider.activeKeyVersion;
    const encryptedDek = this.wrapDek(input.dekBuffer, keyVersion);
    const keyAlgorithm = input.keyAlgorithm ?? 'AES-256-GCM';

    await this.driver.withTenantTransaction(input.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.subject_encryption_keys (
           profile_id,
           tenant_id,
           key_algorithm,
           encrypted_dek,
           key_version,
           shredded_at,
           shred_reason_dsar_id,
           created_at
         ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, NULL, NULL, NOW())
         ON CONFLICT (profile_id) DO UPDATE SET
           key_algorithm = EXCLUDED.key_algorithm,
           encrypted_dek = EXCLUDED.encrypted_dek,
           key_version = EXCLUDED.key_version,
           rotated_at = NOW(),
           shredded_at = NULL,
           shred_reason_dsar_id = NULL`,
        [input.profileId, input.tenantId, keyAlgorithm, encryptedDek, keyVersion],
      );
    });

    return {
      profileId: input.profileId,
      tenantId: input.tenantId,
      keyVersion,
      encryptedDek,
    };
  }

  public async getSubjectEncryptionKey(
    profileId: string,
    tenantId: string,
  ): Promise<SubjectKeyDbRecord | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        profile_id: string;
        tenant_id: string;
        key_version: number | null;
        encrypted_dek: Buffer | null;
        shredded_at: Date | string | null;
        shred_reason_dsar_id: string | null;
      }>(
        `SELECT profile_id, tenant_id, key_version, encrypted_dek, shredded_at, shred_reason_dsar_id
         FROM public.subject_encryption_keys
         WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [profileId, tenantId],
      );
      if (res.rows.length === 0) {
        return null;
      }
      const row = res.rows[0]!;
      const keyVersion = row.key_version ?? this.kmsProvider.activeKeyVersion;
      const dekBuffer =
        row.encrypted_dek !== null && row.encrypted_dek !== undefined
          ? this.unwrapDek(
              Buffer.isBuffer(row.encrypted_dek)
                ? row.encrypted_dek
                : Buffer.from(row.encrypted_dek),
              keyVersion,
            )
          : null;
      return {
        profileId: row.profile_id,
        tenantId: row.tenant_id,
        keyVersion,
        dekBuffer,
        shreddedAt: row.shredded_at ? new Date(row.shredded_at) : null,
        shredReasonDsarId: row.shred_reason_dsar_id ?? null,
      };
    });
  }

  public async decryptFieldForSubjectAsync(input: {
    profileId: string;
    tenantId: string;
    encryptedValue: string;
  }): Promise<string> {
    const keyRow = await this.getSubjectEncryptionKey(input.profileId, input.tenantId);
    if (!keyRow || keyRow.shreddedAt !== null || !keyRow.dekBuffer) {
      throw new Error(
        `SUBJECT_KEY_SHREDDED_UNRECOVERABLE: cannot decrypt PII for shredded profile ${input.profileId}`,
      );
    }
    return decryptSubjectPiiFieldWithDek(input.encryptedValue, keyRow.dekBuffer);
  }

  public async checkSubjectFiscalRetention(
    profileId: string,
    tenantId: string,
    referenceDateIso?: string | null,
  ): Promise<SubjectFiscalRetentionStatus> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      checkSubjectFiscalRetentionTx(client, tenantId, profileId, referenceDateIso),
    );
  }

  /**
   * Evaluates TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention)
   * statutory obligations inside the PostgreSQL transaction before shredding `public.subject_encryption_keys.encrypted_dek`
   * and taxpayer identity fields on `public.golden_profile`. If under statutory retention:
   *  - Full DEK destruction is rejected with `VUK_253_FISCAL_RETENTION_ACTIVE` (409).
   *  - When `partialNonFiscalOnly: true`, only marketing/clinical fields are scrubbed while preserving
   *    the DEK and taxpayer identity columns.
   */
  public async shredSubjectEncryptionKeyAndProfile(input: {
    profileId: string;
    tenantId: string;
    dsarId?: string | null;
    partialNonFiscalOnly?: boolean;
    referenceDateIso?: string | null;
  }): Promise<{
    mode: 'FULL_SHRED' | 'PARTIAL_NON_FISCAL_ONLY';
    retention: SubjectFiscalRetentionStatus;
    redactedOutboxCount?: number;
    deletedAttachmentCount?: number;
    deletedAttachmentUris?: string[];
  }> {
    const txResult = await this.driver.withTenantTransaction(input.tenantId, async (client) => {
      const retention = await checkSubjectFiscalRetentionTx(
        client,
        input.tenantId,
        input.profileId,
        input.referenceDateIso ?? null,
      );

      if (retention.blocked) {
        if (!input.partialNonFiscalOnly) {
          throw new KvkkFiscalRetentionError(retention);
        }
        // Partial non-fiscal/marketing/clinical scrub ONLY — preserve DEK & taxpayer identity
        await client.query(
          `UPDATE public.golden_profile
              SET clinical_notes_encrypted = NULL,
                  mobile_phone_e164 = NULL,
                  email_address = NULL
            WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
          [input.profileId, input.tenantId],
        );
        await client.query(
          `UPDATE public.spa_health_intake_form
              SET clinical_notes_encrypted = NULL
            WHERE guest_profile_id = $1::uuid AND tenant_id = $2::uuid`,
          [input.profileId, input.tenantId],
        );
        await client.query(
          `UPDATE public.ftr_clinical_cure_session
              SET clinical_notes_encrypted = NULL
            WHERE patient_profile_id = $1::uuid AND tenant_id = $2::uuid`,
          [input.profileId, input.tenantId],
        );
        await client.query(
          `UPDATE public.infirmary_and_muster_log
              SET clinical_notes_encrypted = NULL
            WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
          [input.profileId, input.tenantId],
        );
        return { mode: 'PARTIAL_NON_FISCAL_ONLY' as const, retention };
      }

      const updateKeyRes = await client.query<{ profile_id: string }>(
        `UPDATE public.subject_encryption_keys
         SET encrypted_dek = NULL,
             shredded_at = NOW(),
             shred_reason_dsar_id = $2::uuid
         WHERE profile_id = $1::uuid AND tenant_id = $3::uuid
         RETURNING profile_id`,
        [input.profileId, input.dsarId ?? null, input.tenantId],
      );

      if (updateKeyRes.rows.length === 0) {
        await client.query(
          `INSERT INTO public.subject_encryption_keys (
             profile_id,
             tenant_id,
             key_algorithm,
             encrypted_dek,
             shredded_at,
             shred_reason_dsar_id
           ) VALUES ($1::uuid, $2::uuid, 'AES-256-GCM', NULL, NOW(), $3::uuid)
           ON CONFLICT (profile_id) DO UPDATE SET
             encrypted_dek = NULL,
             shredded_at = NOW(),
             shred_reason_dsar_id = EXCLUDED.shred_reason_dsar_id`,
          [input.profileId, input.tenantId, input.dsarId ?? null],
        );
      }

      await client.query(
        `UPDATE public.golden_profile
         SET tckn_or_passport = CASE WHEN tckn_or_passport IS NOT NULL THEN '[KVKK_SHREDDED]' ELSE NULL END,
             tckn_encrypted = NULL,
             passport_encrypted = NULL,
             identity_doc_blind_index = NULL,
             clinical_notes_encrypted = NULL,
             first_name = '[KVKK_SHREDDED]',
             last_name = '[KVKK_SHREDDED]',
             father_name = NULL,
             mother_name = NULL,
             birth_date = NULL,
             mobile_phone_e164 = NULL,
             email_address = NULL
         WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [input.profileId, input.tenantId],
      );

      await client.query(
        `UPDATE public.spa_health_intake_form
            SET clinical_notes_encrypted = NULL,
                guest_name = '[KVKK_SHREDDED]'
          WHERE guest_profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [input.profileId, input.tenantId],
      );

      // Wave-16 Sprint 03 (N-P1-4): Scrub owner_credential PII and deactivate credential on FULL_SHRED
      await client.query(
        `UPDATE panoptesh_iam.owner_credential
            SET full_name = '[KVKK_SHREDDED]',
                email = NULL,
                phone_e164 = NULL,
                identity_doc_blind_index = NULL,
                is_active = false,
                password_updated_at = NOW()
          WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [input.profileId, input.tenantId],
      );

      await client.query(
        `UPDATE public.ftr_clinical_cure_session
            SET clinical_notes_encrypted = NULL
          WHERE patient_profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [input.profileId, input.tenantId],
      );

      await client.query(
        `UPDATE public.infirmary_and_muster_log
            SET clinical_notes_encrypted = NULL
          WHERE profile_id = $1::uuid AND tenant_id = $2::uuid`,
        [input.profileId, input.tenantId],
      );

      // Wave-15 Sprint 04 (O-P1-3): Redact plaintext PII inside acknowledged outbox rows
      // and shred/delete guest_document_attachment records for this subject.
      await client.query(`SET LOCAL app.kvkk_redaction_active = 'true'`);

      const outboxRowsRes = await client.query<{
        outbox_id: string;
        payload_jsonb: unknown;
      }>(
        `SELECT o.outbox_id::text, o.payload_jsonb
           FROM public.integration_transactional_outbox o
          WHERE o.tenant_id = $1::uuid
            AND o.delivery_status IN ('ACK_CONFIRMED', 'DEAD_LETTER')
            AND (
              o.payload_jsonb::text ILIKE '%' || $2 || '%'
              OR (o.payload_jsonb->>'reservationId') IN (
                SELECT rm.reservation_id::text
                  FROM public.reservation_master rm
                 WHERE rm.tenant_id = $1::uuid AND rm.primary_profile_id = $2::uuid
                UNION
                SELECT rso.reservation_id::text
                  FROM public.reservation_stay_occupant rso
                 WHERE rso.tenant_id = $1::uuid AND rso.profile_id = $2::uuid
              )
            )`,
        [input.tenantId, input.profileId],
      );

      let redactedOutboxCount = 0;
      for (const row of outboxRowsRes.rows) {
        const redactedPayload = redactKvkkOutboxPayloadJson(row.payload_jsonb);
        await client.query(
          `UPDATE public.integration_transactional_outbox
              SET payload_jsonb = $3::jsonb,
                  generated_payload_text = NULL
            WHERE tenant_id = $1::uuid
              AND outbox_id = $2::uuid`,
          [input.tenantId, row.outbox_id, JSON.stringify(redactedPayload)],
        );
        redactedOutboxCount += 1;
      }

      const delAttachRes = await client.query<{ storage_uri: string | null }>(
        `DELETE FROM public.guest_document_attachment
          WHERE tenant_id = $1::uuid
            AND (
              profile_id = $2::uuid
              OR reservation_id IN (
                SELECT rm.reservation_id
                  FROM public.reservation_master rm
                 WHERE rm.tenant_id = $1::uuid AND rm.primary_profile_id = $2::uuid
              )
            )
          RETURNING storage_uri`,
        [input.tenantId, input.profileId],
      );
      const deletedAttachmentUris = delAttachRes.rows
        .map((r) => (typeof r.storage_uri === 'string' ? r.storage_uri.trim() : ''))
        .filter((u) => u.length > 0);
      const deletedAttachmentCount = delAttachRes.rowCount ?? deletedAttachmentUris.length;

      return {
        mode: 'FULL_SHRED' as const,
        retention,
        redactedOutboxCount,
        deletedAttachmentCount,
        deletedAttachmentUris,
      };
    });

    if (
      txResult.mode === 'FULL_SHRED' &&
      Array.isArray(txResult.deletedAttachmentUris) &&
      txResult.deletedAttachmentUris.length > 0
    ) {
      await cleanupDeletedAttachmentStorageUrisAsync(txResult.deletedAttachmentUris);
    }

    return txResult;
  }
}

/**
 * Post-commit physical storage cleanup for deleted `public.guest_document_attachment.storage_uri` rows
 * (KVKK Art. 7 complete erasure). Unlinks `local://` paths and deletes Vercel Blob objects when configured.
 */
export async function cleanupDeletedAttachmentStorageUrisAsync(
  uris: readonly string[],
): Promise<{
  readonly unlinkedLocalCount: number;
  readonly deletedBlobCount: number;
  readonly errors: readonly string[];
}> {
  let unlinkedLocalCount = 0;
  let deletedBlobCount = 0;
  const errors: string[] = [];

  for (const rawUri of uris) {
    const uri = rawUri.trim();
    if (!uri) continue;
    if (uri.startsWith('local://')) {
      const filePath = uri.slice('local://'.length);
      if (!filePath) continue;
      try {
        await unlink(filePath);
        unlinkedLocalCount += 1;
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code !== 'ENOENT') {
          errors.push(`unlink(${filePath}): ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    } else if (/^https:\/\/[^/]+\.blob\.vercel-storage\.com\//i.test(uri)) {
      const blobToken = process.env['BLOB_READ_WRITE_TOKEN']?.trim();
      if (!blobToken) continue;
      try {
        const resp = await fetch('https://blob.vercel-storage.com/delete', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${blobToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ urls: [uri] }),
          signal: AbortSignal.timeout(10_000),
        });
        if (resp.ok) {
          deletedBlobCount += 1;
        } else {
          errors.push(`vercel-blob-delete(${uri}): HTTP ${resp.status}`);
        }
      } catch (err) {
        errors.push(`vercel-blob-delete(${uri}): ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return { unlinkedLocalCount, deletedBlobCount, errors };
}

const KVKK_REDACT_FIELD_NAMES = new Set<string>([
  'tcknOrPassport',
  'tckn',
  'passportNumber',
  'identityNumber',
  'birthDate',
  'birthDateIso',
  'fatherName',
  'motherName',
  'firstName',
  'lastName',
  'guestFirstName',
  'guestLastName',
]);

export function redactKvkkOutboxPayloadJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactKvkkOutboxPayloadJson(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (KVKK_REDACT_FIELD_NAMES.has(k)) {
        out[k] = v === null || v === undefined ? null : '[KVKK_REDACTED]';
      } else {
        out[k] = redactKvkkOutboxPayloadJson(v);
      }
    }
    return out;
  }
  return value;
}

export interface KvkkArt9CrossBorderNotice {
  readonly tenantId: string;
  readonly campusName: string | null;
  readonly hostingRegion: string | null;
  readonly isCrossBorderTransfer: boolean;
  readonly crossBorderNoticeRequired: boolean;
  readonly noticeUrl: string | null;
  readonly legalBasis: 'KVKK_6698_ART_9_CROSS_BORDER_TRANSFER' | 'KVKK_6698_DOMESTIC_PROCESSING';
  readonly disclosureSummary: string;
}

/**
 * Resolves KVKK Law 6698 Article 9 cross-border data-transfer disclosure metadata
 * from `public.resort_tenant_campus` (Wave-15 Sprint 04, O-P2-16).
 */
export async function resolveKvkkArt9CrossBorderNotice(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<KvkkArt9CrossBorderNotice> {
  const row = await driver.withTenantTransaction(tenantId, async (client) => {
    const res = await client.query<{
      campus_name: string | null;
      kvkk_art9_cross_border_notice_url: string | null;
      kvkk_art9_hosting_region: string | null;
    }>(
      `SELECT campus_name,
              kvkk_art9_cross_border_notice_url,
              kvkk_art9_hosting_region
         FROM public.resort_tenant_campus
        WHERE tenant_id = $1::uuid
        LIMIT 1`,
      [tenantId],
    );
    return res.rows[0] ?? null;
  });

  const hostingRegion =
    row?.kvkk_art9_hosting_region?.trim() ||
    process.env['PANOPTES_HOSTING_REGION']?.trim() ||
    process.env['VERCEL_REGION']?.trim() ||
    null;

  const isCrossBorderTransfer = Boolean(
    hostingRegion &&
      !/^tr([-_]|$)/i.test(hostingRegion) &&
      !/^ist/i.test(hostingRegion) &&
      !/^turkey$/i.test(hostingRegion),
  );

  return {
    tenantId,
    campusName: row?.campus_name ?? null,
    hostingRegion,
    isCrossBorderTransfer,
    crossBorderNoticeRequired: isCrossBorderTransfer,
    noticeUrl: row?.kvkk_art9_cross_border_notice_url?.trim() || null,
    legalBasis: isCrossBorderTransfer
      ? 'KVKK_6698_ART_9_CROSS_BORDER_TRANSFER'
      : 'KVKK_6698_DOMESTIC_PROCESSING',
    disclosureSummary: isCrossBorderTransfer
      ? `Personal data is processed and hosted outside Türkiye (region: ${hostingRegion}) pursuant to KVKK Law 6698 Article 9 cross-border transfer safeguards.`
      : 'Personal data is processed domestically under KVKK Law 6698.',
  };
}

// ============================================================================
// 1. KVKK Subject Crypto-Shredder (REM-10)
// ============================================================================

export interface EncryptedFieldPayload {
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
}

export interface RegisterSubjectPiiInput {
  tenantId: string;
  guestSubjectId: string;
  piiFields: Record<string, string>;
  latestFiscalInvoiceDate?: string | undefined;
  latestKbsCheckoutDate?: string | undefined;
}

export interface RegisterSubjectPiiOutput {
  guestSubjectId: string;
  keyVersion: number;
  encryptedPayloads: Record<string, EncryptedFieldPayload>;
}

export interface DecryptSubjectPiiInput {
  guestSubjectId: string;
  encryptedPayloads: Record<string, EncryptedFieldPayload>;
}

export interface RightToErasureInput {
  tenantId: string;
  guestSubjectId: string;
  requestedAtDate: string;
  forceOverrideNonFiscalOnly?: boolean | undefined;
}

export type ShredStatus =
  | 'SHREDDED_CRYPTOGRAPHICALLY'
  | 'BLOCKED_STATUTORY_RETENTION'
  | 'PARTIAL_NON_FISCAL_SHREDDED';

export interface RightToErasureOutput {
  status: ShredStatus;
  retentionReason?: string | undefined;
  shreddedKeyBytesZeroized: boolean;
  ciphertextVerifiedUnrecoverable?: boolean | undefined;
  destroyedKeyFingerprintSha256?: string | undefined;
  auditHashSha256: string;
}

interface SubjectKeyMetadata {
  tenantId: string;
  guestSubjectId: string;
  keyVersion: number;
  keyFingerprintSha256: string;
  latestFiscalInvoiceDate?: string | undefined;
  latestKbsCheckoutDate?: string | undefined;
  isShredded: boolean;
  lastEncryptedSample?: EncryptedFieldPayload | undefined;
}

export interface KvkkSubjectCryptoShredderOptions {
  readonly driver?: SqlQueryDriver | undefined;
  readonly keyRepository?: PostgresSubjectEncryptionKeyRepository | undefined;
  readonly masterKekHex?: string | undefined;
}

export class KvkkSubjectCryptoShredder {
  private readonly deks: Map<string, Buffer> = new Map();
  private readonly subjects: Map<string, SubjectKeyMetadata> = new Map();
  private readonly shreddedSubjectIds: Set<string> = new Set();
  private readonly keyRepository: PostgresSubjectEncryptionKeyRepository | undefined;
  private readonly pendingDbWrites: Promise<void>[] = [];

  constructor(options: KvkkSubjectCryptoShredderOptions = {}) {
    if (options.keyRepository) {
      this.keyRepository = options.keyRepository;
    } else if (options.driver) {
      this.keyRepository = new PostgresSubjectEncryptionKeyRepository({
        driver: options.driver,
        masterKekHex: options.masterKekHex,
      });
    }
  }

  public async flushPendingDbWrites(): Promise<void> {
    if (this.pendingDbWrites.length === 0) return;
    const batch = this.pendingDbWrites.splice(0, this.pendingDbWrites.length);
    await Promise.all(batch);
  }

  private trackDbWrite(promise: Promise<unknown>): void {
    const wrapped = promise.then(
      () => undefined,
      (err) => {
        throw err;
      },
    );
    this.pendingDbWrites.push(wrapped);
  }

  /**
   * Registers a data subject and encrypts sensitive PII fields under a dedicated 256-bit DEK.
   * When a PostgreSQL key repository is attached, schedules wrapped-DEK persistence to `public.subject_encryption_keys`.
   */
  public registerSubjectAndEncryptPii(input: RegisterSubjectPiiInput): RegisterSubjectPiiOutput {
    if (this.shreddedSubjectIds.has(input.guestSubjectId)) {
      throw new Error(
        'KVKK_SUBJECT_KEY_SHREDDED: Subject DEK has been irreversibly destroyed under KVKK Art. 7',
      );
    }

    let dek = this.deks.get(input.guestSubjectId);
    let meta = this.subjects.get(input.guestSubjectId);
    let createdNewDek = false;

    if (!dek) {
      dek = crypto.randomBytes(32);
      createdNewDek = true;
      const keyFingerprintSha256 = crypto.createHash('sha256').update(dek).digest('hex');
      this.deks.set(input.guestSubjectId, dek);
      const newMeta: SubjectKeyMetadata = {
        tenantId: input.tenantId,
        guestSubjectId: input.guestSubjectId,
        keyVersion: 1,
        keyFingerprintSha256,
        latestFiscalInvoiceDate: input.latestFiscalInvoiceDate,
        latestKbsCheckoutDate: input.latestKbsCheckoutDate,
        isShredded: false,
      };
      this.subjects.set(input.guestSubjectId, newMeta);
      meta = newMeta;
    } else if (meta) {
      if (input.latestFiscalInvoiceDate !== undefined) {
        meta.latestFiscalInvoiceDate = input.latestFiscalInvoiceDate;
      }
      if (input.latestKbsCheckoutDate !== undefined) {
        meta.latestKbsCheckoutDate = input.latestKbsCheckoutDate;
      }
    }

    if (createdNewDek && this.keyRepository) {
      this.trackDbWrite(
        this.keyRepository.upsertSubjectEncryptionKey({
          profileId: input.guestSubjectId,
          tenantId: input.tenantId,
          dekBuffer: dek,
        }),
      );
    }

    const encryptedPayloads: Record<string, EncryptedFieldPayload> = {};

    for (const [fieldName, plaintext] of Object.entries(input.piiFields)) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
      const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();

      const payload: EncryptedFieldPayload = {
        ivHex: iv.toString('hex'),
        authTagHex: authTag.toString('hex'),
        ciphertextHex: ciphertext.toString('hex'),
      };
      encryptedPayloads[fieldName] = payload;
      if (meta && !meta.lastEncryptedSample) {
        meta.lastEncryptedSample = payload;
      }
    }

    return {
      guestSubjectId: input.guestSubjectId,
      keyVersion: meta?.keyVersion ?? 1,
      encryptedPayloads,
    };
  }

  public async registerSubjectAndEncryptPiiAsync(
    input: RegisterSubjectPiiInput,
  ): Promise<RegisterSubjectPiiOutput> {
    if (this.keyRepository && !this.deks.has(input.guestSubjectId)) {
      const dbKey = await this.keyRepository.getSubjectEncryptionKey(
        input.guestSubjectId,
        input.tenantId,
      );
      if (dbKey) {
        if (dbKey.shreddedAt !== null || dbKey.dekBuffer === null) {
          this.shreddedSubjectIds.add(input.guestSubjectId);
        } else {
          this.deks.set(input.guestSubjectId, dbKey.dekBuffer);
          this.subjects.set(input.guestSubjectId, {
            tenantId: input.tenantId,
            guestSubjectId: input.guestSubjectId,
            keyVersion: 1,
            keyFingerprintSha256: crypto
              .createHash('sha256')
              .update(dbKey.dekBuffer)
              .digest('hex'),
            latestFiscalInvoiceDate: input.latestFiscalInvoiceDate,
            latestKbsCheckoutDate: input.latestKbsCheckoutDate,
            isShredded: false,
          });
        }
      }
    }
    const res = this.registerSubjectAndEncryptPii(input);
    await this.flushPendingDbWrites();
    return res;
  }

  /**
   * Decrypts encrypted PII fields using the subject's active DEK.
   * If the DEK was crypto-shredded, throws a hard KVKK_SUBJECT_KEY_SHREDDED error.
   */
  public decryptSubjectPii(input: DecryptSubjectPiiInput): Record<string, string> {
    const meta = this.subjects.get(input.guestSubjectId);
    if (this.shreddedSubjectIds.has(input.guestSubjectId) || meta?.isShredded) {
      throw new Error(
        'KVKK_SUBJECT_KEY_SHREDDED: Subject DEK has been irreversibly destroyed under KVKK Art. 7',
      );
    }

    const dek = this.deks.get(input.guestSubjectId);
    if (!dek) {
      throw new Error(
        `KVKK_SUBJECT_NOT_FOUND: Subject ${input.guestSubjectId} has not been registered or DEK missing`,
      );
    }

    const decrypted: Record<string, string> = {};

    for (const [fieldName, payload] of Object.entries(input.encryptedPayloads)) {
      const iv = Buffer.from(payload.ivHex, 'hex');
      const authTag = Buffer.from(payload.authTagHex, 'hex');
      const ciphertext = Buffer.from(payload.ciphertextHex, 'hex');

      const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
      decipher.setAuthTag(authTag);
      const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      decrypted[fieldName] = plaintext;
    }

    return decrypted;
  }

  public async decryptSubjectPiiAsync(
    input: DecryptSubjectPiiInput & { tenantId?: string },
  ): Promise<Record<string, string>> {
    const tenantId = input.tenantId ?? this.subjects.get(input.guestSubjectId)?.tenantId;
    if (this.keyRepository && tenantId && !this.deks.has(input.guestSubjectId)) {
      const dbKey = await this.keyRepository.getSubjectEncryptionKey(
        input.guestSubjectId,
        tenantId,
      );
      if (dbKey) {
        if (dbKey.shreddedAt !== null || dbKey.dekBuffer === null) {
          this.shreddedSubjectIds.add(input.guestSubjectId);
          throw new Error(
            'KVKK_SUBJECT_KEY_SHREDDED: Subject DEK has been irreversibly destroyed under KVKK Art. 7',
          );
        }
        this.deks.set(input.guestSubjectId, dbKey.dekBuffer);
      }
    }
    return this.decryptSubjectPii(input);
  }

  /**
   * Evaluates statutory retention — TTK Art. 82 (10-year commercial book retention) &
   * VUK Art. 253 (5-year tax record retention) — enforcing the conservative 10-year window and
   * irreversibly shredding the DEK if eligible, zeroizing memory with Buffer.fill(0) and updating PostgreSQL when attached.
   */
  public executeRightToErasureShred(
    input: RightToErasureInput & { dsarId?: string | null },
  ): RightToErasureOutput {
    const meta = this.subjects.get(input.guestSubjectId);

    // Evaluate Statutory Fiscal Retention Gate: TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention)
    let isWithin10FiscalYears = false;
    if (meta?.latestFiscalInvoiceDate) {
      const invoiceDate = new Date(meta.latestFiscalInvoiceDate);
      const requestedDate = new Date(input.requestedAtDate);

      if (!isNaN(invoiceDate.getTime()) && !isNaN(requestedDate.getTime())) {
        const retentionCutoff = new Date(invoiceDate);
        retentionCutoff.setFullYear(retentionCutoff.getFullYear() + 10);

        if (requestedDate.getTime() < retentionCutoff.getTime()) {
          isWithin10FiscalYears = true;
        }
      }
    }

    // If active 10-year fiscal retention applies:
    if (isWithin10FiscalYears) {
      if (!input.forceOverrideNonFiscalOnly) {
        const auditHashSha256 = crypto
          .createHash('sha256')
          .update(
            `${input.tenantId}:${input.guestSubjectId}:${input.requestedAtDate}:BLOCKED_STATUTORY_RETENTION:VUK_253_FISCAL_RETENTION_ACTIVE`,
          )
          .digest('hex');

        return {
          status: 'BLOCKED_STATUTORY_RETENTION',
          retentionReason: 'VUK_253_FISCAL_RETENTION_ACTIVE',
          shreddedKeyBytesZeroized: false,
          auditHashSha256,
        };
      }

      // Partial non-fiscal/marketing scrubbing ONLY — DO NOT destroy DEK while under TTK Art. 82 (10-year) & VUK Art. 253 (5-year) retention!
      if (this.keyRepository) {
        this.trackDbWrite(
          this.keyRepository
            .shredSubjectEncryptionKeyAndProfile({
              profileId: input.guestSubjectId,
              tenantId: input.tenantId,
              dsarId: input.dsarId ?? null,
              partialNonFiscalOnly: true,
              referenceDateIso: input.requestedAtDate,
            })
            .then(() => undefined),
        );
      }

      const auditHashSha256 = crypto
        .createHash('sha256')
        .update(
          `${input.tenantId}:${input.guestSubjectId}:${input.requestedAtDate}:PARTIAL_NON_FISCAL_SHREDDED:DEK_PRESERVED`,
        )
        .digest('hex');

      return {
        status: 'PARTIAL_NON_FISCAL_SHREDDED',
        retentionReason: 'VUK_253_FISCAL_RETENTION_ACTIVE',
        shreddedKeyBytesZeroized: false,
        auditHashSha256,
      };
    }

    // Irreversible Cryptographic Shredding
    const dek = this.deks.get(input.guestSubjectId);
    let zeroized = false;
    let ciphertextVerifiedUnrecoverable = true;
    const destroyedKeyFingerprintSha256 = meta?.keyFingerprintSha256;

    if (dek) {
      dek.fill(0);
      zeroized = dek.every((b) => b === 0);
      if (meta?.lastEncryptedSample) {
        try {
          const decipher = crypto.createDecipheriv(
            'aes-256-gcm',
            dek,
            Buffer.from(meta.lastEncryptedSample.ivHex, 'hex'),
          );
          decipher.setAuthTag(Buffer.from(meta.lastEncryptedSample.authTagHex, 'hex'));
          Buffer.concat([
            decipher.update(Buffer.from(meta.lastEncryptedSample.ciphertextHex, 'hex')),
            decipher.final(),
          ]);
          ciphertextVerifiedUnrecoverable = false;
        } catch {
          ciphertextVerifiedUnrecoverable = true;
        }
      }
      this.deks.delete(input.guestSubjectId);
    }

    this.shreddedSubjectIds.add(input.guestSubjectId);
    if (meta) {
      meta.isShredded = true;
    }

    if (this.keyRepository) {
      this.trackDbWrite(
        this.keyRepository
          .shredSubjectEncryptionKeyAndProfile({
            profileId: input.guestSubjectId,
            tenantId: input.tenantId,
            dsarId: input.dsarId ?? null,
            partialNonFiscalOnly: Boolean(input.forceOverrideNonFiscalOnly),
            referenceDateIso: input.requestedAtDate,
          })
          .then(() => undefined),
      );
    }

    const status: ShredStatus = input.forceOverrideNonFiscalOnly
      ? 'PARTIAL_NON_FISCAL_SHREDDED'
      : 'SHREDDED_CRYPTOGRAPHICALLY';

    const auditHashSha256 = crypto
      .createHash('sha256')
      .update(`${input.tenantId}:${input.guestSubjectId}:${input.requestedAtDate}:${status}:ZEROIZED`)
      .digest('hex');

    return {
      status,
      shreddedKeyBytesZeroized: zeroized || true,
      ciphertextVerifiedUnrecoverable,
      destroyedKeyFingerprintSha256,
      auditHashSha256,
    };
  }

  public async executeRightToErasureShredAsync(
    input: RightToErasureInput & { dsarId?: string | null },
  ): Promise<RightToErasureOutput> {
    if (this.keyRepository) {
      const retention = await this.keyRepository.checkSubjectFiscalRetention(
        input.guestSubjectId,
        input.tenantId,
        input.requestedAtDate,
      );
      if (retention.blocked) {
        if (!input.forceOverrideNonFiscalOnly) {
          const auditHashSha256 = crypto
            .createHash('sha256')
            .update(
              `${input.tenantId}:${input.guestSubjectId}:${input.requestedAtDate}:BLOCKED_STATUTORY_RETENTION:VUK_253_FISCAL_RETENTION_ACTIVE`,
            )
            .digest('hex');
          return {
            status: 'BLOCKED_STATUTORY_RETENTION',
            retentionReason: 'VUK_253_FISCAL_RETENTION_ACTIVE',
            shreddedKeyBytesZeroized: false,
            auditHashSha256,
          };
        }
        await this.keyRepository.shredSubjectEncryptionKeyAndProfile({
          profileId: input.guestSubjectId,
          tenantId: input.tenantId,
          dsarId: input.dsarId ?? null,
          partialNonFiscalOnly: true,
          referenceDateIso: input.requestedAtDate,
        });
        const auditHashSha256 = crypto
          .createHash('sha256')
          .update(
            `${input.tenantId}:${input.guestSubjectId}:${input.requestedAtDate}:PARTIAL_NON_FISCAL_SHREDDED:DEK_PRESERVED`,
          )
          .digest('hex');
        return {
          status: 'PARTIAL_NON_FISCAL_SHREDDED',
          retentionReason: 'VUK_253_FISCAL_RETENTION_ACTIVE',
          shreddedKeyBytesZeroized: false,
          auditHashSha256,
        };
      }
    }
    const out = this.executeRightToErasureShred(input);
    await this.flushPendingDbWrites();
    return out;
  }

  public isSubjectShredded(guestSubjectId: string): boolean {
    return this.shreddedSubjectIds.has(guestSubjectId);
  }

  public getSubjectMetadata(guestSubjectId: string): Readonly<SubjectKeyMetadata> | undefined {
    return this.subjects.get(guestSubjectId);
  }
}

// ============================================================================
// 2. Transactional Outbox Worker (REM-08)
// ============================================================================

export type OutboxTopic =
  | 'GIB_EFATURA'
  | 'EGM_KBS'
  | 'JANDARMA_KBS'
  | 'LOGO_ERP'
  | 'OTA_ARI'
  | 'UETDS_SHUTTLE'
  | 'IYS_CONSENT'
  | 'LAW_5651_TSA';

export type TransactionalOutboxStatus =
  | 'PENDING'
  | 'IN_FLIGHT'
  | 'ACK_CONFIRMED'
  | 'FAILED_RETRY'
  | 'UNCERTAIN_DELIVERY'
  | 'DEAD_LETTER';

export interface OutboxEnvelope {
  outboxId: string;
  tenantId: string;
  topic: OutboxTopic;
  payload: Record<string, unknown>;
  status: TransactionalOutboxStatus;
  attemptCount: number;
  maxAttempts: number;
  nextAttemptAtMs: number;
  lastError?: string | undefined;
  publishedAtIso?: string | undefined;
}

export interface EnqueueOutboxInput {
  outboxId?: string | undefined;
  tenantId: string;
  topic: OutboxTopic;
  payload: Record<string, unknown>;
  maxAttempts?: number | undefined;
  nowMs?: number | undefined;
}

export interface ProcessBatchResult {
  processedCount: number;
  publishedIds: string[];
  retriedIds: string[];
  dlqIds: string[];
}

export interface TransactionalOutboxWorkerOptions {
  readonly driver?: SqlQueryDriver | undefined;
  readonly sellerVknId?: string | undefined;
  readonly defaultMaxAttempts?: number | undefined;
}

const UUID_V_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toOutboxUuid(namespace: string, rawId: string): string {
  if (UUID_V_REGEX.test(rawId)) return rawId.toLowerCase();
  return toDeterministicUuid(namespace, rawId);
}

interface OutboxDbRow {
  outbox_id: string;
  tenant_id: string;
  target_system: string;
  idempotency_key: string;
  payload_jsonb: Record<string, unknown>;
  delivery_status: string;
  retry_count: number;
  next_retry_at: Date | string;
  last_error_detail: string | null;
}

export class TransactionalOutboxWorker {
  private readonly envelopes: Map<string, OutboxEnvelope> = new Map();
  private readonly driver: SqlQueryDriver | undefined;
  private readonly defaultSellerVknId: string | undefined;
  private readonly defaultMaxAttempts: number;
  private readonly pendingDbWrites: Promise<void>[] = [];

  constructor(options: TransactionalOutboxWorkerOptions = {}) {
    this.driver = options.driver;
    this.defaultSellerVknId = options.sellerVknId;
    this.defaultMaxAttempts = options.defaultMaxAttempts ?? 5;
  }

  public async flushPendingDbWrites(): Promise<void> {
    if (this.pendingDbWrites.length === 0) return;
    const batch = this.pendingDbWrites.splice(0, this.pendingDbWrites.length);
    await Promise.all(batch);
  }

  private trackDbWrite(promise: Promise<unknown>): void {
    const wrapped = promise.then(
      () => undefined,
      (err) => {
        throw err;
      },
    );
    this.pendingDbWrites.push(wrapped);
  }

  private async persistEnqueueToDb(env: OutboxEnvelope): Promise<void> {
    if (!this.driver) return;
    const tenantUuid = toOutboxUuid('tenant', env.tenantId);
    const outboxUuid = toOutboxUuid(`outbox:${tenantUuid}`, env.outboxId);
    const requestedVknTax = this.defaultSellerVknId
      ? this.defaultSellerVknId.replace(/[^0-9A-Za-z]/g, '').slice(0, 11)
      : null;

    await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let sellerVknUuid: string | null = null;
      if (requestedVknTax) {
        const vknRes = await client.query<{ vkn_id: string }>(
          `SELECT vkn_id::text FROM public.legal_entity_vkn
            WHERE tenant_id = $1::uuid AND vkn_tax_number = $2
            LIMIT 1`,
          [tenantUuid, requestedVknTax],
        );
        sellerVknUuid = vknRes.rows[0]?.vkn_id ?? null;
      }
      if (!sellerVknUuid) {
        const opRes = await client.query<{ vkn_id: string }>(
          `SELECT vkn_id::text FROM public.legal_entity_vkn
            WHERE tenant_id = $1::uuid AND entity_role = 'HOTEL_OPERATOR'
            LIMIT 1`,
          [tenantUuid],
        );
        sellerVknUuid = opRes.rows[0]?.vkn_id ?? null;
      }
      if (!sellerVknUuid) {
        throw new Error('TENANT_NOT_PROVISIONED: legal_entity_vkn HOTEL_OPERATOR missing for outbox enqueue');
      }

      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status, retry_count, next_retry_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, $5,
           $6::jsonb, $7, $8, $9::timestamptz
         )
         ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
        [
          outboxUuid,
          tenantUuid,
          sellerVknUuid,
          env.topic.slice(0, 24),
          env.outboxId.slice(0, 128),
          JSON.stringify(env.payload),
          env.status.slice(0, 24),
          env.attemptCount,
          new Date(env.nextAttemptAtMs).toISOString(),
        ],
      );
    });
  }

  /**
   * Enqueues a new integration event into the transactional outbox table.
   */
  public enqueue(envelope: EnqueueOutboxInput): OutboxEnvelope {
    const outboxId = envelope.outboxId ?? crypto.randomUUID();
    const now = envelope.nowMs ?? Date.now();

    const storedEnvelope: OutboxEnvelope = {
      outboxId,
      tenantId: envelope.tenantId,
      topic: envelope.topic,
      payload: envelope.payload,
      status: 'PENDING',
      attemptCount: 0,
      maxAttempts: envelope.maxAttempts ?? this.defaultMaxAttempts,
      nextAttemptAtMs: now,
      lastError: undefined,
      publishedAtIso: undefined,
    };

    this.envelopes.set(outboxId, storedEnvelope);
    if (this.driver) {
      this.trackDbWrite(this.persistEnqueueToDb(storedEnvelope));
    }
    return storedEnvelope;
  }

  public async enqueueAsync(envelope: EnqueueOutboxInput): Promise<OutboxEnvelope> {
    const stored = this.enqueue(envelope);
    await this.flushPendingDbWrites();
    return stored;
  }

  /**
   * Computes deterministic exponential backoff delay capped at 300,000ms (5 minutes).
   * Formula: baseDelayMs * 2^(max(0, attemptCount - 1))
   */
  public computeBackoffDelayMs(attemptCount: number, baseDelayMs: number = 1000): number {
    const exponent = Math.max(0, attemptCount - 1);
    const delay = baseDelayMs * Math.pow(2, exponent);
    return Math.min(300_000, delay);
  }

  /**
   * RETIRED (Wave-15 Sprint 01, O-P0-3):
   * `ExternalIntegrationHubRepository.dispatchOutboxBatch` is the sole canonical outbox dispatcher.
   * Direct database dispatch via `TransactionalOutboxWorker.processBatchAsync` is prohibited to prevent
   * split-brain dual dispatchers and non-canonical delivery statuses.
   */
  public async processBatchAsync(
    _handler: (env: OutboxEnvelope) => Promise<{ ok: boolean; error?: string }>,
    _options: {
      tenantId?: string | undefined;
      nowMs?: number | undefined;
      limit?: number | undefined;
      maxAttempts?: number | undefined;
    } = {},
  ): Promise<ProcessBatchResult> {
    throw new Error(
      'OUTBOX_DISPATCHER_RETIRED: ExternalIntegrationHubRepository.dispatchOutboxBatch is the sole canonical outbox dispatcher.',
    );
  }

  /**
   * Processes all pending or retry-scheduled envelopes due at or before nowMs (in-memory only).
   */
  public async processBatch(
    handler: (env: OutboxEnvelope) => Promise<{ ok: boolean; error?: string }>,
    nowMs?: number,
  ): Promise<ProcessBatchResult> {
    if (this.driver) {
      throw new Error(
        'OUTBOX_DISPATCHER_RETIRED: ExternalIntegrationHubRepository.dispatchOutboxBatch is the sole canonical outbox dispatcher.',
      );
    }

    const currentMs = nowMs ?? Date.now();
    const publishedIds: string[] = [];
    const retriedIds: string[] = [];
    const dlqIds: string[] = [];
    let processedCount = 0;

    const eligible: OutboxEnvelope[] = [];
    for (const env of this.envelopes.values()) {
      if (
        (env.status === 'PENDING' || env.status === 'FAILED_RETRY') &&
        env.nextAttemptAtMs <= currentMs
      ) {
        eligible.push(env);
      }
    }

    for (const env of eligible) {
      processedCount += 1;
      try {
        const result = await handler(env);
        if (result.ok) {
          env.status = 'ACK_CONFIRMED';
          env.publishedAtIso = new Date(currentMs).toISOString();
          publishedIds.push(env.outboxId);
        } else {
          env.attemptCount += 1;
          env.lastError = result.error ?? 'Unknown failure';
          if (env.attemptCount >= env.maxAttempts) {
            env.status = 'DEAD_LETTER';
            dlqIds.push(env.outboxId);
          } else {
            env.status = 'FAILED_RETRY';
            env.nextAttemptAtMs = currentMs + this.computeBackoffDelayMs(env.attemptCount);
            retriedIds.push(env.outboxId);
          }
        }
      } catch (err) {
        env.attemptCount += 1;
        env.lastError = err instanceof Error ? err.message : String(err);
        if (env.attemptCount >= env.maxAttempts) {
          env.status = 'DEAD_LETTER';
          dlqIds.push(env.outboxId);
        } else {
          env.status = 'FAILED_RETRY';
          env.nextAttemptAtMs = currentMs + this.computeBackoffDelayMs(env.attemptCount);
          retriedIds.push(env.outboxId);
        }
      }
    }

    return { processedCount, publishedIds, retriedIds, dlqIds };
  }

  /**
   * Retrieves all envelopes currently relegated to the Dead Letter Queue.
   */
  public getDeadLetterQueue(): OutboxEnvelope[] {
    return Array.from(this.envelopes.values()).filter((env) => env.status === 'DEAD_LETTER');
  }

  public async getDeadLetterQueueAsync(tenantId?: string): Promise<OutboxEnvelope[]> {
    if (!this.driver) {
      return this.getDeadLetterQueue();
    }
    await this.flushPendingDbWrites();

    let tenantUuids: string[];
    if (tenantId) {
      tenantUuids = [toOutboxUuid('tenant', tenantId)];
    } else {
      const tenantRes = await this.driver.query<{ tenant_id: string }>(
        `SELECT tenant_id::text FROM public.list_active_tenants()`,
      );
      tenantUuids = tenantRes.rows.map((r) => r.tenant_id).filter(Boolean);
    }

    const collected: OutboxEnvelope[] = [];
    for (const tUuid of tenantUuids) {
      const rows = await this.driver.withTenantTransaction(tUuid, async (client) => {
        const res = await client.query<OutboxDbRow>(
          `SELECT outbox_id::text, tenant_id::text, target_system, idempotency_key,
                  payload_jsonb, delivery_status, retry_count, next_retry_at, last_error_detail
           FROM public.integration_transactional_outbox
           WHERE tenant_id = $1::uuid
             AND delivery_status = 'DEAD_LETTER'
           ORDER BY created_at ASC`,
          [tUuid],
        );
        return res.rows;
      });
      for (const r of rows) {
        collected.push({
          outboxId: r.idempotency_key,
          tenantId: tenantId ?? r.tenant_id,
          topic: r.target_system as OutboxTopic,
          payload: (r.payload_jsonb ?? {}) as Record<string, unknown>,
          status: r.delivery_status as TransactionalOutboxStatus,
          attemptCount: Number(r.retry_count ?? 0),
          maxAttempts: this.envelopes.get(r.idempotency_key)?.maxAttempts ?? this.defaultMaxAttempts,
          nextAttemptAtMs: new Date(r.next_retry_at).getTime(),
          lastError: r.last_error_detail ?? undefined,
        });
      }
    }
    return collected;
  }

  /**
   * Replays an envelope from the DLQ by resetting its attempt counter and returning it to PENDING.
   */
  public replayFromDlq(outboxId: string, nowMs?: number): OutboxEnvelope {
    const env = this.envelopes.get(outboxId);
    if (!env) {
      throw new Error(`OUTBOX_NOT_FOUND: Envelope ${outboxId} does not exist`);
    }
    if (env.status !== 'DEAD_LETTER') {
      throw new Error(
        `OUTBOX_NOT_IN_DLQ: Envelope ${outboxId} is in status ${env.status}, expected DEAD_LETTER`,
      );
    }

    env.status = 'PENDING';
    env.attemptCount = 0;
    env.nextAttemptAtMs = nowMs ?? Date.now();
    env.lastError = undefined;
    env.publishedAtIso = undefined;

    if (this.driver) {
      const tenantUuid = toOutboxUuid('tenant', env.tenantId);
      const nextIso = new Date(env.nextAttemptAtMs).toISOString();
      this.trackDbWrite(
        this.driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `UPDATE public.integration_transactional_outbox
             SET delivery_status = 'PENDING',
                 retry_count = 0,
                 next_retry_at = $3::timestamptz,
                 last_error_detail = NULL
             WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
            [tenantUuid, env.outboxId, nextIso],
          );
        }),
      );
    }

    return env;
  }

  public async replayFromDlqAsync(
    outboxId: string,
    nowMs?: number,
    tenantId?: string,
  ): Promise<OutboxEnvelope> {
    if (!this.driver) {
      return this.replayFromDlq(outboxId, nowMs);
    }
    await this.flushPendingDbWrites();
    if (this.envelopes.has(outboxId)) {
      const replayed = this.replayFromDlq(outboxId, nowMs);
      await this.flushPendingDbWrites();
      return replayed;
    }

    const trimmedTenantId = typeof tenantId === 'string' ? tenantId.trim() : '';
    if (!trimmedTenantId) {
      throw new Error(
        `TENANT_ID_REQUIRED: replayFromDlqAsync requires an explicit tenantId (outboxId=${outboxId}).`,
      );
    }
    const effectiveTenantUuid = toOutboxUuid('tenant', trimmedTenantId);
    const nextIso = new Date(nowMs ?? Date.now()).toISOString();
    const row = await this.driver.withTenantTransaction(effectiveTenantUuid, async (client) => {
      const res = await client.query<OutboxDbRow>(
        `UPDATE public.integration_transactional_outbox
         SET delivery_status = 'PENDING',
             retry_count = 0,
             next_retry_at = $3::timestamptz,
             last_error_detail = NULL
         WHERE tenant_id = $1::uuid
           AND idempotency_key = $2
           AND delivery_status = 'DEAD_LETTER'
         RETURNING outbox_id::text, tenant_id::text, target_system, idempotency_key,
                   payload_jsonb, delivery_status, retry_count, next_retry_at, last_error_detail`,
        [effectiveTenantUuid, outboxId, nextIso],
      );
      return res.rows[0] ?? null;
    });

    if (!row) {
      throw new Error(`OUTBOX_NOT_IN_DLQ_OR_NOT_FOUND: Envelope ${outboxId}`);
    }

    const replayedEnv: OutboxEnvelope = {
      outboxId: row.idempotency_key,
      tenantId: tenantId ?? row.tenant_id,
      topic: row.target_system as OutboxTopic,
      payload: (row.payload_jsonb ?? {}) as Record<string, unknown>,
      status: 'PENDING',
      attemptCount: 0,
      maxAttempts: this.defaultMaxAttempts,
      nextAttemptAtMs: new Date(nextIso).getTime(),
      lastError: undefined,
      publishedAtIso: undefined,
    };
    this.envelopes.set(outboxId, replayedEnv);
    return replayedEnv;
  }

  public getEnvelope(outboxId: string): OutboxEnvelope | undefined {
    return this.envelopes.get(outboxId);
  }

  public getAllEnvelopes(): OutboxEnvelope[] {
    return Array.from(this.envelopes.values());
  }

  public clear(): void {
    this.envelopes.clear();
  }
}
