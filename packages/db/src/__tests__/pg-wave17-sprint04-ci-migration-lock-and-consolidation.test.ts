import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
} from '../index.js';
import '../../../../apps/edge-api-server/src/routers/domain-routers.js';
import { DOMAIN_ROUTER_HANDLERS } from '../../../../apps/edge-api-server/src/routers/domain-router-handlers.js';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const DATABASE_URL =
  process.env['DATABASE_URL'] ??
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-17 Sprint 04 — CI Gate, Migration Locking, Daemon DB Topology & Single Canonical API Consolidation', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  let testTenantUuid = '';
  let testVknUuid = '';
  let testProfileUuid = '';
  let testUnitUuid = '';
  let testReservationUuid = '';

  beforeAll(async () => {
    testTenantUuid = randomUUID();
    testVknUuid = randomUUID();
    testProfileUuid = randomUUID();
    testUnitUuid = randomUUID();
    testReservationUuid = randomUUID();
    const blockUuid = randomUUID();
    const categoryUuid = randomUUID();

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, default_currency)
         VALUES ($1::uuid, $2, 'Wave17 Sprint04 Consolidation Test Resort', DATE '2026-06-15', 'TRY')`,
        [testTenantUuid, `W17S04-${testTenantUuid.slice(0, 6).toUpperCase()}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, legal_title, vkn_tax_number, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, 'Wave17 S04 Hotel Operator A.S.', $3, 'Afyon VD', 'HOTEL_OPERATOR', 12, 3)`,
        [testVknUuid, testTenantUuid, `99${Math.floor(10000000 + Math.random() * 89999999)}`],
      );
      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [testTenantUuid, testVknUuid],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_10', 10.0000, DATE '2024-01-01'),
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, DATE '2024-01-01'),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, DATE '2024-01-01')`,
        [testTenantUuid],
      );
      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, logo_gl_account_code,
           usali_schedule_code, tax_category_hint, apply_accommodation_tax, is_active
         ) VALUES (
           $1::uuid, 'TRX_CODE', 'ROOM_CHARGE', '600.01.001',
           'ROOMS', 'ROOM', TRUE, TRUE
         )`,
        [testTenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu)
         VALUES ($1::uuid, $2::uuid, 'BLK-S04', 'Sprint 04 Block', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-S04')`,
        [blockUuid, testTenantUuid],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, base_occupancy_adults, max_adults, max_children, max_infants)
         VALUES ($1::uuid, $2::uuid, 'STD-S04', 'Standard S04', 2, 2, 1, 1)`,
        [categoryUuid, testTenantUuid],
      );
      await client.query(
        `INSERT INTO public.physical_unit (unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'S1', 'OCCUPIED', 'CLEAN')`,
        [testUnitUuid, testTenantUuid, blockUuid, categoryUuid, testVknUuid, `S04-${testUnitUuid.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
         VALUES ($1::uuid, $2::uuid, 'Deniz', 'Kaya', 'TR')`,
        [testProfileUuid, testTenantUuid],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code,
           booked_category_id, assigned_unit_id, arrival_date, departure_date,
           adult_count, child_count, reservation_status, agreed_total_try, board_basis_code
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, 'DIRECT',
           $5::uuid, $6::uuid, DATE '2026-06-14', DATE '2026-06-18',
           2, 0, 'CHECKED_IN', 4800.00, 'BB'
         )`,
        [
          testReservationUuid,
          testTenantUuid,
          `PNR-S04-${testReservationUuid.slice(0, 6).toUpperCase()}`,
          testProfileUuid,
          categoryUuid,
          testUnitUuid,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number,
           window_purpose, seller_vkn_id, window_status
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, 1,
           'ACCOMMODATION', $3::uuid, 'OPEN'
         )`,
        [testTenantUuid, testReservationUuid, testVknUuid],
      );
    });
  });

  afterAll(async () => {
    if (testTenantUuid) {
      await driver
        .withTransaction(async (client) => {
          await client.query(
            `DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
            [testTenantUuid],
          );
        })
        .catch(() => undefined);
    }
    await driver.close();
  });

  // ---------------------------------------------------------------------------
  // 1. O-P2-13: GitHub Actions CI Quality Gate
  // ---------------------------------------------------------------------------
  it('O-P2-13: .github/workflows/ci.yml enforces pnpm + Node 22 + frozen lockfile, build, migration lint, zero-fallback gates (static + PG 17), and arch tests', () => {
    const ciPath = path.join(REPO_ROOT, '.github/workflows/ci.yml');
    expect(fs.existsSync(ciPath)).toBe(true);
    const content = fs.readFileSync(ciPath, 'utf8');

    expect(content).toMatch(/\bpush:\s*[\s\S]*?\bmain\b/);
    expect(content).toMatch(/\bpull_request:/);
    expect(content).toContain('pnpm/action-setup');
    expect(content).toMatch(/node-version:\s*['"]?22['"]?/);
    expect(content).toContain('pnpm install --frozen-lockfile');
    expect(content).toContain('pnpm -r build');
    expect(content).toContain('node scripts/lint-forward-migrations.mjs');
    expect(content).toContain('node scripts/verify-zero-fallback-gates.mjs --static-only');
    expect(content).toContain('postgres:17');
    expect(content).toContain('node scripts/verify-zero-fallback-gates.mjs');
    expect(content).toContain('tests/arch/arch.test.ts');
  });

  // ---------------------------------------------------------------------------
  // 2. O-P2-12: Migration Runner Advisory Lock & lock_timeout / statement_timeout
  // ---------------------------------------------------------------------------
  it('O-P2-12: migrate-prod-db.mjs acquires pg_advisory_lock (released in finally), enforces lock_timeout/statement_timeout, and passes --check-only at step 56/56', async () => {
    const migrateScriptPath = path.join(REPO_ROOT, 'scripts/migrate-prod-db.mjs');
    const source = fs.readFileSync(migrateScriptPath, 'utf8');

    expect(source).toContain("pg_advisory_lock(hashtext('panoptesh_schema_migrations_lock'))");
    expect(source).toContain("pg_advisory_unlock(hashtext('panoptesh_schema_migrations_lock'))");
    expect(source).toContain("SET LOCAL lock_timeout = '15s'");
    expect(source).toContain("SET LOCAL statement_timeout = '120s'");

    const migrateMod = await import('../../../../scripts/migrate-prod-db.mjs');
    const checkResult = await migrateMod.runProdMigration({
      connectionString: DATABASE_URL,
      checkOnly: true,
    });
    expect(checkResult.ok).toBe(true);
    expect(checkResult.appliedStep).toBe(56);
    expect(checkResult.requiredStep).toBe(56);
    expect(checkResult.checksumMismatches).toHaveLength(0);

    // Live PostgreSQL proof of advisory lock serialization + clean release in finally
    const lockDriver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    try {
      let migrationFinishedWhileLocked = false;
      let releaseHold!: () => void;
      const holdReleased = new Promise<void>((resolve) => {
        releaseHold = resolve;
      });
      let lockAcquired!: () => void;
      const lockReady = new Promise<void>((resolve) => {
        lockAcquired = resolve;
      });

      const holderPromise = lockDriver.withSession(async (session) => {
        await session.query(
          "SELECT pg_advisory_lock(hashtext('panoptesh_schema_migrations_lock'))",
        );
        lockAcquired();
        try {
          await holdReleased;
        } finally {
          await session.query(
            "SELECT pg_advisory_unlock(hashtext('panoptesh_schema_migrations_lock'))",
          );
        }
      });

      await lockReady;

      const runnerPromise = migrateMod
        .runProdMigration({
          connectionString: DATABASE_URL,
          plan: [],
          lockTimeout: '5s',
          statementTimeout: '10s',
        })
        .then((res: unknown) => {
          migrationFinishedWhileLocked = true;
          return res;
        });

      await new Promise((r) => setTimeout(r, 120));
      expect(migrationFinishedWhileLocked).toBe(false);

      releaseHold();
      await holderPromise;
      const runOutcome = await runnerPromise;
      expect(migrationFinishedWhileLocked).toBe(true);
      expect(runOutcome).toBeTruthy();

      // Verify the migration runner cleanly released the advisory lock in finally
      const tryLockRes = await driver.withSession(async (session) => {
        const res = await session.query<{ locked: boolean }>(
          "SELECT pg_try_advisory_lock(hashtext('panoptesh_schema_migrations_lock')) AS locked",
        );
        if (res.rows[0]?.locked) {
          await session.query(
            "SELECT pg_advisory_unlock(hashtext('panoptesh_schema_migrations_lock'))",
          );
        }
        return res.rows[0]?.locked === true;
      });
      expect(tryLockRes).toBe(true);
    } finally {
      await lockDriver.close();
    }

    // Live PostgreSQL proof of SET LOCAL lock_timeout failing fast on lock contention
    // and still releasing the advisory lock in finally
    const scratchTable = `w17_s04_lock_test_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const blockerDriver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    try {
      await driver.query(`CREATE TABLE public.${scratchTable} (id INT PRIMARY KEY)`);

      let lockHeld!: () => void;
      const lockHeldPromise = new Promise<void>((resolve) => {
        lockHeld = resolve;
      });
      let releaseTableLock!: () => void;
      const releaseTableLockPromise = new Promise<void>((resolve) => {
        releaseTableLock = resolve;
      });

      const blockerPromise = blockerDriver.withTransaction(async (client) => {
        await client.query(`LOCK TABLE public.${scratchTable} IN ACCESS EXCLUSIVE MODE`);
        lockHeld();
        await releaseTableLockPromise;
      });

      await lockHeldPromise;

      let caughtErr: unknown = null;
      try {
        await migrateMod.runProdMigration({
          connectionString: DATABASE_URL,
          lockTimeout: '150ms',
          statementTimeout: '5s',
          plan: [
            {
              migrationId: `999_lock_timeout_probe_${scratchTable}`,
              sha256: 'probe',
              statements: [
                `ALTER TABLE public.${scratchTable} ADD COLUMN IF NOT EXISTS probe_col TEXT`,
              ],
            },
          ],
        });
      } catch (err) {
        caughtErr = err;
      } finally {
        releaseTableLock();
        await blockerPromise;
      }

      expect(caughtErr).toBeTruthy();
      expect(String((caughtErr as { code?: string; message?: string })?.code ?? '')).toBe('55P03');

      // Advisory lock MUST still be released in finally even after lock_timeout failure
      const unlockedAfterFail = await driver.withSession(async (session) => {
        const res = await session.query<{ locked: boolean }>(
          "SELECT pg_try_advisory_lock(hashtext('panoptesh_schema_migrations_lock')) AS locked",
        );
        if (res.rows[0]?.locked) {
          await session.query(
            "SELECT pg_advisory_unlock(hashtext('panoptesh_schema_migrations_lock'))",
          );
        }
        return res.rows[0]?.locked === true;
      });
      expect(unlockedAfterFail).toBe(true);
    } finally {
      await driver.query(`DROP TABLE IF EXISTS public.${scratchTable}`).catch(() => undefined);
      await blockerDriver.close();
    }
  });

  // ---------------------------------------------------------------------------
  // 3. O-P2-7: CUTOVER-09 Room-Unassign Migration Lint Rule (>= 052)
  // ---------------------------------------------------------------------------
  it('O-P2-7: CUTOVER-09 rejects silent assigned_unit_id = NULL on reservation_master in migrations >= 052 unless audited', async () => {
    const lintMod = await import('../../../../scripts/lint-forward-migrations.mjs');

    const repoResult = lintMod.runForwardMigrationLintGate(REPO_ROOT);
    expect(repoResult.passed).toBe(true);
    expect(repoResult.violations).toHaveLength(0);

    // Silent unassignment in >= 052 MUST be rejected
    const silentViolations = lintMod.lintForwardMigrationSql(
      '054_silent_room_unassign.sql',
      `UPDATE public.reservation_master SET assigned_unit_id = NULL WHERE reservation_status = 'CHECKED_IN';`,
    );
    expect(silentViolations.length).toBeGreaterThan(0);
    expect(silentViolations[0]).toContain('assigned_unit_id = NULL');

    // Audited unassignment in >= 052 MUST be permitted
    const auditedViolations = lintMod.lintForwardMigrationSql(
      '054_audited_room_unassign.sql',
      `INSERT INTO public.audit_trail_events (tenant_id, action_code) VALUES ('00000000-0000-0000-0000-000000000001', 'ROOM_UNASSIGN');
       UPDATE public.reservation_master SET assigned_unit_id = NULL WHERE reservation_id = '00000000-0000-0000-0000-000000000002';`,
    );
    expect(auditedViolations).toHaveLength(0);

    // Historical pre-052 migration (< 052) is not retroactively blocked by the >= 052 rule
    const legacyViolations = lintMod.lintForwardMigrationSql(
      '050_legacy_example.sql',
      `UPDATE public.reservation_master SET assigned_unit_id = NULL WHERE reservation_status = 'CONFIRMED';`,
    );
    expect(legacyViolations).toHaveLength(0);
  });

  // ---------------------------------------------------------------------------
  // 4. O-P2-14: Hardware Daemon DB Topology Alignment
  // ---------------------------------------------------------------------------
  it('O-P2-14: hardware daemon systemd units, Windows installer & runbook enforce shared primary/Neon DB with sslmode=require and zero 127.0.0.1 DB default', () => {
    const edgeLanUnit = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-edge-lan.service'),
      'utf8',
    );
    expect(edgeLanUnit).not.toContain('127.0.0.1');
    expect(edgeLanUnit).not.toContain('postgresql.service');
    expect(edgeLanUnit).toContain('sslmode=require');

    const stationUsbUnit = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-station-usb.service'),
      'utf8',
    );
    expect(stationUsbUnit).not.toMatch(/DATABASE_URL=.*127\.0\.0\.1/);
    expect(stationUsbUnit).toContain('sslmode=require');

    const winInstaller = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/install-windows-services.ps1'),
      'utf8',
    );
    expect(winInstaller).toContain('sslmode=require');
    expect(winInstaller).toMatch(/127\\\.0\\\.0\\\.1|localhost/);

    const runbook = fs.readFileSync(
      path.join(REPO_ROOT, 'docs/DEPLOYMENT_AND_MIGRATION_RUNBOOK.md'),
      'utf8',
    );
    expect(runbook).toContain('O-P2-14');
    expect(runbook).toContain('sslmode=require');
    expect(runbook).toContain('pg_advisory_lock');
  });

  // ---------------------------------------------------------------------------
  // 5. O-P2-15: Single Canonical API Consolidation in domain-router-handlers.ts
  // ---------------------------------------------------------------------------
  it('O-P2-15: domain-router-handlers.ts delegates folio posting & Night Audit directly to CoreFolioAndNightAuditRepository against live PostgreSQL', async () => {
    const handlersSource = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-router-handlers.ts'),
      'utf8',
    );
    expect(handlersSource).not.toContain('IN_MEMORY_LEDGER');
    expect(handlersSource).not.toContain('vuk_${randomUUID()');
    expect(handlersSource).toContain('getCoreFolioRepo().postFolioCharge(');
    expect(handlersSource).toContain('getCoreFolioRepo().listFolioSummaries(');
    expect(handlersSource).toContain('getCoreFolioRepo().transferFolioEntryToWindow(');
    expect(handlersSource).toContain('.getNightAuditPreCheck(');
    expect(handlersSource).toContain('.getNightAuditOperationalReadiness(');
    expect(handlersSource).toContain('getCoreFolioRepo().executeNightAuditRollover(');
    expect(handlersSource).toContain('getCoreFolioRepo().executeNightAuditRolloverChunked(');

    const rpcCtx = {
      correlationId: `corr-s04-${randomUUID().slice(0, 8)}`,
      routerKey: 'folioBilling' as const,
      procedureName: 'postFolioCharge',
      actor: { id: randomUUID(), role: 'GENERAL_MANAGER' },
      scopeContext: {
        tenantId: testTenantUuid,
        vknId: testVknUuid,
        departmentNo: 16,
      },
    };

    // Execute postFolioCharge via edge-api-server handler and prove it persists in PostgreSQL
    const postRes = (await DOMAIN_ROUTER_HANDLERS.folioBilling.postFolioCharge(
      {
        tenantId: testTenantUuid,
        reservationId: testReservationUuid,
        windowNumber: 1,
        trxCode: 'ROOM_CHARGE',
        grossAmountTry: '1120.00',
        applyAccommodationTax: true,
        description: 'Wave17 Sprint04 Canonical Delegation Charge',
      },
      rpcCtx,
    )) as Record<string, unknown>;

    const postDomain = postRes['domainResult'] as Record<string, unknown>;
    expect(postDomain['source']).toBe('CORE_FOLIO_NIGHT_AUDIT_REPOSITORY');
    expect(postDomain['entryId']).toBeTruthy();
    expect(postDomain['grossAmountTry']).toBe('1120.00');

    // Verify directly via CoreFolioAndNightAuditRepository that the charge is persisted in PG
    const pgEntries = await folioRepo.listFolioEntries(testTenantUuid, testReservationUuid);
    const matchingReceivable = pgEntries.find((e) => e.entry_id === postDomain['entryId']);
    expect(matchingReceivable).toBeTruthy();
    expect(matchingReceivable?.gross_amount_try).toBe('1120.00');

    // Execute getGuestFolioBalance via edge-api-server handler and verify PG parity
    const balRes = (await DOMAIN_ROUTER_HANDLERS.folioBilling.getGuestFolioBalance(
      {
        tenantId: testTenantUuid,
        reservationId: testReservationUuid,
      },
      { ...rpcCtx, procedureName: 'getGuestFolioBalance' },
    )) as Record<string, unknown>;
    const balDomain = balRes['domainResult'] as Record<string, unknown>;
    expect(balDomain['source']).toBe('CORE_FOLIO_NIGHT_AUDIT_REPOSITORY');
    expect(balDomain['totalFolioBalanceTry']).toBe('1120.00');

    // Execute getNightAuditReadiness via edge-api-server handler and verify PG parity
    const naReadyRes = (await DOMAIN_ROUTER_HANDLERS.nightAudit.getNightAuditReadiness(
      {
        tenantId: testTenantUuid,
      },
      { ...rpcCtx, routerKey: 'nightAudit', procedureName: 'getNightAuditReadiness' },
    )) as Record<string, unknown>;
    const naDomain = naReadyRes['domainResult'] as Record<string, unknown>;
    expect(naDomain['source']).toBe('CORE_FOLIO_NIGHT_AUDIT_REPOSITORY');
    expect(naDomain['businessDate']).toBe('2026-06-15');
  });
});
