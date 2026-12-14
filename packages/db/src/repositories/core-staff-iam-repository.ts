/**
 * @panoptesh/db — Canonical Staff IAM Repository (`public.iam_staff_user`)
 *
 * Replaces hardcoded test staff credentials with real PostgreSQL-backed
 * staff user management, role assignment, badge UIDs, and scrypt-salted PIN auth.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface StaffIamUserRow {
  readonly user_id: string;
  readonly tenant_id: string;
  readonly username: string;
  readonly full_name: string;
  readonly role_code: string;
  readonly department_no: number;
  readonly mifare_badge_uid_hex: string | null;
  readonly supervisor_override_cap: string;
  readonly is_active: boolean;
}

export interface UpsertStaffUserInput {
  readonly username: string;
  readonly fullName: string;
  readonly roleCode: string;
  readonly departmentNo?: number;
  readonly mifareBadgeUidHex?: string | null;
  readonly pinCode?: string;
  readonly supervisorOverrideCap?: number;
  readonly isActive?: boolean;
}

const STAFF_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_STAFF_PIN_MAX_ATTEMPTS = 5;
const DEFAULT_STAFF_PIN_LOCKOUT_MS = 15 * 60 * 1000;

function normalizeTenantUuid(tenantId: string): string {
  if (STAFF_UUID_RE.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function hashPinScrypt(pinCode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pinCode, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

const CONSTANT_TIME_DUMMY_STAFF_SCRYPT_HASH = hashPinScrypt(
  '__PANOPTESH_STAFF_CONSTANT_TIME_DUMMY_PIN__',
);

function verifyPinScrypt(pinCode: string, storedHash: string | null): boolean {
  const target = storedHash && storedHash.startsWith('scrypt:') ? storedHash : CONSTANT_TIME_DUMMY_STAFF_SCRYPT_HASH;
  const parts = target.split(':');
  if (parts.length !== 3) return false;
  const salt = parts[1]!;
  const expectedHex = parts[2]!;
  const actualBuf = crypto.scryptSync(pinCode, salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  const matched = crypto.timingSafeEqual(actualBuf, expectedBuf);
  return Boolean(storedHash && storedHash.startsWith('scrypt:') && matched);
}

export type StaffTenantAuthResult =
  | { readonly status: 'OK'; readonly user: StaffIamUserRow }
  | { readonly status: 'AMBIGUOUS_STAFF_TENANT'; readonly matchedCount: number }
  | { readonly status: 'INVALID_CREDENTIALS'; readonly hintTenantUuid?: string };

export class CoreStaffIamRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listStaffUsers(tenantId: string, limit = 100): Promise<StaffIamUserRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `SELECT user_id, tenant_id, username, full_name, role_code, department_no,
                mifare_badge_uid_hex, supervisor_override_cap::text, is_active
         FROM public.iam_staff_user
         WHERE tenant_id = $1::uuid
         ORDER BY is_active DESC, full_name ASC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async upsertStaffUser(
    tenantId: string,
    input: UpsertStaffUserInput,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const username = input.username.trim().toLowerCase().slice(0, 64);
    const fullName = input.fullName.trim();
    const roleCode = input.roleCode.trim().toUpperCase().slice(0, 48);
    if (!username || !fullName || !roleCode) {
      throw new Error('STAFF_USERNAME_NAME_AND_ROLE_REQUIRED');
    }
    const deptNo = Math.max(1, Math.trunc(Number(input.departmentNo ?? 1)));
    const badgeHex = input.mifareBadgeUidHex?.trim().toUpperCase().slice(0, 32) || null;
    const pinHash = input.pinCode && input.pinCode.trim() ? hashPinScrypt(input.pinCode.trim()) : null;
    const overrideCap = Math.max(0, Number(input.supervisorOverrideCap ?? 0)).toFixed(2);
    const isActive = input.isActive !== false;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           terminal_quick_pin_hash, mifare_badge_uid_hex, supervisor_override_cap, is_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10
         )
         ON CONFLICT (tenant_id, username) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           role_code = EXCLUDED.role_code,
           department_no = EXCLUDED.department_no,
           terminal_quick_pin_hash = COALESCE(EXCLUDED.terminal_quick_pin_hash, public.iam_staff_user.terminal_quick_pin_hash),
           mifare_badge_uid_hex = COALESCE(EXCLUDED.mifare_badge_uid_hex, public.iam_staff_user.mifare_badge_uid_hex),
           supervisor_override_cap = EXCLUDED.supervisor_override_cap,
           is_active = EXCLUDED.is_active
         RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                   mifare_badge_uid_hex, supervisor_override_cap::text, is_active`,
        [crypto.randomUUID(), tenantUuid, username, fullName, roleCode, deptNo, pinHash, badgeHex, overrideCap, isActive],
      );
      return res.rows[0]!;
    });
  }

  public async setStaffActive(tenantId: string, userId: string, isActive: boolean): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `UPDATE public.iam_staff_user
         SET is_active = $3
         WHERE tenant_id = $1::uuid AND user_id = $2::uuid
         RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                   mifare_badge_uid_hex, supervisor_override_cap::text, is_active`,
        [tenantUuid, userId, isActive],
      );
      if (!res.rows[0]) throw new Error(`STAFF_USER_NOT_FOUND: ${userId}`);
      return res.rows[0];
    });
  }

  public async authenticateStaff(
    tenantId: string,
    input: { readonly username?: string; readonly badgeUidHex?: string; readonly pinCode: string },
  ): Promise<StaffIamUserRow | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const pin = input.pinCode.trim();
    const cleanUsername = input.username?.trim() || null;
    const cleanBadge = input.badgeUidHex?.trim() || null;
    if (!pin || (!cleanUsername && !cleanBadge)) return null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow & { readonly terminal_quick_pin_hash: string | null }>(
        `SELECT user_id, tenant_id, username, full_name, role_code, department_no,
                mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                terminal_quick_pin_hash
         FROM public.iam_staff_user
         WHERE tenant_id = $1::uuid
           AND is_active = true
           AND ($2::text IS NOT NULL OR $3::text IS NOT NULL)
           AND ($2::text IS NULL OR LOWER(username) = LOWER($2::text))
           AND ($3::text IS NULL OR UPPER(mifare_badge_uid_hex) = UPPER($3::text))
         LIMIT 1`,
        [tenantUuid, cleanUsername, cleanBadge],
      );
      const row = res.rows[0];
      if (!row || !verifyPinScrypt(pin, row.terminal_quick_pin_hash)) {
        return null;
      }
      return {
        user_id: row.user_id,
        tenant_id: row.tenant_id,
        username: row.username,
        full_name: row.full_name,
        role_code: row.role_code,
        department_no: row.department_no,
        mifare_badge_uid_hex: row.mifare_badge_uid_hex,
        supervisor_override_cap: row.supervisor_override_cap,
        is_active: row.is_active,
      };
    });
  }

  /**
   * Resolves and authenticates a staff account directly against PostgreSQL `public.iam_staff_user`.
   * - When `explicitTenantId` is supplied, queries inside that exact tenant scope via `withTenantTransaction` (RLS).
   * - When `explicitTenantId` is omitted and `requireTenantContext` is true, fails closed without bypassing RLS.
   * - When `explicitTenantId` is omitted (e.g. badge tap without tenant slug), discovers candidate tenant UUIDs
   *   only and executes every credential & scrypt PIN verification strictly inside `withTenantTransaction`
   *   so `app.current_tenant_id` RLS is enforced on every `iam_staff_user` credential read.
   */
  public async authenticateStaffAndResolveTenant(input: {
    readonly explicitTenantId?: string | undefined;
    readonly username?: string | undefined;
    readonly badgeUidHex?: string | undefined;
    readonly pinCode: string;
    readonly requireTenantContext?: boolean | undefined;
  }): Promise<StaffTenantAuthResult> {
    const pin = input.pinCode.trim();
    const cleanUsername = input.username?.trim() || null;
    const cleanBadge = input.badgeUidHex?.trim() || null;
    if (!pin || (!cleanUsername && !cleanBadge)) {
      return { status: 'INVALID_CREDENTIALS' };
    }

    if (input.explicitTenantId && input.explicitTenantId.trim().length > 0) {
      const explicitTenantUuid = normalizeTenantUuid(input.explicitTenantId.trim());
      const user = await this.authenticateStaff(explicitTenantUuid, {
        ...(cleanUsername ? { username: cleanUsername } : {}),
        ...(cleanBadge ? { badgeUidHex: cleanBadge } : {}),
        pinCode: pin,
      });
      if (!user) {
        return { status: 'INVALID_CREDENTIALS', hintTenantUuid: explicitTenantUuid };
      }
      return { status: 'OK', user };
    }

    if (input.requireTenantContext === true) {
      verifyPinScrypt(pin, null);
      return { status: 'INVALID_CREDENTIALS' };
    }

    // Discover candidate tenant UUIDs only (never read PIN hashes or staff PII outside withTenantTransaction)
    const candidateRes = await this.driver.query<{ tenant_id: string }>(
      `SELECT DISTINCT tenant_id::text
         FROM public.iam_staff_user
        WHERE is_active = true
          AND ($1::text IS NOT NULL OR $2::text IS NOT NULL)
          AND ($1::text IS NULL OR LOWER(username) = LOWER($1::text))
          AND ($2::text IS NULL OR UPPER(mifare_badge_uid_hex) = UPPER($2::text))
        LIMIT 10`,
      [cleanUsername, cleanBadge],
    );
    if (candidateRes.rows.length === 0) {
      verifyPinScrypt(pin, null);
      return { status: 'INVALID_CREDENTIALS' };
    }

    const verifiedMatches: Array<StaffIamUserRow> = [];
    for (const candidate of candidateRes.rows) {
      const candidateTenantUuid = normalizeTenantUuid(candidate.tenant_id);
      const user = await this.authenticateStaff(candidateTenantUuid, {
        ...(cleanUsername ? { username: cleanUsername } : {}),
        ...(cleanBadge ? { badgeUidHex: cleanBadge } : {}),
        pinCode: pin,
      });
      if (user) {
        verifiedMatches.push(user);
      }
    }

    if (verifiedMatches.length > 1) {
      return { status: 'AMBIGUOUS_STAFF_TENANT', matchedCount: verifiedMatches.length };
    }
    if (verifiedMatches.length === 1) {
      return { status: 'OK', user: verifiedMatches[0]! };
    }
    const singleTenantHint =
      candidateRes.rows.length === 1 && candidateRes.rows[0]?.tenant_id
        ? candidateRes.rows[0].tenant_id
        : undefined;
    return {
      status: 'INVALID_CREDENTIALS',
      ...(singleTenantHint ? { hintTenantUuid: singleTenantHint } : {}),
    };
  }

  /**
   * Resolves a unique tenant UUID for an active staff username/badge when pre-hydrating directory
   * state or evaluating login rate-limit buckets without falling back to a default tenant.
   */
  public async lookupStaffCandidateTenant(input: {
    readonly explicitTenantId?: string | undefined;
    readonly username?: string | undefined;
    readonly badgeUidHex?: string | undefined;
  }): Promise<string | null> {
    const cleanUsername = input.username?.trim() || null;
    const cleanBadge = input.badgeUidHex?.trim() || null;
    if (!cleanUsername && !cleanBadge) return null;
    if (input.explicitTenantId && input.explicitTenantId.trim().length > 0) {
      const tenantUuid = normalizeTenantUuid(input.explicitTenantId.trim());
      return this.driver.withTenantTransaction(tenantUuid, async (client) => {
        const res = await client.query<{ tenant_id: string }>(
          `SELECT DISTINCT tenant_id::text
             FROM public.iam_staff_user
            WHERE tenant_id = $1::uuid
              AND ($2::text IS NULL OR LOWER(username) = LOWER($2::text))
              AND ($3::text IS NULL OR UPPER(mifare_badge_uid_hex) = UPPER($3::text))
            LIMIT 1`,
          [tenantUuid, cleanUsername, cleanBadge],
        );
        return res.rows[0]?.tenant_id ? res.rows[0].tenant_id.toLowerCase() : null;
      });
    }
    const res = await this.driver.query<{ tenant_id: string }>(
      `SELECT DISTINCT tenant_id::text
         FROM public.iam_staff_user
        WHERE ($1::text IS NULL OR LOWER(username) = LOWER($1::text))
          AND ($2::text IS NULL OR UPPER(mifare_badge_uid_hex) = UPPER($2::text))
        LIMIT 2`,
      [cleanUsername, cleanBadge],
    );
    if (res.rows.length === 1 && res.rows[0]?.tenant_id) {
      return res.rows[0].tenant_id.toLowerCase();
    }
    return null;
  }

  /**
   * Checks PostgreSQL `public.superapp_rate_limit_bucket` for active PIN brute-force lockouts
   * on the given `(tenant_id, bucket_key)` keys.
   */
  public async checkStaffPinRateLimit(
    tenantUuidOrSlug: string,
    bucketKeys: readonly string[],
  ): Promise<{ allowed: true } | { allowed: false; retryAfterSec: number }> {
    const cleanKeys = bucketKeys.filter((k) => Boolean(k && k.trim()));
    if (cleanKeys.length === 0) return { allowed: true };
    const tenantUuid = normalizeTenantUuid(tenantUuidOrSlug);
    const nowMs = Date.now();
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ locked_until_ms: string }>(
        `SELECT MAX((EXTRACT(EPOCH FROM locked_until) * 1000))::bigint::text AS locked_until_ms
           FROM public.superapp_rate_limit_bucket
          WHERE tenant_id = $1::uuid
            AND bucket_kind = 'STAFF_PIN_ATTEMPT'
            AND bucket_key = ANY($2::text[])
            AND locked_until IS NOT NULL
            AND locked_until > NOW()`,
        [tenantUuid, cleanKeys],
      );
      const lockedMs = Number(res.rows[0]?.locked_until_ms ?? 0);
      if (Number.isFinite(lockedMs) && lockedMs > nowMs) {
        return {
          allowed: false as const,
          retryAfterSec: Math.max(1, Math.ceil((lockedMs - nowMs) / 1000)),
        };
      }
      return { allowed: true as const };
    });
  }

  /**
   * Atomically increments failed PIN attempt counters in `public.superapp_rate_limit_bucket`
   * and triggers time-bounded lockout on reaching `maxAttempts`.
   */
  public async recordStaffPinFailure(
    tenantUuidOrSlug: string,
    bucketKeys: readonly string[],
    maxAttempts: number = DEFAULT_STAFF_PIN_MAX_ATTEMPTS,
    lockoutMs: number = DEFAULT_STAFF_PIN_LOCKOUT_MS,
  ): Promise<{ locked: boolean; retryAfterSec?: number; attemptCount: number }> {
    const cleanKeys = bucketKeys.filter((k) => Boolean(k && k.trim()));
    if (cleanKeys.length === 0) return { locked: false, attemptCount: 0 };
    const tenantUuid = normalizeTenantUuid(tenantUuidOrSlug);
    let maxObservedCount = 0;
    let maxLockedMs = 0;
    await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      for (const bucketKey of cleanKeys) {
        const res = await client.query<{ attempt_count: number; locked_until_ms: string | null }>(
          `INSERT INTO public.superapp_rate_limit_bucket (
             bucket_key, tenant_id, bucket_kind, attempt_count, window_started_at, locked_until, updated_at
           ) VALUES (
             $1, $2::uuid, 'STAFF_PIN_ATTEMPT', 1, NOW(),
             CASE WHEN 1 >= $3 THEN NOW() + ($4::bigint * INTERVAL '1 millisecond') ELSE NULL END,
             NOW()
           )
           ON CONFLICT (bucket_key) DO UPDATE SET
             attempt_count = CASE
               WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                AND superapp_rate_limit_bucket.locked_until <= NOW()
                 THEN 1
               ELSE superapp_rate_limit_bucket.attempt_count + 1
             END,
             window_started_at = CASE
               WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                AND superapp_rate_limit_bucket.locked_until <= NOW()
                 THEN NOW()
               ELSE superapp_rate_limit_bucket.window_started_at
             END,
             locked_until = CASE
               WHEN (CASE
                       WHEN superapp_rate_limit_bucket.locked_until IS NOT NULL
                        AND superapp_rate_limit_bucket.locked_until <= NOW()
                         THEN 1
                       ELSE superapp_rate_limit_bucket.attempt_count + 1
                     END) >= $3
                 THEN NOW() + ($4::bigint * INTERVAL '1 millisecond')
               ELSE NULL
             END,
             updated_at = NOW()
           RETURNING attempt_count,
                     (CASE WHEN locked_until IS NOT NULL THEN (EXTRACT(EPOCH FROM locked_until) * 1000)::bigint::text ELSE NULL END) AS locked_until_ms`,
          [bucketKey, tenantUuid, maxAttempts, lockoutMs],
        );
        const row = res.rows[0];
        if (row) {
          maxObservedCount = Math.max(maxObservedCount, Number(row.attempt_count) || 0);
          const lMs = Number(row.locked_until_ms ?? 0);
          if (Number.isFinite(lMs) && lMs > maxLockedMs) {
            maxLockedMs = lMs;
          }
        }
      }
    });
    const nowMs = Date.now();
    if (maxLockedMs > nowMs) {
      return {
        locked: true,
        retryAfterSec: Math.max(1, Math.ceil((maxLockedMs - nowMs) / 1000)),
        attemptCount: maxObservedCount,
      };
    }
    return { locked: false, attemptCount: maxObservedCount };
  }

  /**
   * Clears staff PIN failure buckets after successful authentication.
   */
  public async clearStaffPinFailures(
    tenantUuidOrSlug: string,
    bucketKeys: readonly string[],
  ): Promise<void> {
    const cleanKeys = bucketKeys.filter((k) => Boolean(k && k.trim()));
    if (cleanKeys.length === 0) return;
    const tenantUuid = normalizeTenantUuid(tenantUuidOrSlug);
    await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `DELETE FROM public.superapp_rate_limit_bucket
          WHERE tenant_id = $1::uuid
            AND bucket_kind = 'STAFF_PIN_ATTEMPT'
            AND bucket_key = ANY($2::text[])`,
        [tenantUuid, cleanKeys],
      );
    });
  }
}
