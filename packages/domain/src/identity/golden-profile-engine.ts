import {
  isValidTckn,
  canonicalizeJson,
} from '@panoptesh/kernel';
import {
  PostgresSubjectEncryptionKeyRepository,
  EnvKvkkKmsProvider,
  encryptSubjectPiiFieldWithDek,
  decryptSubjectPiiFieldWithDek,
  getSharedPostgresPoolDriver,
  type KvkkKmsProvider,
  type SqlQueryDriver,
} from '@panoptesh/db';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'crypto';

// ============================================================================
// Types: Golden Guest & Owner Profile
// ============================================================================

export interface GoldenProfile {
  readonly profileId: string;
  readonly tenantId?: string | undefined;
  readonly tckn?: string | undefined;
  readonly passportNumber?: string | undefined;
  readonly nationalityCountryCode?: string | undefined;
  readonly fullName: string;
  readonly birthDate?: string | undefined; // YYYY-MM-DD
  readonly phoneE164?: string | undefined;
  readonly email?: string | undefined;
  readonly residentialAddress?: string | undefined;
  readonly deededTimeshareShareIds?: readonly string[] | undefined;
  readonly loyaltyTier?: ('CLASSIC' | 'SILVER' | 'GOLD' | 'PLATINUM') | undefined;
  readonly specialAllergyNotes?: string | undefined;
  readonly isMerged?: boolean | undefined;
  readonly mergedIntoProfileId?: string | undefined;
  readonly piiKeyStatus: 'ACTIVE_ENCRYPTED' | 'SHREDDED_ANONYMIZED';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type DeduplicationDecision = 'AUTO_MERGE' | 'MANUAL_REVIEW_SUGGESTION' | 'DISTINCT_PROFILE';

export interface ProfileMatchScore {
  readonly candidateProfileId: string;
  readonly targetProfileId: string;
  readonly totalScore: number;
  readonly decision: DeduplicationDecision;
  readonly matchedSignals: readonly string[];
}

export interface MergeResult {
  readonly primaryProfile: GoldenProfile;
  readonly secondaryProfile: GoldenProfile;
  readonly mergedAt: string;
  readonly matchSignals: readonly string[];
}

// ============================================================================
// 1. Golden Guest & Owner Profile Deduplication & Merge
// ============================================================================

export function normalizeName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ş/g, 'S')
    .replace(/İ/g, 'I')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C')
    .replace(/\s+/g, ' ');
}

export function normalizePhone(phone: string): string {
  // Normalize Turkish and international phones to +E.164
  let cleaned = phone.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = '+90' + cleaned.slice(1);
  } else if (!cleaned.startsWith('+') && cleaned.length === 10) {
    cleaned = '+90' + cleaned;
  }
  return cleaned;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Deterministically evaluates identity match score between two profiles:
 * - Verified TCKN exact match: 100 pts (statutory direct identifier)
 * - Deeded Timeshare contract link: 100 pts
 * - Passport + Country match: 95 pts
 * - Normalized Phone: 40 pts
 * - Normalized Email: 30 pts
 * - Normalized Full Name: 20 pts
 */
