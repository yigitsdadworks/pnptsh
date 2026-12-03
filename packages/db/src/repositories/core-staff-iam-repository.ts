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

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function hashPinScrypt(pinCode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pinCode, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPinScrypt(pinCode: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const salt = parts[1]!;
  const expectedHex = parts[2]!;
  const actualBuf = crypto.scryptSync(pinCode, salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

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
}
