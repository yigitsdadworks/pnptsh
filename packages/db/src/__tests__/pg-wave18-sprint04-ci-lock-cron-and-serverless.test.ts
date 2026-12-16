/**
 * Wave-18 Sprint 04 — Live PostgreSQL 17.11 Integration Tests
 *
 * Verifies against live PostgreSQL (`panoptesh_test`):
 *  1. SQL 056 (Step 59) + O-P2-5:
 *     - `EXPECTED_MIGRATION_STEP === 59` and `checkDatabaseSchemaParityAsync` returns OK.
 *     - `uq_folio_ledger_entry_night_audit_stay_comp` includes `(logo_gl_account_code, kdv_rate_pct)`.
 *     - Two distinct All-Inclusive Night Audit components with the SAME `trx_code` and `reference_no`
 *       but different `(logo_gl_account_code, kdv_rate_pct)` post cleanly without collision.
 *     - A duplicate identical Night Audit room-night receivable row is STILL rejected (`23505`).
 *  2. O-P2-5 Unified Night Audit Advisory Lock:
 *     - `NIGHT_AUDIT_ADVISORY_LOCK_KEY === 'night_audit'` exported and used in BOTH
 *       `executeNightAuditRollover` and `executeNightAuditRolloverChunked` (zero `'night_audit_rollover'`).
 *     - Concurrent PostgreSQL sessions acquiring the unified advisory lock serialize cleanly.
 *  3. O-P1-5 CI PG Integration Suite & O-P2-11 Single Cron Source:
 *     - `.github/workflows/ci.yml` passes `--run-tests` to `verify-cutover-readiness-gate.mjs`
 *       and runs PG Vitest suites inside `postgres-17-gates`.
 *     - `/api/cron/tick` is scheduled in exactly one place (`.github/workflows/panoptes-cron-tick.yml`),
 *       and NOT duplicated in `vercel.json`.
 *  4. O-P2-12 Serverless Queue Hygiene & PG Revision Polling:
 *     - `portal-server.tsx` bounds SSE clients (`MAX_SSE_CLIENTS = 250`) and offline/bridge queues
 *       (`MAX_OFFLINE_QUEUE = 500`) and persists/polls `public.tenant_revision_event`.
 *     - Live PG `public.tenant_revision_event` insert + cross-connection watermark poll + RLS isolation.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  EXPECTED_MIGRATION_STEP,
  NIGHT_AUDIT_ADVISORY_LOCK_KEY,
  PostgresPoolSqlDriver,
  checkDatabaseSchemaParityAsync,
} from '../index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DATABASE_URL =
  process.env['DATABASE_URL'] ??
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-18 Sprint 04 — CI PG Suite, Unified NA Lock, Single Cron & Serverless Hygiene', () => {
  let driver: PostgresPoolSqlDriver;
  const tenantA = crypto.randomUUID();
  const tenantB = crypto.randomUUID();
  const businessDate = '2026-08-15';

  let hotelVknId: string;
  let unitId: string;
  let folioWindowId: string;

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });

    // Seed two isolated test tenants
    for (const [tid, code, name] of [
      [tenantA, `W18S4A_${tenantA.slice(0, 6)}`, 'Wave18 Sprint04 Tenant A'],
      [tenantB, `W18S4B_${tenantB.slice(0, 6)}`, 'Wave18 Sprint04 Tenant B'],
    ] as const) {
      await driver.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)
         ON CONFLICT (tenant_id) DO NOTHING`,
        [tid, code, name, businessDate],
      );
    }

    // Seed minimal legal entity, block, category, rate plan, unit, profile, reservation, and open folio window for Tenant A
    const seeded = await driver.withTenantTransaction(tenantA, async (client) => {
      const vknId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
           logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', 'W18S4 Resort A.S.', $3, 'Antalya VD', 12, 3)`,
        [vknId, tenantA, String(Math.floor(1000000000 + Math.random() * 8999999999))],
      );

      const blockId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W18S4', 'Wave18 S04 Block', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W18S4')`,
        [blockId, tenantA],
      );

      const catId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'W18S4_STD', 'Standard Room', 2, 4, 2, 1)`,
        [catId, tenantA],
      );

      const pkgId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.package_wrapper (
           package_id, tenant_id, package_code, package_name_tr
         ) VALUES ($1::uuid, $2::uuid, 'PKG-W18S4', 'Her Sey Dahil')`,
        [pkgId, tenantA],
      );

      const polId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, late_cancel_penalty_type
         ) VALUES ($1::uuid, $2::uuid, 'POL-W18S4', 'FIRST_NIGHT')`,
        [polId, tenantA],
      );

      const rpId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, 'RP-W18S4', 'AI Standard', $3::uuid, $4::uuid)`,
        [rpId, tenantA, pkgId, polId],
      );

      const uId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '401', 4, 'S1', 'OCCUPIED', 'CLEAN')`,
        [uId, tenantA, blockId, catId, vknId],
      );

      const profId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country
         ) VALUES ($1::uuid, $2::uuid, 'Deniz', 'Kaya', 'TR')`,
        [profId, tenantA],
      );

      const resId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code,
           booked_category_id, assigned_unit_id, rate_plan_id, arrival_date, departure_date,
           adult_count, child_count, agreed_total_try, board_basis_code, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, 'DIRECT',
           $5::uuid, $6::uuid, $7::uuid, '2026-08-14'::date, '2026-08-18'::date,
           2, 0, 1720.00, 'AI', 'CHECKED_IN'
         )`,
        [resId, tenantA, `PNR-W18S4-${tenantA.slice(0, 6)}`, profId, catId, uId, rpId],
      );

      const winId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number,
           window_purpose, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
        [winId, tenantA, resId, vknId],
      );

      return { vknId, uId, winId };
    });

    hotelVknId = seeded.vknId;
    unitId = seeded.uId;
    folioWindowId = seeded.winId;
  });

  afterAll(async () => {
    try {
      for (const tid of [tenantA, tenantB]) {
        await driver.withTenantTransaction(tid, async (client) => {
          await client.query(`DELETE FROM public.tenant_revision_event WHERE tenant_id = $1::uuid`, [tid]);
        });
      }
    } catch {
      // ignore cleanup skips on append-only tables
    } finally {
      await driver.close();
    }
  });

  it('1. Migration 056 (step 59) widens uq_folio_ledger_entry_night_audit_stay_comp for AI components while blocking identical duplicates', async () => {
    expect(EXPECTED_MIGRATION_STEP).toBeGreaterThanOrEqual(59);
    const parity = await checkDatabaseSchemaParityAsync(driver);
    expect(parity.ok).toBe(true);
    expect(parity.appliedStep).toBeGreaterThanOrEqual(59);

    // Inspect pg_indexes definition
    const idxRes = await driver.query<{ indexdef: string }>(
      `SELECT indexdef
         FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'folio_ledger_entry'
          AND indexname = 'uq_folio_ledger_entry_night_audit_stay_comp'`,
    );
    expect(idxRes.rows).toHaveLength(1);
    const def = idxRes.rows[0]!.indexdef;
    expect(def).toContain('tenant_id');
    expect(def).toContain('business_date');
    expect(def).toContain('reference_no');
    expect(def).toContain('trx_code');
    expect(def).toContain('logo_gl_account_code');
    expect(def).toContain('kdv_rate_pct');

    const naRef = `NA:W18S4:${crypto.randomUUID().slice(0, 8)}`;

    // Component 1: AI Accommodation component (trx_code='PKG_AI', GL='120.01.001', KDV=10.00%)
    await driver.withTenantTransaction(tenantA, async (client) => {
      const batch1 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'D', 'PKG_AI', 'ROOMS', '120.01.001',
            1000.00, 10.00, 100.00, 2.00, 20.00,
            1120.00, 'TRY', 1120.00, 1120.00, 0.00,
            1000.00, false, 'RECEIVABLE', $7::uuid, 'AI Accom component', $8),
           ($9::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'C', 'PKG_AI_REV', 'ROOMS', '600.01.001',
            1120.00, 0.00, 0.00, 0.00, 0.00,
            1120.00, 'TRY', 1120.00, 0.00, 1120.00,
            1120.00, true, 'ROOMS', $7::uuid, 'AI Accom component rev', $8)`,
        [
          crypto.randomUUID(),
          tenantA,
          folioWindowId,
          hotelVknId,
          unitId,
          businessDate,
          batch1,
          naRef,
          crypto.randomUUID(),
        ],
      );
    });

    // Component 2: AI Beverage component with SAME trx_code='PKG_AI' & reference_no,
    // but DIFFERENT logo_gl_account_code='120.02.001' & kdv_rate_pct=20.00% -> MUST SUCCEED
    await driver.withTenantTransaction(tenantA, async (client) => {
      const batch2 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'D', 'PKG_AI', 'FNB', '120.02.001',
            500.00, 20.00, 100.00, 0.00, 0.00,
            600.00, 'TRY', 600.00, 600.00, 0.00,
            500.00, false, 'RECEIVABLE', $7::uuid, 'AI Beverage component', $8),
           ($9::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
            $6::date, 'C', 'PKG_AI_BEV_REV', 'FNB', '600.02.001',
            600.00, 0.00, 0.00, 0.00, 0.00,
            600.00, 'TRY', 600.00, 0.00, 600.00,
            600.00, true, 'FNB', $7::uuid, 'AI Beverage component rev', $8)`,
        [
          crypto.randomUUID(),
          tenantA,
          folioWindowId,
          hotelVknId,
          unitId,
          businessDate,
          batch2,
          naRef,
          crypto.randomUUID(),
        ],
      );
    });

    // Duplicate of Component 1 (identical tenant, date, ref, trx_code, GL, KDV) -> MUST FAIL 23505
    await expect(
      driver.withTenantTransaction(tenantA, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', 'PKG_AI', 'ROOMS', '120.01.001',
             1000.00, 10.00, 100.00, 2.00, 20.00,
             1120.00, 'TRY', 1120.00, 1120.00, 0.00,
             1000.00, false, 'RECEIVABLE', $7::uuid, 'Duplicate AI Accom', $8
           )`,
          [
            crypto.randomUUID(),
            tenantA,
            folioWindowId,
            hotelVknId,
            unitId,
            businessDate,
            crypto.randomUUID(),
            naRef,
          ],
        );
      }),
    ).rejects.toThrow(/uq_folio_ledger_entry_night_audit_stay_comp|duplicate key/i);
  });

  it('2. Unified NIGHT_AUDIT_ADVISORY_LOCK_KEY === "night_audit" is shared by monolithic & chunked NA paths and serializes live PG sessions', async () => {
    expect(NIGHT_AUDIT_ADVISORY_LOCK_KEY).toBe('night_audit');

    const repoSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'packages/db/src/repositories/core-folio-night-audit-repository.ts'),
      'utf8',
    );
    expect(repoSrc).not.toContain("'night_audit_rollover'");
    const lockUsages = repoSrc.match(/\[tenantUuid,\s*NIGHT_AUDIT_ADVISORY_LOCK_KEY\]/g) ?? [];
    expect(lockUsages.length).toBeGreaterThanOrEqual(2);

    // Live PG mutual exclusion proof using two independent transactions on the same key
    let releaseHolder!: () => void;
    const holderEntered = new Promise<void>((resolve) => {
      void driver.withTenantTransaction(tenantA, async (client) => {
        await client.query(
          `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext($2::text))`,
          [tenantA, NIGHT_AUDIT_ADVISORY_LOCK_KEY],
        );
        resolve();
        await new Promise<void>((done) => {
          releaseHolder = done;
        });
      });
    });

    await holderEntered;

    // Concurrent session trying the exact same unified lock MUST fail non-blocking acquisition
    const contested = await driver.withTenantTransaction(tenantA, async (client) => {
      const res = await client.query<{ acquired: boolean }>(
        `SELECT pg_try_advisory_xact_lock(hashtext($1::text), hashtext($2::text)) AS acquired`,
        [tenantA, NIGHT_AUDIT_ADVISORY_LOCK_KEY],
      );
      return res.rows[0]?.acquired;
    });
    expect(contested).toBe(false);

    // Release holder and confirm lock can now be acquired
    releaseHolder();
    await new Promise((r) => setTimeout(r, 50));

    const acquiredAfterRelease = await driver.withTenantTransaction(tenantA, async (client) => {
      const res = await client.query<{ acquired: boolean }>(
        `SELECT pg_try_advisory_xact_lock(hashtext($1::text), hashtext($2::text)) AS acquired`,
        [tenantA, NIGHT_AUDIT_ADVISORY_LOCK_KEY],
      );
      return res.rows[0]?.acquired;
    });
    expect(acquiredAfterRelease).toBe(true);
  });

  it('3. CI runs PG Vitest suites & --run-tests, and /api/cron/tick is scheduled in exactly one place', () => {
    const ciYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
    expect(ciYml).toContain('node scripts/verify-cutover-readiness-gate.mjs --run-tests');
    expect(ciYml).toContain('PANOPTES_PII_BLIND_INDEX_KEY');
    expect(ciYml).toContain('PANOPTES_KVKK_KMS_MASTER_KEY');
    expect(ciYml).toContain('packages/db/src/__tests__/pg-wave15-*.test.ts');
    expect(ciYml).toContain('packages/db/src/__tests__/pg-wave18-*.test.ts');

    const cronYml = fs.readFileSync(
      path.join(REPO_ROOT, '.github/workflows/panoptes-cron-tick.yml'),
      'utf8',
    );
    const vercelJson = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8'),
    ) as { crons?: Array<{ path: string; schedule: string }> };

    const ghaHasTick = cronYml.includes("cron: '*/5 * * * *'") && cronYml.includes('/api/cron/tick');
    const vercelTickEntries = (vercelJson.crons ?? []).filter((c) => c.path === '/api/cron/tick');
    expect(ghaHasTick).toBe(true);
    expect(vercelTickEntries).toHaveLength(0);
    // Daily crons remain intact in vercel.json
    const vercelPaths = (vercelJson.crons ?? []).map((c) => c.path);
    expect(vercelPaths).toContain('/api/cron/sla-escalations');
    expect(vercelPaths).toContain('/api/cron/outbox-dispatch');
  });

  it('4. Portal SSE/offline buffers are bounded and backed by PostgreSQL tenant_revision_event polling with RLS isolation', async () => {
    const portalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      'utf8',
    );
    expect(portalSrc).toContain('export const MAX_SSE_CLIENTS = 250;');
    expect(portalSrc).toContain('export const MAX_OFFLINE_QUEUE = 500;');
    expect(portalSrc).toContain('sseClients.size >= MAX_SSE_CLIENTS');
    expect(portalSrc).toContain('offlineQueue.length >= MAX_OFFLINE_QUEUE');
    expect(portalSrc).toContain('INSERT INTO public.tenant_revision_event (tenant_id)');
    expect(portalSrc).toContain('FROM public.tenant_revision_event');

    // Live PG verification of multi-instance tenant_revision_event polling + RLS isolation
    const baseline = await driver.withTenantTransaction(tenantA, async (client) => {
      const r = await client.query<{ latest_rev: string }>(
        `SELECT COALESCE(MAX(rev_id), 0)::bigint::text AS latest_rev
           FROM public.tenant_revision_event
          WHERE tenant_id = $1::uuid`,
        [tenantA],
      );
      return Number(r.rows[0]?.latest_rev ?? 0);
    });

    // Instance 1 persists an offline/bridge notification revision event
    const insertedRev = await driver.withTenantTransaction(tenantA, async (client) => {
      const ins = await client.query<{ rev_id: string }>(
        `INSERT INTO public.tenant_revision_event (tenant_id)
         VALUES ($1::uuid)
         RETURNING rev_id::bigint::text AS rev_id`,
        [tenantA],
      );
      return Number(ins.rows[0]?.rev_id ?? 0);
    });
    expect(insertedRev).toBeGreaterThan(baseline);

    // Instance 2 polling tenant_revision_event sees the new event
    const polledA = await driver.withTenantTransaction(tenantA, async (client) => {
      const rows = await client.query<{ rev_id: string }>(
        `SELECT rev_id::bigint::text AS rev_id
           FROM public.tenant_revision_event
          WHERE tenant_id = $1::uuid
            AND rev_id > $2::bigint
          ORDER BY rev_id ASC`,
        [tenantA, baseline],
      );
      return rows.rows.map((r) => Number(r.rev_id));
    });
    expect(polledA).toContain(insertedRev);

    // Tenant B MUST NOT see Tenant A's revision event under Force-RLS
    const polledB = await driver.withTenantTransaction(tenantB, async (client) => {
      const rows = await client.query<{ rev_id: string }>(
        `SELECT rev_id::bigint::text AS rev_id
           FROM public.tenant_revision_event
          WHERE rev_id = $1::bigint`,
        [insertedRev],
      );
      return rows.rows;
    });
    expect(polledB).toHaveLength(0);
  });
});