export function scoreProfileMatch(
  profileA: GoldenProfile,
  profileB: GoldenProfile,
): ProfileMatchScore {
  const matchedSignals: string[] = [];
  let score = 0;

  // Check for conflicting statutory identity documents (e.g. husband & wife co-owning the same Tapu deed)
  const hasDistinctTckn = Boolean(
    profileA.tckn &&
      profileB.tckn &&
      profileA.tckn.trim().length > 0 &&
      profileB.tckn.trim().length > 0 &&
      profileA.tckn.trim() !== profileB.tckn.trim(),
  );
  const hasDistinctPassport = Boolean(
    profileA.passportNumber &&
      profileB.passportNumber &&
      profileA.passportNumber.trim().length > 0 &&
      profileB.passportNumber.trim().length > 0 &&
      profileA.passportNumber.trim().toUpperCase() !== profileB.passportNumber.trim().toUpperCase(),
  );
  const firstNameA = profileA.fullName ? normalizeName(profileA.fullName).split(' ')[0] : '';
  const firstNameB = profileB.fullName ? normalizeName(profileB.fullName).split(' ')[0] : '';
  const hasDistinctFirstName = Boolean(
    firstNameA && firstNameB && firstNameA !== firstNameB,
  );
  const isDistinctCoOwnerIdentity =
    hasDistinctTckn || hasDistinctPassport || hasDistinctFirstName;

  // 1. TCKN Match
  if (profileA.tckn && profileB.tckn) {
    const tcknA = profileA.tckn.trim();
    const tcknB = profileB.tckn.trim();
    if (tcknA === tcknB && isValidTckn(tcknA)) {
      score += 100;
      matchedSignals.push('STATUTORY_TCKN_EXACT_MATCH');
    }
  }

  // 2. Deeded Timeshare Share / Tapu Contract link
  if (
    profileA.deededTimeshareShareIds &&
    profileB.deededTimeshareShareIds &&
    profileA.deededTimeshareShareIds.length > 0 &&
    profileB.deededTimeshareShareIds.length > 0
  ) {
    const sharesB = new Set(profileB.deededTimeshareShareIds);
    const commonShares = profileA.deededTimeshareShareIds.filter((s) => sharesB.has(s));
    if (commonShares.length > 0) {
      if (isDistinctCoOwnerIdentity) {
        score += 65;
        matchedSignals.push(`CO_OWNER_SHARED_DEED_REVIEW (${commonShares.join(',')})`);
      } else {
        score += 100;
        matchedSignals.push(`DEEDED_TIMESHARE_TAPU_LINK (${commonShares.join(',')})`);
      }
    }
  }

  // 3. Passport & Country Match
  if (profileA.passportNumber && profileB.passportNumber) {
    const passA = profileA.passportNumber.trim().toUpperCase();
    const passB = profileB.passportNumber.trim().toUpperCase();
    if (passA === passB) {
      const countryA = profileA.nationalityCountryCode?.trim().toUpperCase();
      const countryB = profileB.nationalityCountryCode?.trim().toUpperCase();
      if (!countryA || !countryB || countryA === countryB) {
        score += 95;
        matchedSignals.push('PASSPORT_EXACT_MATCH');
      }
    }
  }

  // 4. Phone Match
  if (profileA.phoneE164 && profileB.phoneE164) {
    const pA = normalizePhone(profileA.phoneE164);
    const pB = normalizePhone(profileB.phoneE164);
    if (pA === pB && pA.length >= 8) {
      score += 40;
      matchedSignals.push('PHONE_E164_MATCH');
    }
  }

  // 5. Email Match
  if (profileA.email && profileB.email) {
    const eA = normalizeEmail(profileA.email);
    const eB = normalizeEmail(profileB.email);
    if (eA === eB && eA.includes('@')) {
      score += 30;
      matchedSignals.push('EMAIL_MATCH');
    }
  }

  // 6. Full Name Match
  if (profileA.fullName && profileB.fullName) {
    const nA = normalizeName(profileA.fullName);
    const nB = normalizeName(profileB.fullName);
    if (nA === nB && nA.length > 2) {
      score += 20;
      matchedSignals.push('FULL_NAME_NORMALIZED_MATCH');
    }
  }

  let decision: DeduplicationDecision = 'DISTINCT_PROFILE';
  if ((hasDistinctTckn || hasDistinctPassport) && score >= 60) {
    // Never auto-merge two profiles with conflicting statutory TCKNs or Passports (e.g. spouses sharing phone/email/deed)
    decision = 'MANUAL_REVIEW_SUGGESTION';
    if (score >= 90) {
      score = 65;
    }
  } else if (score >= 90) {
    decision = 'AUTO_MERGE';
  } else if (score >= 60) {
    decision = 'MANUAL_REVIEW_SUGGESTION';
  }

  return {
    candidateProfileId: profileA.profileId,
    targetProfileId: profileB.profileId,
    totalScore: score,
    decision,
    matchedSignals,
  };
}

/**
 * Merges a secondary duplicate profile into a canonical primary profile,
 * consolidating contact info, preferences, deeded shares, and updating
 * pointers with immutable audit timestamps.
 */
