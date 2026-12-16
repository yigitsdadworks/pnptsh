/**
 * @panoptesh/db — Canonical Staff IAM Repository (`public.iam_staff_user`)
 *
 * Replaces hardcoded test staff credentials with real PostgreSQL-backed
 * staff user management, role assignment, badge UIDs, and scrypt-salted PIN auth.
 */

import crypto from 'node:crypto';
import { getRoleByCode, resolveRolePrivilegeTier } from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export class StaffIamPolicyError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, statusCode: number, message: string) {
    super(message);
    this.name = 'StaffIamPolicyError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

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
  readonly allowed_vkn_ids?: readonly string[];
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
  readonly allowedVknIds?: readonly string[];
}

export interface StaffIamAuditContext {
  readonly actorUserUuid?: string | undefined;
  readonly actorId?: string | undefined;
  readonly actorRoleCode?: string | undefined;
  readonly actorPrivilegeTier?: number | undefined;
  readonly approverUserUuid?: string | undefined;
  readonly approverActorId?: string | undefined;
  readonly reasonCode?: string | undefined;
}

const TRIVIAL_PIN_BLOCKLIST = new Set([
  '000000',
  '111111',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '777777',
  '888888',
  '999999',
  '123456',
  '654321',
  '012345',
  '543210',
  '123123',
  '112233',
]);

/**
 * Enforces staff terminal PIN strength policy (Wave-17 Sprint 01: O-P2-1):
 * - Minimum 6, maximum 12 numeric digits (`^\d{6,12}$`)
 * - Rejects all-same-digit sequences (`000000`, `111111`, etc.)
 * - Rejects strictly ascending/descending sequences (`123456`, `654321`, `234567`, etc.)
 * - Rejects common trivial sequences (`123123`, `112233`).
 */
export function assertStrongStaffPin(rawPin: string): string {
  const pin = (rawPin ?? '').trim();
  if (!/^\d{6,12}$/.test(pin)) {
    throw new StaffIamPolicyError(
      'WEAK_STAFF_PIN',
      400,
      'Staff PIN must be 6 to 12 numeric digits.',
    );
  }
  if (/^(\d)\1+$/.test(pin) || TRIVIAL_PIN_BLOCKLIST.has(pin)) {
    throw new StaffIamPolicyError(
      'WEAK_STAFF_PIN',
      400,
      'Staff PIN must not be a trivial or repeating sequence.',
    );
  }
  let allAsc = true;
  let allDesc = true;
  for (let i = 1; i < pin.length; i += 1) {
    const diff = pin.charCodeAt(i) - pin.charCodeAt(i - 1);
    if (diff !== 1) allAsc = false;
    if (diff !== -1) allDesc = false;
  }
  if (allAsc || allDesc) {
    throw new StaffIamPolicyError(
      'WEAK_STAFF_PIN',
      400,
      'Staff PIN must not be a sequential ascending or descending digit run.',
    );
  }
  return pin;
}

/**
 * Enforces role-ceiling policy (Wave-17 Sprint 01: O-P0-1):
 * An actor cannot create, modify, or assign a role with a higher privilege tier than their own.
 */
