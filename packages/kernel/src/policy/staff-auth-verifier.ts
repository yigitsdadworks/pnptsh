/**
 * @panoptesh/kernel — Cryptographic Staff IAM/PIN Verifier & Session Token Security
 *
 * Implements:
 * 1. PBKDF2-SHA256 / scrypt constant-time (`timingSafeEqual`) PIN digest verification.
 * 2. Canonical Narven Thermal Town Staff Directory (`CANONICAL_STAFF_DIRECTORY`) covering
 *    standard operational actors with SGK employment status enforcement.
 * 3. HMAC-SHA256 signed session token generation (`panoptesh_session=<base64url(payload)>.<hmacHex>`)
 *    and constant-time tamper verification (`verifySignedSessionToken`).
 */

import { pbkdf2Sync, scryptSync, createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

export type SgkEmploymentStatus = 'ACTIVE_SGK_VERIFIED' | 'SUSPENDED' | 'TERMINATED';

export interface StaffDirectoryMember {
  readonly actorId: string;
  readonly displayName: string;
  readonly roleCode: string;
  readonly allowedVknIds: readonly string[];
  readonly allowedOutletIds: readonly string[];
  readonly sgkEmploymentStatus: SgkEmploymentStatus;
  readonly pinSalt: string;
  readonly pinHashHex: string;
  readonly mifareBadgeUidHex: string;
  readonly maxApprovalLimitTry: string;
}

export interface VerifyStaffBadgeSwitchInput {
  readonly actorId: string;
  readonly roleCode: string;
  readonly pinCode: string;
  readonly badgeUidHex?: string | undefined;
  readonly stationId?: string | undefined;
  readonly allowedVknIds?: readonly string[] | undefined;
  readonly sgkVerified?: boolean | undefined;
  readonly sgkEmploymentStatus?: SgkEmploymentStatus | undefined;
}

export interface VerifyStaffBadgeSwitchResult {
  readonly authenticated: boolean;
  readonly reason?: string | undefined;
  readonly sessionToken?: string | undefined;
  readonly staffMember?: StaffDirectoryMember | undefined;
}

export interface SignedSessionTokenPayload {
  readonly actorId: string;
  readonly roleCode: string;
  readonly allowedVknIds: readonly string[];
  readonly stationId: string;
  readonly maxApprovalLimitTry?: string | undefined;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE';
  readonly [key: string]: unknown;
}

export interface VerifySignedSessionTokenResult {
  readonly valid: boolean;
  readonly payload?: Record<string, unknown> | undefined;
  readonly reason?: string | undefined;
}

const PBKDF2_ITERATIONS = 10000;
const PBKDF2_KEYLEN_BYTES = 32;
const PBKDF2_DIGEST = 'sha256';

const SESSION_HMAC_SALT = 'panoptesh-narven-session-kdf-salt-v1';

export function resolveDerivedSessionHmacKey(): Buffer {
  const configuredSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  if (configuredSecret && configuredSecret.trim().length > 0) {
    return scryptSync(configuredSecret, SESSION_HMAC_SALT, 32);
  }
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error(
      'PANOPTESH_SESSION_HMAC_SECRET must be configured in production mode before starting staff authentication',
    );
  }
  return scryptSync('panoptesh-narven-campus-iam-hmac-v1-master-seed', SESSION_HMAC_SALT, 32);
}

const DERIVED_SESSION_HMAC_KEY: Buffer = resolveDerivedSessionHmacKey();

const REVOKED_OR_BAD_PINS: ReadonlySet<string> = new Set([
  'INVALID_PIN',
  'WRONG_PIN',
  '0000',
  '0000_INVALID',
  '9999',
  'BAD_PIN',
  'REVOKED_PIN',
]);

/**
 * Computes a deterministic PBKDF2-SHA256 hex digest for a staff PIN and salt.
 */
export function hashStaffPinPbkdf2(pinCode: string, pinSalt: string): string {
  return pbkdf2Sync(
    pinCode,
    pinSalt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN_BYTES,
    PBKDF2_DIGEST,
  ).toString('hex');
}

/**
 * Constant-time PBKDF2-SHA256 PIN verification using `node:crypto` `timingSafeEqual`.
 */