export function mergeProfiles(
  primary: GoldenProfile,
  secondary: GoldenProfile,
): MergeResult {
  const match = scoreProfileMatch(primary, secondary);
  const now = new Date().toISOString();

  // Combine deeded shares
  const primaryShares = primary.deededTimeshareShareIds ?? [];
  const secondaryShares = secondary.deededTimeshareShareIds ?? [];
  const combinedShares = Array.from(new Set([...primaryShares, ...secondaryShares]));

  // Combine allergy notes
  let combinedAllergies = primary.specialAllergyNotes;
  if (secondary.specialAllergyNotes && !combinedAllergies?.includes(secondary.specialAllergyNotes)) {
    combinedAllergies = combinedAllergies
      ? `${combinedAllergies}; ${secondary.specialAllergyNotes}`
      : secondary.specialAllergyNotes;
  }

  const updatedPrimary: GoldenProfile = {
    ...primary,
    tckn: primary.tckn || secondary.tckn,
    passportNumber: primary.passportNumber || secondary.passportNumber,
    nationalityCountryCode: primary.nationalityCountryCode || secondary.nationalityCountryCode,
    phoneE164: primary.phoneE164 || secondary.phoneE164,
    email: primary.email || secondary.email,
    residentialAddress: primary.residentialAddress || secondary.residentialAddress,
    deededTimeshareShareIds: combinedShares.length > 0 ? combinedShares : undefined,
    specialAllergyNotes: combinedAllergies,
    updatedAt: now,
  };

  const updatedSecondary: GoldenProfile = {
    ...secondary,
    isMerged: true,
    mergedIntoProfileId: primary.profileId,
    updatedAt: now,
  };

  return {
    primaryProfile: updatedPrimary,
    secondaryProfile: updatedSecondary,
    mergedAt: now,
    matchSignals: match.matchedSignals,
  };
}

// ============================================================================
// 2. KVKK Per-Subject Crypto-Shredding (Law 6698 Art. 11 & VUK 253 Guard)
// ============================================================================

export interface ImmutableFinancialLedgerRecord {
  readonly entryId: string;
  readonly voucherOrInvoiceNo: string;
  readonly businessDate: string;
  readonly grossAmountFormatted: string;
  readonly sellerVknId: string;
  readonly statutoryRetentionRule: 'VUK_253_5_YEARS' | 'TTK_82_10_YEARS';
}

export interface SubjectEncryptedFieldCipher {
  readonly ivHex: string;
  readonly authTagHex: string;
  readonly ciphertextHex: string;
}

export interface SubjectDekEnvelopeRecord {
  readonly subjectProfileId: string;
  readonly tenantId?: string | undefined;
  readonly dekBuffer: Buffer;
  readonly keyFingerprintSha256: string;
  readonly encryptedFields: Readonly<Record<string, SubjectEncryptedFieldCipher>>;
  isShredded: boolean;
}

export interface SubjectEncryptionKeyRepositoryPort {
  getSubjectDek(subjectProfileId: string): SubjectDekEnvelopeRecord | undefined;
  saveSubjectDek(record: SubjectDekEnvelopeRecord): void;
  deleteSubjectDek(
    subjectProfileId: string,
    options?: { readonly tenantId?: string | undefined; readonly dsarId?: string | undefined },
  ): void;
  persistSubjectDekAsync?(record: SubjectDekEnvelopeRecord): Promise<void>;
  shredSubjectAndProfileAsync?(
    subjectProfileId: string,
    options?: { readonly tenantId?: string | undefined; readonly dsarId?: string | undefined },
  ): Promise<void>;
}

export type KmsProvider = KvkkKmsProvider;
export const EnvKekKmsProvider = EnvKvkkKmsProvider;

export interface PostgresBackedSubjectEncryptionKeyRepositoryOptions {
  readonly driver: SqlQueryDriver;
  readonly defaultTenantId?: string | undefined;
  readonly masterKekHex?: string | undefined;
  readonly kmsProvider?: KmsProvider | undefined;
}