export function assertRoleCeiling(
  actorRoleCode: string | undefined,
  targetRoleCode: string,
  actorPrivilegeTier?: number,
): void {
  const resolvedTarget = getRoleByCode(targetRoleCode);
  if (!resolvedTarget) {
    throw new StaffIamPolicyError(
      'UNKNOWN_STAFF_ROLE',
      400,
      `Unknown target staff role '${targetRoleCode}'.`,
    );
  }
  if (!actorRoleCode && actorPrivilegeTier === undefined) {
    return;
  }
  const actorTier =
    typeof actorPrivilegeTier === 'number'
      ? actorPrivilegeTier
      : resolveRolePrivilegeTier(actorRoleCode ?? '');
  const targetTier = resolveRolePrivilegeTier(resolvedTarget.roleCode);
  if (targetTier > actorTier) {
    throw new StaffIamPolicyError(
      'ROLE_CEILING_EXCEEDED',
      403,
      `Actor privilege tier (${actorTier}) cannot assign or modify role '${resolvedTarget.roleCode}' (tier ${targetTier}).`,
    );
  }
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

  private async recordIamAuditEventTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    params: {
      readonly actionType: string;
      readonly aggregateId: string;
      readonly diffPayload: Record<string, unknown>;
      readonly auditCtx?: StaffIamAuditContext | undefined;
      readonly fallbackActorUserId?: string | undefined;
    },
  ): Promise<void> {
    let actorUserId: string | null = null;
    const candidateUuid = params.auditCtx?.actorUserUuid?.trim().toLowerCase() ?? '';
    if (STAFF_UUID_RE.test(candidateUuid)) {
      const check = await client.query<{ user_id: string }>(
        `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
        [tenantUuid, candidateUuid],
      );
      actorUserId = check.rows[0]?.user_id ?? null;
    }
    if (!actorUserId && params.auditCtx?.actorId?.trim()) {
      const check = await client.query<{ user_id: string }>(
        `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND LOWER(username) = LOWER($2) LIMIT 1`,
        [tenantUuid, params.auditCtx.actorId.trim()],
      );
      actorUserId = check.rows[0]?.user_id ?? null;
    }
    if (!actorUserId && params.fallbackActorUserId && STAFF_UUID_RE.test(params.fallbackActorUserId)) {
      actorUserId = params.fallbackActorUserId.toLowerCase();
    }
    if (!actorUserId) {
      return;
    }

    let approverUserId: string | null = null;
    const candidateApprover = params.auditCtx?.approverUserUuid?.trim().toLowerCase() ?? '';
    if (STAFF_UUID_RE.test(candidateApprover)) {
      const check = await client.query<{ user_id: string }>(
        `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid AND user_id = $2::uuid LIMIT 1`,
        [tenantUuid, candidateApprover],
      );
      approverUserId = check.rows[0]?.user_id ?? null;
    }

    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext('audit_trail_iam_admin_1'))`,
      [tenantUuid],
    );
    const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
      `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
              (SELECT event_sha256 FROM public.audit_trail_events
                WHERE tenant_id = $1::uuid AND origin_node = 'IAM-ADMIN' AND shard_id = 1
                ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
         FROM public.audit_trail_events
        WHERE tenant_id = $1::uuid AND origin_node = 'IAM-ADMIN' AND shard_id = 1`,
      [tenantUuid],
    );
    const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
    const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
    const fullDiff = {
      ...params.diffPayload,
      ...(params.auditCtx?.actorId ? { actorId: params.auditCtx.actorId } : {}),
      ...(params.auditCtx?.approverActorId ? { approverActorId: params.auditCtx.approverActorId } : {}),
    };
    const diffJson = JSON.stringify(fullDiff);
    const eventSha = crypto
      .createHash('sha256')
      .update(`${prevHash}:${params.actionType}:${params.aggregateId}:${diffJson}`)
      .digest('hex');

    await client.query(
      `INSERT INTO public.audit_trail_events (
         tenant_id, origin_node, shard_id, shard_seq_no,
         business_date, actor_user_id, supervisor_authorizer,
         department_code, screen_code, action_type, aggregate_type, aggregate_id,
         public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
       ) VALUES (
         $1::uuid, 'IAM-ADMIN', 1, $2,
         CURRENT_DATE, $3::uuid, $4::uuid,
         'EXEC', 'IAM-01', $5, 'IAM_STAFF_USER', $6::uuid,
         $7::jsonb, $8, $9, $10
       )`,
      [
        tenantUuid,
        nextSeq,
        actorUserId,
        approverUserId,
        params.actionType.slice(0, 32),
        params.aggregateId,
        diffJson,
        (params.auditCtx?.reasonCode ?? params.actionType).slice(0, 32),
        prevHash,
        eventSha,
      ],
    );
  }

  public async listStaffUsers(tenantId: string, limit = 100): Promise<StaffIamUserRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `SELECT user_id, tenant_id, username, full_name, role_code, department_no,
                mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids
         FROM public.iam_staff_user
         WHERE tenant_id = $1::uuid
         ORDER BY is_active DESC, full_name ASC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  /**
   * Creates a new staff user in `public.iam_staff_user` (Wave-17 Sprint 01: O-P0-1, O-P2-1).
   * Refuses (`409 STAFF_USERNAME_EXISTS`) to overwrite an existing user's `role_code` or
   * `terminal_quick_pin_hash`, enforces PIN strength and role ceiling, and writes an
   * immutable `public.audit_trail_events` record.
   */
  public async createStaffUser(
    tenantId: string,
    input: UpsertStaffUserInput,
    auditCtx?: StaffIamAuditContext,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const username = input.username.trim().toLowerCase().slice(0, 64);
    const fullName = input.fullName.trim();
    const roleCode = input.roleCode.trim().toUpperCase().slice(0, 48);
    if (!username || !fullName || !roleCode) {
      throw new StaffIamPolicyError(
        'STAFF_USERNAME_NAME_AND_ROLE_REQUIRED',
        400,
        'Staff username, fullName, and roleCode are required.',
      );
    }
    const resolvedRole = getRoleByCode(roleCode);
    if (!resolvedRole) {
      throw new StaffIamPolicyError('UNKNOWN_STAFF_ROLE', 400, `Unknown staff role '${roleCode}'.`);
    }
    if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
      assertRoleCeiling(auditCtx.actorRoleCode, resolvedRole.roleCode, auditCtx.actorPrivilegeTier);
    }
    const validatedPin =
      input.pinCode !== undefined && input.pinCode.trim() !== ''
        ? assertStrongStaffPin(input.pinCode)
        : null;
    const pinHash = validatedPin ? hashPinScrypt(validatedPin) : null;
    const deptNo = Math.max(1, Math.trunc(Number(input.departmentNo ?? 1)));
    const badgeHex = input.mifareBadgeUidHex?.trim().toUpperCase().slice(0, 32) || null;
    const overrideCap = Math.max(0, Number(input.supervisorOverrideCap ?? 0)).toFixed(2);
    const isActive = input.isActive !== false;
    const privilegeTier = resolveRolePrivilegeTier(resolvedRole.roleCode);
    const allowedVkns = (input.allowedVknIds ?? [])
      .map((v) => String(v).trim().toLowerCase())
      .filter((v) => STAFF_UUID_RE.test(v));

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           terminal_quick_pin_hash, mifare_badge_uid_hex, supervisor_override_cap,
           is_active, privilege_tier, allowed_vkn_ids
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::uuid[]
         )
         ON CONFLICT (tenant_id, username) DO NOTHING
         RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                   mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                   COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids`,
        [
          crypto.randomUUID(),
          tenantUuid,
          username,
          fullName,
          resolvedRole.roleCode,
          deptNo,
          pinHash,
          badgeHex,
          overrideCap,
          isActive,
          privilegeTier,
          allowedVkns,
        ],
      );
      const created = res.rows[0];
      if (!created) {
        throw new StaffIamPolicyError(
          'STAFF_USERNAME_EXISTS',
          409,
          `Staff username '${username}' already exists; use dedicated role-change or PIN-reset endpoints.`,
        );
      }
      await this.recordIamAuditEventTx(client, tenantUuid, {
        actionType: 'IAM_STAFF_CREATED',
        aggregateId: created.user_id,
        diffPayload: {
          username: created.username,
          roleCode: created.role_code,
          departmentNo: created.department_no,
          isActive: created.is_active,
          pinConfigured: Boolean(pinHash),
        },
        auditCtx,
        fallbackActorUserId: created.user_id,
      });
      return created;
    });
  }

  public async upsertStaffUser(
    tenantId: string,
    input: UpsertStaffUserInput,
    auditCtx?: StaffIamAuditContext,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const username = input.username.trim().toLowerCase().slice(0, 64);
    const fullName = input.fullName.trim();
    const roleCode = input.roleCode.trim().toUpperCase().slice(0, 48);
    if (!username || !fullName || !roleCode) {
      throw new StaffIamPolicyError(
        'STAFF_USERNAME_NAME_AND_ROLE_REQUIRED',
        400,
        'Staff username, fullName, and roleCode are required.',
      );
    }
    if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
      assertRoleCeiling(auditCtx.actorRoleCode, roleCode, auditCtx.actorPrivilegeTier);
    }
    const validatedPin =
      input.pinCode !== undefined && input.pinCode.trim() !== ''
        ? assertStrongStaffPin(input.pinCode)
        : null;
    const deptNo = Math.max(1, Math.trunc(Number(input.departmentNo ?? 1)));
    const badgeHex = input.mifareBadgeUidHex?.trim().toUpperCase().slice(0, 32) || null;
    const pinHash = validatedPin ? hashPinScrypt(validatedPin) : null;
    const overrideCap = Math.max(0, Number(input.supervisorOverrideCap ?? 0)).toFixed(2);
    const isActive = input.isActive !== false;
    const privilegeTier = resolveRolePrivilegeTier(roleCode);
    const allowedVkns =
      input.allowedVknIds !== undefined
        ? input.allowedVknIds
            .map((v) => String(v).trim().toLowerCase())
            .filter((v) => STAFF_UUID_RE.test(v))
        : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<StaffIamUserRow>(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           terminal_quick_pin_hash, mifare_badge_uid_hex, supervisor_override_cap,
           is_active, privilege_tier, allowed_vkn_ids
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12::uuid[], ARRAY[]::uuid[])
         )
         ON CONFLICT (tenant_id, username) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           role_code = EXCLUDED.role_code,
           department_no = EXCLUDED.department_no,
           terminal_quick_pin_hash = COALESCE(EXCLUDED.terminal_quick_pin_hash, public.iam_staff_user.terminal_quick_pin_hash),
           mifare_badge_uid_hex = COALESCE(EXCLUDED.mifare_badge_uid_hex, public.iam_staff_user.mifare_badge_uid_hex),
           supervisor_override_cap = EXCLUDED.supervisor_override_cap,
           is_active = EXCLUDED.is_active,
           privilege_tier = EXCLUDED.privilege_tier,
           allowed_vkn_ids = COALESCE($12::uuid[], public.iam_staff_user.allowed_vkn_ids)
         RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                   mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                   COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids`,
        [
          crypto.randomUUID(),
          tenantUuid,
          username,
          fullName,
          roleCode,
          deptNo,
          pinHash,
          badgeHex,
          overrideCap,
          isActive,
          privilegeTier,
          allowedVkns,
        ],
      );
      const saved = res.rows[0]!;
      await this.recordIamAuditEventTx(client, tenantUuid, {
        actionType: 'IAM_STAFF_UPSERTED',
        aggregateId: saved.user_id,
        diffPayload: {
          username: saved.username,
          roleCode: saved.role_code,
          departmentNo: saved.department_no,
          isActive: saved.is_active,
        },
        auditCtx,
        fallbackActorUserId: saved.user_id,
      });
      return saved;
    });
  }

  public async resetStaffPin(
    tenantId: string,
    userId: string,
    newPinCode: string,
    auditCtx?: StaffIamAuditContext,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const validatedPin = assertStrongStaffPin(newPinCode);
    const pinHash = hashPinScrypt(validatedPin);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const existingRes = await client.query<{ user_id: string; role_code: string; username: string }>(
        `SELECT user_id::text, role_code, username
           FROM public.iam_staff_user
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, userId],
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new StaffIamPolicyError('STAFF_USER_NOT_FOUND', 404, `STAFF_USER_NOT_FOUND: ${userId}`);
      }
      if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
        assertRoleCeiling(auditCtx.actorRoleCode, existing.role_code, auditCtx.actorPrivilegeTier);
      }
      const res = await client.query<StaffIamUserRow>(
        `UPDATE public.iam_staff_user
            SET terminal_quick_pin_hash = $3
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid
          RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                    mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                    COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids`,
        [tenantUuid, userId, pinHash],
      );
      const updated = res.rows[0]!;
      await this.recordIamAuditEventTx(client, tenantUuid, {
        actionType: 'IAM_STAFF_PIN_RESET',
        aggregateId: updated.user_id,
        diffPayload: {
          username: updated.username,
          roleCode: updated.role_code,
          pinReset: true,
        },
        auditCtx,
        fallbackActorUserId: updated.user_id,
      });
      return updated;
    });
  }

  public async updateStaffRole(
    tenantId: string,
    userId: string,
    newRoleCode: string,
    auditCtx?: StaffIamAuditContext,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const resolvedNewRole = getRoleByCode(newRoleCode.trim().toUpperCase());
    if (!resolvedNewRole) {
      throw new StaffIamPolicyError('UNKNOWN_STAFF_ROLE', 400, `Unknown staff role '${newRoleCode}'.`);
    }
    if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
      assertRoleCeiling(auditCtx.actorRoleCode, resolvedNewRole.roleCode, auditCtx.actorPrivilegeTier);
    }
    const newPrivilegeTier = resolveRolePrivilegeTier(resolvedNewRole.roleCode);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const existingRes = await client.query<{ user_id: string; role_code: string; username: string }>(
        `SELECT user_id::text, role_code, username
           FROM public.iam_staff_user
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, userId],
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new StaffIamPolicyError('STAFF_USER_NOT_FOUND', 404, `STAFF_USER_NOT_FOUND: ${userId}`);
      }
      if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
        assertRoleCeiling(auditCtx.actorRoleCode, existing.role_code, auditCtx.actorPrivilegeTier);
      }
      const res = await client.query<StaffIamUserRow>(
        `UPDATE public.iam_staff_user
            SET role_code = $3,
                privilege_tier = $4
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid
          RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                    mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                    COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids`,
        [tenantUuid, userId, resolvedNewRole.roleCode, newPrivilegeTier],
      );
      const updated = res.rows[0]!;
      await this.recordIamAuditEventTx(client, tenantUuid, {
        actionType: 'IAM_STAFF_ROLE_CHANGED',
        aggregateId: updated.user_id,
        diffPayload: {
          username: updated.username,
          previousRoleCode: existing.role_code,
          newRoleCode: updated.role_code,
        },
        auditCtx,
        fallbackActorUserId: updated.user_id,
      });
      return updated;
    });
  }

  public async setStaffActive(
    tenantId: string,
    userId: string,
    isActive: boolean,
    auditCtx?: StaffIamAuditContext,
  ): Promise<StaffIamUserRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const existingRes = await client.query<{ user_id: string; role_code: string; is_active: boolean }>(
        `SELECT user_id::text, role_code, is_active
           FROM public.iam_staff_user
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, userId],
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new StaffIamPolicyError('STAFF_USER_NOT_FOUND', 404, `STAFF_USER_NOT_FOUND: ${userId}`);
      }
      if (auditCtx?.actorRoleCode || auditCtx?.actorPrivilegeTier !== undefined) {
        assertRoleCeiling(auditCtx.actorRoleCode, existing.role_code, auditCtx.actorPrivilegeTier);
      }
      const res = await client.query<StaffIamUserRow>(
        `UPDATE public.iam_staff_user
         SET is_active = $3
         WHERE tenant_id = $1::uuid AND user_id = $2::uuid
         RETURNING user_id, tenant_id, username, full_name, role_code, department_no,
                   mifare_badge_uid_hex, supervisor_override_cap::text, is_active,
                   COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids`,
        [tenantUuid, userId, isActive],
      );
      const updated = res.rows[0]!;
      await this.recordIamAuditEventTx(client, tenantUuid, {
        actionType: 'IAM_STAFF_ACTIVE_TOGGLED',
        aggregateId: updated.user_id,
        diffPayload: {
          username: updated.username,
          previousIsActive: existing.is_active,
          isActive: updated.is_active,
        },
        auditCtx,
        fallbackActorUserId: updated.user_id,
      });
      return updated;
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
                COALESCE(allowed_vkn_ids, ARRAY[]::uuid[])::text[] AS allowed_vkn_ids,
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
        ...(Array.isArray(row.allowed_vkn_ids) ? { allowed_vkn_ids: row.allowed_vkn_ids } : {}),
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
   * Convenience wrapper around `checkStaffPinRateLimit` returning `{ locked, retryAfterSec }`
   * for supervisor PIN and staff terminal lockout enforcement (Wave-18 Sprint 02: O-P1-4).
   */
  public async isStaffPinLockedOut(
    tenantUuidOrSlug: string,
    bucketKeys: readonly string[],
  ): Promise<{ readonly locked: boolean; readonly retryAfterSec?: number }> {
    const res = await this.checkStaffPinRateLimit(tenantUuidOrSlug, bucketKeys);
    if (!res.allowed) {
      return { locked: true, retryAfterSec: res.retryAfterSec };
    }
    return { locked: false };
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
