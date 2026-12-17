/**
 * Wave-19 Sprint 05 — Read-model correctness, security headers, fail-closed auth & D6 hardening
 * (Live PostgreSQL 17; no new migration — schema stays at Step 64 / SQL 061).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import {
  applySecurityHeaders,
  registerStaffDirectoryMember,
  resolveAllowedCorsOriginStrict,
} from '@panoptesh/kernel';
import { ActorHeaderJtiRepository, PostgresPoolSqlDriver, toDeterministicUuid } from '../index.js';

const ADMIN_URL =
  process.env['MIGRATION_DATABASE_URL'] ||
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const read = (rel: string): string => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

describe('Wave-19 Sprint 05 — read-model correctness, security headers & D6 hardening (live PG17)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: ADMIN_URL, max: 4 });
  afterAll(async () => {
    await driver.close();
  });

  it('S5.0 schema stays at Step 64 (no new migration)', async () => {
    const files = fs.readdirSync(path.join(REPO_ROOT, 'packages/db/sql')).filter((f) => /^\d+_.*\.sql$/.test(f));
    expect(files.some((f) => f.startsWith('062_'))).toBe(false);
    expect(files.some((f) => f.startsWith('061_'))).toBe(true);
  });

  it('S5.1 P2-5: security headers helper sets all four headers', () => {
    const headers = new Map<string, string>();
    applySecurityHeaders({ setHeader: (n: string, v: string) => headers.set(n, v) });
    expect(headers.get('X-Frame-Options')).toBe('DENY');
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    for (const rel of [
      'apps/web-enterprise/src/portal-server.tsx',
      'apps/staff-mobile-pwa/src/staff-pwa-server.tsx',
      'apps/pos-kds-terminal/src/pos-kds-server.tsx',
      'apps/guest-owner-superapp/src/guest-superapp-server.tsx',
    ]) {
      expect(read(rel)).toContain('applySecurityHeaders(res)');
    }
  });

  it('S5.2 P2-5: production CORS allows only configured origins (+ exact VERCEL_URL), never Host or localhost', () => {
    const prod = { NODE_ENV: 'production', PANOPTESH_ALLOWED_ORIGINS: 'https://app.example.com' };
    expect(resolveAllowedCorsOriginStrict('https://app.example.com', 'evil.test', prod)).toBe('https://app.example.com');
    expect(resolveAllowedCorsOriginStrict('https://evil.test', 'evil.test', prod)).toBeNull();
    expect(resolveAllowedCorsOriginStrict('http://localhost:4100', 'localhost:4100', prod)).toBeNull();
    const vercel = { VERCEL: '1', VERCEL_URL: 'x.vercel.app' };
    expect(resolveAllowedCorsOriginStrict('https://x.vercel.app', 'other.host', vercel)).toBe('https://x.vercel.app');
    expect(resolveAllowedCorsOriginStrict('http://localhost:4100', 'localhost:4100', vercel)).toBeNull();
  });

  it('S5.3 P2-7: random PIN salt; STAFF_PIN_SALT_REQUIRED when pinHashHex lacks pinSalt', () => {
    const base = {
      displayName: 'W19S5',
      roleCode: 'FRONT_DESK_AGENT',
      allowedVknIds: [] as string[],
      allowedOutletIds: [] as string[],
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED' as const,
      mifareBadgeUidHex: 'BADGE-W19S5',
      maxApprovalLimitTry: '0.00',
    };
    const a = registerStaffDirectoryMember({ ...base, actorId: 'w19s5-a', plainPinCode: '482915' } as never);
    const b = registerStaffDirectoryMember({ ...base, actorId: 'w19s5-b', plainPinCode: '482915' } as never);
    expect(a.pinSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(a.pinSalt).not.toBe(b.pinSalt);
    expect(a.pinSalt).not.toContain('salt_staff_');
    expect(a.pinHashHex).not.toBe(b.pinHashHex);
    expect(() =>
      registerStaffDirectoryMember({ ...base, actorId: 'w19s5-c', pinHashHex: 'ab'.repeat(32) } as never),
    ).toThrow(/STAFF_PIN_SALT_REQUIRED/);
  });

  it('S5.4 P2-9: PG-backed JTI replay protection claims exactly once', async () => {
    const repo = new ActorHeaderJtiRepository(driver);
    const jti = crypto.randomUUID();
    const exp = Date.now() + 60_000;
    expect(await repo.claimOnce(jti, exp)).toBe(true);
    expect(await repo.claimOnce(jti, exp)).toBe(false);
    await driver.query(`DELETE FROM public.actor_header_jti_seen WHERE jti = $1::uuid`, [jti]);
  });

  it('S5.5 P2-9: bridge_event_dedup / tenant_revision_event are tenant-scoped and queryable for GET /api/bridge/events', async () => {
    const tenantA = toDeterministicUuid('tenant', `w19s5-a-${crypto.randomUUID().slice(0, 8)}`);
    const tenantB = toDeterministicUuid('tenant', `w19s5-b-${crypto.randomUUID().slice(0, 8)}`);
    const eventId = `evt_w19s5_${crypto.randomUUID()}`;
    await driver.withTenantTransaction(tenantA, async (c) => {
      await c.query(
        `INSERT INTO public.bridge_event_dedup (tenant_id, event_id, source_app) VALUES ($1::uuid, $2, 'pos-kds-terminal')`,
        [tenantA, eventId],
      );
    });
    const seenA = await driver.withTenantTransaction(tenantA, async (c) => {
      const r = await c.query<{ event_id: string }>(
        `SELECT event_id FROM public.bridge_event_dedup
          WHERE tenant_id = $1::uuid AND ($2::text IS NULL OR source_app = $2::text) ORDER BY received_at DESC LIMIT 500`,
        [tenantA, null],
      );
      return r.rows.map((x) => x.event_id);
    });
    expect(seenA).toContain(eventId);
    const rev = await driver.withTenantTransaction(tenantA, async (c) => {
      const r = await c.query<{ latest_rev: string }>(
        `SELECT COALESCE(MAX(rev_id), 0)::bigint::text AS latest_rev FROM public.tenant_revision_event WHERE tenant_id = $1::uuid`,
        [tenantA],
      );
      return Number(r.rows[0]?.latest_rev ?? 0);
    });
    expect(rev).toBeGreaterThanOrEqual(0);
    await driver.withTenantTransaction(tenantB, async (c) => {
      const r = await c.query(`SELECT 1 FROM public.bridge_event_dedup WHERE event_id = $1`, [eventId]);
      expect(r.rows.length).toBe(0);
    });
    await driver.withTenantTransaction(tenantA, async (c) => {
      await c.query(`DELETE FROM public.bridge_event_dedup WHERE tenant_id = $1::uuid AND event_id = $2`, [tenantA, eventId]);
    });
  });

  it('S5.6 P1-3/P2-6/P1-5/P2-12: portal & bridge sources fail closed with no fabricated defaults', () => {
    const portal = read('apps/web-enterprise/src/portal-server.tsx');
    expect(portal).toContain('INVALID_BRIDGE_HK_PAYLOAD');
    expect(portal).not.toMatch(/checkStaffPinRateLimit\([^)]*\)\s*\.catch/);
    expect(portal).toMatch(/RATE_LIMIT_STORE_UNAVAILABLE|AUTH_RATE_LIMIT_UNAVAILABLE/);
    expect(portal).toMatch(/FROM public\.bridge_event_dedup[\s\S]{0,400}source_app = \$2/);
    const bridge = read('apps/edge-api-server/src/persistence/persistent-router-bridge.ts');
    expect(bridge).toContain('PG_READ_FAILED');
    expect(bridge).toContain('r.arrival_date = $2::date');
    expect(bridge).not.toContain("'default-tenant'");
    expect(bridge).toContain('LIMIT $2::int OFFSET $3::int');
    for (const rel of [
      'apps/web-enterprise/src/portal-server.tsx',
      'apps/edge-api-server/src/http-rpc-gateway.ts',
      'apps/edge-api-server/src/routers/domain-router-handlers.ts',
      'apps/edge-api-server/src/persistence/persistent-router-bridge.ts',
      'packages/kernel/src/policy/staff-auth-verifier.ts',
    ]) {
      expect(read(rel)).not.toMatch(/Panorama Restaurant|STD_ROOM_A|20% KDV|RES-CRS-1001|GST-9901|salt_staff_/);
    }
  });
});