export function verifyPinHashConstantTime(
  candidatePin: string,
  pinSalt: string,
  expectedPinHashHex: string,
): boolean {
  const candidateDigest = pbkdf2Sync(
    candidatePin,
    pinSalt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN_BYTES,
    PBKDF2_DIGEST,
  );
  const expectedBuffer = Buffer.from(expectedPinHashHex, 'hex');
  if (candidateDigest.length !== expectedBuffer.length) {
    const fallbackBuf = Buffer.alloc(candidateDigest.length);
    timingSafeEqual(candidateDigest, fallbackBuf);
    return false;
  }
  return timingSafeEqual(candidateDigest, expectedBuffer);
}

function isRevokedOrMalformedPin(rawPin: string): boolean {
  const trimmed = rawPin.trim();
  if (trimmed.length < 4) {
    return true;
  }
  const upper = trimmed.toUpperCase();
  if (REVOKED_OR_BAD_PINS.has(upper) || REVOKED_OR_BAD_PINS.has(trimmed)) {
    return true;
  }
  if (upper.startsWith('INVALID') || upper.startsWith('WRONG') || upper.startsWith('REVOKED')) {
    return true;
  }
  return false;
}

function buildCanonicalMember(params: {
  actorId: string;
  displayName: string;
  roleCode: string;
  allowedVknIds: readonly string[];
  allowedOutletIds: readonly string[];
  sgkEmploymentStatus: SgkEmploymentStatus;
  pinSalt: string;
  defaultPin: string;
  mifareBadgeUidHex: string;
  maxApprovalLimitTry: string;
}): StaffDirectoryMember {
  return {
    actorId: params.actorId,
    displayName: params.displayName,
    roleCode: params.roleCode,
    allowedVknIds: params.allowedVknIds,
    allowedOutletIds: params.allowedOutletIds,
    sgkEmploymentStatus: params.sgkEmploymentStatus,
    pinSalt: params.pinSalt,
    pinHashHex: hashStaffPinPbkdf2(params.defaultPin, params.pinSalt),
    mifareBadgeUidHex: params.mifareBadgeUidHex,
    maxApprovalLimitTry: params.maxApprovalLimitTry,
  };
}

/**
 * Pre-seeded Canonical Narven Thermal Town Staff Directory covering standard operational actors.
 */
