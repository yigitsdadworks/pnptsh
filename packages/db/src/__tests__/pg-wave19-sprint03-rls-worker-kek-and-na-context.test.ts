/**
 * Wave-19 Sprint 03 — SECURITY DEFINER tenant/login enumeration under FORCE RLS, worker zero-tenant
 * fail-closed, unified credential KEK + plaintext/decrypt fail-closed, queued Night Audit override
 * context, worker Dockerfile and CI `app_user` wiring (Live PostgreSQL 17).
 *
 * Every assertion about RLS visibility runs on a connection that is strictly `app_user`
 * (non-superuser, no BYPASSRLS), not merely `SET LOCAL ROLE` on a superuser session.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreStaffIamRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  decryptIntegrationSecret,
  encryptIntegrationSecret,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const ADMIN_URL =
  process.env['MIGRATION_DATABASE_URL'] ||
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const APP_USER_PASSWORD = 'app_user_ci_pass';

function deriveAppUserUrl(adminUrl: string): string {
  const u = new URL(adminUrl);
  u.username = 'app_user';
  u.password = APP_USER_PASSWORD;
  return u.toString();
}

const workerMod = (await import('../../../../scripts/run-background-worker.mjs')) as {
  runBackgroundWorkerCycle: (options: Record<string, unknown>) => Promise<{
    tenantsProcessed: number;
    outbox: { perTenant: Array<{ tenantId: string }> };
  }>;
  startBackgroundWorkerLoop: (options: Record<string, unknown>) => Promise<{ stop: () => Promise<void> }>;
};

describe('Wave-19 Sprint 03 (live PG17, strictly app_user)', () => {
  const adminDriver = new PostgresPoolSqlDriver({ connectionString: ADMIN_URL, max: 4 });
  let appUrl = '';
  let appDriver: PostgresPoolSqlDriver;
  const savedEnv: Record<string, string | undefined> = {};

  async function newTenantWithStaff(
    username: string,
    badgeHex: string | null,
    roleCode = 'D01_GENERAL_MANAGER',
  ): Promise<{ tenantId: string; staffId: string }> {
    const tenantId = crypto.randomUUID();
    const staffId = crypto.randomUUID();
    const suf = tenantId.replace(/-/g, '').slice(0, 8).toUpperCase();
    await adminDriver.withTenantTransaction(tenantId, async (c) => {
      await c.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, night_audit_cutoff_time, default_currency)
         VALUES ($1::uuid, $2, $3, CURRENT_DATE, '03:00:00', 'TRY')`,
        [tenantId, `W19S3-${suf}`, `W19S3 ${suf}`],
      );
      await c.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active, mifare_badge_uid_hex)
         VALUES ($1::uuid, $2::uuid, $3, 'W19S3 Supervisor', $4, 1, 20, true, $5)`,
        [staffId, tenantId, username, roleCode, badgeHex],
      );
    });
    return { tenantId, staffId };
  }

  beforeAll(async () => {
    for (const k of ['PANOPTESH_TENANT_UUID', 'PANOPTESH_CREDENTIAL_ENCRYPTION_KEY', 'PANOPTES_PCI_VAULT_KEK']) {
      savedEnv[k] = process.env[k];
    }
    delete process.env['PANOPTESH_TENANT_UUID'];
    process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'] = 'w19s3-test-credential-kek-0123456789abcdef';
    delete process.env['PANOPTES_PCI_VAULT_KEK'];

    // Idempotent: give the least-privileged runtime role a password (mirrors the CI setup step).
    process.env['APP_USER_DATABASE_URL'] ||= deriveAppUserUrl(ADMIN_URL);
    appUrl = process.env['APP_USER_DATABASE_URL']!;
    await adminDriver.query(`ALTER ROLE app_user WITH LOGIN PASSWORD '${APP_USER_PASSWORD}'`);
    appDriver = new PostgresPoolSqlDriver({ connectionString: appUrl, max: 4 });
    const who = await appDriver.query<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>(
      `SELECT current_user, r.rolsuper, r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user`,
    );
    expect(who.rows[0]).toEqual({ current_user: 'app_user', rolsuper: false, rolbypassrls: false });
  });

  afterAll(async () => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await appDriver?.close?.();
    await adminDriver.close?.();
  });

  // -------------------------------------------------------------------------
  describe('P0-5 SECURITY DEFINER lookups under FORCE RLS', () => {
    it('bare SELECTs return 0 rows without tenant context, SECURITY DEFINER helpers see tenants', async () => {
      const username = `w19s3_${crypto.randomUUID().slice(0, 8)}`;
      const badge = crypto.randomBytes(4).toString('hex').toUpperCase();
      const t = await newTenantWithStaff(username, badge);

      const bareTenants = await appDriver.query(`SELECT tenant_id FROM public.resort_tenant_campus`);
      expect(bareTenants.rows).toHaveLength(0);
      const bareStaff = await appDriver.query(`SELECT user_id FROM public.iam_staff_user`);
      expect(bareStaff.rows).toHaveLength(0);

      const listed = await appDriver.query<{ tenant_id: string }>(
        `SELECT tenant_id::text FROM public.list_active_tenants()`,
      );
      expect(listed.rows.map((r) => r.tenant_id)).toContain(t.tenantId);
      const sorted = listed.rows.map((r) => r.tenant_id);
      expect([...sorted].sort()).toEqual(sorted);

      const byUser = await appDriver.query<Record<string, unknown>>(
        `SELECT * FROM public.discover_staff_login_tenants($1, NULL)`,
        [username.toUpperCase()],
      );
      expect(byUser.rows).toEqual([{ tenant_id: t.tenantId }]);
      const byBadge = await appDriver.query<Record<string, unknown>>(
        `SELECT * FROM public.discover_staff_login_tenants(NULL, $1)`,
        [badge.toLowerCase()],
      );
      expect(byBadge.rows).toEqual([{ tenant_id: t.tenantId }]);
      const neither = await appDriver.query(`SELECT * FROM public.discover_staff_login_tenants(NULL, NULL)`);
      expect(neither.rows).toHaveLength(0);
    });

    it('EXECUTE is revoked from PUBLIC and granted to app_user', async () => {
      const res = await adminDriver.query<{ fn: string; public_exec: boolean; app_exec: boolean; secdef: boolean }>(
        `SELECT p.oid::regprocedure::text AS fn,
                has_function_privilege('public', p.oid, 'EXECUTE') AS public_exec,
                has_function_privilege('app_user', p.oid, 'EXECUTE') AS app_exec,
                p.prosecdef AS secdef
           FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname IN ('list_active_tenants', 'discover_staff_login_tenants')`,
      );
      expect(res.rows).toHaveLength(2);
      for (const r of res.rows) {
        expect(r.secdef).toBe(true);
        expect(r.public_exec).toBe(false);
        expect(r.app_exec).toBe(true);
      }
    });

    it('staff login without explicit tenant discovers the tenant as app_user (no INVALID_CREDENTIALS)', async () => {
      const username = `w19s3_login_${crypto.randomUUID().slice(0, 8)}`;
      const t = await newTenantWithStaff(username, null);
      const repo = new CoreStaffIamRepository(appDriver);
      expect(await repo.lookupStaffCandidateTenant({ username })).toBe(t.tenantId);

      // Credential verification is rejected (no PIN set) but via the real tenant path, not zero-row discovery.
      const res = await repo.authenticateStaffAndResolveTenant({ username, pinCode: '000000' });
      expect(res.status).toBe('INVALID_CREDENTIALS');
      expect((res as { hintTenantUuid?: string }).hintTenantUuid).toBe(t.tenantId);

      process.env['PANOPTESH_TENANT_UUID'] = t.tenantId;
      try {
        expect(await repo.lookupStaffCandidateTenant({ username })).toBe(t.tenantId);
      } finally {
        delete process.env['PANOPTESH_TENANT_UUID'];
      }
    });

    it('runBackgroundWorkerCycle discovers tenants as app_user via list_active_tenants()', async () => {
      const t = await newTenantWithStaff(`w19s3_wk_${crypto.randomUUID().slice(0, 8)}`, null);
      const discovered = await appDriver.query<{ tenant_id: string }>(
        `SELECT tenant_id::text FROM public.list_active_tenants()`,
      );
      expect(discovered.rows.length).toBeGreaterThan(0);
      // Bound the sweep to the freshly created tenant while still exercising the real discovery query.
      const scopedDriver = {
        query: async (sql: string, params?: readonly unknown[]) => {
          const res = await appDriver.query<{ tenant_id: string }>(sql, params);
          if (/list_active_tenants\(\)/.test(sql)) {
            const rows = res.rows.filter((r) => r.tenant_id === t.tenantId);
            return { rows, rowCount: rows.length };
          }
          return res;
        },
        withTenantTransaction: appDriver.withTenantTransaction.bind(appDriver),
        withTenantActorTransaction: appDriver.withTenantActorTransaction.bind(appDriver),
        withTransaction: appDriver.withTransaction.bind(appDriver),
        withSession: appDriver.withSession.bind(appDriver),
      };
      const summary = await workerMod.runBackgroundWorkerCycle({
        driver: scopedDriver,
        runSlaEscalations: true,
        sandboxMode: true,
      });
      expect(summary.tenantsProcessed).toBe(1);
      expect(summary.outbox.perTenant[0]?.tenantId).toBe(t.tenantId);
    });

    it('worker throws WORKER_ZERO_TENANTS_DISCOVERED and never writes the heartbeat with 0 tenants', async () => {
      const emptyDriver = {
        query: async () => ({ rows: [], rowCount: 0 }),
        withTenantTransaction: async () => {
          throw new Error('UNEXPECTED_TENANT_TX');
        },
      };
      await expect(
        workerMod.runBackgroundWorkerCycle({ driver: emptyDriver, skipSchemaCheck: true }),
      ).rejects.toThrow(/WORKER_ZERO_TENANTS_DISCOVERED/);

      const heartbeatPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'w19s3-hb-')), 'heartbeat');
      const origErr = console.error;
      console.error = () => undefined;
      try {
        const loop = await workerMod.startBackgroundWorkerLoop({
          driver: emptyDriver,
          skipSchemaCheck: true,
          heartbeatPath,
          intervalMs: 60_000,
        });
        await loop.stop();
      } finally {
        console.error = origErr;
      }
      expect(fs.existsSync(heartbeatPath)).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  describe('P1-6 / P2-8 credential KEK, decrypt fail-closed, plaintext rejection', () => {
    it('PANOPTESH_CREDENTIAL_ENCRYPTION_KEY is canonical: encrypt/decrypt round-trips', () => {
      const enc = encryptIntegrationSecret('logo-secret-value');
      expect(enc.startsWith('enc:v1:')).toBe(true);
      expect(decryptIntegrationSecret(enc)).toBe('logo-secret-value');
    });

    it('missing KEK fails with PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED', () => {
      const prev = process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'];
      delete process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'];
      try {
        expect(() => encryptIntegrationSecret('x')).toThrow(/PANOPTESH_CREDENTIAL_ENCRYPTION_KEY_REQUIRED/);
      } finally {
        process.env['PANOPTESH_CREDENTIAL_ENCRYPTION_KEY'] = prev;
      }
    });

    it('wrong key / corrupted ciphertext throws CREDENTIAL_DECRYPT_FAILED; plaintext is rejected', () => {
      const enc = encryptIntegrationSecret('logo-secret-value');
      expect(() => decryptIntegrationSecret(enc, 'a-different-kek')).toThrow(/CREDENTIAL_DECRYPT_FAILED/);
      const parts = enc.split(':');
      parts[4] = parts[4]!.replace(/.$/, (ch) => (ch === '0' ? '1' : '0'));
      expect(() => decryptIntegrationSecret(parts.join(':'))).toThrow(/CREDENTIAL_DECRYPT_FAILED/);
      expect(() => decryptIntegrationSecret('enc:v1:zz')).toThrow(/CREDENTIAL_DECRYPT_FAILED/);
      expect(() => decryptIntegrationSecret('hunter2')).toThrow(/PLAINTEXT_CREDENTIAL_REJECTED/);
    });

    it('outbox dispatch dead-letters (never silently continues) on plaintext or undecryptable credentials', async () => {
      const t = await newTenantWithStaff(`w19s3_cr_${crypto.randomUUID().slice(0, 8)}`, null);
      const vknId = crypto.randomUUID();
      const suf = t.tenantId.replace(/-/g, '').slice(0, 8);
      const hub = new ExternalIntegrationHubRepository(appDriver);
      const goodEnc = encryptIntegrationSecret('right-key-secret');
      // Re-encrypt under a different KEK so the live KEK cannot decrypt it.
      const foreignEnc = encryptIntegrationSecret('other-key-secret', 'foreign-kek-value');
      await appDriver.withTenantTransaction(t.tenantId, async (c) => {
        await c.query(
          `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
           VALUES ($1::uuid, $2::uuid, $3, 'W19S3 Resort', 'Ankara VD', 'HOTEL_OPERATOR', 1, 1)`,
          [vknId, t.tenantId, String(2000000000 + (parseInt(suf, 16) % 7000000000)).slice(0, 10)],
        );
        for (const [code, secret] of [
          ['SMS_PLAIN', 'plaintext-secret'],
          ['SMS_BAD', foreignEnc],
          ['SMS_GOOD', goodEnc],
        ] as const) {
          await c.query(
            `INSERT INTO public.system_integration_credential
               (tenant_id, integration_code, provider_name, environment_mode, secret_encrypted)
             VALUES ($1::uuid, $2, 'W19S3', 'SANDBOX', $3)`,
            [t.tenantId, code, secret],
          );
        }
        for (const code of ['SMS_PLAIN', 'SMS_BAD']) {
          await c.query(
            `INSERT INTO public.integration_transactional_outbox
               (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status)
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, '{}'::jsonb, 'PENDING')`,
            [crypto.randomUUID(), t.tenantId, vknId, code, `W19S3:${code}:${suf}`],
          );
        }
      });
      const origErr = console.error;
      console.error = () => undefined;
      let result;
      try {
        result = await hub.dispatchStatutoryOutboxBatch(t.tenantId, { sandboxMode: true });
      } finally {
        console.error = origErr;
      }
      expect(result.deadLetter).toBe(2);
      const rows = await appDriver.withTenantTransaction(t.tenantId, async (c) =>
        (
          await c.query<{ target_system: string; delivery_status: string; last_error_detail: string }>(
            `SELECT target_system, delivery_status, last_error_detail
               FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`,
            [t.tenantId],
          )
        ).rows,
      );
      const byTarget = new Map(rows.map((r) => [r.target_system, r]));
      expect(byTarget.get('SMS_PLAIN')?.delivery_status).toBe('DEAD_LETTER');
      expect(byTarget.get('SMS_PLAIN')?.last_error_detail).toMatch(/PLAINTEXT_CREDENTIAL_REJECTED/);
      expect(byTarget.get('SMS_BAD')?.delivery_status).toBe('DEAD_LETTER');
      expect(byTarget.get('SMS_BAD')?.last_error_detail).toMatch(/CREDENTIAL_DECRYPT_FAILED/);
    });
  });

  // -------------------------------------------------------------------------
  describe('P2-10 queued Night Audit persists and honors override context', () => {
    it('enqueue stores forceRollover/overrideReason/actorUserId; chunked execution honors them', async () => {
      const slug = `w19s3-na-${crypto.randomUUID().slice(0, 8)}`;
      const businessDate = '2026-11-12';
      const folioRepo = new CoreFolioAndNightAuditRepository(appDriver);
      const seeded = await adminDriver.withTransaction(async (c) => {
        const baseline = await seedSisterAppBaselineFixtureTx(c, slug, businessDate);
        return baseline;
      });
      const tId = seeded.tenantUuid;
      const supId = crypto.randomUUID();
      await adminDriver.withTenantTransaction(tId, async (c) => {
        await c.query(
          `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
           VALUES ($1::uuid, $2::uuid, $3, 'W19S3 Night Manager', 'D05_NIGHT_MANAGER', 5, 20, true)`,
          [supId, tId, `sup_${slug.replace(/-/g, '_')}`],
        );
        await c.query(
          `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
           VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                  ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01')
           ON CONFLICT DO NOTHING`,
          [tId],
        );
        // An OPEN cashier shift is a Night Audit blocker that requires a supervised override.
        await c.query(
          `INSERT INTO public.cashier_shift_session
             (shift_session_id, tenant_id, profit_center_id, cashier_user_id, business_date, opening_float_try, shift_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 100.00, 'OPEN')`,
          [crypto.randomUUID(), tId, seeded.profitCenterUuid, seeded.staffUserUuid, businessDate],
        );
      });

      const cp = await folioRepo.enqueueNightAuditRolloverJob(tId, {
        forceRollover: true,
        overrideReason: 'SUPERVISOR_APPROVED',
        actorUserId: supId,
      });
      expect(cp.status).toBe('QUEUED');
      expect(cp.force_rollover).toBe(true);
      expect(cp.override_reason).toBe('SUPERVISOR_APPROVED');
      expect(cp.requested_by_actor_id).toBe(supId);

      // Resume with NO explicit options: context must come from the persisted checkpoint row.
      const res = await folioRepo.executeNightAuditRolloverChunked(tId, { businessDate: cp.business_date });
      expect(res.completed).toBe(true);

      const audit = await appDriver.withTenantTransaction(tId, async (c) =>
        (
          await c.query<{ actor_user_id: string; reason_code: string; override_reason: string }>(
            `SELECT actor_user_id::text, reason_code, public_diff_jsonb->>'overrideReason' AS override_reason
               FROM public.audit_trail_events
              WHERE tenant_id = $1::uuid AND action_type = 'NIGHT_AUDIT_FORCE_OVERRIDE'`,
            [tId],
          )
        ).rows,
      );
      expect(audit).toHaveLength(1);
      expect(audit[0]?.actor_user_id).toBe(supId);
      expect(audit[0]?.override_reason).toBe('SUPERVISOR_APPROVED');
    });

    it('a plain enqueue defaults to force_rollover=false with no override context', async () => {
      const slug = `w19s3-na2-${crypto.randomUUID().slice(0, 8)}`;
      const seeded = await adminDriver.withTransaction((c) =>
        seedSisterAppBaselineFixtureTx(c, slug, '2026-11-13'),
      );
      const folioRepo = new CoreFolioAndNightAuditRepository(appDriver);
      const cp = await folioRepo.enqueueNightAuditRolloverJob(seeded.tenantUuid);
      expect(cp.force_rollover).toBe(false);
      expect(cp.override_reason).toBeNull();
      expect(cp.requested_by_actor_id).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  describe('P0-5 / P2-13 deployment artifacts', () => {
    it('deploy/worker/Dockerfile is a non-root multi-stage Node 22 + pnpm image running the worker', () => {
      const dockerfile = fs.readFileSync(path.join(REPO_ROOT, 'deploy/worker/Dockerfile'), 'utf8');
      expect((dockerfile.match(/^FROM /gm) ?? []).length).toBeGreaterThanOrEqual(2);
      expect(dockerfile).toMatch(/FROM node:22-slim AS build/);
      expect(dockerfile).toMatch(/pnpm install --frozen-lockfile/);
      expect(dockerfile).toMatch(/pnpm -r build/);
      expect(dockerfile).toMatch(/^USER 10001/m);
      expect(dockerfile).toMatch(/CMD \["node", "scripts\/run-background-worker\.mjs"\]/);
    });

    it('ci.yml configures app_user and runs Wave-19+ and POS/KDS PG suites with it', () => {
      const ci = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
      expect(ci).toMatch(/APP_USER_DATABASE_URL: postgres:\/\/app_user:app_user_ci_pass@/);
      expect(ci).toMatch(/MIGRATION_DATABASE_URL: postgres:\/\/postgres:postgres@/);
      expect(ci).toMatch(/ALTER ROLE app_user WITH LOGIN PASSWORD/);
      expect(ci).toMatch(/pg-wave19-\*\.test\.ts/);
      expect(ci).toMatch(/apps\/pos-kds-terminal\/src\/__tests__\/pg-\*\.test\.ts/);
      expect(ci).toMatch(/docker build -f deploy\/worker\/Dockerfile/);
    });
  });
});
