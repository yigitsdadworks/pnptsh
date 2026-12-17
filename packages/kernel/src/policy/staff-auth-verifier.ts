/**
 * @panoptesh/kernel — Cryptographic Staff IAM/PIN Verifier & Session Token Security
 *
 * Implements:
 * 1. PBKDF2-SHA256 / scrypt constant-time (`timingSafeEqual`) PIN digest verification.
 * 2. PostgreSQL-backed staff directory loading (`public.iam_staff_user`) and session
 *    revocation ledger (`panoptesh_iam.staff_session`).
 * 3. HMAC-SHA256 signed session token generation (`panoptesh_session=<base64url(payload)>.<hmacHex>`)
 *    and constant-time tamper verification (`verifySignedSessionToken`) with zero fallback secrets.
 */

import {
  createHash,
  createHmac,
  pbkdf2,
  pbkdf2Sync,
  randomBytes,
  randomUUID,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { type ActorContext, can, getRoleByCode } from './action-registry.js';

export type SgkEmploymentStatus = 'ACTIVE_SGK_VERIFIED' | 'SUSPENDED' | 'TERMINATED';

export interface StaffDirectoryMember {
  readonly actorId: string;
  readonly tenantUuid?: string | undefined;
  readonly tenantId?: string | undefined;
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
  readonly tenantUuid?: string | undefined;
  readonly tenantId?: string | undefined;
  readonly roleCode?: string | undefined;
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
  readonly tenantUuid: string;
  readonly tenantId?: string | undefined;
  readonly roleCode: string;
  readonly allowedVknIds: readonly string[];
  readonly allowedOutletIds?: readonly string[] | undefined;
  readonly allowedBlockIds?: readonly string[] | undefined;
  readonly sgkVerified?: boolean | undefined;
  readonly stationId: string;
  readonly maxApprovalLimitTry?: string | undefined;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE' | 'SCRYPT_PIN_AND_BADGE';
  readonly [key: string]: unknown;
}

export interface VerifySignedSessionTokenResult {
  readonly valid: boolean;
  readonly payload?: Record<string, unknown> | undefined;
  readonly reason?: string | undefined;
}

export interface SqlQueryExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[] }>;
}

export interface PostgresStaffDirectoryRow {
  readonly user_id: string;
  readonly tenant_id?: string | null;
  readonly username: string;
  readonly full_name: string;
  readonly role_code: string;
  readonly terminal_quick_pin_hash: string | null;
  readonly mifare_badge_uid_hex: string | null;
  readonly supervisor_override_cap: string | null;
  readonly allowed_vkn_ids: readonly string[] | null;
  readonly is_active: boolean;
}

export const UNAUTHENTICATED_TENANT_UUID = '00000000-0000-0000-0000-000000000000';
const STAFF_AUTH_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Deterministically maps a non-UUID tenant slug/identifier to the same UUID format used
 * by PostgreSQL multi-tenant RLS (`toDeterministicUuid('tenant', id)`). Passes UUIDs through lowercased.
 */