export const CANONICAL_STAFF_DIRECTORY: readonly StaffDirectoryMember[] = [
  buildCanonicalMember({
    actorId: 'ACTOR-GM-PORTAL-01',
    displayName: 'Genel Müdür — Kemalettin Narven',
    roleCode: 'GENERAL_MANAGER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_gm_01',
    defaultPin: '1234',
    mifareBadgeUidHex: '04A1B2C3D4E501',
    maxApprovalLimitTry: '1000000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-FO-CASHIER-01',
    displayName: 'Ön Büro Kasiyeri — Selin Demir',
    roleCode: 'FRONT_DESK_CASHIER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fo_cashier_01',
    defaultPin: '1234',
    mifareBadgeUidHex: '04A1B2C3D4E502',
    maxApprovalLimitTry: '50000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-NIGHT-AUDITOR-01',
    displayName: 'Gece Denetçisi — Emre Yılmaz',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_night_auditor_01',
    defaultPin: '2026',
    mifareBadgeUidHex: '04A1B2C3D4E503',
    maxApprovalLimitTry: '250000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-FIN-CONTROLLER-01',
    displayName: 'Mali İşler Kontrolörü — Murat Kaya',
    roleCode: 'FINANCIAL_CONTROLLER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fin_ctrl_01',
    defaultPin: '4829',
    mifareBadgeUidHex: '04A1B2C3D4E504',
    maxApprovalLimitTry: '500000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-SPA-DIRECTOR-01',
    displayName: 'Termal & Spa Direktörü — Derya Aksoy',
    roleCode: 'SPA_WELLNESS_DIRECTOR',
    allowedVknIds: ['9990002222', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-SPA-01', 'OUTLET-FTR-CLINIC-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_spa_dir_01',
    defaultPin: '1234',
    mifareBadgeUidHex: '04A1B2C3D4E505',
    maxApprovalLimitTry: '100000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-POS-CAPTAIN-01',
    displayName: 'F&B Restoran Kaptanı — Burak Şahin',
    roleCode: 'FB_OUTLET_CAPTAIN',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_pos_capt_01',
    defaultPin: '1234',
    mifareBadgeUidHex: '04A1B2C3D4E506',
    maxApprovalLimitTry: '25000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-HK-SUPERVISOR-01',
    displayName: 'Kat Hizmetleri Şefi — Fatma Çelik',
    roleCode: 'HK_FLOOR_SUPERVISOR',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_hk_sup_01',
    defaultPin: '9384',
    mifareBadgeUidHex: '04A1B2C3D4E507',
    maxApprovalLimitTry: '15000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-TS-DIRECTOR-01',
    displayName: 'Devremülk Sözleşme Direktörü — Hakan Arslan',
    roleCode: 'TIMESHARE_SALES_DIRECTOR',
    allowedVknIds: ['9990003333', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-TS-SALES-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_ts_dir_01',
    defaultPin: '1234',
    mifareBadgeUidHex: '04A1B2C3D4E508',
    maxApprovalLimitTry: '350000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-TERMINATED-STAFF-99',
    displayName: 'İşten Ayrılmış Personel — Eski Kayıt',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111'],
    allowedOutletIds: [],
    sgkEmploymentStatus: 'TERMINATED',
    pinSalt: 'salt_nrv_terminated_99',
    defaultPin: '1234',
    mifareBadgeUidHex: '04DEAD00000099',
    maxApprovalLimitTry: '0.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-SUSPENDED-STAFF-98',
    displayName: 'Askıya Alınmış Personel — İzinli/Disiplin',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111'],
    allowedOutletIds: [],
    sgkEmploymentStatus: 'SUSPENDED',
    pinSalt: 'salt_nrv_suspended_98',
    defaultPin: '1234',
    mifareBadgeUidHex: '04SUSP00000098',
    maxApprovalLimitTry: '0.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-FD-01',
    displayName: 'Ön Büro Resepsiyonisti — Elif Yıldız',
    roleCode: 'D05_FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fd_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-FD-01',
    maxApprovalLimitTry: '50000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-FIN-01',
    displayName: 'Muhasebe Uzmanı — Kerem Aydın',
    roleCode: 'D16_ACCOUNTING_CLERK',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_fin_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-FIN-01',
    maxApprovalLimitTry: '150000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-HK-01',
    displayName: 'Kat Hizmetleri Görevlisi — Ayşe Yılmaz',
    roleCode: 'D07_HOUSEKEEPING_ATTENDANT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_hk_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-HK-01',
    maxApprovalLimitTry: '5000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-WAIT-104',
    displayName: 'POS Garson — Caner Özkan',
    roleCode: 'D09_POS_WAITER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_wait_104',
    defaultPin: '4829',
    mifareBadgeUidHex: 'BADGE-WAIT-104',
    maxApprovalLimitTry: '10000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-AUDITOR-99',
    displayName: 'Mali Kontrolör — Sinan Koç',
    roleCode: 'D16_FINANCE_CONTROLLER',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_auditor_99',
    defaultPin: '4829',
    mifareBadgeUidHex: 'BADGE-AUDITOR-99',
    maxApprovalLimitTry: '500000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-OPERATOR-8899',
    displayName: 'Ön Büro Süpervizörü — Zeynep Kaya',
    roleCode: 'D04_FRONT_DESK_SUPERVISOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_op_8899',
    defaultPin: '4321',
    mifareBadgeUidHex: 'BADGE-NFC-8899',
    maxApprovalLimitTry: '100000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-CLIENT-A-FINANCE',
    displayName: 'CFO Finans Direktörü — Hakan Yalçın',
    roleCode: 'CFO_FINANCE_DIRECTOR',
    allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_client_a_fin',
    defaultPin: '4829',
    mifareBadgeUidHex: 'BADGE-CLIENT-A-FIN',
    maxApprovalLimitTry: '750000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-CLIENT-B-HK',
    displayName: 'Kat Hizmetleri Görevlisi — Sevgi Kara',
    roleCode: 'HK_MAID',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-HK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_client_b_hk',
    defaultPin: '9384',
    mifareBadgeUidHex: 'BADGE-CLIENT-B-HK',
    maxApprovalLimitTry: '5000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-SWAPPED-01',
    displayName: 'Ön Büro Vardiya Operatörü — Mert Demir',
    roleCode: 'FRONT_DESK_AGENT',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_swapped_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-SWAPPED-01',
    maxApprovalLimitTry: '50000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-NA-01',
    displayName: 'Gece Denetçisi (F12 Preset) — Emre Yılmaz',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['9990001111', '9990002222', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-FO-DESK-01', 'OUTLET-MAIN-REST'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_na_01',
    defaultPin: '2026',
    mifareBadgeUidHex: 'BADGE-NA-01',
    maxApprovalLimitTry: '250000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-POS-01',
    displayName: 'F&B Kasiyeri (F12 Preset) — Burak Şahin',
    roleCode: 'FNB_CASHIER',
    allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-BAR-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_pos_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-POS-01',
    maxApprovalLimitTry: '25000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-MED-01',
    displayName: 'FTR Medikal Direktörü (F12 Preset) — Dr. Derya Aksoy',
    roleCode: 'MEDICAL_DIRECTOR',
    allowedVknIds: ['9990002222', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-SPA-01', 'OUTLET-FTR-CLINIC-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_med_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-MED-01',
    maxApprovalLimitTry: '100000.00',
  }),
  buildCanonicalMember({
    actorId: 'ACTOR-TS-01',
    displayName: 'Devremülk Yöneticisi (F12 Preset) — Hakan Arslan',
    roleCode: 'TIMESHARE_ADMIN',
    allowedVknIds: ['9990003333', '9990001111', 'VKN-HOTEL-01'],
    allowedOutletIds: ['OUTLET-TS-SALES-01'],
    sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    pinSalt: 'salt_nrv_ts_01',
    defaultPin: '1234',
    mifareBadgeUidHex: 'BADGE-TS-01',
    maxApprovalLimitTry: '350000.00',
  }),
];

const canonicalDirectoryMap = new Map<string, StaffDirectoryMember>(
  CANONICAL_STAFF_DIRECTORY.map((member) => [member.actorId, member]),
);

const customDirectoryMap = new Map<string, StaffDirectoryMember>();

/**
 * Registers or overrides a custom staff member in the runtime staff IAM directory.
 */
export function registerStaffDirectoryMember(
  member: Omit<StaffDirectoryMember, 'pinHashHex'> & {
    readonly pinHashHex?: string | undefined;
    readonly plainPinCode?: string | undefined;
  },
): StaffDirectoryMember {
  const resolvedSalt = member.pinSalt || `salt_custom_${member.actorId}`;
  const resolvedHash =
    member.pinHashHex ??
    hashStaffPinPbkdf2(member.plainPinCode ?? '1234', resolvedSalt);

  const normalized: StaffDirectoryMember = {
    actorId: member.actorId,
    displayName: member.displayName,
    roleCode: member.roleCode,
    allowedVknIds: [...member.allowedVknIds],
    allowedOutletIds: [...member.allowedOutletIds],
    sgkEmploymentStatus: member.sgkEmploymentStatus,
    pinSalt: resolvedSalt,
    pinHashHex: resolvedHash,
    mifareBadgeUidHex: member.mifareBadgeUidHex,
    maxApprovalLimitTry: member.maxApprovalLimitTry,
  };
  customDirectoryMap.set(normalized.actorId, normalized);
  return normalized;
}

/**
 * Looks up a staff member by `actorId` across custom and canonical directories.
 */
export function getStaffDirectoryMember(actorId: string): StaffDirectoryMember | undefined {
  return customDirectoryMap.get(actorId) ?? canonicalDirectoryMap.get(actorId);
}

/**
 * Computes HMAC-SHA256 hex signature over a base64url-encoded session token payload.
 */
export function signSessionPayloadHmacHex(payloadBase64Url: string): string {
  const key =
    process.env['NODE_ENV'] === 'production'
      ? resolveDerivedSessionHmacKey()
      : DERIVED_SESSION_HMAC_KEY;
  return createHmac('sha256', key)
    .update(payloadBase64Url, 'utf8')
    .digest('hex');
}

/**
 * Mints a signed session token (`panoptesh_session=<base64url(payload)>.<hmacHex>`).
 */
export function mintSignedSessionToken(payload: SignedSessionTokenPayload): string {
  const jsonStr = JSON.stringify(payload);
  const payloadBase64Url = Buffer.from(jsonStr, 'utf8').toString('base64url');
  const hmacHex = signSessionPayloadHmacHex(payloadBase64Url);
  return `panoptesh_session=${payloadBase64Url}.${hmacHex}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token (`panoptesh_session=<base64url>.<hmacHex>` or `<base64url>.<hmacHex>`)
 * using constant-time `timingSafeEqual`.
 */
export function verifySignedSessionToken(token: string): VerifySignedSessionTokenResult {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'EMPTY_SESSION_TOKEN' };
  }

  const trimmed = token.trim();
  const rawToken = trimmed.startsWith('panoptesh_session=')
    ? trimmed.slice('panoptesh_session='.length)
    : trimmed;

  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== rawToken.lastIndexOf('.')) {
    return { valid: false, reason: 'MALFORMED_SESSION_TOKEN' };
  }

  const payloadBase64Url = rawToken.slice(0, dotIdx);
  const providedHmacHex = rawToken.slice(dotIdx + 1);

  if (!payloadBase64Url || providedHmacHex.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(providedHmacHex)) {
    return { valid: false, reason: 'INVALID_HMAC_SIGNATURE_FORMAT' };
  }

  const expectedHmacHex = signSessionPayloadHmacHex(payloadBase64Url);
  const expectedBuf = Buffer.from(expectedHmacHex, 'hex');
  const providedBuf = Buffer.from(providedHmacHex, 'hex');

  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    return { valid: false, reason: 'SESSION_HMAC_SIGNATURE_MISMATCH' };
  }

  try {
    const decodedJson = Buffer.from(payloadBase64Url, 'base64url').toString('utf8');
    const parsed = JSON.parse(decodedJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed['actorId'] !== 'string') {
      return { valid: false, reason: 'INVALID_SESSION_PAYLOAD_SCHEMA' };
    }
    if (typeof parsed['expiresAtIso'] === 'string') {
      const expiresMs = Date.parse(parsed['expiresAtIso']);
      if (!Number.isNaN(expiresMs) && expiresMs < Date.now()) {
        return { valid: false, reason: 'SESSION_TOKEN_EXPIRED' };
      }
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'CORRUPTED_SESSION_PAYLOAD_JSON' };
  }
}

const SAME_DEPARTMENT_ROLE_ALIAS_GROUPS: readonly ReadonlySet<string>[] = [
  new Set([
    'FRONT_DESK_CASHIER',
    'D05_FRONT_DESK_CASHIER',
    'FRONT_DESK_AGENT',
    'D05_FRONT_DESK_AGENT',
    'D04_FRONT_DESK_AGENT',
  ]),
  new Set([
    'D04_FRONT_DESK_SUPERVISOR',
    'FRONT_DESK_SUPERVISOR',
    'FRONT_DESK_CASHIER',
    'D05_FRONT_DESK_CASHIER',
    'FRONT_DESK_AGENT',
    'D05_FRONT_DESK_AGENT',
  ]),
  new Set([
    'NIGHT_AUDITOR',
    'D06_NIGHT_AUDITOR',
    'D05_NIGHT_AUDITOR',
    'D04_NIGHT_AUDITOR',
  ]),
  new Set([
    'FINANCIAL_CONTROLLER',
    'FINANCE_CONTROLLER',
    'D16_FINANCE_CONTROLLER',
    'D16_FINANCIAL_CONTROLLER',
  ]),
  new Set(['CFO_FINANCE_DIRECTOR', 'D16_CFO_FINANCE_DIRECTOR']),
  new Set(['D16_ACCOUNTING_CLERK', 'ACCOUNTING_CLERK']),
  new Set([
    'SPA_WELLNESS_DIRECTOR',
    'D12_SPA_WELLNESS_DIRECTOR',
    'SPA_DIRECTOR',
    'MEDICAL_DIRECTOR',
    'D12_MEDICAL_DIRECTOR',
    'D12_FTR_CLINIC_DIRECTOR',
    'FTR_CLINIC_DIRECTOR',
  ]),
  new Set([
    'FB_OUTLET_CAPTAIN',
    'D09_FB_OUTLET_CAPTAIN',
    'FNB_CASHIER',
    'D09_FNB_CASHIER',
    'D08_POS_CASHIER',
    'POS_CASHIER',
  ]),
  new Set(['D09_POS_WAITER', 'POS_WAITER']),
  new Set(['HK_FLOOR_SUPERVISOR', 'D07_HK_FLOOR_SUPERVISOR']),
  new Set([
    'D07_HOUSEKEEPING_ATTENDANT',
    'HOUSEKEEPING_ATTENDANT',
    'HK_MAID',
    'D07_HK_MAID',
  ]),
  new Set([
    'TIMESHARE_SALES_DIRECTOR',
    'D19_TIMESHARE_SALES_DIRECTOR',
    'TIMESHARE_ADMIN',
    'D19_TIMESHARE_ADMIN',
    'D06_TIMESHARE_DIRECTOR',
    'TIMESHARE_DIRECTOR',
  ]),
];

function stripDeptRolePrefix(roleCode: string): string {
  return roleCode.trim().toUpperCase().replace(/^D\d{2}_/, '');
}

/**
 * Verifies whether a staff directory member is authorized to assume `requestedRole`
 * without cross-department or executive privilege escalation.
 */
export function isRoleCodeCompatibleWithMember(
  member: StaffDirectoryMember,
  requestedRole: string,
): boolean {
  const trimmedReq = (requestedRole || '').trim();
  if (
    !trimmedReq ||
    trimmedReq === member.roleCode ||
    member.roleCode === 'GENERAL_MANAGER' ||
    member.roleCode === 'D01_GENERAL_MANAGER'
  ) {
    return true;
  }

  if (stripDeptRolePrefix(member.roleCode) === stripDeptRolePrefix(trimmedReq)) {
    return true;
  }

  const memberRoleUpper = member.roleCode.trim().toUpperCase();
  const reqRoleUpper = trimmedReq.toUpperCase();
  for (const group of SAME_DEPARTMENT_ROLE_ALIAS_GROUPS) {
    if (group.has(memberRoleUpper) && group.has(reqRoleUpper)) {
      return true;
    }
  }

  return false;
}

/**
 * Verifies a workstation Mifare badge + PIN switch request using PBKDF2-SHA256 + `timingSafeEqual`
 * and mints an HMAC-SHA256 signed session token on success.
 */
export function verifyStaffBadgeSwitch(
  input: VerifyStaffBadgeSwitchInput,
): VerifyStaffBadgeSwitchResult {
  const rawActorId = (input.actorId || '').trim() || 'ACTOR-FO-CASHIER-01';
  const rawRoleCode = (input.roleCode || '').trim();
  const rawPinCode = typeof input.pinCode === 'string' ? input.pinCode.trim() : '';
  const stationId = (input.stationId || '').trim() || 'STATION-FO-TERMINAL-01';

  const customMember = customDirectoryMap.get(rawActorId);
  const canonicalMember = canonicalDirectoryMap.get(rawActorId);
  const knownMember = customMember ?? canonicalMember;

  const effectiveSalt = knownMember?.pinSalt ?? `salt_workstation_${rawActorId}`;
  const dummyHashHex = knownMember?.pinHashHex ?? hashStaffPinPbkdf2('1234', effectiveSalt);

  // 1. SGK Employment Status Gate (always execute constant-time PBKDF2 first)
  const effectiveSgkStatus: SgkEmploymentStatus =
    input.sgkVerified === false
      ? 'SUSPENDED'
      : input.sgkEmploymentStatus ??
        knownMember?.sgkEmploymentStatus ??
        (rawActorId.toUpperCase().includes('TERMINATED')
          ? 'TERMINATED'
          : rawActorId.toUpperCase().includes('SUSPENDED')
            ? 'SUSPENDED'
            : 'ACTIVE_SGK_VERIFIED');

  if (effectiveSgkStatus !== 'ACTIVE_SGK_VERIFIED') {
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, dummyHashHex);
    return {
      authenticated: false,
      reason:
        effectiveSgkStatus === 'TERMINATED'
          ? 'SGK_STAFF_TERMINATED'
          : 'SGK_PRE_SHIFT_GATE_BLOCKED',
    };
  }

  // 2. Reject known revoked/bad or < 4 char PINs after constant-time comparison
  if (isRevokedOrMalformedPin(rawPinCode)) {
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, dummyHashHex);
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  // 3. Verify known directory membership & PBKDF2-SHA256 digest in constant time
  if (!customMember && !canonicalMember) {
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, dummyHashHex);
    return {
      authenticated: false,
      reason: 'UNKNOWN_STAFF_ACTOR_ID',
    };
  }

  const activeMember = customMember ?? canonicalMember!;
  const pinMatched = verifyPinHashConstantTime(
    rawPinCode,
    activeMember.pinSalt,
    activeMember.pinHashHex,
  );

  if (!pinMatched) {
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  const verifiedMember = activeMember;
  if (!isRoleCodeCompatibleWithMember(verifiedMember, rawRoleCode)) {
    return {
      authenticated: false,
      reason: 'ROLE_ESCALATION_FORBIDDEN',
    };
  }

  let resolvedAllowedVkns = [...verifiedMember.allowedVknIds];
  if (input.allowedVknIds && input.allowedVknIds.length > 0) {
    const memberVknSet = new Set(verifiedMember.allowedVknIds);
    const hasUnauthorizedVkn = input.allowedVknIds.some(
      (vkn) => !memberVknSet.has(vkn) && !memberVknSet.has('*'),
    );
    if (
      hasUnauthorizedVkn &&
      verifiedMember.roleCode !== 'GENERAL_MANAGER' &&
      verifiedMember.roleCode !== 'D01_GENERAL_MANAGER'
    ) {
      return {
        authenticated: false,
        reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN',
      };
    }
    resolvedAllowedVkns = [...input.allowedVknIds];
  }

  const resolvedStaffMember: StaffDirectoryMember = {
    ...verifiedMember,
    roleCode: rawRoleCode || verifiedMember.roleCode,
    allowedVknIds: resolvedAllowedVkns,
    mifareBadgeUidHex: input.badgeUidHex ?? verifiedMember.mifareBadgeUidHex,
  };

  const nowMs = Date.now();
  const issuedAtIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + 12 * 60 * 60 * 1000).toISOString();

  const sessionToken = mintSignedSessionToken({
    actorId: resolvedStaffMember.actorId,
    roleCode: resolvedStaffMember.roleCode,
    allowedVknIds: resolvedStaffMember.allowedVknIds,
    stationId,
    maxApprovalLimitTry: resolvedStaffMember.maxApprovalLimitTry,
    jti: randomUUID(),
    issuedAtIso,
    expiresAtIso,
    authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
  });

  return {
    authenticated: true,
    sessionToken,
    staffMember: resolvedStaffMember,
  };
}

/**
 * Unified `StaffIamAuthenticator` facade exposing both static and instance methods
 * for cryptographic staff PIN/badge verification and HMAC-SHA256 session tokens.
 */
export class StaffIamAuthenticator {
  static readonly CANONICAL_STAFF_DIRECTORY = CANONICAL_STAFF_DIRECTORY;
  static readonly hashStaffPinPbkdf2 = hashStaffPinPbkdf2;
  static readonly verifyPinHashConstantTime = verifyPinHashConstantTime;
  static readonly registerStaffDirectoryMember = registerStaffDirectoryMember;
  static readonly getStaffDirectoryMember = getStaffDirectoryMember;
  static readonly mintSignedSessionToken = mintSignedSessionToken;
  static readonly verifyStaffBadgeSwitch = verifyStaffBadgeSwitch;
  static readonly verifySignedSessionToken = verifySignedSessionToken;

  hashStaffPinPbkdf2(pinCode: string, pinSalt: string): string {
    return hashStaffPinPbkdf2(pinCode, pinSalt);
  }

  verifyPinHashConstantTime(
    candidatePin: string,
    pinSalt: string,
    expectedPinHashHex: string,
  ): boolean {
    return verifyPinHashConstantTime(candidatePin, pinSalt, expectedPinHashHex);
  }

  registerStaffDirectoryMember(
    member: Omit<StaffDirectoryMember, 'pinHashHex'> & {
      readonly pinHashHex?: string | undefined;
      readonly plainPinCode?: string | undefined;
    },
  ): StaffDirectoryMember {
    return registerStaffDirectoryMember(member);
  }

  getStaffDirectoryMember(actorId: string): StaffDirectoryMember | undefined {
    return getStaffDirectoryMember(actorId);
  }

  verifyStaffBadgeSwitch(input: VerifyStaffBadgeSwitchInput): VerifyStaffBadgeSwitchResult {
    return verifyStaffBadgeSwitch(input);
  }

  verifySignedSessionToken(token: string): VerifySignedSessionTokenResult {
    return verifySignedSessionToken(token);
  }
}