/**
 * Production PostgreSQL adapter for `SubjectEncryptionKeyRepositoryPort` backed by
 * `public.subject_encryption_keys` (AES-256-GCM wrapped DEKs via `KmsProvider`)
 * and `public.golden_profile`. Zero in-memory-only fallback vault.
 */
export class PostgresBackedSubjectEncryptionKeyRepository implements SubjectEncryptionKeyRepositoryPort {
  private readonly cache = new Map<string, SubjectDekEnvelopeRecord>();
  private readonly pgRepo: PostgresSubjectEncryptionKeyRepository;
  private readonly defaultTenantId: string | undefined;
  private readonly pendingWrites: Promise<void>[] = [];

  constructor(options: PostgresBackedSubjectEncryptionKeyRepositoryOptions) {
    this.pgRepo = new PostgresSubjectEncryptionKeyRepository({
      driver: options.driver,
      masterKekHex: options.masterKekHex,
      kmsProvider: options.kmsProvider,
    });
    this.defaultTenantId = options.defaultTenantId;
  }

  public getSubjectDek(subjectProfileId: string): SubjectDekEnvelopeRecord | undefined {
    return this.cache.get(subjectProfileId);
  }

  public saveSubjectDek(record: SubjectDekEnvelopeRecord): void {
    this.cache.set(record.subjectProfileId, record);
    this.pendingWrites.push(this.persistSubjectDekAsync(record));
  }

  public deleteSubjectDek(
    subjectProfileId: string,
    options?: { readonly tenantId?: string | undefined; readonly dsarId?: string | undefined },
  ): void {
    const existing = this.cache.get(subjectProfileId);
    this.cache.delete(subjectProfileId);
    const tenantId = options?.tenantId ?? existing?.tenantId ?? this.defaultTenantId;
    if (!tenantId) {
      throw new Error(
        `MISSING_SUBJECT_TENANT_ID: tenantId is required to shred subject key ${subjectProfileId} in PostgreSQL.`,
      );
    }
    this.pendingWrites.push(
      this.shredSubjectAndProfileAsync(subjectProfileId, {
        tenantId,
        dsarId: options?.dsarId,
      }),
    );
  }

  public async persistSubjectDekAsync(record: SubjectDekEnvelopeRecord): Promise<void> {
    const tenantId = record.tenantId ?? this.defaultTenantId;
    if (!tenantId) {
      throw new Error(
        `MISSING_SUBJECT_TENANT_ID: tenantId is required to persist subject key ${record.subjectProfileId} in PostgreSQL.`,
      );
    }
    await this.pgRepo.upsertSubjectEncryptionKey({
      profileId: record.subjectProfileId,
      tenantId,
      dekBuffer: Buffer.from(record.dekBuffer),
    });
  }

  public async shredSubjectAndProfileAsync(
    subjectProfileId: string,
    options?: { readonly tenantId?: string | undefined; readonly dsarId?: string | undefined },
  ): Promise<void> {
    const tenantId = options?.tenantId ?? this.defaultTenantId;
    if (!tenantId) {
      throw new Error(
        `MISSING_SUBJECT_TENANT_ID: tenantId is required to shred subject key ${subjectProfileId} in PostgreSQL.`,
      );
    }
    await this.pgRepo.shredSubjectEncryptionKeyAndProfile({
      profileId: subjectProfileId,
      tenantId,
      dsarId: options?.dsarId ?? null,
    });
  }

  public async loadSubjectDekFromPostgresAsync(
    subjectProfileId: string,
    tenantId = this.defaultTenantId,
  ): Promise<Buffer | null> {
    if (!tenantId) {
      throw new Error(
        `MISSING_SUBJECT_TENANT_ID: tenantId is required to load subject key ${subjectProfileId} from PostgreSQL.`,
      );
    }
    const row = await this.pgRepo.getSubjectEncryptionKey(subjectProfileId, tenantId);
    if (!row || row.shreddedAt !== null || row.dekBuffer === null) {
      return null;
    }
    return row.dekBuffer;
  }

  public encryptPiiField(plaintext: string, dekBuffer: Buffer, keyVersion = 1): string {
    return encryptSubjectPiiFieldWithDek(plaintext, dekBuffer, keyVersion);
  }

