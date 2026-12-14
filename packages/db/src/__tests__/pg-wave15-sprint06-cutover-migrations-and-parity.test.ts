import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  getSharedPostgresPoolDriver,
  checkDatabaseSchemaParityAsync,
  EXPECTED_MIGRATION_STEP,
  toDeterministicUuid,
} from '../index.js';
import {
  runElektraCutoverCliAsync,
  ingestElektraExportsToPostgresAsync,
} from '../../../../tools/elektra-cutover-cli/src/index.js';
import {
  SCREEN_PG_TABLE_MAP,
  resolvePosPublicUrl,
  resolveKdsPublicUrl,
  resolveStaffPwaPublicUrl,
  resolveGuestAppPublicUrl,
  renderPortalDocumentHtml,
  setPortalSchemaParityCache,
} from '../../../../apps/web-enterprise/src/index.js';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/index.js';

// Dynamic imports for ESM .mjs scripts
const migrateMod = await import('../../../../scripts/migrate-prod-db.mjs');
const workerMod = await import('../../../../scripts/run-background-worker.mjs');

describe('Wave-15 Sprint 06 — Elektra Cutover Safety, Migration Runner, Vercel/Neon Parity & Runtime Architecture (Live PostgreSQL 17.11)', () => {
  const driver = getSharedPostgresPoolDriver();
  let testTenantUuid = '';
  const tmpFiles: string[] = [];

  const writeTempJson = (prefix: string, data: unknown): string => {
    const filePath = path.join(
      os.tmpdir(),
      `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
    );
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    tmpFiles.push(filePath);
    return filePath;
  };

  beforeAll(async () => {
    // Seed an isolated tenant for FX conversion & cutover ingestion tests
    testTenantUuid = toDeterministicUuid('tenant', `wave15-s06-${randomUUID()}`);
    await driver.query(
      `INSERT INTO public.resort_tenant_campus (
         tenant_id, campus_code, campus_name, current_business_date,
         night_audit_cutoff_time, default_currency, country_iso2,
         timezone, default_checkin_time, default_checkout_time
       )
       VALUES ($1::uuid, $2, 'Wave-15 Sprint 06 Cutover Test Resort', CURRENT_DATE,
               '03:00:00', 'TRY', 'TR', 'Europe/Istanbul', '14:00:00', '12:00:00')
       ON CONFLICT (tenant_id) DO NOTHING`,
      [testTenantUuid, `W15S06-${testTenantUuid.slice(0, 8).toUpperCase()}`],
    );
    await driver.withTenantTransaction(testTenantUuid, async (tx) => {
      await tx.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES (gen_random_uuid(), $1::uuid, $2, 'Wave-15 S06 Hotel Operator A.S.', 'BOLU VD',
                   'HOTEL_OPERATOR', '001', '01')
         ON CONFLICT DO NOTHING`,
        [testTenantUuid, `90${Math.floor(10000000 + Math.random() * 89999999)}`],
      );
    });
  });

  afterAll(async () => {
    setPortalSchemaParityCache(null);
    for (const f of tmpFiles) {
      if (fs.existsSync(f)) {
        fs.unlinkSync(f);
      }
    }
    if (testTenantUuid) {
      await driver.query(
        'DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid',
        [testTenantUuid],
      );
    }
  });

  // =========================================================================
  // 1. Elektra Cutover CLI Safety (O-P1-10)
  // =========================================================================
  describe('1. Elektra Cutover CLI Safety (O-P1-10)', () => {
    it('converts EUR/USD using explicit --fx-rates-json and GBP via DB public.fx_daily_exchange_rate, and fails closed on missing FX rate', async () => {
      // Seed GBP rate in PostgreSQL public.fx_daily_exchange_rate for this tenant
      await driver.withTenantTransaction(testTenantUuid, async (tx) => {
        await tx.query(
          `INSERT INTO public.fx_daily_exchange_rate (
             tenant_id, rate_date, currency_code, buy_rate_try, sell_rate_try, source_code
           ) VALUES ($1::uuid, CURRENT_DATE, 'GBP', 44.000000, 45.000000, 'TCMB')
           ON CONFLICT (tenant_id, rate_date, currency_code) DO UPDATE
             SET sell_rate_try = EXCLUDED.sell_rate_try`,
          [testTenantUuid],
        );
      });

      const guestDoc = '10000000146';
      const guestsFile = writeTempJson('w15s06-guests', [
        {
          GuestId: 'G-FX-1',
          FirstName: 'Elif',
          LastName: 'Kaya',
          TCKN_Passport: guestDoc,
          Nationality: 'TUR',
          DOB: '1990-05-15',
          Gender: 'F',
        },
      ]);

      const reservationsFile = writeTempJson('w15s06-res-fx', [
        {
          PNR: 'FXEUR01',
          GuestIdentity: guestDoc,
          RoomTypeCode: 'STD',
          CheckIn: '2026-12-01',
          CheckOut: '2026-12-03', // 2 nights
          Status: 'CONFIRMED',
          BoardCode: 'BB',
          AgencyCode: 'DIRECT',
          Currency: 'EUR',
          Rate: '100.00', // 100 EUR * 2 nights * 38.50 = 7700.00 TRY
        },
        {
          PNR: 'FXUSD01',
          GuestIdentity: guestDoc,
          RoomTypeCode: 'STD',
          CheckIn: '2026-12-05',
          CheckOut: '2026-12-08', // 3 nights
          Status: 'CONFIRMED',
          BoardCode: 'BB',
          AgencyCode: 'DIRECT',
          Currency: 'USD',
          Rate: '120.00', // 120 USD * 3 nights * 35.00 = 12600.00 TRY
        },
        {
          PNR: 'FXGBP01',
          GuestIdentity: guestDoc,
          RoomTypeCode: 'STD',
          CheckIn: '2026-12-10',
          CheckOut: '2026-12-12', // 2 nights
          Status: 'CONFIRMED',
          BoardCode: 'BB',
          AgencyCode: 'DIRECT',
          Currency: 'GBP',
          Rate: '80.00', // 80 GBP * 2 nights * 45.00 (from PG fx_daily_exchange_rate) = 7200.00 TRY
        },
      ]);

      const fxRes = await runElektraCutoverCliAsync([
        '--guests-file',
        guestsFile,
        '--reservations-file',
        reservationsFile,
        '--tenant-id',
        testTenantUuid,
        '--fx-rates-json',
        JSON.stringify({ EUR: '38.50', USD: '35.00' }),
      ]);

      expect(fxRes.exitCode).toBe(0);
      expect(fxRes.summary['mode']).toBe('ELEKTRAWEB_EXPORT_PG_INGESTED');

      const rows = await driver.withTenantTransaction(testTenantUuid, async (tx) => {
        return tx.query<{ pnr_code: string; agreed_total_try: string }>(
          `SELECT pnr_code, agreed_total_try::text AS agreed_total_try
             FROM public.reservation_master
            WHERE tenant_id = $1::uuid
              AND pnr_code IN ('FXEUR01', 'FXUSD01', 'FXGBP01')
            ORDER BY pnr_code ASC`,
          [testTenantUuid],
        );
      });

      const byPnr = new Map(rows.rows.map((r) => [r.pnr_code, r.agreed_total_try]));
      expect(byPnr.get('FXEUR01')).toBe('7700.00');
      expect(byPnr.get('FXGBP01')).toBe('7200.00');
      expect(byPnr.get('FXUSD01')).toBe('12600.00');

      // Missing FX rate for CHF must fail closed
      await expect(
        ingestElektraExportsToPostgresAsync(driver, testTenantUuid, {
          reservations: [
            {
              pnrCode: 'FXCHF01',
              guestExternalId: 'G-FX-1',
              guestIdentity: guestDoc,
              roomTypeCode: 'STD',
              checkInDate: '2026-12-15',
              checkOutDate: '2026-12-16',
              status: 'CONFIRMED',
              boardCode: 'BB',
              agencyCode: 'DIRECT',
              currency: 'CHF',
              rateAmount: '200.00',
            },
          ],
          fxRatesByCurrency: { EUR: '38.50' },
        }),
      ).rejects.toThrow(/ELEKTRA_MISSING_FX_RATE/);
    });

    it('rejects missing --tenant-id and --vkn-id (zero hardcoded narven-resort / VKN-NARVEN-AS defaults)', async () => {
      const legacyFile = writeTempJson('w15s06-legacy-missing-flags', {
        dailyTotals: [
          {
            businessDate: '2026-11-01',
            legacyRoomRevenue: '1000.00',
            legacyLogoGlDebit: '1000.00',
            legacyLogoGlCredit: '1000.00',
          },
        ],
      });

      // Query real PG ledger date so --pg-source reaches flag validation
      const ledgerRow = await driver.query<{ business_date: string }>(
        `SELECT business_date::text AS business_date FROM public.folio_ledger_entry ORDER BY business_date DESC LIMIT 1`,
      );
      if (ledgerRow.rows[0]?.business_date) {
        const dt = ledgerRow.rows[0].business_date.slice(0, 10);
        fs.writeFileSync(
          legacyFile,
          JSON.stringify({
            dailyTotals: [
              {
                businessDate: dt,
                legacyRoomRevenue: '1000.00',
                legacyLogoGlDebit: '1000.00',
                legacyLogoGlCredit: '1000.00',
              },
            ],
          }),
          'utf8',
        );
      }

      const missingBoth = await runElektraCutoverCliAsync([
        '--pg-source',
        `--legacy-file=${legacyFile}`,
      ]);
      expect(missingBoth.exitCode).toBe(2);
      expect(missingBoth.summary['error']).toBe('MISSING_REQUIRED_CLI_FLAGS');

      const missingVkn = await runElektraCutoverCliAsync([
        '--pg-source',
        `--legacy-file=${legacyFile}`,
        `--tenant-id=${testTenantUuid}`,
      ]);
      expect(missingVkn.exitCode).toBe(2);
      expect(missingVkn.summary['error']).toBe('MISSING_REQUIRED_CLI_FLAGS');
    });

    it('detects a forced trial-balance discrepancy between Elektra closing balance and PG migrated ledger', async () => {
      const ledgerRes = await driver.query<{
        business_date: string;
        room_rev: string;
        kdv_total: string;
        kv_total: string;
        gl_debit: string;
        gl_credit: string;
      }>(
        `SELECT business_date::text AS business_date,
                COALESCE(SUM(net_amount_try) FILTER (WHERE entry_direction = 'C' AND is_revenue = true), 0)::numeric(18,2)::text AS room_rev,
                COALESCE(SUM(kdv_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS kdv_total,
                COALESCE(SUM(konaklama_tax_amt_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS kv_total,
                COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS gl_debit,
                COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS gl_credit
           FROM public.folio_ledger_entry
          GROUP BY business_date
          ORDER BY business_date DESC
          LIMIT 3`,
      );
      expect(ledgerRes.rows.length).toBeGreaterThan(0);

      // Inject an independent Elektra closing balance that differs from PG migrated SUM(debit)
      const forcedMismatchLegacyFile = writeTempJson('w15s06-tb-mismatch', {
        openingBalanceTry: '999999999.99',
        dailyTotals: ledgerRes.rows.map((r) => ({
          businessDate: r.business_date.slice(0, 10),
          legacyRoomRevenue: r.room_rev,
          legacyKdv: r.kdv_total,
          legacyKv: r.kv_total,
          legacyLogoGlDebit: r.gl_debit,
          legacyLogoGlCredit: r.gl_credit,
        })),
      });

      const res = await runElektraCutoverCliAsync([
        '--pg-source',
        `--legacy-file=${forcedMismatchLegacyFile}`,
        `--tenant-id=narven-resort`,
        `--vkn-id=VKN-NARVEN-AS`,
        '--verify-otb',
        '--verify-kale',
        '--verify-gmp3',
        '--verify-logo-kbs',
      ]);

      expect(res.exitCode).toBe(1);
      expect(res.summary['decision']).toBe('NO_GO_ABORT');
    });
  });

  // =========================================================================
  // 2. Migration Runner Hardening & Schema Parity (O-P2-8, V-01)
  // =========================================================================
  describe('2. Migration Runner Hardening & Vercel/Neon Parity (O-P2-8, V-01)', () => {
    it('migrate-prod-db.mjs --check-only passes on migrated panoptesh_test (step 49 + folio_tender_gl_account)', async () => {
      const checkRes = await migrateMod.runProdMigration({
        driver,
        checkOnly: true,
      });

      expect(checkRes.ok).toBe(true);
      expect(checkRes.appliedStep).toBeGreaterThanOrEqual(EXPECTED_MIGRATION_STEP);
      expect(checkRes.requiredStep).toBe(EXPECTED_MIGRATION_STEP);
      expect(checkRes.missingMigrations).toEqual([]);
      expect(checkRes.checksumMismatches).toEqual([]);
      expect(checkRes.missingTables).toEqual([]);
      expect(checkRes.missingColumns).toEqual([]);
    });

    it('fails closed on migration SHA-256 checksum mismatch (both checkOnly and apply)', async () => {
      const realPlan = migrateMod.buildForwardOnlyMigrationPlan();
      const tamperedPlan = realPlan.map((step: { migrationId: string; sha256: string; statements: string[] }, idx: number) =>
        idx === 0
          ? { ...step, sha256: 'deadbeef'.repeat(8) }
          : step,
      );

      // 1. --check-only detects mismatch and returns ok=false
      const checkRes = await migrateMod.runProdMigration({
        driver,
        checkOnly: true,
        plan: tamperedPlan,
      });
      expect(checkRes.ok).toBe(false);
      expect(checkRes.checksumMismatches.length).toBe(1);
      expect(checkRes.diagnosticMessage).toContain('MIGRATION_CHECKSUM_MISMATCH');

      // 2. Apply mode refuses to silently re-run and throws MIGRATION_CHECKSUM_MISMATCH
      await expect(
        migrateMod.runProdMigration({
          driver,
          plan: tamperedPlan,
        }),
      ).rejects.toThrow(/MIGRATION_CHECKSUM_MISMATCH/);
    });

    it('checkDatabaseSchemaParityAsync detects lagging DB and portal surfaces actionable SCHEMA_MIGRATION_REQUIRED banner', async () => {
      const healthy = await checkDatabaseSchemaParityAsync(driver);
      expect(healthy.ok).toBe(true);
      expect(healthy.status).toBe('OK');

      const lagging = await checkDatabaseSchemaParityAsync(driver, {
        requiredStep: EXPECTED_MIGRATION_STEP + 5,
      });
      expect(lagging.ok).toBe(false);
      expect(lagging.status).toBe('SCHEMA_MIGRATION_REQUIRED');
      expect(lagging.diagnosticMessage).toContain('SCHEMA_MIGRATION_REQUIRED');
      expect(lagging.diagnosticMessage).toContain('node scripts/migrate-prod-db.mjs');

      // Portal SSR renders the actionable banner when schema parity is lagging
      setPortalSchemaParityCache(lagging);
      const laggingHtml = renderPortalDocumentHtml({ screenId: 'PMS-01' });
      expect(laggingHtml).toContain('data-testid="schema-migration-required-banner"');
      expect(laggingHtml).toContain('SCHEMA_MIGRATION_REQUIRED');
      expect(laggingHtml).toContain('node scripts/migrate-prod-db.mjs');

      // Reset cache to healthy -> banner is absent
      setPortalSchemaParityCache(healthy);
      const healthyHtml = renderPortalDocumentHtml({ screenId: 'PMS-01' });
      expect(healthyHtml).not.toContain('data-testid="schema-migration-required-banner"');
    });

    it('GET /api/health returns 200 HEALTHY on migrated panoptesh_test', async () => {
      const gateway = new EdgeHttpRpcGateway({ poolDriver: driver });
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/api/health',
        headers: {},
      });
      expect(res.status).toBe(200);
      expect((res.body as Record<string, unknown>)['ok']).toBe(true);
      expect((res.body as Record<string, unknown>)['status']).toBe('HEALTHY');
    });
  });

  // =========================================================================
  // 3. Long-Running Background Worker & Sister-App URLs (O-P1-12, N-P2-4)
  // =========================================================================
  describe('3. Long-Running Background Worker & Sister-App URLs (O-P1-12, N-P2-4)', () => {
    it('enforces <= 60s outbox polling SLA and executes a live PG background worker cycle', async () => {
      expect(workerMod.resolveWorkerPollIntervalMs(30_000)).toBe(30_000);
      expect(() => workerMod.resolveWorkerPollIntervalMs(90_000)).toThrow(
        /WORKER_POLL_INTERVAL_EXCEEDS_SLA/,
      );

      const cycleRes = await workerMod.runBackgroundWorkerCycle({
        driver,
        tenantId: testTenantUuid,
        outboxBatchLimit: 10,
      });

      expect(cycleRes.ok).toBe(true);
      expect(cycleRes.mode).toBe('LONG_RUNNING_BACKGROUND_WORKER');
      expect(cycleRes.tenantsProcessed).toBe(1);
      expect(cycleRes.schemaParity?.ok).toBe(true);
    });

    it('sister-app URLs fall back cleanly to relative paths and honor PANOPTESH_*_PUBLIC_URL env vars', () => {
      const prevPos = process.env['PANOPTESH_POS_PUBLIC_URL'];
      const prevStaff = process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL'];
      const prevGuest = process.env['PANOPTESH_GUEST_APP_PUBLIC_URL'];

      try {
        delete process.env['PANOPTESH_POS_PUBLIC_URL'];
        delete process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL'];
        delete process.env['PANOPTESH_GUEST_APP_PUBLIC_URL'];

        expect(resolvePosPublicUrl()).toBe('/pos');
        expect(resolveKdsPublicUrl()).toBe('/kds');
        expect(resolveStaffPwaPublicUrl()).toBe('/hk');
        expect(resolveGuestAppPublicUrl()).toBe('/guest');
        expect(SCREEN_PG_TABLE_MAP['FNB-02']?.externalLauncher?.url).toBe('/kds');
        expect(SCREEN_PG_TABLE_MAP['APP-01']?.externalLauncher?.url).toBe('/guest');
        expect(SCREEN_PG_TABLE_MAP['APP-04']?.externalLauncher?.url).toBe('/owner-portal');

        // Zero hardcoded loopback URLs
        for (const binding of Object.values(SCREEN_PG_TABLE_MAP)) {
          if (binding.externalLauncher) {
            expect(binding.externalLauncher.url).not.toContain('127.0.0.1');
          }
        }

        // Configured env vars take precedence
        process.env['PANOPTESH_POS_PUBLIC_URL'] = 'https://pos.narven.local/';
        process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL'] = 'https://staff.narven.local';
        process.env['PANOPTESH_GUEST_APP_PUBLIC_URL'] = 'https://guest.narven.local/';

        expect(resolvePosPublicUrl()).toBe('https://pos.narven.local');
        expect(resolveKdsPublicUrl()).toBe('https://pos.narven.local/kds');
        expect(resolveStaffPwaPublicUrl()).toBe('https://staff.narven.local');
        expect(resolveGuestAppPublicUrl('/owner-portal')).toBe(
          'https://guest.narven.local/owner-portal',
        );
        expect(SCREEN_PG_TABLE_MAP['FNB-02']?.externalLauncher?.url).toBe(
          'https://pos.narven.local/kds',
        );
        expect(SCREEN_PG_TABLE_MAP['APP-01']?.externalLauncher?.url).toBe(
          'https://guest.narven.local/guest',
        );
        expect(SCREEN_PG_TABLE_MAP['APP-04']?.externalLauncher?.url).toBe(
          'https://guest.narven.local/owner-portal',
        );
      } finally {
        if (prevPos === undefined) delete process.env['PANOPTESH_POS_PUBLIC_URL'];
        else process.env['PANOPTESH_POS_PUBLIC_URL'] = prevPos;
        if (prevStaff === undefined) delete process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL'];
        else process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL'] = prevStaff;
        if (prevGuest === undefined) delete process.env['PANOPTESH_GUEST_APP_PUBLIC_URL'];
        else process.env['PANOPTESH_GUEST_APP_PUBLIC_URL'] = prevGuest;
      }
    });
  });
});