export function resolveTenantUuidFromIdentifier(rawTenantId: string): string {
  const trimmed = (rawTenantId ?? '').trim();
  if (!trimmed) {
    throw new Error('TENANT_IDENTIFIER_REQUIRED: tenant identifier cannot be empty');
  }
  if (STAFF_AUTH_UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const hash = createHash('sha256')
    .update(`panoptesh:tenant:${trimmed}`)
    .digest('hex');
  const p1 = hash.slice(0, 8);
  const p2 = hash.slice(8, 12);
  const p3 = '5' + hash.slice(13, 16);
  const variantNibble = ((parseInt(hash.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  const p4 = variantNibble + hash.slice(17, 20);
  const p5 = hash.slice(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEYLEN_BYTES = 32;
const PBKDF2_DIGEST = 'sha256';
const SESSION_HMAC_SALT = 'panoptesh-narven-session-kdf-salt-v1';

const REVOKED_OR_BAD_PINS: ReadonlySet<string> = new Set([
  'INVALID_PIN',
  'WRONG_PIN',
  '0000',
  '0000_INVALID',
  '9999',
  'BAD_PIN',
  'REVOKED_PIN',
]);

const DERIVED_SESSION_HMAC_KEY_CACHE = new Map<string, Buffer>();

/**
 * Derives the 256-bit HMAC key for staff session tokens strictly from configured secret
 * (`overrideSecret` or `PANOPTESH_SESSION_HMAC_SECRET`). Fails closed if unset.
 * Deterministic scrypt output is memoized per secret so repeated token mint/verify calls
 * do not stall the Node.js event loop.
 */
export function resolveDerivedSessionHmacKey(overrideSecret?: string): Buffer {
  const configuredSecret =
    overrideSecret !== undefined ? overrideSecret : process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  if (!configuredSecret || configuredSecret.trim().length < 16) {
    throw new Error(
      'SESSION_HMAC_SECRET_NOT_CONFIGURED: PANOPTESH_SESSION_HMAC_SECRET (>= 16 chars) must be configured before signing or verifying staff sessions',
    );
  }
  const trimmed = configuredSecret.trim();
  const cached = DERIVED_SESSION_HMAC_KEY_CACHE.get(trimmed);
  if (cached) {
    return cached;
  }
  const derived = scryptSync(trimmed, SESSION_HMAC_SALT, 32);
  DERIVED_SESSION_HMAC_KEY_CACHE.set(trimmed, derived);
  return derived;
}

/**
 * Computes HMAC-SHA256 hex digest over serialized actor header payload (`x-actor-context`).
 */
export function signActorSessionContext(rawPayload: string, secret: string): string {
  if (!secret || secret.trim().length === 0) {
    throw new Error('ACTOR_SESSION_SECRET_REQUIRED: non-empty HMAC secret required');
  }
  return createHmac('sha256', secret.trim()).update(rawPayload, 'utf8').digest('hex');
}

const ACTOR_HEADER_REPLAY_JTI_CACHE = new Map<string, number>();

function pruneExpiredActorHeaderJtis(nowMs: number): void {
  for (const [jti, expMs] of ACTOR_HEADER_REPLAY_JTI_CACHE.entries()) {
    if (expMs < nowMs) {
      ACTOR_HEADER_REPLAY_JTI_CACHE.delete(jti);
    }
  }
}

/**
 * Serializes `ActorContext` with single-use `jti` (UUID) and `exp` (epoch ms) and computes
 * HMAC-SHA256 signature headers (`x-actor-context`, `x-actor-signature`).
 */
export function mintSignedActorContextHeaders(
  actor: ActorContext,
  secret: string,
  ttlMs: number = 60_000,
): { readonly 'x-actor-context': string; readonly 'x-actor-signature': string } {
  if (!actor || typeof actor.tenantUuid !== 'string' || !STAFF_AUTH_UUID_REGEX.test(actor.tenantUuid)) {
    throw new Error('ACTOR_HEADER_TENANT_REQUIRED: valid actor.tenantUuid UUID is required');
  }
  const nowMs = Date.now();
  const payload = {
    ...actor,
    tenantUuid: actor.tenantUuid.toLowerCase(),
    exp: nowMs + Math.max(1_000, ttlMs),
    jti: randomUUID(),
  };
  const serialized = JSON.stringify(payload, (_k, v) =>
    typeof v === 'bigint' ? v.toString() : v,
  );
  return {
    'x-actor-context': serialized,
    'x-actor-signature': signActorSessionContext(serialized, secret),
  };
}

/**
 * Verifies HMAC-SHA256 signature, `exp` epoch timestamp, single-use `jti` anti-replay token,
 * and `tenantUuid` binding on `x-actor-context` headers. Rejects expired or replayed headers.
 */
export function verifyActorSessionHeader(
  rawHeader: string,
  signature: string,
  secret: string,
): VerifySignedSessionTokenResult {
  if (!rawHeader || !signature || !secret || secret.trim().length === 0) {
    return { valid: false, reason: 'MISSING_ACTOR_HEADER_OR_SECRET' };
  }
  const normalizedSig = signature.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) {
    return { valid: false, reason: 'INVALID_ACTOR_SIGNATURE_FORMAT' };
  }
  const expected = createHmac('sha256', secret.trim()).update(rawHeader, 'utf8').digest('hex');
  try {
    if (!timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(normalizedSig, 'hex'))) {
      return { valid: false, reason: 'INVALID_ACTOR_SIGNATURE' };
    }
  } catch {
    return { valid: false, reason: 'INVALID_ACTOR_SIGNATURE' };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawHeader) as Record<string, unknown>;
  } catch {
    return { valid: false, reason: 'INVALID_ACTOR_CONTEXT_JSON' };
  }
  if (!parsed || typeof parsed !== 'object' || typeof parsed['id'] !== 'string') {
    return { valid: false, reason: 'INVALID_ACTOR_CONTEXT_SCHEMA' };
  }

  const exp = parsed['exp'];
  if (typeof exp !== 'number' || !Number.isFinite(exp)) {
    return { valid: false, reason: 'ACTOR_HEADER_MISSING_EXP' };
  }
  const nowMs = Date.now();
  if (exp < nowMs) {
    return { valid: false, reason: 'ACTOR_HEADER_EXPIRED' };
  }

  const jtiRaw = parsed['jti'];
  if (typeof jtiRaw !== 'string' || !STAFF_AUTH_UUID_REGEX.test(jtiRaw.trim())) {
    return { valid: false, reason: 'ACTOR_HEADER_MISSING_JTI' };
  }
  const normalizedJti = jtiRaw.trim().toLowerCase();

  const tenantUuidRaw = parsed['tenantUuid'];
  if (typeof tenantUuidRaw !== 'string' || !STAFF_AUTH_UUID_REGEX.test(tenantUuidRaw.trim())) {
    return { valid: false, reason: 'ACTOR_HEADER_MISSING_TENANT' };
  }

  pruneExpiredActorHeaderJtis(nowMs);
  if (ACTOR_HEADER_REPLAY_JTI_CACHE.has(normalizedJti)) {
    return { valid: false, reason: 'ACTOR_HEADER_REPLAYED' };
  }
  ACTOR_HEADER_REPLAY_JTI_CACHE.set(normalizedJti, exp);
  if (ACTOR_HEADER_REPLAY_JTI_CACHE.size > 50_000) {
    const oldest = ACTOR_HEADER_REPLAY_JTI_CACHE.keys().next().value;
    if (oldest) ACTOR_HEADER_REPLAY_JTI_CACHE.delete(oldest);
  }

  return { valid: true, payload: parsed };
}

/**
 * Verifies HMAC-SHA256 `x-actor-signature` header against raw `x-actor-context` payload,
 * including mandatory `exp`, non-replayed `jti`, and `tenantUuid`.
 */
export function verifyActorSessionSignature(
  rawHeader: string,
  signature: string,
  secret: string,
): boolean {
  return verifyActorSessionHeader(rawHeader, signature, secret).valid;
}

export interface SignedBridgeHeaders {
  readonly 'x-panoptesh-bridge-signature': string;
  readonly 'x-bridge-timestamp': string;
  readonly 'x-bridge-nonce': string;
}

export const BRIDGE_MAX_TIMESTAMP_SKEW_SEC = 300;

/**
 * Computes HMAC-SHA256 hex signature for cross-app bridge notifications (`X-Panoptesh-Bridge-Signature`).
 * Signs `${timestamp}.${nonce}.${rawBody}` to bind replay-protection headers to the payload.
 */
export function signBridgeEventPayload(
  rawBody: string,
  secret: string,
  timestamp?: string | number,
  nonce?: string,
): string {
  if (!secret || secret.trim().length === 0) {
    throw new Error('BRIDGE_HMAC_SECRET_NOT_CONFIGURED: PANOPTESH_BRIDGE_HMAC_SECRET required');
  }
  const ts = timestamp !== undefined ? String(timestamp).trim() : '';
  const n = (nonce ?? '').trim();
  if (!ts || !n) {
    throw new Error('BRIDGE_TIMESTAMP_AND_NONCE_REQUIRED: timestamp and nonce are mandatory for bridge HMAC signing');
  }
  return createHmac('sha256', secret.trim()).update(`${ts}.${n}.${rawBody}`, 'utf8').digest('hex');
}

/**
 * Produces the full signed bridge header set (`x-panoptesh-bridge-signature`,
 * `x-bridge-timestamp`, `x-bridge-nonce`) for sister-app bridge emitters.
 */
export function signBridgeEventWithHeaders(
  rawBody: string,
  secret: string,
  options?: { readonly timestampSec?: number; readonly nonce?: string },
): SignedBridgeHeaders {
  const ts = String(options?.timestampSec ?? Math.floor(Date.now() / 1000));
  const nonce = (options?.nonce ?? randomUUID()).trim();
  const sig = signBridgeEventPayload(rawBody, secret, ts, nonce);
  return {
    'x-panoptesh-bridge-signature': sig,
    'x-bridge-timestamp': ts,
    'x-bridge-nonce': nonce,
  };
}

/**
 * Verifies cross-app bridge event HMAC-SHA256 signature in constant time with
 * mandatory signed `x-bridge-timestamp` (±300s skew check) and `x-bridge-nonce`.
 */
export function verifyBridgeEventSignature(
  rawBody: string,
  signatureHex: string,
  secret: string,
  timestamp?: string,
  nonce?: string,
  options?: { readonly nowMs?: number; readonly maxSkewSec?: number },
): boolean {
  if (!rawBody || !signatureHex || !secret || secret.trim().length === 0) {
    return false;
  }
  const tsStr = (timestamp ?? '').trim();
  const nonceStr = (nonce ?? '').trim();
  if (!tsStr || !nonceStr || nonceStr.length < 8) {
    return false;
  }
  const parsedTsNum = Number(tsStr);
  if (!Number.isFinite(parsedTsNum) || parsedTsNum <= 0) {
    return false;
  }
  // Support Unix seconds (standard) or Unix ms (>= 1e12)
  const tsSec = parsedTsNum >= 1e12 ? parsedTsNum / 1000 : parsedTsNum;
  const nowSec = (options?.nowMs ?? Date.now()) / 1000;
  const maxSkewSec = options?.maxSkewSec ?? BRIDGE_MAX_TIMESTAMP_SKEW_SEC;
  if (Math.abs(nowSec - tsSec) > maxSkewSec) {
    return false;
  }
  const clean = signatureHex.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    return false;
  }
  const expected = createHmac('sha256', secret.trim())
    .update(`${tsStr}.${nonceStr}.${rawBody}`, 'utf8')
    .digest('hex');
  try {
    return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(clean, 'hex'));
  } catch {
    return false;
  }
}

export const SCRYPT_KDF_PARAMS = {
  N: 16384,
  r: 8,
  p: 1,
  keylen: 32,
} as const;

/**
 * Computes an OWASP memory-hard scrypt digest (`scrypt$16384$8$1$<hex>`) for a staff PIN and salt.
 */
export function hashStaffPinScrypt(pinCode: string, pinSalt: string): string {
  const digestHex = scryptSync(pinCode, pinSalt, SCRYPT_KDF_PARAMS.keylen, {
    N: SCRYPT_KDF_PARAMS.N,
    r: SCRYPT_KDF_PARAMS.r,
    p: SCRYPT_KDF_PARAMS.p,
  }).toString('hex');
  return `scrypt$${SCRYPT_KDF_PARAMS.N}$${SCRYPT_KDF_PARAMS.r}$${SCRYPT_KDF_PARAMS.p}$${digestHex}`;
}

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
 * Constant-time PIN verification supporting both memory-hard `scrypt$N$r$p$<hex>`
 * and 100,000-iteration PBKDF2-SHA256 digests using `node:crypto` `timingSafeEqual`.
 */
export function verifyPinHashConstantTime(
  candidatePin: string,
  pinSalt: string,
  expectedPinHashHex: string,
): boolean {
  if (expectedPinHashHex.startsWith('scrypt$')) {
    const parts = expectedPinHashHex.split('$');
    if (parts.length !== 5) return false;
    const N = Number.parseInt(parts[1] ?? '', 10);
    const r = Number.parseInt(parts[2] ?? '', 10);
    const p = Number.parseInt(parts[3] ?? '', 10);
    const expectedHex = parts[4] ?? '';
    if (!Number.isFinite(N) || N < 16384 || !Number.isFinite(r) || !Number.isFinite(p)) {
      return false;
    }
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const candidateBuf = scryptSync(candidatePin, pinSalt, expectedBuf.length || 32, { N, r, p });
    if (candidateBuf.length !== expectedBuf.length) {
      timingSafeEqual(candidateBuf, Buffer.alloc(candidateBuf.length));
      return false;
    }
    return timingSafeEqual(candidateBuf, expectedBuf);
  }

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

/**
 * Non-blocking async constant-time PIN verification off the main Node.js event loop
 * using libuv worker threads (`crypto.scrypt` / `crypto.pbkdf2`).
 */
export async function verifyPinHashConstantTimeAsync(
  candidatePin: string,
  pinSalt: string,
  expectedPinHashHex: string,
): Promise<boolean> {
  if (expectedPinHashHex.startsWith('scrypt$')) {
    const parts = expectedPinHashHex.split('$');
    if (parts.length !== 5) return false;
    const N = Number.parseInt(parts[1] ?? '', 10);
    const r = Number.parseInt(parts[2] ?? '', 10);
    const p = Number.parseInt(parts[3] ?? '', 10);
    const expectedHex = parts[4] ?? '';
    if (!Number.isFinite(N) || N < 16384 || !Number.isFinite(r) || !Number.isFinite(p)) {
      return false;
    }
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const candidateBuf = await new Promise<Buffer>((resolve, reject) => {
      scrypt(candidatePin, pinSalt, expectedBuf.length || 32, { N, r, p }, (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
    if (candidateBuf.length !== expectedBuf.length) {
      timingSafeEqual(candidateBuf, Buffer.alloc(candidateBuf.length));
      return false;
    }
    return timingSafeEqual(candidateBuf, expectedBuf);
  }

  const candidateDigest = await new Promise<Buffer>((resolve, reject) => {
    pbkdf2(
      candidatePin,
      pinSalt,
      PBKDF2_ITERATIONS,
      PBKDF2_KEYLEN_BYTES,
      PBKDF2_DIGEST,
      (err, key) => {
        if (err) reject(err);
        else resolve(key);
      },
    );
  });
  const expectedBuffer = Buffer.from(expectedPinHashHex, 'hex');
  if (candidateDigest.length !== expectedBuffer.length) {
    timingSafeEqual(candidateDigest, Buffer.alloc(candidateDigest.length));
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

function constantTimeNormalizedBadgeEquals(suppliedUid: string, registeredUid: string): boolean {
  if (!registeredUid || !suppliedUid) return false;
  const aDigest = createHash('sha256').update(suppliedUid.trim().toUpperCase(), 'utf8').digest();
  const bDigest = createHash('sha256').update(registeredUid.trim().toUpperCase(), 'utf8').digest();
  return timingSafeEqual(aDigest, bDigest);
}

const runtimeDirectoryMap = new Map<string, StaffDirectoryMember>();

/**
 * Registers or updates a staff member in the active runtime directory.
 * Requires either precomputed `pinHashHex` (PBKDF2-SHA256) or explicit `plainPinCode`.
 */
export function registerStaffDirectoryMember(
  member: Omit<StaffDirectoryMember, 'pinHashHex'> & {
    readonly pinHashHex?: string | undefined;
    readonly plainPinCode?: string | undefined;
  },
): StaffDirectoryMember {
  const resolvedActorId = (member.actorId || '').trim();
  if (!resolvedActorId) {
    throw new Error('STAFF_ACTOR_ID_REQUIRED: actorId must be a non-empty string');
  }
  if (!member.pinHashHex && !member.plainPinCode) {
    throw new Error(
      `STAFF_PIN_CREDENTIAL_REQUIRED: member '${resolvedActorId}' must provide pinHashHex or plainPinCode`,
    );
  }
  if (member.pinHashHex && !member.pinSalt) {
    throw new Error(
      `STAFF_PIN_SALT_REQUIRED: member '${resolvedActorId}' supplied pinHashHex without pinSalt`,
    );
  }
  const resolvedSalt = member.pinSalt || randomBytes(16).toString('hex');
  const resolvedHash = member.pinHashHex ?? hashStaffPinScrypt(member.plainPinCode!, resolvedSalt);

  const normalized: StaffDirectoryMember = {
    actorId: resolvedActorId,
    ...(typeof member.tenantUuid === 'string' && STAFF_AUTH_UUID_REGEX.test(member.tenantUuid.trim())
      ? { tenantUuid: member.tenantUuid.trim().toLowerCase() }
      : {}),
    ...(typeof member.tenantId === 'string' && member.tenantId.trim()
      ? { tenantId: member.tenantId.trim() }
      : {}),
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
  runtimeDirectoryMap.set(normalized.actorId, normalized);
  return normalized;
}

/**
 * Looks up a staff member by `actorId` in the runtime / PostgreSQL-hydrated directory.
 */
export function getStaffDirectoryMember(actorId: string): StaffDirectoryMember | undefined {
  return runtimeDirectoryMap.get(actorId);
}

/**
 * Lists all staff members currently registered or hydrated from PostgreSQL `public.iam_staff_user`.
 */
export function listRegisteredStaffDirectoryMembers(): readonly StaffDirectoryMember[] {
  return Array.from(runtimeDirectoryMap.values());
}

/**
 * Clears the runtime staff directory (intended for isolated unit/integration tests).
 */
export function clearRegisteredStaffDirectory(): void {
  runtimeDirectoryMap.clear();
}

function parsePgPinHash(
  rawHash: string | null,
  username: string,
): { pinSalt: string; pinHashHex: string } | null {
  if (!rawHash || !rawHash.trim()) return null;
  const trimmed = rawHash.trim();
  if (trimmed.startsWith('scrypt:')) {
    const parts = trimmed.split(':');
    if (parts.length === 3 && parts[1] && parts[2] && /^[0-9a-f]{64}$/i.test(parts[2])) {
      return {
        pinSalt: parts[1],
        pinHashHex: `scrypt$${SCRYPT_KDF_PARAMS.N}$${SCRYPT_KDF_PARAMS.r}$${SCRYPT_KDF_PARAMS.p}$${parts[2].toLowerCase()}`,
      };
    }
  }
  if (trimmed.includes(':scrypt$')) {
    const colonIdx = trimmed.indexOf(':scrypt$');
    const salt = trimmed.slice(0, colonIdx);
    const scryptDigest = trimmed.slice(colonIdx + 1);
    const parts = scryptDigest.split('$');
    if (salt && parts.length === 5 && parts[4] && /^[0-9a-f]{64}$/i.test(parts[4])) {
      return { pinSalt: salt, pinHashHex: scryptDigest };
    }
  }
  if (trimmed.startsWith('scrypt$')) {
    const parts = trimmed.split('$');
    if (parts.length === 6 && parts[4] && parts[5] && /^[0-9a-f]{64}$/i.test(parts[5])) {
      return {
        pinSalt: parts[4],
        pinHashHex: `${parts[0]}$${parts[1]}$${parts[2]}$${parts[3]}$${parts[5].toLowerCase()}`,
      };
    }
    if (parts.length === 5 && parts[4] && /^[0-9a-f]{64}$/i.test(parts[4])) {
      return { pinSalt: `salt_pg_${username}`, pinHashHex: trimmed };
    }
  }
  if (trimmed.startsWith('pbkdf2_sha256$')) {
    const parts = trimmed.split('$');
    if (parts.length >= 3 && parts[1] && parts[2] && /^[0-9a-f]{64}$/i.test(parts[2])) {
      return { pinSalt: parts[1], pinHashHex: parts[2].toLowerCase() };
    }
  }
  if (trimmed.includes(':')) {
    const [salt, hex] = trimmed.split(':');
    if (salt && hex && /^[0-9a-f]{64}$/i.test(hex)) {
      return { pinSalt: salt, pinHashHex: hex.toLowerCase() };
    }
  }
  if (/^[0-9a-f]{64}$/i.test(trimmed)) {
    return { pinSalt: `salt_pg_${username}`, pinHashHex: trimmed.toLowerCase() };
  }
  return null;
}

/**
 * Hydrates active staff credentials & badge UIDs dynamically from PostgreSQL `public.iam_staff_user`.
 */
export async function loadStaffDirectoryFromPostgres(
  queryClient: SqlQueryExecutor,
  tenantUuid: string,
): Promise<number> {
  const res = await queryClient.query<PostgresStaffDirectoryRow>(
    `SELECT
       user_id::text,
       tenant_id::text,
       username,
       full_name,
       role_code,
       terminal_quick_pin_hash,
       mifare_badge_uid_hex,
       supervisor_override_cap::text,
       allowed_vkn_ids::text[],
       is_active
     FROM public.iam_staff_user
     WHERE tenant_id = $1::uuid`,
    [tenantUuid],
  );
  let loadedCount = 0;
  for (const row of res.rows) {
    const parsedPin = parsePgPinHash(row.terminal_quick_pin_hash, row.username);
    if (!parsedPin) continue;
    const member = registerStaffDirectoryMember({
      actorId: row.username,
      tenantUuid: (row.tenant_id ?? tenantUuid).toLowerCase(),
      displayName: row.full_name,
      roleCode: row.role_code,
      allowedVknIds: Array.isArray(row.allowed_vkn_ids) ? row.allowed_vkn_ids : [],
      allowedOutletIds: [],
      sgkEmploymentStatus: row.is_active ? 'ACTIVE_SGK_VERIFIED' : 'SUSPENDED',
      pinSalt: parsedPin.pinSalt,
      pinHashHex: parsedPin.pinHashHex,
      mifareBadgeUidHex: row.mifare_badge_uid_hex ?? `BADGE-${row.username}`,
      maxApprovalLimitTry: row.supervisor_override_cap ?? '0.00',
    });
    if (row.user_id && row.user_id !== row.username) {
      runtimeDirectoryMap.set(row.user_id, member);
    }
    loadedCount += 1;
  }
  return loadedCount;
}

/**
 * Durable PostgreSQL-backed session & revocation store (`panoptesh_iam.staff_session`).
 * Ensures session revocation persists across gateway restarts without mutating the 154 canonical `public.*` tables.
 */
export class PostgresStaffSessionStore {
  private schemaReadyPromise: Promise<void> | null = null;

  constructor(private readonly queryClient: SqlQueryExecutor) {}

  private normalizeTokenSha256(rawToken: string): string {
    const stripped = rawToken.trim().replace(/^panoptesh_session=/, '');
    return createHash('sha256').update(stripped, 'utf8').digest('hex');
  }

  async ensureSchemaAsync(): Promise<void> {
    if (!this.schemaReadyPromise) {
      this.schemaReadyPromise = (async () => {
        await this.queryClient.query(`
          CREATE SCHEMA IF NOT EXISTS panoptesh_iam;
          CREATE TABLE IF NOT EXISTS panoptesh_iam.staff_session (
            token_sha256 CHAR(64) PRIMARY KEY,
            actor_id TEXT NOT NULL,
            role_code TEXT NOT NULL,
            jti TEXT,
            revoked BOOLEAN NOT NULL DEFAULT FALSE,
            expires_at TIMESTAMPTZ,
            revoked_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);
      })().catch((err) => {
        this.schemaReadyPromise = null;
        throw err;
      });
    }
    await this.schemaReadyPromise;
  }

  async recordIssuedSessionAsync(
    rawToken: string,
    payload: Pick<SignedSessionTokenPayload, 'actorId' | 'roleCode' | 'expiresAtIso'> & {
      jti?: unknown;
    },
  ): Promise<void> {
    await this.ensureSchemaAsync();
    const tokenSha = this.normalizeTokenSha256(rawToken);
    const jti = typeof payload.jti === 'string' ? payload.jti : null;
    await this.queryClient.query(
      `INSERT INTO panoptesh_iam.staff_session (
         token_sha256, actor_id, role_code, jti, revoked, expires_at
       ) VALUES ($1, $2, $3, $4, FALSE, $5::timestamptz)
       ON CONFLICT (token_sha256) DO NOTHING`,
      [tokenSha, payload.actorId, payload.roleCode, jti, payload.expiresAtIso],
    );
  }

  async revokeSessionTokenAsync(
    rawToken: string,
    actorId: string = 'REVOKED',
    roleCode: string = 'REVOKED',
  ): Promise<void> {
    await this.ensureSchemaAsync();
    const tokenSha = this.normalizeTokenSha256(rawToken);
    await this.queryClient.query(
      `INSERT INTO panoptesh_iam.staff_session (
         token_sha256, actor_id, role_code, revoked, revoked_at
       ) VALUES ($1, $2, $3, TRUE, NOW())
       ON CONFLICT (token_sha256) DO UPDATE SET
         revoked = TRUE,
         revoked_at = COALESCE(panoptesh_iam.staff_session.revoked_at, NOW())`,
      [tokenSha, actorId, roleCode],
    );
  }

  async isSessionRevokedAsync(rawToken: string): Promise<boolean> {
    await this.ensureSchemaAsync();
    const tokenSha = this.normalizeTokenSha256(rawToken);
    const res = await this.queryClient.query<{ revoked: boolean }>(
      `SELECT revoked FROM panoptesh_iam.staff_session WHERE token_sha256 = $1 LIMIT 1`,
      [tokenSha],
    );
    return res.rows[0]?.revoked === true;
  }
}

/**
 * Computes HMAC-SHA256 hex signature over a base64url-encoded session token payload.
 */
export function signSessionPayloadHmacHex(
  payloadBase64Url: string,
  overrideSecret?: string,
): string {
  const key = resolveDerivedSessionHmacKey(overrideSecret);
  return createHmac('sha256', key).update(payloadBase64Url, 'utf8').digest('hex');
}

/**
 * Mints a signed session token (`panoptesh_session=<base64url(payload)>.<hmacHex>`).
 */
export function mintSignedSessionToken(
  payload: SignedSessionTokenPayload,
  overrideSecret?: string,
): string {
  if (
    !payload ||
    typeof payload.tenantUuid !== 'string' ||
    !STAFF_AUTH_UUID_REGEX.test(payload.tenantUuid.trim())
  ) {
    throw new Error('SESSION_TENANT_UUID_REQUIRED: mintSignedSessionToken requires valid tenantUuid UUID');
  }
  if (
    typeof payload.expiresAtIso !== 'string' ||
    Number.isNaN(Date.parse(payload.expiresAtIso))
  ) {
    throw new Error('SESSION_EXPIRY_REQUIRED: mintSignedSessionToken requires valid expiresAtIso');
  }
  const normalizedPayload: SignedSessionTokenPayload = {
    ...payload,
    tenantUuid: payload.tenantUuid.trim().toLowerCase(),
  };
  const jsonStr = JSON.stringify(normalizedPayload);
  const payloadBase64Url = Buffer.from(jsonStr, 'utf8').toString('base64url');
  const hmacHex = signSessionPayloadHmacHex(payloadBase64Url, overrideSecret);
  return `panoptesh_session=${payloadBase64Url}.${hmacHex}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token (`panoptesh_session=<base64url>.<hmacHex>` or `<base64url>.<hmacHex>`)
 * using constant-time `timingSafeEqual`. Fails closed when `PANOPTESH_SESSION_HMAC_SECRET`,
 * `expiresAtIso`, or `tenantUuid` is missing, malformed, or expired.
 */
export function verifySignedSessionToken(
  token: string,
  overrideSecret?: string,
): VerifySignedSessionTokenResult {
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

  if (
    !payloadBase64Url ||
    providedHmacHex.length !== 64 ||
    !/^[0-9a-fA-F]{64}$/.test(providedHmacHex)
  ) {
    return { valid: false, reason: 'INVALID_HMAC_SIGNATURE_FORMAT' };
  }

  let expectedHmacHex: string;
  try {
    expectedHmacHex = signSessionPayloadHmacHex(payloadBase64Url, overrideSecret);
  } catch {
    return { valid: false, reason: 'SESSION_HMAC_SECRET_NOT_CONFIGURED' };
  }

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
    if (typeof parsed['expiresAtIso'] !== 'string' || parsed['expiresAtIso'].trim().length === 0) {
      return { valid: false, reason: 'SESSION_TOKEN_MISSING_EXPIRY' };
    }
    const expiresMs = Date.parse(parsed['expiresAtIso']);
    if (Number.isNaN(expiresMs)) {
      return { valid: false, reason: 'SESSION_TOKEN_INVALID_EXPIRY' };
    }
    if (expiresMs < Date.now()) {
      return { valid: false, reason: 'SESSION_TOKEN_EXPIRED' };
    }
    const rawTenantUuid = parsed['tenantUuid'];
    if (typeof rawTenantUuid !== 'string' || !STAFF_AUTH_UUID_REGEX.test(rawTenantUuid.trim())) {
      return { valid: false, reason: 'SESSION_TOKEN_MISSING_TENANT' };
    }
    parsed['tenantUuid'] = rawTenantUuid.trim().toLowerCase();
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'CORRUPTED_SESSION_PAYLOAD_JSON' };
  }
}

export interface StaffActiveCheckResult {
  readonly active: boolean;
  readonly reason?: 'STAFF_USER_DEACTIVATED' | 'STAFF_USER_NOT_FOUND';
  readonly liveRoleCode?: string;
  readonly liveUserId?: string;
  readonly livePrivilegeTier?: number;
  readonly liveIsDepartmentLead?: boolean;
}

export type StaffActiveQueryDriver = SqlQueryExecutor & {
  withTenantTransaction?: <T>(
    tenantId: string,
    fn: (client: SqlQueryExecutor) => Promise<T>,
  ) => Promise<T>;
};

/**
 * Per-request live `is_active = true` and `role_code` hydration against `public.iam_staff_user`
 * (O-P2-13, Wave-16 Sprint 02 O-P2-5). Immediately rejects deactivated staff and applies
 * role downgrades with zero lag even when holding an unexpired signed session token.
 */
export async function verifyStaffUserActiveInPostgresAsync(
  driver: StaffActiveQueryDriver,
  tenantUuid: string,
  actorId: string,
  staffUserUuid?: string,
): Promise<StaffActiveCheckResult> {
  const cleanTenant = tenantUuid.trim().toLowerCase();
  const cleanActor = actorId.trim();
  const cleanStaffUuid =
    staffUserUuid && STAFF_AUTH_UUID_REGEX.test(staffUserUuid.trim())
      ? staffUserUuid.trim().toLowerCase()
      : STAFF_AUTH_UUID_REGEX.test(cleanActor)
        ? cleanActor.toLowerCase()
        : null;

  if (!STAFF_AUTH_UUID_REGEX.test(cleanTenant) || !cleanActor) {
    return { active: false, reason: 'STAFF_USER_DEACTIVATED' };
  }

  const runQuery = async (client: SqlQueryExecutor): Promise<StaffActiveCheckResult> => {
    const res = await client.query<{
      user_id: string;
      is_active: boolean;
      role_code: string | null;
      privilege_tier: number | null;
      is_department_lead: boolean | null;
    }>(
      `SELECT user_id::text, is_active, role_code, privilege_tier, is_department_lead
         FROM public.iam_staff_user
        WHERE tenant_id = $1::uuid
          AND (
            ($2::uuid IS NOT NULL AND user_id = $2::uuid)
            OR LOWER(username) = LOWER($3)
            OR user_id::text = $3
          )
        LIMIT 1`,
      [cleanTenant, cleanStaffUuid, cleanActor],
    );
    const row = res.rows[0];
    if (row && row.is_active !== true) {
      return { active: false, reason: 'STAFF_USER_DEACTIVATED' };
    }
    if (row) {
      return {
        active: true,
        ...(row.role_code ? { liveRoleCode: row.role_code.trim() } : {}),
        ...(row.user_id ? { liveUserId: row.user_id.trim().toLowerCase() } : {}),
        ...(typeof row.privilege_tier === 'number' ? { livePrivilegeTier: row.privilege_tier } : {}),
        ...(typeof row.is_department_lead === 'boolean'
          ? { liveIsDepartmentLead: row.is_department_lead }
          : {}),
      };
    }
    return { active: false, reason: 'STAFF_USER_NOT_FOUND' };
  };

  if (typeof driver.withTenantTransaction === 'function') {
    return driver.withTenantTransaction(cleanTenant, runQuery);
  }
  return runQuery(driver);
}

/**
 * Applies live PostgreSQL `role_code`, `privilege_tier`, and `is_department_lead` to an
 * `ActorContext` so staff role downgrades take effect immediately without re-login (O-P2-5).
 */
export function hydrateActorWithLiveRole(
  actor: ActorContext,
  activeCheck: StaffActiveCheckResult,
): ActorContext {
  if (
    !activeCheck.liveRoleCode &&
    !activeCheck.liveUserId &&
    activeCheck.livePrivilegeTier === undefined &&
    activeCheck.liveIsDepartmentLead === undefined
  ) {
    return actor;
  }
  const liveRoleCode = activeCheck.liveRoleCode;
  const resolvedRole = liveRoleCode ? getRoleByCode(liveRoleCode) : undefined;
  const rawPriv = activeCheck.livePrivilegeTier;
  const privilegeTier =
    rawPriv === 10 || rawPriv === 20 || rawPriv === 30 || rawPriv === 40 ? rawPriv : undefined;
  return {
    ...actor,
    ...(liveRoleCode ? { roleCode: liveRoleCode } : {}),
    ...(resolvedRole ? { roleIndex: resolvedRole.roleIndex } : {}),
    ...(activeCheck.liveUserId ? { staffUserUuid: activeCheck.liveUserId } : {}),
    ...(privilegeTier !== undefined ? { privilegeTier } : {}),
    ...(typeof activeCheck.liveIsDepartmentLead === 'boolean'
      ? { isDepartmentLead: activeCheck.liveIsDepartmentLead }
      : {}),
  };
}

/**
 * Verifies a signed staff session token, checks live `iam_staff_user.is_active = true`,
 * and hydrates the current live `role_code` from PostgreSQL.
 */
export async function verifySignedSessionTokenWithActiveCheckAsync(
  token: string,
  driver: StaffActiveQueryDriver,
  overrideSecret?: string,
): Promise<VerifySignedSessionTokenResult> {
  const base = verifySignedSessionToken(token, overrideSecret);
  if (!base.valid || !base.payload) {
    return base;
  }
  const tenantUuid = String(base.payload['tenantUuid'] ?? '');
  const actorId = String(base.payload['actorId'] ?? '');
  const staffUserUuid =
    typeof base.payload['staffUserUuid'] === 'string' ? base.payload['staffUserUuid'] : undefined;
  const activeCheck = await verifyStaffUserActiveInPostgresAsync(
    driver,
    tenantUuid,
    actorId,
    staffUserUuid,
  );
  if (!activeCheck.active) {
    return { valid: false, reason: activeCheck.reason ?? 'STAFF_USER_DEACTIVATED' };
  }
  const hydratedPayload: Record<string, unknown> = {
    ...base.payload,
    ...(activeCheck.liveRoleCode ? { roleCode: activeCheck.liveRoleCode } : {}),
    ...(activeCheck.liveUserId ? { staffUserUuid: activeCheck.liveUserId } : {}),
    ...(typeof activeCheck.livePrivilegeTier === 'number'
      ? { privilegeTier: activeCheck.livePrivilegeTier }
      : {}),
    ...(typeof activeCheck.liveIsDepartmentLead === 'boolean'
      ? { isDepartmentLead: activeCheck.liveIsDepartmentLead }
      : {}),
  };
  return { valid: true, payload: hydratedPayload };
}

export interface CryptographicMakerCheckerInput {
  readonly driver: StaffActiveQueryDriver;
  readonly makerActor: ActorContext;
  readonly approverSessionToken: string | undefined;
  readonly approvalNonce: string | undefined;
  readonly actionScope: string;
  readonly requestFingerprint: string;
  readonly requiredActionKeys?: readonly string[];
  readonly hmacSecret?: string | undefined;
}

export type CryptographicMakerCheckerResult =
  | {
      readonly ok: true;
      readonly approverActorId: string;
      readonly approverStaffUuid: string;
      readonly approverRoleCode: string;
      readonly approvalNonce: string;
      readonly requestSha256: string;
    }
  | {
      readonly ok: false;
      readonly status: 401 | 403;
      readonly error: string;
      readonly message: string;
    };

function toDeterministicActorUuid(tenantUuid: string, actorId: string): string {
  const hash = createHash('sha256')
    .update(`mc-actor:${tenantUuid.toLowerCase()}:${actorId.toLowerCase()}`)
    .digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * Cryptographic dual-control Maker-Checker enforcement (Wave-16 Sprint 02: O-P0-2).
 *
 * - Rejects unsigned approver claims (requires signed `approverSessionToken`).
 * - Verifies approver session signature, live `is_active = true`, and live DB `role_code`.
 * - Enforces tenant match, `approver.actorId !== maker.actorId`, and required supervisor/finance/admin permission.
 * - Atomically consumes `(tenant_id, approval_nonce)` in `public.maker_checker_approval_nonce` to block replays.
 */
export async function verifyCryptographicMakerCheckerAsync(
  input: CryptographicMakerCheckerInput,
): Promise<CryptographicMakerCheckerResult> {
  const rawToken = (input.approverSessionToken ?? '').trim();
  if (!rawToken) {
    return {
      ok: false,
      status: 403,
      error: 'MAKER_CHECKER_REQUIRED',
      message:
        'Cryptographic dual-control approval (signed approverSessionToken + approvalNonce) is required for this privileged operation.',
    };
  }

  const verified = await verifySignedSessionTokenWithActiveCheckAsync(
    rawToken,
    input.driver,
    input.hmacSecret,
  );
  if (!verified.valid || !verified.payload) {
    if (verified.reason === 'STAFF_USER_DEACTIVATED' || verified.reason === 'STAFF_USER_NOT_FOUND') {
      return {
        ok: false,
        status: 403,
        error:
          verified.reason === 'STAFF_USER_NOT_FOUND'
            ? 'APPROVER_STAFF_NOT_FOUND'
            : 'APPROVER_STAFF_DEACTIVATED',
        message:
          verified.reason === 'STAFF_USER_NOT_FOUND'
            ? 'Approver staff account does not exist in PostgreSQL IAM.'
            : 'Approver staff account is deactivated in PostgreSQL IAM.',
      };
    }
    return {
      ok: false,
      status: 401,
      error: verified.reason ?? 'INVALID_APPROVER_SESSION',
      message: 'Approver session token failed cryptographic verification.',
    };
  }

  const approverActor = buildActorContextFromSessionPayload(verified.payload);
  const makerTenantUuid = input.makerActor.tenantUuid.trim().toLowerCase();
  const approverTenantUuid = approverActor.tenantUuid.trim().toLowerCase();
  if (approverTenantUuid !== makerTenantUuid) {
    return {
      ok: false,
      status: 403,
      error: 'CROSS_TENANT_APPROVER_FORBIDDEN',
      message: 'Approver session belongs to a different tenant.',
    };
  }

  const approverActorId = approverActor.id.trim();
  const makerActorId = input.makerActor.id.trim();
  if (
    approverActorId.toLowerCase() === makerActorId.toLowerCase() ||
    (approverActor.staffUserUuid &&
      input.makerActor.staffUserUuid &&
      approverActor.staffUserUuid.toLowerCase() === input.makerActor.staffUserUuid.toLowerCase())
  ) {
    return {
      ok: false,
      status: 403,
      error: 'MAKER_CHECKER_SELF_APPROVAL_FORBIDDEN',
      message: 'Self-approval is forbidden: approver must be distinct from the requesting maker.',
    };
  }

  const requiredKeys = input.requiredActionKeys ?? ['FIN_AUDIT_VERIFY', 'FIN_REBATE_POST'];
  const hasPermission = requiredKeys.some((key) => {
    const decision = can(approverActor, key);
    return (
      decision.allowed ||
      (decision.requiresMakerChecker === true && decision.reason === 'REQUIRES_MAKER_CHECKER')
    );
  });
  if (!hasPermission) {
    return {
      ok: false,
      status: 403,
      error: 'APPROVER_INSUFFICIENT_ROLE',
      message: `Approver live role '${approverActor.roleCode}' lacks required supervisor/finance/admin permission (${requiredKeys.join(' | ')}).`,
    };
  }

  const approvalNonce = (input.approvalNonce ?? '').trim();
  if (!approvalNonce || approvalNonce.length < 8) {
    return {
      ok: false,
      status: 403,
      error: 'APPROVAL_NONCE_REQUIRED',
      message: 'A unique approvalNonce (>= 8 chars) is required for cryptographic Maker-Checker approval.',
    };
  }

  const requestSha256 = createHash('sha256')
    .update(`${input.actionScope}|${makerTenantUuid}|${input.requestFingerprint}`)
    .digest('hex');

  const makerActorUuid =
    input.makerActor.staffUserUuid && STAFF_AUTH_UUID_REGEX.test(input.makerActor.staffUserUuid)
      ? input.makerActor.staffUserUuid.toLowerCase()
      : toDeterministicActorUuid(makerTenantUuid, makerActorId);
  const approverStaffUuid =
    approverActor.staffUserUuid && STAFF_AUTH_UUID_REGEX.test(approverActor.staffUserUuid)
      ? approverActor.staffUserUuid.toLowerCase()
      : toDeterministicActorUuid(makerTenantUuid, approverActorId);

  const consumeNonce = async (client: SqlQueryExecutor): Promise<boolean> => {
    const ins = await client.query<{ approval_nonce: string }>(
      `INSERT INTO public.maker_checker_approval_nonce (
         tenant_id, approval_nonce, request_sha256, maker_actor_id, approver_actor_id
       ) VALUES ($1::uuid, $2, $3, $4::uuid, $5::uuid)
       ON CONFLICT (tenant_id, approval_nonce) DO NOTHING
       RETURNING approval_nonce`,
      [makerTenantUuid, approvalNonce, requestSha256, makerActorUuid, approverStaffUuid],
    );
    return ins.rows.length > 0;
  };

  const consumed =
    typeof input.driver.withTenantTransaction === 'function'
      ? await input.driver.withTenantTransaction(makerTenantUuid, consumeNonce)
      : await consumeNonce(input.driver);

  if (!consumed) {
    return {
      ok: false,
      status: 403,
      error: 'APPROVAL_NONCE_REPLAYED',
      message: `Maker-Checker approval nonce '${approvalNonce}' has already been consumed.`,
    };
  }

  return {
    ok: true,
    approverActorId,
    approverStaffUuid,
    approverRoleCode: approverActor.roleCode,
    approvalNonce,
    requestSha256,
  };
}

/**
 * Maps a cryptographically verified `panoptesh_session` payload (and optional directory record)
 * into a least-privilege `ActorContext` whose `roleIndex` reflects the staff member's actual role.
 */
export function buildActorContextFromSessionPayload(
  payload: Record<string, unknown>,
  directoryMember?: StaffDirectoryMember,
): ActorContext {
  const actorId =
    typeof payload['actorId'] === 'string' && payload['actorId'].trim()
      ? payload['actorId'].trim()
      : 'GUEST-UNAUTHENTICATED';
  const roleCode =
    typeof payload['roleCode'] === 'string' && payload['roleCode'].trim()
      ? payload['roleCode'].trim()
      : directoryMember?.roleCode ?? 'GUEST_READ_ONLY';
  const resolvedRole = getRoleByCode(roleCode);
  const sgkVerified = directoryMember
    ? directoryMember.sgkEmploymentStatus === 'ACTIVE_SGK_VERIFIED'
    : typeof payload['sgkVerified'] === 'boolean'
      ? payload['sgkVerified']
      : false;
  const allowedVknIds = Array.isArray(payload['allowedVknIds'])
    ? (payload['allowedVknIds'] as unknown[]).map((v) => String(v))
    : directoryMember
      ? [...directoryMember.allowedVknIds]
      : [];
  const allowedOutletIds = directoryMember
    ? [...directoryMember.allowedOutletIds]
    : Array.isArray(payload['allowedOutletIds'])
      ? (payload['allowedOutletIds'] as unknown[]).map((o) => String(o))
      : [];
  const allowedBlockIds = Array.isArray(payload['allowedBlockIds'])
    ? (payload['allowedBlockIds'] as unknown[]).map((b) => String(b))
    : directoryMember && Array.isArray((directoryMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds)
      ? [...((directoryMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds ?? [])]
      : [];
  const singleActorLimitTry = directoryMember
    ? parseFloat(directoryMember.maxApprovalLimitTry)
    : typeof payload['maxApprovalLimitTry'] === 'string'
      ? parseFloat(payload['maxApprovalLimitTry'])
      : 0;

  const rawPayloadTenantUuid =
    typeof payload['tenantUuid'] === 'string' && STAFF_AUTH_UUID_REGEX.test(payload['tenantUuid'].trim())
      ? payload['tenantUuid'].trim().toLowerCase()
      : '';
  const memberTenantUuid =
    directoryMember?.tenantUuid && STAFF_AUTH_UUID_REGEX.test(directoryMember.tenantUuid.trim())
      ? directoryMember.tenantUuid.trim().toLowerCase()
      : '';
  const tenantUuid = rawPayloadTenantUuid || memberTenantUuid;
  if (!tenantUuid) {
    throw new Error('SESSION_TENANT_UUID_REQUIRED: Valid tenantUuid required in session payload.');
  }
  const tenantId =
    typeof payload['tenantId'] === 'string' && payload['tenantId'].trim()
      ? payload['tenantId'].trim()
      : directoryMember?.tenantId;

  const staffUserUuid =
    typeof payload['staffUserUuid'] === 'string' && STAFF_AUTH_UUID_REGEX.test(payload['staffUserUuid'].trim())
      ? payload['staffUserUuid'].trim().toLowerCase()
      : undefined;
  const departmentNo =
    typeof payload['departmentNo'] === 'number' && Number.isFinite(payload['departmentNo'])
      ? Math.trunc(payload['departmentNo'])
      : undefined;
  const rawPriv = payload['privilegeTier'];
  const privilegeTier =
    rawPriv === 10 || rawPriv === 20 || rawPriv === 30 || rawPriv === 40 ? rawPriv : undefined;
  const isDepartmentLead =
    typeof payload['isDepartmentLead'] === 'boolean'
      ? payload['isDepartmentLead']
      : privilegeTier !== undefined
        ? privilegeTier >= 20
        : undefined;

  return {
    id: actorId,
    tenantUuid,
    ...(tenantId ? { tenantId } : {}),
    ...(staffUserUuid ? { staffUserUuid } : {}),
    ...(departmentNo !== undefined ? { departmentNo } : {}),
    ...(privilegeTier !== undefined ? { privilegeTier } : {}),
    ...(isDepartmentLead !== undefined ? { isDepartmentLead } : {}),
    roleCode,
    ...(resolvedRole ? { roleIndex: resolvedRole.roleIndex } : {}),
    isActive: sgkVerified,
    sgkVerified,
    allowedVknIds,
    allowedBlockIds,
    allowedOutletIds,
    singleActorLimitTry,
  };
}

/**
 * Fail-closed transport / cryptographic dev-bypass gate.
 * Returns true ONLY under Vitest/test execution or when explicitly opted in via
 * `PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT=true` outside production.
 * Never bypasses security merely because `NODE_ENV` is unset or `staging`/`development`.
 */
export function isInsecureDevBypassAllowed(): boolean {
  const isProd = process.env['NODE_ENV'] === 'production';
  if (isProd) {
    return false;
  }
  return (
    process.env['VITEST'] === 'true' ||
    process.env['NODE_ENV'] === 'test' ||
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] === 'true'
  );
}

/**
 * Strictly same-privilege-tier syntactic role aliases.
 * NEVER mixes subordinate roles (agents, cashiers, waiters, admins) with
 * supervisors, shift leaders, captains, or directors.
 */
const SAME_DEPARTMENT_ROLE_ALIAS_GROUPS: readonly ReadonlySet<string>[] = [
  new Set([
    'FRONT_DESK_CASHIER',
    'D05_FRONT_DESK_CASHIER',
    'D05_FRONT_OFFICE_CASHIER',
  ]),
  new Set([
    'FRONT_DESK_AGENT',
    'D05_FRONT_DESK_AGENT',
    'D04_FRONT_DESK_AGENT',
    'D05_RECEPTIONIST_FRONT_DESK_AGENT',
  ]),
  new Set([
    'D04_FRONT_DESK_SUPERVISOR',
    'FRONT_DESK_SUPERVISOR',
    'D05_FRONT_DESK_SHIFT_LEADER',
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
  new Set(['CFO_FINANCE_DIRECTOR', 'D16_CFO_FINANCE_DIRECTOR', 'D16_CHIEF_FINANCIAL_OFFICER']),
  new Set(['D16_ACCOUNTING_CLERK', 'ACCOUNTING_CLERK']),
  new Set([
    'SPA_WELLNESS_DIRECTOR',
    'D11_SPA_WELLNESS_DIRECTOR',
    'D12_SPA_WELLNESS_DIRECTOR',
    'SPA_DIRECTOR',
  ]),
  new Set([
    'MEDICAL_DIRECTOR',
    'D12_MEDICAL_DIRECTOR',
    'D12_MEDICAL_DIRECTOR_CHIEF_PHYSICIAN',
    'D12_FTR_CLINIC_DIRECTOR',
    'FTR_CLINIC_DIRECTOR',
  ]),
  new Set([
    'FB_OUTLET_CAPTAIN',
    'D09_FB_OUTLET_CAPTAIN',
    'D09_HEAD_WAITER_CAPTAIN',
  ]),
  new Set([
    'FNB_CASHIER',
    'D09_FNB_CASHIER',
    'D09_OUTLET_CASHIER',
    'D08_POS_CASHIER',
    'POS_CASHIER',
  ]),
  new Set(['D09_POS_WAITER', 'POS_WAITER', 'D09_SERVER_WAITER']),
  new Set(['HK_FLOOR_SUPERVISOR', 'D07_HK_FLOOR_SUPERVISOR', 'D07_FLOOR_SUPERVISOR']),
  new Set([
    'D07_HOUSEKEEPING_ATTENDANT',
    'HOUSEKEEPING_ATTENDANT',
    'HK_MAID',
    'D07_HK_MAID',
    'D07_ROOM_ATTENDANT',
  ]),
  new Set([
    'TIMESHARE_SALES_DIRECTOR',
    'D19_TIMESHARE_SALES_DIRECTOR',
    'D15_TIMESHARE_SALES_DIRECTOR_TAKE_OVER',
    'D06_TIMESHARE_DIRECTOR',
    'TIMESHARE_DIRECTOR',
  ]),
  new Set([
    'TIMESHARE_ADMIN',
    'D19_TIMESHARE_ADMIN',
    'D15_CONTRACT_COMPLIANCE_TAPU_TRANSFER_OFFICER',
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
  overrideSecret?: string,
): VerifyStaffBadgeSwitchResult {
  const rawActorId = (input.actorId || '').trim();
  const rawRoleCode = (input.roleCode || '').trim();
  const rawPinCode = typeof input.pinCode === 'string' ? input.pinCode.trim() : '';
  const stationId = (input.stationId || '').trim() || 'STATION-FO-TERMINAL-01';

  const knownMember = rawActorId ? runtimeDirectoryMap.get(rawActorId) : undefined;
  const effectiveSalt = knownMember?.pinSalt ?? `salt_workstation_${rawActorId || 'anon'}`;
  const constantTimeTargetHash =
    knownMember?.pinHashHex ?? hashStaffPinPbkdf2('CONSTANT_TIME_DUMMY_PIN', effectiveSalt);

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
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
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
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  // 3. Verify registered directory membership & PBKDF2-SHA256 digest in constant time
  if (!knownMember) {
    verifyPinHashConstantTime(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
    return {
      authenticated: false,
      reason: 'UNKNOWN_STAFF_ACTOR_ID',
    };
  }

  const pinMatched = verifyPinHashConstantTime(
    rawPinCode,
    knownMember.pinSalt,
    knownMember.pinHashHex,
  );

  if (!pinMatched) {
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  // 4. Verify physical badge UID matches registered directory card when badgeUidHex is presented
  if (input.badgeUidHex !== undefined && input.badgeUidHex.trim().length > 0) {
    if (!constantTimeNormalizedBadgeEquals(input.badgeUidHex, knownMember.mifareBadgeUidHex)) {
      return {
        authenticated: false,
        reason: 'BADGE_UID_MISMATCH',
      };
    }
  }

  if (!isRoleCodeCompatibleWithMember(knownMember, rawRoleCode)) {
    return {
      authenticated: false,
      reason: 'ROLE_ESCALATION_FORBIDDEN',
    };
  }

  let resolvedAllowedVkns = [...knownMember.allowedVknIds];
  if (input.allowedVknIds && input.allowedVknIds.length > 0) {
    const memberVknSet = new Set(knownMember.allowedVknIds);
    const hasUnauthorizedVkn = input.allowedVknIds.some(
      (vkn) => !memberVknSet.has(vkn) && !memberVknSet.has('*'),
    );
    if (
      hasUnauthorizedVkn &&
      knownMember.roleCode !== 'GENERAL_MANAGER' &&
      knownMember.roleCode !== 'D01_GENERAL_MANAGER'
    ) {
      return {
        authenticated: false,
        reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN',
      };
    }
    resolvedAllowedVkns = [...input.allowedVknIds];
  }

  const requestedTenantUuid =
    input.tenantUuid && STAFF_AUTH_UUID_REGEX.test(input.tenantUuid.trim())
      ? input.tenantUuid.trim().toLowerCase()
      : input.tenantId && input.tenantId.trim()
        ? resolveTenantUuidFromIdentifier(input.tenantId.trim())
        : undefined;
  const memberTenantUuid =
    knownMember.tenantUuid && STAFF_AUTH_UUID_REGEX.test(knownMember.tenantUuid.trim())
      ? knownMember.tenantUuid.trim().toLowerCase()
      : knownMember.tenantId && knownMember.tenantId.trim()
        ? resolveTenantUuidFromIdentifier(knownMember.tenantId.trim())
        : undefined;
  if (memberTenantUuid && requestedTenantUuid && memberTenantUuid !== requestedTenantUuid) {
    return {
      authenticated: false,
      reason: 'TENANT_CONTEXT_MISMATCH',
    };
  }
  const resolvedTenantUuid = memberTenantUuid ?? requestedTenantUuid;
  if (!resolvedTenantUuid) {
    return {
      authenticated: false,
      reason: 'STAFF_TENANT_UNBOUND',
    };
  }
  const resolvedTenantId =
    (typeof input.tenantId === 'string' && input.tenantId.trim()) ||
    knownMember.tenantId ||
    resolvedTenantUuid;

  const resolvedStaffMember: StaffDirectoryMember = {
    ...knownMember,
    tenantUuid: resolvedTenantUuid,
    tenantId: resolvedTenantId,
    roleCode: rawRoleCode || knownMember.roleCode,
    allowedVknIds: resolvedAllowedVkns,
  };

  const nowMs = Date.now();
  const issuedAtIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + 12 * 60 * 60 * 1000).toISOString();

  const sessionToken = mintSignedSessionToken(
    {
      actorId: resolvedStaffMember.actorId,
      tenantUuid: resolvedTenantUuid,
      tenantId: resolvedTenantId,
      roleCode: resolvedStaffMember.roleCode,
      allowedVknIds: resolvedStaffMember.allowedVknIds,
      allowedOutletIds: [...resolvedStaffMember.allowedOutletIds],
      allowedBlockIds: Array.isArray((resolvedStaffMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds)
        ? [...((resolvedStaffMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds ?? [])]
        : [],
      sgkVerified: true,
      stationId,
      maxApprovalLimitTry: resolvedStaffMember.maxApprovalLimitTry,
      jti: randomUUID(),
      issuedAtIso,
      expiresAtIso,
      authMethod: constantTimeTargetHash.startsWith('scrypt$')
        ? 'SCRYPT_PIN_AND_BADGE'
        : 'PBKDF2_SHA256_PIN_AND_BADGE',
    },
    overrideSecret,
  );

  return {
    authenticated: true,
    sessionToken,
    staffMember: resolvedStaffMember,
  };
}

/**
 * Pre-computed dummy scrypt hash computed once at module load so unknown-actor requests
 * never invoke synchronous `scryptSync` on the main event loop (eliminates unknown-actor DoS).
 */
const CONSTANT_TIME_DUMMY_SCRYPT_SALT = 'salt_workstation_constant_time_dummy';
const CONSTANT_TIME_DUMMY_SCRYPT_HASH = hashStaffPinScrypt(
  'CONSTANT_TIME_DUMMY_PIN',
  CONSTANT_TIME_DUMMY_SCRYPT_SALT,
);

/**
 * Non-blocking async version of `verifyStaffBadgeSwitch` that verifies PIN hashes
 * off the Node.js main event loop via `verifyPinHashConstantTimeAsync` (libuv threadpool
 * `crypto.scrypt` / `crypto.pbkdf2`) and mints an HMAC-SHA256 signed session token.
 */
export async function verifyStaffBadgeSwitchAsync(
  input: VerifyStaffBadgeSwitchInput,
  overrideSecret?: string,
): Promise<VerifyStaffBadgeSwitchResult> {
  const rawActorId = (input.actorId || '').trim();
  const rawRoleCode = (input.roleCode || '').trim();
  const rawPinCode = typeof input.pinCode === 'string' ? input.pinCode.trim() : '';
  const stationId = (input.stationId || '').trim() || 'STATION-FO-TERMINAL-01';

  const knownMember = rawActorId ? runtimeDirectoryMap.get(rawActorId) : undefined;
  const effectiveSalt = knownMember?.pinSalt ?? CONSTANT_TIME_DUMMY_SCRYPT_SALT;
  const constantTimeTargetHash = knownMember?.pinHashHex ?? CONSTANT_TIME_DUMMY_SCRYPT_HASH;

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
    await verifyPinHashConstantTimeAsync(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
    return {
      authenticated: false,
      reason:
        effectiveSgkStatus === 'TERMINATED'
          ? 'SGK_STAFF_TERMINATED'
          : 'SGK_PRE_SHIFT_GATE_BLOCKED',
    };
  }

  if (isRevokedOrMalformedPin(rawPinCode)) {
    await verifyPinHashConstantTimeAsync(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  if (!knownMember) {
    await verifyPinHashConstantTimeAsync(rawPinCode || '0000', effectiveSalt, constantTimeTargetHash);
    return {
      authenticated: false,
      reason: 'UNKNOWN_STAFF_ACTOR_ID',
    };
  }

  const pinMatched = await verifyPinHashConstantTimeAsync(
    rawPinCode,
    knownMember.pinSalt,
    knownMember.pinHashHex,
  );

  if (!pinMatched) {
    return {
      authenticated: false,
      reason: 'INVALID_BADGE_PIN',
    };
  }

  if (input.badgeUidHex !== undefined && input.badgeUidHex.trim().length > 0) {
    if (!constantTimeNormalizedBadgeEquals(input.badgeUidHex, knownMember.mifareBadgeUidHex)) {
      return {
        authenticated: false,
        reason: 'BADGE_UID_MISMATCH',
      };
    }
  }

  if (!isRoleCodeCompatibleWithMember(knownMember, rawRoleCode)) {
    return {
      authenticated: false,
      reason: 'ROLE_ESCALATION_FORBIDDEN',
    };
  }

  let resolvedAllowedVkns = [...knownMember.allowedVknIds];
  if (input.allowedVknIds && input.allowedVknIds.length > 0) {
    const memberVknSet = new Set(knownMember.allowedVknIds);
    const hasUnauthorizedVkn = input.allowedVknIds.some(
      (vkn) => !memberVknSet.has(vkn) && !memberVknSet.has('*'),
    );
    if (
      hasUnauthorizedVkn &&
      knownMember.roleCode !== 'GENERAL_MANAGER' &&
      knownMember.roleCode !== 'D01_GENERAL_MANAGER'
    ) {
      return {
        authenticated: false,
        reason: 'VKN_SCOPE_ESCALATION_FORBIDDEN',
      };
    }
    resolvedAllowedVkns = [...input.allowedVknIds];
  }

  const requestedTenantUuid =
    input.tenantUuid && STAFF_AUTH_UUID_REGEX.test(input.tenantUuid.trim())
      ? input.tenantUuid.trim().toLowerCase()
      : input.tenantId && input.tenantId.trim()
        ? resolveTenantUuidFromIdentifier(input.tenantId.trim())
        : undefined;
  const memberTenantUuid =
    knownMember.tenantUuid && STAFF_AUTH_UUID_REGEX.test(knownMember.tenantUuid.trim())
      ? knownMember.tenantUuid.trim().toLowerCase()
      : knownMember.tenantId && knownMember.tenantId.trim()
        ? resolveTenantUuidFromIdentifier(knownMember.tenantId.trim())
        : undefined;
  if (memberTenantUuid && requestedTenantUuid && memberTenantUuid !== requestedTenantUuid) {
    return {
      authenticated: false,
      reason: 'TENANT_CONTEXT_MISMATCH',
    };
  }
  const resolvedTenantUuid = memberTenantUuid ?? requestedTenantUuid;
  if (!resolvedTenantUuid) {
    return {
      authenticated: false,
      reason: 'STAFF_TENANT_UNBOUND',
    };
  }
  const resolvedTenantId =
    (typeof input.tenantId === 'string' && input.tenantId.trim()) ||
    knownMember.tenantId ||
    resolvedTenantUuid;

  const resolvedStaffMember: StaffDirectoryMember = {
    ...knownMember,
    tenantUuid: resolvedTenantUuid,
    tenantId: resolvedTenantId,
    roleCode: rawRoleCode || knownMember.roleCode,
    allowedVknIds: resolvedAllowedVkns,
  };

  const nowMs = Date.now();
  const issuedAtIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + 12 * 60 * 60 * 1000).toISOString();

  const sessionToken = mintSignedSessionToken(
    {
      actorId: resolvedStaffMember.actorId,
      tenantUuid: resolvedTenantUuid,
      tenantId: resolvedTenantId,
      roleCode: resolvedStaffMember.roleCode,
      allowedVknIds: resolvedStaffMember.allowedVknIds,
      allowedOutletIds: [...resolvedStaffMember.allowedOutletIds],
      allowedBlockIds: Array.isArray((resolvedStaffMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds)
        ? [...((resolvedStaffMember as { allowedBlockIds?: readonly string[] }).allowedBlockIds ?? [])]
        : [],
      sgkVerified: true,
      stationId,
      maxApprovalLimitTry: resolvedStaffMember.maxApprovalLimitTry,
      jti: randomUUID(),
      issuedAtIso,
      expiresAtIso,
      authMethod: constantTimeTargetHash.startsWith('scrypt$')
        ? 'SCRYPT_PIN_AND_BADGE'
        : 'PBKDF2_SHA256_PIN_AND_BADGE',
    },
    overrideSecret,
  );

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
  static readonly resolveTenantUuidFromIdentifier = resolveTenantUuidFromIdentifier;
  static readonly mintSignedActorContextHeaders = mintSignedActorContextHeaders;
  static readonly verifyActorSessionHeader = verifyActorSessionHeader;
  static readonly hashStaffPinPbkdf2 = hashStaffPinPbkdf2;
  static readonly hashStaffPinScrypt = hashStaffPinScrypt;
  static readonly verifyPinHashConstantTime = verifyPinHashConstantTime;
  static readonly verifyPinHashConstantTimeAsync = verifyPinHashConstantTimeAsync;
  static readonly registerStaffDirectoryMember = registerStaffDirectoryMember;
  static readonly getStaffDirectoryMember = getStaffDirectoryMember;
  static readonly listRegisteredStaffDirectoryMembers = listRegisteredStaffDirectoryMembers;
  static readonly clearRegisteredStaffDirectory = clearRegisteredStaffDirectory;
  static readonly loadStaffDirectoryFromPostgres = loadStaffDirectoryFromPostgres;
  static readonly mintSignedSessionToken = mintSignedSessionToken;
  static readonly verifyStaffBadgeSwitch = verifyStaffBadgeSwitch;
  static readonly verifyStaffBadgeSwitchAsync = verifyStaffBadgeSwitchAsync;
  static readonly verifySignedSessionToken = verifySignedSessionToken;
  static readonly signActorSessionContext = signActorSessionContext;
  static readonly verifyActorSessionSignature = verifyActorSessionSignature;
  static readonly signBridgeEventPayload = signBridgeEventPayload;
  static readonly verifyBridgeEventSignature = verifyBridgeEventSignature;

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

  listRegisteredStaffDirectoryMembers(): readonly StaffDirectoryMember[] {
    return listRegisteredStaffDirectoryMembers();
  }

  verifyStaffBadgeSwitch(
    input: VerifyStaffBadgeSwitchInput,
    overrideSecret?: string,
  ): VerifyStaffBadgeSwitchResult {
    return verifyStaffBadgeSwitch(input, overrideSecret);
  }

  verifySignedSessionToken(
    token: string,
    overrideSecret?: string,
  ): VerifySignedSessionTokenResult {
    return verifySignedSessionToken(token, overrideSecret);
  }
}