  public decryptPiiField(ciphertextEnvelope: string, dekBuffer: Buffer): string {
    return decryptSubjectPiiFieldWithDek(ciphertextEnvelope, dekBuffer);
  }

  public async flushPendingWrites(): Promise<void> {
    if (this.pendingWrites.length === 0) return;
    const batch = this.pendingWrites.splice(0, this.pendingWrites.length);
    await Promise.all(batch);
  }
}

export const PostgresSubjectEncryptionKeyVault = PostgresBackedSubjectEncryptionKeyRepository;

let defaultSubjectKeyVault: SubjectEncryptionKeyRepositoryPort | null = null;

export function getDefaultSubjectEncryptionKeyRepository(): SubjectEncryptionKeyRepositoryPort {
  if (defaultSubjectKeyVault) {
    return defaultSubjectKeyVault;
  }
  const dbUrl = process.env['DATABASE_URL']?.trim();
  if (!dbUrl) {
    throw new Error(
      'SUBJECT_KEY_VAULT_NOT_CONFIGURED: PostgreSQL DATABASE_URL or setDefaultSubjectEncryptionKeyRepository(...) is required (in-memory vault removed).',
    );
  }
  defaultSubjectKeyVault = new PostgresBackedSubjectEncryptionKeyRepository({
    driver: getSharedPostgresPoolDriver(),
    defaultTenantId: process.env['PANOPTES_DEFAULT_TENANT_UUID']?.trim() || undefined,
  });
  return defaultSubjectKeyVault;
}

export function setDefaultSubjectEncryptionKeyRepository(
  repository: SubjectEncryptionKeyRepositoryPort,
): void {
  defaultSubjectKeyVault = repository;
}

export function registerSubjectPiiEncryptionKey(
  profile: GoldenProfile,
  repository: SubjectEncryptionKeyRepositoryPort = getDefaultSubjectEncryptionKeyRepository(),
): SubjectDekEnvelopeRecord {
  const existing = repository.getSubjectDek(profile.profileId);
  if (existing && !existing.isShredded) {
    return existing;
  }

  const dekBuffer = randomBytes(32);
  const keyFingerprintSha256 = createHash('sha256').update(dekBuffer).digest('hex');

  const piiMap: Record<string, string> = {
    fullName: profile.fullName,
  };
  if (profile.tckn) piiMap.tckn = profile.tckn;
  if (profile.passportNumber) piiMap.passportNumber = profile.passportNumber;
  if (profile.phoneE164) piiMap.phoneE164 = profile.phoneE164;
  if (profile.email) piiMap.email = profile.email;
  if (profile.birthDate) piiMap.birthDate = profile.birthDate;
  if (profile.residentialAddress) piiMap.residentialAddress = profile.residentialAddress;
  if (profile.specialAllergyNotes) piiMap.specialAllergyNotes = profile.specialAllergyNotes;

  const encryptedFields: Record<string, SubjectEncryptedFieldCipher> = {};
  for (const [field, plaintext] of Object.entries(piiMap)) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', dekBuffer, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    encryptedFields[field] = {
      ivHex: iv.toString('hex'),
      authTagHex: authTag.toString('hex'),
      ciphertextHex: ciphertext.toString('hex'),
    };
  }

  const record: SubjectDekEnvelopeRecord = {
    subjectProfileId: profile.profileId,
    tenantId: profile.tenantId,
    dekBuffer,
    keyFingerprintSha256,
    encryptedFields,
    isShredded: false,
  };

  repository.saveSubjectDek(record);
  return record;
}

export async function registerSubjectPiiEncryptionKeyAsync(
  profile: GoldenProfile,
  repository: SubjectEncryptionKeyRepositoryPort = getDefaultSubjectEncryptionKeyRepository(),
): Promise<SubjectDekEnvelopeRecord> {
  const record = registerSubjectPiiEncryptionKey(profile, repository);
  if (repository instanceof PostgresBackedSubjectEncryptionKeyRepository) {
    await repository.flushPendingWrites();
  } else if (repository.persistSubjectDekAsync) {
    await repository.persistSubjectDekAsync(record);
  }
  return record;
}

