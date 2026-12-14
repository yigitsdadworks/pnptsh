import crypto from 'node:crypto';
import type { DatabaseQueryClient } from './read-replica.js';
import type { SqlQueryDriver } from './pg-pool-driver.js';
import {
  EnvKvkkKmsProvider,
  PostgresSubjectEncryptionKeyRepository,
  decryptSubjectPiiFieldWithDek,
  encryptSubjectPiiFieldWithDek,
} from './kvkk-crypto-shredder-and-outbox-worker.js';

const MIN_BLIND_INDEX_KEY_LENGTH = 32;

function resolveBlindIndexKey(): string {
  const key = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  if (!key || key.length < MIN_BLIND_INDEX_KEY_LENGTH) {
    throw new Error('PII_BLIND_INDEX_KEY_NOT_CONFIGURED');
  }
  return key;
}

/**
 * Normalizes a TCKN or Passport number for deterministic HMAC blind-indexing:
 * trim, Turkish locale uppercase, remove whitespace, hyphens and dots.
 */
export function normalizeIdentityDocument(raw: string): string {
  const normalized = raw
    .trim()
    .toLocaleUpperCase('tr-TR')
    .replace(/[\s.-]+/g, '');
  if (!normalized) {
    throw new Error('IDENTITY_DOCUMENT_EMPTY');
  }
  return normalized;
}

/**
 * Computes HMAC-SHA256 hex blind index over a normalized identity document number.
 * Fails closed with PII_BLIND_INDEX_KEY_NOT_CONFIGURED if PANOPTES_PII_BLIND_INDEX_KEY
 * is absent or shorter than 32 characters.
 */
export function computeIdentityDocBlindIndex(raw: string): string {
  const key = resolveBlindIndexKey();
  const normalized = normalizeIdentityDocument(raw);
  return crypto.createHmac('sha256', key).update(normalized, 'utf8').digest('hex');
}

export interface EncryptedProfileIdentityFields {
  readonly tcknEncrypted: string | null;
  readonly passportEncrypted: string | null;
  readonly identityDocBlindIndex: string;
  readonly keyVersion: number;
}

/**
 * Encrypts a guest's identity document number with their per-subject AES-256-GCM DEK
 * and computes the HMAC-SHA256 blind index within the caller's tenant transaction.
 */
export async function encryptProfileIdentityFieldsTx(
  driver: SqlQueryDriver,
  client: DatabaseQueryClient,
  input: {
    readonly profileId: string;
    readonly tenantId: string;
    readonly rawDocument: string;
    readonly identityDocType?: string | null | undefined;
  },
): Promise<EncryptedProfileIdentityFields> {
  const trimmed = input.rawDocument.trim();
  const identityDocBlindIndex = computeIdentityDocBlindIndex(trimmed);
  const keyRepo = new PostgresSubjectEncryptionKeyRepository({
    driver,
    kmsProvider: new EnvKvkkKmsProvider(),
  });
  const { dekBuffer, keyVersion } = await keyRepo.ensureOrLoadSubjectDekTx(client, {
    profileId: input.profileId,
    tenantId: input.tenantId,
  });

  try {
    const normalizedType = (input.identityDocType ?? '').trim().toUpperCase();
    const isTckn =
      normalizedType === 'TCKK' ||
      normalizedType === 'TC_KIMLIK_KARTI' ||
      (!normalizedType && /^\d{11}$/.test(trimmed));

    const tcknEncrypted = isTckn
      ? encryptSubjectPiiFieldWithDek(trimmed, dekBuffer, keyVersion)
      : null;
    const passportEncrypted = !isTckn
      ? encryptSubjectPiiFieldWithDek(trimmed, dekBuffer, keyVersion)
      : null;

    return {
      tcknEncrypted,
      passportEncrypted,
      identityDocBlindIndex,
      keyVersion,
    };
  } finally {
    dekBuffer.fill(0);
  }
}

/**
 * Decrypts a golden_profile row's encrypted identity document (`tckn_encrypted` or `passport_encrypted`)
 * using the subject's DEK. Returns `null` if no ciphertext is present or if the subject's DEK was shredded.
 */
export async function decryptProfileIdentityFieldTx(
  driver: SqlQueryDriver,
  client: DatabaseQueryClient,
  input: {
    readonly profileId: string;
    readonly tenantId: string;
    readonly tcknEncrypted: string | null | undefined;
    readonly passportEncrypted: string | null | undefined;
  },
): Promise<string | null> {
  const envelope = input.tcknEncrypted?.trim() || input.passportEncrypted?.trim() || '';
  if (!envelope) {
    return null;
  }
  const keyRepo = new PostgresSubjectEncryptionKeyRepository({
    driver,
    kmsProvider: new EnvKvkkKmsProvider(),
  });
  let dekBuffer: Buffer | null = null;
  try {
    const loaded = await keyRepo.loadSubjectDekTx(client, {
      profileId: input.profileId,
      tenantId: input.tenantId,
    });
    if (!loaded) {
      return null;
    }
    dekBuffer = loaded.dekBuffer;
    return decryptSubjectPiiFieldWithDek(envelope, dekBuffer);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes('SUBJECT_KEY_SHREDDED_UNRECOVERABLE') ||
      msg.includes('INVALID_PII_CIPHER_ENVELOPE') ||
      msg.includes('Unsupported state or unable to authenticate data') ||
      msg.includes('unable to authenticate data')
    ) {
      return null;
    }
    throw err;
  } finally {
    if (dekBuffer) {
      dekBuffer.fill(0);
    }
  }
}