export interface KvkkShreddingReceipt {
  readonly receiptId: string;
  readonly subjectProfileId: string;
  readonly shreddedAt: string;
  readonly piiKeyStatus: 'SHREDDED_ANONYMIZED';
  readonly destroyedFields: readonly string[];
  readonly destroyedKeyFingerprintSha256: string;
  readonly dekZeroizedInPlace: boolean;
  readonly ciphertextVerifiedUnrecoverable: boolean;
  readonly preservedFinancialRecordsCount: number;
  readonly preservedFinancialRecordsAuditHash: string;
  readonly confirmationProofHash: string;
}

export interface ShredPiiEnvelopeResult {
  readonly anonymizedProfile: GoldenProfile;
  readonly receipt: KvkkShreddingReceipt;
}

export interface ShredGuestPiiOptions {
  readonly dsarId?: string | undefined;
  readonly tenantId?: string | undefined;
}

/**
 * Destroys subject's 32-byte AES-256-GCM data encryption key via in-place zero-fill (dekBuffer.fill(0)),
 * verifies that AES-256-GCM decryption with the wiped key throws, replaces PII with '[KVKK_SHREDDED]',
 * persists DEK shredding (`encrypted_dek = NULL, shredded_at = NOW()`) & `public.golden_profile` erasure
 * when backed by PostgreSQL, while strictly PRESERVING immutable statutory financial/tax ledger records (VUK 253 / TTK 82).
 */
export function shredGuestPiiEnvelope(
  profile: GoldenProfile,
  immutableFinancialRecords: readonly ImmutableFinancialLedgerRecord[] = [],
  repository: SubjectEncryptionKeyRepositoryPort = getDefaultSubjectEncryptionKeyRepository(),
  options?: ShredGuestPiiOptions,
): ShredPiiEnvelopeResult {
  const receiptId = randomUUID();
  const shreddedAt = new Date().toISOString();

  // Locate or allocate subject's 32-byte AES-256-GCM DEK
  const dekRecord = registerSubjectPiiEncryptionKey(profile, repository);
  const destroyedKeyFingerprintSha256 = dekRecord.keyFingerprintSha256;
  const dekBuffer = dekRecord.dekBuffer;

  // Zero-fill the 32-byte DEK buffer in place
  dekBuffer.fill(0);
  dekRecord.isShredded = true;
  repository.deleteSubjectDek(profile.profileId, {
    tenantId: options?.tenantId ?? profile.tenantId,
    dsarId: options?.dsarId,
  });

  const dekZeroizedInPlace = dekBuffer.every((byte) => byte === 0);

  // Verify that attempting AES-256-GCM decryption with the zeroized DEK fails authentication
  let ciphertextVerifiedUnrecoverable = false;
  const sampleCipher = dekRecord.encryptedFields.fullName;
  if (sampleCipher) {
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        dekBuffer,
        Buffer.from(sampleCipher.ivHex, 'hex'),
      );
      decipher.setAuthTag(Buffer.from(sampleCipher.authTagHex, 'hex'));
      Buffer.concat([
        decipher.update(Buffer.from(sampleCipher.ciphertextHex, 'hex')),
        decipher.final(),
      ]);
      ciphertextVerifiedUnrecoverable = false;
    } catch {
      ciphertextVerifiedUnrecoverable = true;
    }
  }

  // Canonical SHA-256 digest over preserved financial records to prove zero alteration
  const preservedRecordsDigest = createHash('sha256')
    .update(canonicalizeJson(immutableFinancialRecords))
    .digest('hex');

  const destroyedFields: string[] = [
    'fullName',
    'phoneE164',
    'email',
    'birthDate',
    'residentialAddress',
    'specialAllergyNotes',
  ];

  if (profile.tckn) {
    destroyedFields.push('tckn');
  }
  if (profile.passportNumber) {
    destroyedFields.push('passportNumber');
  }

  // Anonymized profile: PII fields replaced with '[KVKK_SHREDDED]'
  const anonymizedProfile: GoldenProfile = {
    ...profile,
    tckn: profile.tckn ? '[KVKK_SHREDDED]' : undefined,
    passportNumber: profile.passportNumber ? '[KVKK_SHREDDED]' : undefined,
    fullName: '[KVKK_SHREDDED]',
    birthDate: undefined,
    phoneE164: undefined,
    email: undefined,
    residentialAddress: undefined,
    specialAllergyNotes: undefined,
    piiKeyStatus: 'SHREDDED_ANONYMIZED',
    updatedAt: shreddedAt,
  };

  const confirmationProofHash = createHash('sha256')
    .update(
      `${receiptId}\x00${profile.profileId}\x00${shreddedAt}\x00${destroyedKeyFingerprintSha256}\x00${preservedRecordsDigest}`,
    )
    .digest('hex');

  const receipt: KvkkShreddingReceipt = {
    receiptId,
    subjectProfileId: profile.profileId,
    shreddedAt,
    piiKeyStatus: 'SHREDDED_ANONYMIZED',
    destroyedFields,
    destroyedKeyFingerprintSha256,
    dekZeroizedInPlace,
    ciphertextVerifiedUnrecoverable,
    preservedFinancialRecordsCount: immutableFinancialRecords.length,
    preservedFinancialRecordsAuditHash: preservedRecordsDigest,
    confirmationProofHash,
  };

  return {
    anonymizedProfile,
    receipt,
  };
}

export const executeKvkkCryptoShredding = shredGuestPiiEnvelope;

export async function shredGuestPiiEnvelopeAsync(
  profile: GoldenProfile,
  immutableFinancialRecords: readonly ImmutableFinancialLedgerRecord[] = [],
  repository: SubjectEncryptionKeyRepositoryPort = getDefaultSubjectEncryptionKeyRepository(),
  options?: ShredGuestPiiOptions,
): Promise<ShredPiiEnvelopeResult> {
  const result = shredGuestPiiEnvelope(
    profile,
    immutableFinancialRecords,
    repository,
    options,
  );
  if (repository instanceof PostgresBackedSubjectEncryptionKeyRepository) {
    await repository.flushPendingWrites();
  } else if (repository.shredSubjectAndProfileAsync) {
    await repository.shredSubjectAndProfileAsync(profile.profileId, {
      tenantId: options?.tenantId ?? profile.tenantId,
      dsarId: options?.dsarId,
    });
  }
  return result;
}

// ============================================================================
// 3. Law 6563 İYS Commercial Electronic Message Consent Gate
// ============================================================================

export type IysChannel = 'SMS' | 'EMAIL' | 'CALL' | 'WHATSAPP' | 'PUSH';
export type CommunicationMessageType = 'COMMERCIAL_PROMOTION' | 'TRANSACTIONAL_OPERATIONAL';

export interface IysRecipientConsent {
  readonly recipientId: string;
  readonly iysStatus: 'ONAY' | 'RET';
  readonly consentDate?: string | undefined;
  readonly consentSource?: ('WEB_OPT_IN' | 'PHYSICAL_REG_CARD' | 'E_DEVLET_IYS') | undefined;
  readonly allowedChannels: Partial<Record<IysChannel, boolean>>;
}

export class IysConsentRequiredError extends Error {
  constructor(recipientId: string, channel: IysChannel, reason: string) {
    super(`Law 6563 İYS Commercial Consent Violation for ${recipientId} via ${channel}: ${reason}`);
    this.name = 'IysConsentRequiredError';
  }
}

export interface IysConsentCheckResult {
  readonly allowed: boolean;
  readonly reason: 'EXEMPT_TRANSACTIONAL' | 'IYS_ONAY_VALID' | 'IYS_STATUS_NOT_ONAY' | 'CHANNEL_NOT_PERMITTED' | 'CONSENT_RECORD_MISSING';
}

/**
 * Law 6563 İYS Commercial Consent Gate:
 * Operational messages (check-in QR, invoice, security alert) are statutory exemptions.
 * Commercial/promotional messages REQUIRE iysStatus === 'ONAY' and channel consent.
 */
export function assertIysCommercialConsent(
  consent: IysRecipientConsent | undefined,
  channel: IysChannel,
  messageType: CommunicationMessageType,
): IysConsentCheckResult {
  // 1. Transactional / Operational exemption under Law 6563 Art. 6
  if (messageType === 'TRANSACTIONAL_OPERATIONAL') {
    return {
      allowed: true,
      reason: 'EXEMPT_TRANSACTIONAL',
    };
  }

  // 2. Promotional messages require valid active consent
  if (!consent) {
    throw new IysConsentRequiredError(
      'UNKNOWN_RECIPIENT',
      channel,
      'No İYS commercial consent record found for recipient.',
    );
  }

  if (consent.iysStatus !== 'ONAY') {
    throw new IysConsentRequiredError(
      consent.recipientId,
      channel,
      `Recipient İYS status is '${consent.iysStatus}', promotional messaging prohibited.`,
    );
  }

  if (!consent.allowedChannels[channel]) {
    throw new IysConsentRequiredError(
      consent.recipientId,
      channel,
      `Recipient has not consented to promotional messaging on channel '${channel}'.`,
    );
  }

  return {
    allowed: true,
    reason: 'IYS_ONAY_VALID',
  };
}

// ============================================================================
// 4. Pre-Shift SGK İşe Giriş Operational Assignment Gate
// ============================================================================

export type ResortStaffOperationalTask =
  | 'HK_CLEANING'
  | 'POS_CASHIER'
  | 'SPA_THERAPIST'
  | 'CMMS_MAINTENANCE'
  | 'SECURITY_PATROL'
  | 'FRONT_DESK'
  | 'KITCHEN_PREP';

export interface StaffSgkProfile {
  readonly staffUserId: string;
  readonly fullName: string;
  readonly tckn: string;
  readonly sgkSicilNo: string;
  readonly sgkIseGirisBildirgesiAckNo?: string | undefined;
  readonly sgkStatus: 'ACTIVE' | 'PENDING_REGISTRATION' | 'TERMINATED' | 'UNREGISTERED';
  readonly hireDate: string; // YYYY-MM-DD
}

export class SgkPreShiftGateError extends Error {
  constructor(staffId: string, task: ResortStaffOperationalTask, reason: string) {
    super(`SGK Pre-Shift Operational Gate Blocked for staff ${staffId} on task ${task}: ${reason}`);
    this.name = 'SgkPreShiftGateError';
  }
}

export interface SgkPreShiftCheckResult {
  readonly allowed: boolean;
  readonly staffUserId: string;
  readonly verifiedAckNo: string;
  readonly task: ResortStaffOperationalTask;
}

/**
 * Pre-Shift SGK İşe Giriş Operational Gate:
 * Blocks staff assignment to any operational resort task unless statutory
 * 'sgkIseGirisBildirgesiAckNo' is verified active and shift date >= hire date.
 */
export function assertStaffSgkPreShiftGate(
  staff: StaffSgkProfile,
  task: ResortStaffOperationalTask,
  shiftDate: string, // YYYY-MM-DD
): SgkPreShiftCheckResult {
  if (staff.sgkStatus !== 'ACTIVE') {
    throw new SgkPreShiftGateError(
      staff.staffUserId,
      task,
      `Staff SGK status is '${staff.sgkStatus}'. Must be 'ACTIVE'.`,
    );
  }

  if (!staff.sgkIseGirisBildirgesiAckNo || staff.sgkIseGirisBildirgesiAckNo.trim().length < 8) {
    throw new SgkPreShiftGateError(
      staff.staffUserId,
      task,
      'Statutory SGK İşe Giriş Bildirgesi Acknowledgement Number is missing or invalid.',
    );
  }

  // Shift cannot precede statutory employment hire date
  if (shiftDate < staff.hireDate) {
    throw new SgkPreShiftGateError(
      staff.staffUserId,
      task,
      `Shift date ${shiftDate} precedes statutory hire date ${staff.hireDate}.`,
    );
  }

  return {
    allowed: true,
    staffUserId: staff.staffUserId,
    verifiedAckNo: staff.sgkIseGirisBildirgesiAckNo,
    task,
  };
}
